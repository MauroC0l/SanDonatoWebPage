/**
 * Le ricevute dei pagamenti: chi le carica, chi le controlla, cosa succede ai
 * conti.
 *
 * Il giro, deciso dalla società il 14 dicembre 2026:
 *
 *   1. chi deve la quota paga per conto suo e carica la ricevuta. Solo il
 *      file: l'importo non lo scrive, perché deve corrispondere alla quota che
 *      gli è stata assegnata;
 *   2. segreteria o amministrazione aprono il file e dicono se è l'acconto o
 *      tutto quello che manca. Le due cifre le calcola il sito. Una ricevuta
 *      con un'altra cifra si respinge, dicendo perché;
 *   3. la conferma scrive il versamento. È l'UNICO modo in cui nasce una riga
 *      di "pagamenti": un importo battuto a mano non ha riscontro.
 *
 * Una conferma sbagliata si annulla: il versamento sparisce e la ricevuta
 * torna da controllare. Nel registro restano tutti e due i gesti.
 *
 * Nessuno controlla la propria: chi lavora in segreteria e gioca la fa guardare
 * a un'altra persona.
 */

import { and, asc, desc, eq, inArray, isNull, like, sql } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { iscrizioniStagione, media, pagamenti, ricevute, stagioni, utenti } from "../db/schema.js";
import { urlLettura } from "./file.js";
import { ErroreHttp } from "./risposte.js";
import { contoStagione, quotaDi, quotePerUtenti, stagioneCorrente, stagioneDi } from "./stagioni.js";

/** Quante se ne possono tenere in attesa: di più è quasi sempre un doppio invio. */
const MASSIMO_IN_ATTESA = 5;

/**
 * A cosa può corrispondere una ricevuta: l'acconto, o tutto quello che manca.
 *
 * @param conto  quello di contoStagione
 * @returns [{ quale, nome, importoCentesimi }], vuoto se non c'è niente da pagare
 */
export function importiPossibili(conto) {
  const manca = conto?.residuo ?? 0;
  if (manca <= 0) return [];

  const acconto = conto.acconto - conto.versato;
  const saldo = { quale: "saldo", nome: conto.versato > 0 ? "Saldo" : "Tutta la quota", importoCentesimi: manca };
  return acconto > 0 && acconto < manca
    ? [{ quale: "acconto", nome: "Acconto", importoCentesimi: acconto }, saldo]
    : [saldo];
}

const COLONNE = {
  id: ricevute.id,
  stato: ricevute.stato,
  motivo: ricevute.motivo,
  caricataIl: ricevute.caricataIl,
  controllataIl: ricevute.controllataIl,
  importoCentesimi: pagamenti.importoCentesimi,
  causale: pagamenti.causale,
  pagatoIl: pagamenti.pagatoIl,
  mediaId: ricevute.mediaId,
  chiave: media.chiave,
  mime: media.mime
};

function disegna({ chiave, mediaId, ...r }) {
  return { ...r, url: mediaId ? urlLettura({ id: mediaId, chiave }) : null };
}

/** Le ricevute di una persona in una stagione, dalla più recente. */
export async function ricevuteDi(utenteId, stagioneId) {
  const righe = await getDb()
    .select(COLONNE)
    .from(ricevute)
    .leftJoin(media, eq(media.id, ricevute.mediaId))
    .leftJoin(pagamenti, eq(pagamenti.id, ricevute.pagamentoId))
    .where(and(eq(ricevute.utenteId, Number(utenteId)), eq(ricevute.stagioneId, stagioneId)))
    .orderBy(desc(ricevute.id));
  return righe.map(disegna);
}

/* =====================================================
   Chi paga
   ===================================================== */

/**
 * Mette una ricevuta in coda. Il file dev'essere già nell'archivio riservato,
 * caricato da chi chiede e non ancora usato: un numero di file scritto a mano
 * non deve poter collegare la ricevuta di un altro.
 */
export async function caricaRicevuta(utente, mediaId) {
  const db = getDb();
  const { stagione, conto } = await quotaDi(utente.id);

  if (conto.quota == null) {
    throw new ErroreHttp(409, "La tua quota non è ancora stata decisa: carica la ricevuta quando la vedi qui.");
  }
  if (conto.residuo <= 0) throw new ErroreHttp(409, "La tua quota risulta già pagata.");

  const [file] = await db
    .select({ id: media.id })
    .from(media)
    .leftJoin(ricevute, eq(ricevute.mediaId, media.id))
    .where(and(
      eq(media.id, Number(mediaId) || 0),
      eq(media.caricatoDa, utente.id),
      like(media.chiave, "ricevute/%"),
      isNull(media.cestinatoIl),
      isNull(ricevute.id)
    ))
    .limit(1);
  if (!file) throw new ErroreHttp(400, "Il file indicato non è una ricevuta che hai appena caricato.");

  const [{ quante }] = await db
    .select({ quante: sql`count(*)::int` })
    .from(ricevute)
    .where(and(eq(ricevute.utenteId, utente.id), eq(ricevute.stato, "da_controllare")));
  if (quante >= MASSIMO_IN_ATTESA) {
    throw new ErroreHttp(409, "Hai già più ricevute in attesa: aspetta che la segreteria le guardi, o togline una.");
  }

  const [nuova] = await db.insert(ricevute)
    .values({ utenteId: utente.id, stagioneId: stagione.id, mediaId: file.id })
    .returning({ id: ricevute.id });
  return nuova;
}

