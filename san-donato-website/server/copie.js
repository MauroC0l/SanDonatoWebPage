/**
 * Le copie di sicurezza del database.
 *
 * Iscrizioni, quote, versamenti e consensi non stanno da nessun'altra parte, e
 * il piano gratuito di Neon torna indietro di sei ore soltanto. Una volta alla
 * settimana il sito legge tutto, lo comprime, lo CIFRA e lo mette
 * nell'archivio riservato; tiene le ultime otto, circa due mesi.
 *
 * La chiave è BACKUP_CHIAVE, una frase lunga nelle variabili di Vercel. Va
 * tenuta anche altrove, in un posto sicuro: senza, le copie non si aprono, e
 * non c'è modo di recuperarla.
 *
 * COSA NON C'È: i file (certificati, ricevute, foto), che stanno già
 * nell'archivio, e le tabelle che durano un giorno — sessioni, tentativi di
 * accesso, link per la password.
 *
 * Per rileggerne una: scripts/ripristina-copia.mjs. La prova si rifà da sola in
 * test/copie.test.js: una copia mai riletta è un file che si spera sia buono.
 */

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { copieDatabase } from "../db/schema.js";
import { archivioPrivatoConfigurato, eliminaFile, scriviFile } from "./archivio.js";
import { ErroreHttp } from "./risposte.js";

const QUANTE = 8;
const OGNI_GIORNI = 7;

/** Le tabelle che si ricreano da sole, o che non devono sopravvivere. */
const ESCLUSE = ["sessioni", "tentativi_accesso", "gettoni_password"];

/* =====================================================
   Cifratura
   ===================================================== */

const MARCHIO = Buffer.from("PSDCOPIA1");
const chiaveDa = (frase, sale) => scryptSync(frase, sale, 32);

/** AES-256-GCM: chi apre il file con la chiave sbagliata, o toccato, se ne accorge. */
export function cifra(testo, frase) {
  const sale = randomBytes(16);
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chiaveDa(frase, sale), iv);
  const corpo = Buffer.concat([c.update(gzipSync(Buffer.from(testo, "utf8"))), c.final()]);
  return Buffer.concat([MARCHIO, sale, iv, c.getAuthTag(), corpo]);
}

export function decifra(file, frase) {
  const m = MARCHIO.length;
  if (!file.subarray(0, m).equals(MARCHIO)) throw new Error("Questo file non è una copia del database.");
  const d = createDecipheriv("aes-256-gcm", chiaveDa(frase, file.subarray(m, m + 16)), file.subarray(m + 16, m + 28));
  d.setAuthTag(file.subarray(m + 28, m + 44));
  try {
    return gunzipSync(Buffer.concat([d.update(file.subarray(m + 44)), d.final()])).toString("utf8");
  } catch {
    throw new Error("La copia non si apre: la chiave non è quella giusta, o il file è rovinato.");
  }
}

/* =====================================================
   Leggere e rimettere
   ===================================================== */

const nome = (t) => sql.identifier(t);

/**
 * Tutto il database, in JSON. Le righe le scrive Postgres (row_to_json) e le
 * rileggerà lui: date, elenchi e numeri grandi tornano identici, senza passare
 * dai tipi di JavaScript.
 *
 * In una transazione che vede il database fermo a un istante: senza, un
 * versamento scritto a metà lettura ci sarebbe senza la sua ricevuta.
 */
