/**
 * I pop up della home (scheda "Pop up", chiesta l'8 ottobre 2026).
 *
 * Tre modi di farne uno:
 *   - scritto qui: titolo, testo e un'immagine dalla libreria;
 *   - scritto qui e pubblicato ANCHE come notizia, creata insieme;
 *   - una notizia già uscita, mostrata così com'è.
 *
 * Il periodo è fatto di giorni interi, ora di Roma, estremi compresi. Mai
 * date passate, e mai due avvisi nello stesso giorno: in home se ne apre
 * uno solo. Uno che comincia più avanti è "in programma".
 *
 * Finito il periodo, o tolto a mano, l'avviso finisce nel cestino degli
 * avvisi: lo vede solo l'amministratore, e dopo GIORNI_CESTINO_AVVISI
 * giorni sparisce per sempre. A chi scrive le notizie il pannello dice
 * soltanto che l'avviso sparisce: per lui è così.
 */

import { and, desc, eq, isNotNull, isNull, lte, gte, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { getDb } from "../db/client.js";
import { avvisi, media, notizie } from "../db/schema.js";
import { urlFile } from "./file.js";
import { ripulisciHtml, creaSlug } from "./sanitizza.js";
import { slugLibero } from "./notizie.js";
import { ErroreHttp } from "./risposte.js";

/** Quanti giorni un avviso resta nel cestino. Deciso l'8 ottobre 2026. */
export const GIORNI_CESTINO_AVVISI = 14;

const FUSO = "Europe/Rome";

/* =====================================================
   Date: funzioni pure, provate in test/avvisi.test.js
   ===================================================== */

/** Il giorno di oggi a Roma, "AAAA-MM-GG": è quello che conta per il periodo. */
export function oggiRoma(adesso = new Date()) {
  // en-CA scrive le date proprio come AAAA-MM-GG
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(adesso);
}

/** "AAAA-MM-GG" più n giorni, sempre "AAAA-MM-GG". */
export function piuGiorni(giorno, n) {
  const d = new Date(`${giorno}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Dove sta un avviso oggi.
 *
 *   in_corso      si apre in home adesso
 *   in_programma  comincia più avanti
 *   cestino       tolto a mano, o con il periodo finito
 */
export function statoAvviso(avviso, oggi) {
  if (avviso.cestinatoIl || avviso.fine < oggi) return "cestino";
  return avviso.inizio > oggi ? "in_programma" : "in_corso";
}

/**
 * Il giorno in cui un avviso nel cestino sparisce per sempre.
 *
 * Il conto parte da quando è entrato nel cestino: il giorno in cui
 * l'hanno tolto, oppure il giorno dopo la fine del periodo.
 */
export function sparisceIl(avviso) {
  const entrato = avviso.cestinatoIl
    ? oggiRoma(new Date(avviso.cestinatoIl))
    : piuGiorni(avviso.fine, 1);
  return piuGiorni(entrato, GIORNI_CESTINO_AVVISI);
}

/**
 * Le regole sul periodo. Lancia un errore leggibile se una non torna.
 *
 * "inizioDiPrima" serve a correggere un avviso già in corso: il suo primo
 * giorno è passato, e rimandarlo uguale non è "mettere una data passata".
 */
export function controllaPeriodo({ inizio, fine }, oggi, { inizioDiPrima = null } = {}) {
  if (fine < inizio) throw new ErroreHttp(400, "L'ultimo giorno viene prima del primo: controlla le date.");
  if (fine < oggi) throw new ErroreHttp(400, "L'ultimo giorno è già passato: scegli una data da oggi in poi.");
  if (inizio < oggi && inizio !== inizioDiPrima) {
    throw new ErroreHttp(400, "Il primo giorno è già passato: scegli una data da oggi in poi.");
  }
}

/** Due periodi che hanno almeno un giorno in comune. */
export function siSovrappongono(a, b) {
  return a.inizio <= b.fine && b.inizio <= a.fine;
}

/* =====================================================
   Lettura
   ===================================================== */

const immagine = alias(media, "immagine_avviso");
const copertina = alias(media, "copertina_notizia");

function seleziona() {
  return getDb()
    .select({
      id: avvisi.id,
      titolo: avvisi.titolo,
      testo: avvisi.testo,
      immagineId: avvisi.immagineId,
      immagineChiave: immagine.chiave,
      immagineUrlWp: immagine.urlOriginaleWp,
      immagineAlt: immagine.alt,
      notiziaId: avvisi.notiziaId,
      notiziaSlug: notizie.slug,
      notiziaTitolo: notizie.titolo,
      notiziaSommario: notizie.sommario,
      notiziaStato: notizie.stato,
      notiziaPubblicataIl: notizie.pubblicataIl,
      copertinaChiave: copertina.chiave,
      copertinaUrlWp: copertina.urlOriginaleWp,
      copertinaAlt: copertina.alt,
      inizio: avvisi.inizio,
      fine: avvisi.fine,
      cestinatoIl: avvisi.cestinatoIl,
      creatoIl: avvisi.creatoIl
    })
    .from(avvisi)
    .leftJoin(immagine, eq(immagine.id, avvisi.immagineId))
    .leftJoin(notizie, eq(notizie.id, avvisi.notiziaId))
    .leftJoin(copertina, eq(copertina.id, notizie.copertinaId));
}

/**
 * Una riga del database nella forma che usano pannello e sito.
 *
 * Un avviso che mostra una notizia (senza titolo suo) prende titolo,
 * sommario e copertina dalla notizia: così se la notizia viene corretta,
 * il pop up si corregge da solo.
 */
function versoAvviso(r, oggi) {
  const notizia = r.notiziaId && r.notiziaSlug ? {
    id: r.notiziaId,
    slug: r.notiziaSlug,
    titolo: r.notiziaTitolo,
    online: r.notiziaStato === "pubblicata" && r.notiziaPubblicataIl != null && new Date(r.notiziaPubblicataIl) <= new Date(),
    pubblicata: r.notiziaStato === "pubblicata"
  } : null;
  const soloNotizia = !r.titolo && Boolean(notizia);
  const urlImmagine = urlFile(r.immagineChiave, r.immagineUrlWp);
  const urlCopertina = urlFile(r.copertinaChiave, r.copertinaUrlWp);

  const avviso = {
    id: r.id,
    tipo: soloNotizia ? "notizia" : "avviso",
    titolo: soloNotizia ? r.notiziaTitolo : r.titolo,
    testo: soloNotizia ? (r.notiziaSommario ?? "") : (r.testo ?? ""),
    immagineId: r.immagineId ?? null,
    immagine: soloNotizia ? urlCopertina : urlImmagine,
    immagineAlt: (soloNotizia ? r.copertinaAlt : r.immagineAlt) ?? "",
    notizia,
    inizio: r.inizio,
    fine: r.fine,
    cestinatoIl: r.cestinatoIl,
    stato: statoAvviso(r, oggi)
  };
  if (avviso.stato === "cestino") avviso.sparisceIl = sparisceIl(r);
  return avviso;
}

/**
 * Cancella per sempre gli avvisi rimasti nel cestino più di 14 giorni.
 * Gira ogni notte con il cron e a ogni apertura della scheda.
 */
export async function pulisciCestinoAvvisi(oggi = oggiRoma()) {
  // Il giorno in cui è entrato nel cestino + 14 è passato
  const limite = piuGiorni(oggi, -GIORNI_CESTINO_AVVISI);
  return getDb().delete(avvisi)
    .where(or(
      and(isNotNull(avvisi.cestinatoIl), sql`(${avvisi.cestinatoIl} at time zone ${FUSO})::date <= ${limite}`),
      and(isNull(avvisi.cestinatoIl), lte(avvisi.fine, piuGiorni(limite, -1)))
    ))
    .returning({ id: avvisi.id, titolo: avvisi.titolo });
}

/**
 * Tutti gli avvisi, divisi per stato. Il cestino solo a chi può vederlo:
 * agli altri un avviso finito semplicemente non c'è più.
 */
export async function elencaAvvisi({ conCestino = false } = {}) {
  const oggi = oggiRoma();
  await pulisciCestinoAvvisi(oggi);
  const righe = await seleziona().orderBy(avvisi.inizio, desc(avvisi.id));
  const tutti = righe.map((r) => versoAvviso(r, oggi));
  return {
    oggi,
    inCorso: tutti.find((a) => a.stato === "in_corso") ?? null,
    inProgramma: tutti.filter((a) => a.stato === "in_programma"),
    cestino: conCestino
      ? tutti.filter((a) => a.stato === "cestino").sort((a, b) => a.sparisceIl.localeCompare(b.sparisceIl))
      : null,
    giorniCestino: GIORNI_CESTINO_AVVISI
  };
}

export async function trovaAvviso(id) {
  const [r] = await seleziona().where(eq(avvisi.id, id)).limit(1);
  if (!r) throw new ErroreHttp(404, "Avviso non trovato.");
  return versoAvviso(r, oggiRoma());
}

/**
 * Quello da aprire in home adesso, o null.
 *
 * Un avviso che mostra una notizia non ancora online (o tolta) non si
 * apre: porterebbe a una pagina che non c'è. Uno scritto qui con la
 * notizia gemella non ancora uscita si apre, senza il collegamento.
 */
export async function avvisoInVetrina() {
  const oggi = oggiRoma();
  const righe = await seleziona()
    .where(and(isNull(avvisi.cestinatoIl), lte(avvisi.inizio, oggi), gte(avvisi.fine, oggi)))
    .orderBy(desc(avvisi.id))
    .limit(1);
  if (!righe.length) return null;

  const a = versoAvviso(righe[0], oggi);
  if (a.tipo === "notizia" && !a.notizia?.online) return null;
  return {
    id: a.id,
    titolo: a.titolo,
    testo: a.testo,
    immagine: a.immagine,
    immagineAlt: a.immagineAlt,
    notizia: a.notizia?.online ? { slug: a.notizia.slug, titolo: a.notizia.titolo } : null
  };
}

/** Per la home dell'amministratore: quello in corso e il prossimo. */
export async function riepilogoAvvisi() {
  const { inCorso, inProgramma } = await elencaAvvisi();
  return { inCorso, prossimo: inProgramma[0] ?? null, inProgramma: inProgramma.length };
}

/* =====================================================
   Scrittura
   ===================================================== */

const giorno = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data non valida.");

export const schemaAvviso = z.object({
  tipo: z.enum(["avviso", "notizia"]).default("avviso"),
  titolo: z.string().trim().max(120).optional().nullable(),
  testo: z.string().trim().max(2000).optional().nullable(),
  immagineId: z.number().int().positive().nullable().optional(),
  notiziaId: z.number().int().positive().nullable().optional(),
  // Solo per un avviso scritto qui che non ha ancora una notizia gemella
  ancheNotizia: z.boolean().optional(),
  inizio: giorno,
  fine: giorno
});

/** Il periodo non deve toccare quello di un altro avviso ancora vivo. */
async function controllaSovrapposizione({ inizio, fine }, oggi, escludiId = null) {
  const condizioni = [isNull(avvisi.cestinatoIl), gte(avvisi.fine, oggi), lte(avvisi.inizio, fine), gte(avvisi.fine, inizio)];
  if (escludiId) condizioni.push(ne(avvisi.id, escludiId));
  const [altro] = await getDb()
    .select({ id: avvisi.id, titolo: avvisi.titolo, notiziaTitolo: notizie.titolo, inizio: avvisi.inizio, fine: avvisi.fine })
    .from(avvisi)
    .leftJoin(notizie, eq(notizie.id, avvisi.notiziaId))
    .where(and(...condizioni))
    .limit(1);
  if (altro) {
    const nome = altro.titolo || altro.notiziaTitolo || "un altro avviso";
    throw new ErroreHttp(409,
      `In quei giorni c'è già "${nome}" (dal ${leggibile(altro.inizio)} al ${leggibile(altro.fine)}): in home si apre un avviso alla volta. Scegli un periodo che non si accavalli.`);
  }
}

function leggibile(g) {
  return new Date(`${g}T12:00:00Z`).toLocaleDateString("it-IT", { day: "numeric", month: "long", timeZone: "UTC" });
}

/** Una notizia da mostrare deve esistere ed essere pubblicata (anche programmata). */
async function controllaNotizia(notiziaId) {
  const [n] = await getDb().select({ stato: notizie.stato }).from(notizie).where(eq(notizie.id, notiziaId)).limit(1);
  if (!n) throw new ErroreHttp(400, "La notizia scelta non c'è più.");
  if (n.stato !== "pubblicata") throw new ErroreHttp(400, "Si può mostrare solo una notizia pubblicata.");
}

/** Il testo scritto a righe diventa paragrafi della notizia gemella. */
function testoInHtml(testo) {
  const sicuro = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return (testo ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
    .map((p) => `<p>${sicuro(p).replace(/\n/g, "<br>")}</p>`).join("") || "<p></p>";
}

/**
 * La notizia gemella di un avviso: stessi titolo, testo e immagine.
 *
 * Esce il primo giorno dell'avviso. Chi non può pubblicare la manda in
 * revisione, come dall'editor delle notizie.
 */
async function creaNotiziaGemella({ titolo, testo, immagineId, inizio }, utente, puoPubblicare, oggi) {
  const contenuto = ripulisciHtml(testoInHtml(testo));
  const stato = puoPubblicare ? "pubblicata" : "in_revisione";
  const quando = inizio <= oggi ? sql`now()` : sql`(${inizio}::date)::timestamp at time zone ${FUSO}`;
  const [n] = await getDb().insert(notizie).values({
    slug: await slugLibero(creaSlug(titolo)),
    titolo,
    sommario: (testo ?? "").replace(/\s+/g, " ").trim().slice(0, 200) || null,
    contenuto,
    copertinaId: immagineId ?? null,
    stato,
    autoreId: utente.id,
    pubblicataIl: stato === "pubblicata" ? quando : null
  }).returning({ id: notizie.id, stato: notizie.stato });
  return n;
}

/** Controlli comuni a creazione e modifica, sul contenuto. */
async function preparaContenuto(dati) {
  if (dati.tipo === "notizia") {
    if (!dati.notiziaId) throw new ErroreHttp(400, "Scegli la notizia da mostrare.");
    await controllaNotizia(dati.notiziaId);
    return { titolo: null, testo: null, immagineId: null, notiziaId: dati.notiziaId };
  }
  const titolo = (dati.titolo ?? "").trim();
  if (titolo.length < 2) throw new ErroreHttp(400, "Scrivi il titolo dell'avviso.");
  if (!dati.testo && !dati.immagineId) throw new ErroreHttp(400, "Aggiungi un testo o un'immagine: un pop up con il solo titolo dice poco.");
  return { titolo, testo: dati.testo || null, immagineId: dati.immagineId ?? null };
}

export async function creaAvviso(dati, utente, { puoPubblicare }) {
  const oggi = oggiRoma();
  controllaPeriodo(dati, oggi);
  await controllaSovrapposizione(dati, oggi);
  const contenuto = await preparaContenuto(dati);

  let gemella = null;
  if (dati.tipo === "avviso" && dati.ancheNotizia) {
    gemella = await creaNotiziaGemella({ ...contenuto, inizio: dati.inizio }, utente, puoPubblicare, oggi);
    contenuto.notiziaId = gemella.id;
  }

  const [creato] = await getDb().insert(avvisi)
    .values({ ...contenuto, inizio: dati.inizio, fine: dati.fine, creatoDa: utente.id })
    .returning({ id: avvisi.id });
  return { avviso: await trovaAvviso(creato.id), notiziaCreata: gemella };
}

/**
 * Corregge un avviso in corso o in programma. Per uno nel cestino serve
 * "rimettere": nuove date, e lo fa solo chi vede il cestino.
 */
export async function modificaAvviso(id, dati, utente, { puoPubblicare, puoRipristinare }) {
  const oggi = oggiRoma();
  const [prima] = await getDb().select().from(avvisi).where(eq(avvisi.id, id)).limit(1);
  if (!prima) throw new ErroreHttp(404, "Avviso non trovato.");

  const nelCestino = statoAvviso(prima, oggi) === "cestino";
  if (nelCestino && !puoRipristinare) throw new ErroreHttp(404, "Avviso non trovato.");

  controllaPeriodo(dati, oggi, { inizioDiPrima: nelCestino ? null : prima.inizio });
  await controllaSovrapposizione(dati, oggi, id);
  const contenuto = await preparaContenuto(dati);

  // La notizia gemella si crea una volta sola, e solo se non c'è già un legame
  if (dati.tipo === "avviso") {
    contenuto.notiziaId = prima.titolo ? prima.notiziaId : null;
    if (dati.ancheNotizia && !contenuto.notiziaId) {
      const gemella = await creaNotiziaGemella({ ...contenuto, inizio: dati.inizio }, utente, puoPubblicare, oggi);
      contenuto.notiziaId = gemella.id;
    }
  }

  await getDb().update(avvisi)
    .set({ ...contenuto, inizio: dati.inizio, fine: dati.fine, cestinatoIl: null, aggiornatoIl: new Date() })
    .where(eq(avvisi.id, id));
  return { avviso: await trovaAvviso(id), ripristinato: nelCestino };
}

/** Lo toglie: va nel cestino, dove resta 14 giorni. La notizia gemella resta. */
export async function cestinaAvviso(id) {
  const [tolto] = await getDb().update(avvisi)
    .set({ cestinatoIl: new Date(), aggiornatoIl: new Date() })
    .where(and(eq(avvisi.id, id), isNull(avvisi.cestinatoIl)))
    .returning({ id: avvisi.id });
  if (!tolto) throw new ErroreHttp(404, "Avviso non trovato.");
  return trovaAvviso(id);
}

/** Cancella per sempre, solo dal cestino. */
export async function eliminaAvviso(id) {
  const a = await trovaAvviso(id);
  if (a.stato !== "cestino") throw new ErroreHttp(409, "Si cancella per sempre solo un avviso nel cestino: prima toglilo.");
  await getDb().delete(avvisi).where(eq(avvisi.id, id));
  return a;
}
