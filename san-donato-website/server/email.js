/**
 * Le email che il sito manda da solo, attraverso Resend.
 *
 * Il piano gratuito ne ammette 100 al giorno e 3.000 al mese. Il sito le
 * conta e si ferma PRIMA: la società ha chiesto di restare nel piano
 * gratuito, e un rifiuto del fornitore arriverebbe a cose fatte, con chi
 * aspetta l'email che non sa di doverla aspettare invano.
 *
 * Variabili d'ambiente:
 *   RESEND_API_KEY   la chiave, con il solo permesso di spedire
 *   EMAIL_MITTENTE   "Polisportiva San Donato <noreply@…>": il dominio va
 *                    verificato nel pannello di Resend
 *   URL_SITO         l'indirizzo del sito, per i link dentro alle email
 */

import { and, eq, gte, lt, ne, sql } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { emailInviate } from "../db/schema.js";
import { ErroreHttp } from "./risposte.js";

const ORA = 60 * 60 * 1000;
const GIORNO = 24 * ORA;

/**
 * I limiti del piano gratuito.
 *
 * Il giorno sono le ultime 24 ore e non "da mezzanotte": Resend in un posto
 * scrive l'una e in un posto l'altra, e contando così si resta dentro con
 * tutte e due. Il mese sono 31 giorni per la stessa ragione.
 */
export const LIMITE_GIORNO = 100;
export const LIMITE_MESE = 3000;

// Quanto si conserva il conteggio: oltre il mese serve solo a guardare indietro
const GIORNI_CONSERVAZIONE = 90;
const ATTESA_MS = 8000;

// Un numero qualunque, purché sia sempre lo stesso: vedi prenotaInvio
const LUCCHETTO_EMAIL = 820126;

/**
 * L'indirizzo del sito da scrivere nelle email.
 *
 * Dalla configurazione e MAI dall'intestazione Host della richiesta: quella
 * la scrive chi chiama, e chiedendo il recupero di un'altra persona con un
 * Host falso le si farebbe arrivare un link vero verso un sito altrui.
 */
export function indirizzoSito() {
  const scritto = process.env.URL_SITO
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
    || "";
  return scritto.replace(/\/+$/, "");
}

export function emailConfigurate() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_MITTENTE && indirizzoSito());
}

/** Se si può ancora spedire, dati i conteggi. Pura, per poterla provare. */
export function restaSpazio({ giorno, mese }) {
  return giorno < LIMITE_GIORNO && mese < LIMITE_MESE;
}

/* Quelle finite in errore non contano: il fornitore non le ha spedite. Quelle
   "in invio" sì, o due richieste insieme passerebbero tutte e due. */
async function conta(db, adesso = Date.now()) {
  const [riga] = await db
    .select({
      giorno: sql`(count(*) filter (where ${gte(emailInviate.quando, new Date(adesso - GIORNO))}))::int`,
      mese: sql`count(*)::int`
    })
    .from(emailInviate)
    .where(and(
      ne(emailInviate.esito, "errore"),
      gte(emailInviate.quando, new Date(adesso - 31 * GIORNO))
    ));
  return riga;
}

const TROPPE = "Per oggi il sito non può mandare altre email. Riprova domani, oppure scrivi alla segreteria.";
const SPENTE = "Il sito non può ancora mandare email. Scrivi alla segreteria: ti dà una password provvisoria.";

/**
 * Se si può spedire, altrimenti un errore che dice perché.
 *
 * Da chiamare PRIMA di guardare chi è il destinatario: la risposta dev'essere
 * la stessa per un indirizzo registrato e per uno inventato.
 */
export async function controllaPossibile() {
  if (!emailConfigurate()) throw new ErroreHttp(503, SPENTE);
  if (!restaSpazio(await conta(getDb()))) throw new ErroreHttp(503, TROPPE);
}