/** Toglie una propria ricevuta, finché nessuno l'ha guardata. Anche il file. */
export async function togliRicevuta(utente, id, { eliminaFile }) {
  const [tolta] = await getDb().delete(ricevute)
    .where(and(
      eq(ricevute.id, Number(id) || 0),
      eq(ricevute.utenteId, utente.id),
      eq(ricevute.stato, "da_controllare")
    ))
    .returning({ id: ricevute.id, mediaId: ricevute.mediaId });
  if (!tolta) throw new ErroreHttp(404, "Questa ricevuta non c'è più, o la segreteria l'ha già controllata.");
  await buttaFile(tolta.mediaId, eliminaFile);
  return tolta;
}

/** Un file riservato che non serve più a nessuno: la riga, e poi i byte. */
export async function buttaFile(mediaId, eliminaFile) {
  if (!mediaId) return;
  const [file] = await getDb().delete(media).where(eq(media.id, mediaId)).returning({ chiave: media.chiave });
  if (!file?.chiave) return;
  try {
    await eliminaFile(file.chiave);
  } catch (e) {
    console.error("File non rimosso dall'archivio:", file.chiave, e.message);
  }
}

/* =====================================================
   Chi controlla
   ===================================================== */

/** Tutte quelle in uno stato, con chi le ha mandate e a cosa possono corrispondere. */
export async function elencaRicevute({ stato = "da_controllare", limite = 200 } = {}) {
  const db = getDb();
  const righe = await db
    .select({
      ...COLONNE,
      utenteId: utenti.id,
      nome: utenti.nome,
      cognome: utenti.cognome,
      email: utenti.email,
      stagioneId: stagioni.id,
      stagione: stagioni.nome,
      stagioneInizio: stagioni.inizio
    })
    .from(ricevute)
    .innerJoin(utenti, eq(utenti.id, ricevute.utenteId))
    .innerJoin(stagioni, eq(stagioni.id, ricevute.stagioneId))
    .leftJoin(media, eq(media.id, ricevute.mediaId))
    .leftJoin(pagamenti, eq(pagamenti.id, ricevute.pagamentoId))
    .where(eq(ricevute.stato, stato))
    // Da controllare: prima chi aspetta da più tempo. Le altre: l'ultima decisa
    .orderBy(stato === "da_controllare" ? asc(ricevute.id) : desc(ricevute.controllataIl))
    .limit(limite);

  // Il conto è della stagione della ricevuta, non di quella in corso
  const conti = new Map();
  for (const stagioneId of new Set(righe.map((r) => r.stagioneId))) {
    const sue = righe.filter((r) => r.stagioneId === stagioneId);
    const s = { id: stagioneId, inizioSecondaMeta: stagioneDi(sue[0].stagioneInizio).inizioSecondaMeta };
    const quote = await quotePerUtenti([...new Set(sue.map((r) => r.utenteId))], s);
    for (const [utenteId, q] of quote) conti.set(`${utenteId}:${stagioneId}`, q);
  }

  return righe.map(({ nome, cognome, ...r }) => {
    const q = conti.get(`${r.utenteId}:${r.stagioneId}`);
    return {
      ...disegna(r),
      nomeCompleto: [nome, cognome].filter(Boolean).join(" ") || r.email,
      tipoQuota: q?.tipoQuota ?? null,
      dovutoCentesimi: q?.dovutoCentesimi ?? null,
      versatoCentesimi: q?.versatoCentesimi ?? 0,
      importi: importiPossibili(q?.conto)
    };
  });
}

/** Quante per stato, per i filtri e per la home. */
export async function contaRicevute() {
  const righe = await getDb()
    .select({ stato: ricevute.stato, quante: sql`count(*)::int` })
    .from(ricevute)
    .groupBy(ricevute.stato);
  return { da_controllare: 0, confermata: 0, respinta: 0, ...Object.fromEntries(righe.map((r) => [r.stato, r.quante])) };
}

/**
 * Apre una ricevuta per deciderla, tenendola ferma fino alla fine: due persone
 * che premono "Conferma" insieme scriverebbero due versamenti.
 */
async function daDecidere(tx, id, autore, stato) {
  const [r] = await tx
    .select({
      id: ricevute.id, utenteId: ricevute.utenteId, stagioneId: ricevute.stagioneId,
      stato: ricevute.stato, pagamentoId: ricevute.pagamentoId,
      nome: utenti.nome, cognome: utenti.cognome, email: utenti.email
    })
    .from(ricevute)
    .innerJoin(utenti, eq(utenti.id, ricevute.utenteId))
    .where(eq(ricevute.id, Number(id) || 0))
    .for("update", { of: ricevute });

  if (!r) throw new ErroreHttp(404, "Ricevuta non trovata.");
  if (r.utenteId === autore.id) {
    throw new ErroreHttp(403, "Questa ricevuta è tua: la deve controllare un'altra persona.");
  }
  if (r.stato !== stato) {
    throw new ErroreHttp(409, stato === "confermata"
      ? "Questa ricevuta non è fra quelle confermate."
      : "Questa ricevuta è già stata controllata.");
  }
  return { ...r, nomeCompleto: [r.nome, r.cognome].filter(Boolean).join(" ") || r.email };
}