export async function leggiTutto(db = getDb()) {
  return db.transaction(async (tx) => {
    const { rows: tabelle } = await tx.execute(sql`
      select table_name as t from information_schema.tables
      where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`);

    const dati = {};
    let righe = 0;
    for (const { t } of tabelle) {
      if (ESCLUSE.includes(t)) continue;
      const { rows: [r] } = await tx.execute(sql`select coalesce(json_agg(x), '[]'::json)::text as j, count(*)::int as n from ${nome(t)} x`);
      dati[t] = r.j;
      righe += r.n;
    }
    const { rows: [{ ultima }] } = await tx.execute(sql`select max(created_at)::text as ultima from drizzle.__drizzle_migrations`);

    // Le tabelle sono già testo JSON: si incollano, invece di rileggerle e riscriverle
    const corpo = Object.entries(dati).map(([t, j]) => `${JSON.stringify(t)}:${j}`).join(",");
    return {
      righe,
      testo: `{"fattaIl":${JSON.stringify(new Date().toISOString())},"migrazione":${JSON.stringify(ultima)},"tabelle":{${corpo}}}`
    };
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}

/**
 * Rimette una copia in un database VUOTO con le stesse migrazioni.
 *
 * Le tabelle si citano in cerchio (un utente ha una foto, la foto chi l'ha
 * caricata): non esiste un ordine giusto. Per la durata della transazione i
 * controlli fra tabelle si rimandano alla fine, e alla fine si rifanno tutti.
 */
export async function rimettiTutto(testo, db = getDb()) {
  const copia = JSON.parse(testo);

  return db.transaction(async (tx) => {
    const { rows: [{ ultima }] } = await tx.execute(sql`select max(created_at)::text as ultima from drizzle.__drizzle_migrations`);
    if (ultima !== copia.migrazione) {
      throw new Error("Le migrazioni di questo database non sono quelle della copia: vanno applicate le stesse, né più né meno.");
    }
    const { rows: [{ quanti }] } = await tx.execute(sql`select count(*)::int as quanti from utenti`);
    if (quanti > 0) throw new Error("Questo database non è vuoto: una copia si rimette solo in uno nuovo.");

    const { rows: vincoli } = await tx.execute(sql`
      select conrelid::regclass::text as t, conname as c from pg_constraint
      where contype = 'f' and connamespace = 'public'::regnamespace`);
    for (const { t, c } of vincoli) {
      await tx.execute(sql`alter table ${sql.raw(t)} alter constraint ${nome(c)} deferrable initially deferred`);
    }

    // Le migrazioni lasciano già qualche riga (tariffe, servizi): comanda la copia
    const elenco = Object.keys(copia.tabelle);
    await tx.execute(sql`truncate ${sql.join(elenco.map(nome), sql`, `)} cascade`);

    let righe = 0;
    for (const t of elenco) {
      const sue = copia.tabelle[t];
      if (!sue.length) continue;
      await tx.execute(sql`insert into ${nome(t)} select * from json_populate_recordset(null::${nome(t)}, ${JSON.stringify(sue)}::json)`);
      righe += sue.length;
      if (sue[0].id !== undefined) {
        // I contatori ripartono da dove erano: altrimenti la prossima riga prende un numero già usato
        await tx.execute(sql`
          select setval(s, (select max(id) from ${nome(t)}))
          from pg_get_serial_sequence(${`public.${t}`}, 'id') s where s is not null`);
      }
    }

    await tx.execute(sql`set constraints all immediate`);
    for (const { t, c } of vincoli) {
      await tx.execute(sql`alter table ${sql.raw(t)} alter constraint ${nome(c)} not deferrable`);
    }
    return { righe, fattaIl: copia.fattaIl };
  });
}

/* =====================================================
   Farne una, e tenerne otto
   ===================================================== */

/** Cosa manca perché le copie partano da sole, o null se c'è tutto. */
export function cosaMancaAlleCopie() {
  if (!archivioPrivatoConfigurato()) return "l'archivio dei file (Cloudflare)";
  if ((process.env.BACKUP_CHIAVE ?? "").length < 20) return "la chiave per cifrarle (BACKUP_CHIAVE, almeno 20 caratteri)";
  return null;
}

/** Fa una copia adesso. L'esito si scrive comunque: un errore muto non serve. */
export async function faiCopia() {
  const manca = cosaMancaAlleCopie();
  if (manca) throw new ErroreHttp(503, `Le copie non sono attive: manca ${manca}.`);

  const db = getDb();
  try {
    const { testo, righe } = await leggiTutto();
    const file = cifra(testo, process.env.BACKUP_CHIAVE);
    const oggi = new Date().toISOString();
    const chiave = `copie/${oggi.slice(0, 4)}/${oggi.slice(5, 7)}/${randomBytes(8).toString("hex")}.cifrata`;
    await scriviFile(chiave, file, "application/octet-stream");
    const [fatta] = await db.insert(copieDatabase).values({ esito: "ok", chiave, byte: file.length, righe }).returning();

    const vecchie = await db.select().from(copieDatabase)
      .where(eq(copieDatabase.esito, "ok")).orderBy(desc(copieDatabase.id)).offset(QUANTE);
    for (const v of vecchie) {
      await eliminaFile(v.chiave);
      await db.delete(copieDatabase).where(eq(copieDatabase.id, v.id));
    }
    return fatta;
  } catch (e) {
    console.error("Copia del database non riuscita:", e);
    await db.insert(copieDatabase).values({ esito: "errore", errore: String(e.message).slice(0, 500) });
    throw new ErroreHttp(500, "La copia non è riuscita. Il motivo è scritto nella scheda Spese sito.");
  }
}

const giorniDa = (data) => (Date.now() - new Date(data).getTime()) / 86400000;

/** Quando è stata fatta l'ultima, e se c'è qualcosa da sistemare. */
export async function statoCopie() {
  const ultime = await getDb().select({
    id: copieDatabase.id, quando: copieDatabase.quando, esito: copieDatabase.esito,
    byte: copieDatabase.byte, righe: copieDatabase.righe, errore: copieDatabase.errore
  }).from(copieDatabase).orderBy(desc(copieDatabase.id)).limit(QUANTE);

  const buona = ultime.find((c) => c.esito === "ok") ?? null;
  const manca = cosaMancaAlleCopie();
  return {
    manca,
    ultima: buona,
    // L'ultimo tentativo, se è andato male dopo l'ultima buona
    errore: ultime[0]?.esito === "errore" ? ultime[0] : null,
    // Tre giorni di margine su sette: una notte saltata non è un allarme
    inRitardo: !manca && (!buona || giorniDa(buona.quando) > OGNI_GIORNI + 3),
    quante: ultime.filter((c) => c.esito === "ok").length,
    ogniGiorni: OGNI_GIORNI,
    tenute: QUANTE
  };
}

/** Dal giro notturno: una copia se l'ultima ha una settimana. */
export async function copiaSeServe() {
  if (cosaMancaAlleCopie()) return { copia: "spenta" };
  const { ultima } = await statoCopie();
  if (ultima && giorniDa(ultima.quando) < OGNI_GIORNI - 0.5) return { copia: "recente" };
  await faiCopia();
  return { copia: "fatta" };
}