/**
 * Occupa un posto nel conteggio, o rifiuta se sono finiti.
 *
 * Contare e scrivere devono essere un gesto solo: con cento richieste insieme,
 * tutte leggerebbero "99" e tutte spedirebbero. Il lucchetto le mette in fila
 * e si scioglie da solo alla fine della transazione.
 */
async function prenotaInvio(tipo, utenteId) {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${LUCCHETTO_EMAIL})`);
    if (!restaSpazio(await conta(tx))) throw new ErroreHttp(503, TROPPE);
    const [riga] = await tx.insert(emailInviate).values({ tipo, utenteId }).returning({ id: emailInviate.id });
    return riga.id;
  });
}

/**
 * Manda un'email. Restituisce true se è partita.
 *
 * Non lancia se il fornitore rifiuta: l'errore si annota, e lo si legge in
 * Spese sito. Chi chiama decide cosa dire, e per il recupero della password
 * la risposta non può dipendere da com'è andata.
 */
export async function inviaEmail({ tipo, utenteId = null, a, oggetto, testo, html }) {
  const id = await prenotaInvio(tipo, utenteId);

  let errore = null;
  try {
    const risposta = await fetch(`${process.env.RESEND_INDIRIZZO || "https://api.resend.com"}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "User-Agent": "sito-psd"
      },
      body: JSON.stringify({ from: process.env.EMAIL_MITTENTE, to: [a], subject: oggetto, text: testo, html }),
      signal: AbortSignal.timeout(ATTESA_MS)
    });
    if (!risposta.ok) {
      const corpo = await risposta.json().catch(() => ({}));
      // Il nome dell'errore e non il messaggio: quello può contenere l'indirizzo
      errore = `${risposta.status} ${corpo.name ?? ""}`.trim();
    }
  } catch (e) {
    errore = e.name === "TimeoutError" ? "nessuna risposta in tempo" : "servizio non raggiungibile";
  }

  if (errore) console.error("Email non inviata:", errore);

  /* A questo punto l'email è partita o no, e scriverlo non può cambiarlo: se
     il database non risponde la riga resta "in invio", che conta come spedita. */
  try {
    await getDb().update(emailInviate)
      .set({ esito: errore ? "errore" : "inviata", errore })
      .where(eq(emailInviate.id, id));
  } catch (e) {
    console.error("Esito dell'email non scritto:", e.message);
  }
  return !errore;
}

/** Quante email di un tipo ha ricevuto una persona nell'ultima ora. */
export async function inviateDiRecente(tipo, utenteId) {
  const [{ quante }] = await getDb()
    .select({ quante: sql`count(*)::int` })
    .from(emailInviate)
    .where(and(
      eq(emailInviate.tipo, tipo),
      eq(emailInviate.utenteId, utenteId),
      gte(emailInviate.quando, new Date(Date.now() - ORA))
    ));
  return quante;
}

/** I numeri per la scheda Spese sito. null se manca ancora la tabella. */
export async function consumoEmail() {
  const db = getDb();
  try {
    const { giorno, mese } = await conta(db);
    const [errori] = await db
      .select({
        quanti: sql`count(*)::int`,
        ultimo: sql`(array_agg(${emailInviate.errore} order by ${emailInviate.quando} desc))[1]`
      })
      .from(emailInviate)
      .where(and(eq(emailInviate.esito, "errore"), gte(emailInviate.quando, new Date(Date.now() - 7 * GIORNO))));

    return {
      giorno, limiteGiorno: LIMITE_GIORNO,
      mese, limiteMese: LIMITE_MESE,
      bloccate: !restaSpazio({ giorno, mese }),
      errori: errori.quanti,
      ultimoErrore: errori.ultimo ?? null
    };
  } catch (e) {
    // 42P01: la migrazione non è ancora applicata. Le altre spese si vedono lo stesso
    if ((e.code ?? e.cause?.code) === "42P01") return null;
    throw e;
  }
}

export async function pulisciEmailVecchie() {
  await getDb().delete(emailInviate)
    .where(lt(emailInviate.quando, new Date(Date.now() - GIORNI_CONSERVAZIONE * GIORNO)));
}