/**
 * Conferma: scrive il versamento e chiude la ricevuta.
 *
 * @param quale     "acconto" o "saldo": la cifra la calcola il sito
 * @param pagatoIl  il giorno scritto sulla ricevuta, "2026-12-14"
 * @param metodo    come si è pagato, letto sulla ricevuta
 */
export async function confermaRicevuta(id, { quale, pagatoIl, metodo }, autore) {
  return getDb().transaction(async (tx) => {
    const r = await daDecidere(tx, id, autore, "da_controllare");

    const [stagione] = await tx.select().from(stagioni).where(eq(stagioni.id, r.stagioneId)).limit(1);

    /* Anche l'iscrizione sta ferma: due ricevute della stessa persona
       confermate insieme leggerebbero lo stesso "quanto manca". */
    const [iscrizione] = await tx.select().from(iscrizioniStagione)
      .where(and(eq(iscrizioniStagione.utenteId, r.utenteId), eq(iscrizioniStagione.stagioneId, r.stagioneId)))
      .for("update");
    const [{ versato }] = await tx
      .select({ versato: sql`coalesce(sum(${pagamenti.importoCentesimi}), 0)::int` })
      .from(pagamenti)
      .where(and(eq(pagamenti.utenteId, r.utenteId), eq(pagamenti.stagioneId, r.stagioneId)));

    const conto = contoStagione(iscrizione, versato, stagioneDi(stagione.inizio));
    const importo = importiPossibili(conto).find((i) => i.quale === quale);
    if (!importo) {
      throw new ErroreHttp(409, conto.quota == null
        ? `A ${r.nomeCompleto} non è ancora stata assegnata una quota: prima va decisa quella.`
        : "Questa cifra non risulta più da versare: la pagina era vecchia, ricontrolla.");
    }

    const [versamento] = await tx.insert(pagamenti).values({
      utenteId: r.utenteId,
      stagioneId: r.stagioneId,
      importoCentesimi: importo.importoCentesimi,
      causale: `${importo.nome} ${stagione.nome}`,
      pagatoIl,
      metodo,
      registratoDa: autore.id
    }).returning({ id: pagamenti.id });

    await tx.update(ricevute)
      .set({ stato: "confermata", motivo: null, pagamentoId: versamento.id, controllataDa: autore.id, controllataIl: new Date() })
      .where(eq(ricevute.id, r.id));

    return { ...r, importo };
  });
}

export async function respingiRicevuta(id, motivo, autore) {
  return getDb().transaction(async (tx) => {
    const r = await daDecidere(tx, id, autore, "da_controllare");
    await tx.update(ricevute)
      .set({ stato: "respinta", motivo, controllataDa: autore.id, controllataIl: new Date() })
      .where(eq(ricevute.id, r.id));
    return r;
  });
}

/** Annulla una conferma: il versamento sparisce, la ricevuta torna in coda. */
export async function riapriRicevuta(id, autore) {
  return getDb().transaction(async (tx) => {
    const r = await daDecidere(tx, id, autore, "confermata");
    const [tolto] = r.pagamentoId
      ? await tx.delete(pagamenti).where(eq(pagamenti.id, r.pagamentoId)).returning({ importoCentesimi: pagamenti.importoCentesimi })
      : [];
    await tx.update(ricevute)
      .set({ stato: "da_controllare", pagamentoId: null, controllataDa: null, controllataIl: null })
      .where(eq(ricevute.id, r.id));
    return { ...r, importoCentesimi: tolto?.importoCentesimi ?? null };
  });
}

/** Le ricevute da controllare più recenti, per le notifiche dal vivo. */
export async function ricevuteDaControllare(limite) {
  return getDb()
    .select({
      id: ricevute.id, utenteId: utenti.id, quando: ricevute.caricataIl,
      nome: utenti.nome, cognome: utenti.cognome, email: utenti.email,
      totale: sql`count(*) over()::int`
    })
    .from(ricevute)
    .innerJoin(utenti, eq(utenti.id, ricevute.utenteId))
    .where(eq(ricevute.stato, "da_controllare"))
    .orderBy(desc(ricevute.id))
    .limit(limite);
}

/** Le proprie già decise, per dirlo a chi ha la pagina aperta. */
export async function ricevuteDecise(utenteId) {
  const stagione = await stagioneCorrente();
  return getDb()
    .select({ id: ricevute.id, stato: ricevute.stato, quando: ricevute.controllataIl })
    .from(ricevute)
    .where(and(
      eq(ricevute.utenteId, utenteId),
      eq(ricevute.stagioneId, stagione.id),
      inArray(ricevute.stato, ["confermata", "respinta"])
    ));
}
