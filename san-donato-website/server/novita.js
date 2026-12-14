/**
 * Le novità: cosa aspetta questa persona, adesso, in poche righe.
 *
 * Le pagine aperte lo chiedono da sole ogni pochi secondi (NovitaProvider):
 * così una richiesta d'iscrizione compare in segreteria senza che nessuno
 * aggiorni la pagina, e chi aspetta una squadra vede quando gliela danno.
 *
 * Perché domande ripetute e non un collegamento sempre aperto: il sito gira
 * su funzioni che durano una richiesta, e tenerne una in ascolto per ogni
 * persona collegata costerebbe. Una domanda così piccola no.
 *
 * Ogni voce ha una CHIAVE che non cambia e il momento in cui è arrivata: chi
 * riceve l'elenco riconosce così le nuove (src/utils/novita.js). La chiave del
 * certificato contiene il file, perché uno ricaricato dopo un rifiuto è una
 * novità; quella della squadra contiene la squadra.
 */

import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "../db/client.js";
import {
  legamiFamiliari, media, registroAttivita, richiesteIscrizione, schedeAtleta, squadre, utenti
} from "../db/schema.js";
import { puo, sportGestibili } from "./autorizzazioni.js";
import { ricevuteDaControllare, ricevuteDecise } from "./ricevute.js";

/* Bastano le ultime arrivate: di tutte interessa quante sono, e lo dice il
   conteggio. Poche, perché questa risposta viaggia di continuo. */
const QUANTE = 10;

/* Il totale delle righe trovate, anche se se ne leggono solo alcune */
const totale = sql`count(*) over()::int`;

const nomeDi = (r) => [r.nome, r.cognome].filter(Boolean).join(" ") || r.email;
const persona = { nome: utenti.nome, cognome: utenti.cognome, email: utenti.email };

/** Chi si è registrato e aspetta una squadra, fra gli sport che questa persona decide. */
async function richieste(utente) {
  const sportSuoi = await sportGestibili(utente);
  if (Array.isArray(sportSuoi) && sportSuoi.length === 0) return { quante: 0, voci: [] };

  const righe = await getDb()
    .select({ id: richiesteIscrizione.id, sport: richiesteIscrizione.sport, quando: richiesteIscrizione.richiestaIl, ...persona, totale })
    .from(richiesteIscrizione)
    .innerJoin(utenti, eq(utenti.id, richiesteIscrizione.utenteId))
    .where(and(
      eq(richiesteIscrizione.stato, "in_attesa"),
      Array.isArray(sportSuoi) ? inArray(richiesteIscrizione.sport, sportSuoi) : undefined
    ))
    .orderBy(desc(richiesteIscrizione.richiestaIl), desc(richiesteIscrizione.id))
    .limit(QUANTE);

  return {
    quante: righe[0]?.totale ?? 0,
    voci: righe.map((r) => ({
      chiave: `richiesta:${r.id}`, tipo: "richiesta", quando: r.quando, id: r.id, nome: nomeDi(r), dettaglio: r.sport
    }))
  };
}

/** I certificati caricati e non ancora controllati. */
async function certificati() {
  const righe = await getDb()
    .select({ id: utenti.id, file: media.id, quando: media.creatoIl, ...persona, totale })
    .from(schedeAtleta)
    .innerJoin(utenti, eq(utenti.id, schedeAtleta.utenteId))
    .innerJoin(media, eq(media.id, schedeAtleta.certificatoMediaId))
    .where(and(
      eq(schedeAtleta.certificatoStato, "da_validare"),
      // Solo chi è in squadra: lo stesso conto della home e dell'elenco Atleti
      sql`exists (
        select 1 from ${richiesteIscrizione}
        where ${richiesteIscrizione.utenteId} = ${utenti.id} and ${richiesteIscrizione.stato} = 'approvata'
      )`
    ))
    .orderBy(desc(media.creatoIl))
    .limit(QUANTE);

  return {
    quante: righe[0]?.totale ?? 0,
    voci: righe.map((r) => ({
      chiave: `certificato:${r.file}`, tipo: "certificato", quando: r.quando, id: r.id, nome: nomeDi(r)
    }))
  };
}

/** Le parentele dichiarate che aspettano un sì o un no. */
async function fratelli() {
  const righe = await getDb()
    .select({ id: legamiFamiliari.id, utenteId: utenti.id, quando: legamiFamiliari.creatoIl, ...persona, totale })
    .from(legamiFamiliari)
    .innerJoin(utenti, eq(utenti.id, legamiFamiliari.utenteId))
    .where(eq(legamiFamiliari.stato, "in_attesa"))
    .orderBy(desc(legamiFamiliari.creatoIl))
    .limit(QUANTE);

  return {
    quante: righe[0]?.totale ?? 0,
    voci: righe.map((r) => ({
      chiave: `fratello:${r.id}`, tipo: "fratello", quando: r.quando, id: r.utenteId, nome: nomeDi(r)
    }))
  };
}

/** Le ricevute dei pagamenti che aspettano un controllo. */
async function ricevute() {
  const righe = await ricevuteDaControllare(QUANTE);
  return {
    quante: righe[0]?.totale ?? 0,
    voci: righe.map((r) => ({
      chiave: `ricevuta:${r.id}`, tipo: "ricevuta", quando: r.quando, id: r.utenteId, nome: nomeDi(r)
    }))
  };
}

/** Le proprie ricevute, quando qualcuno le ha controllate. */
async function ricevuteMie(utente) {
  return (await ricevuteDecise(utente.id)).map((r) => ({
    chiave: `ricevuta:${r.id}:${r.stato}`, tipo: `ricevuta_${r.stato}`, quando: r.quando
  }));
}

/** Quello che riguarda chi è iscritto: la squadra, il certificato, i pagamenti. */
async function perAtleta(utente) {
  const db = getDb();
  const [richiesteSue, [scheda], pagate] = await Promise.all([
    db.select({
      id: richiesteIscrizione.id, stato: richiesteIscrizione.stato, quando: richiesteIscrizione.decisaIl,
      squadraId: squadre.id, squadra: squadre.nome
    })
      .from(richiesteIscrizione)
      .leftJoin(squadre, eq(squadre.id, richiesteIscrizione.squadraId))
      .where(eq(richiesteIscrizione.utenteId, utente.id)),
    db.select({
      stato: schedeAtleta.certificatoStato, file: schedeAtleta.certificatoMediaId,
      quando: schedeAtleta.certificatoValidatoIl
    })
      .from(schedeAtleta)
      .where(eq(schedeAtleta.utenteId, utente.id))
      .limit(1),
    ricevuteMie(utente)
  ]);

  const voci = richiesteSue
    .filter((r) => r.stato !== "in_attesa")
    .map((r) => (r.stato === "approvata"
      ? { chiave: `squadra:${r.squadraId}`, tipo: "squadra", quando: r.quando, nome: r.squadra }
      : { chiave: `respinta:${r.id}`, tipo: "respinta", quando: r.quando }));

  if (scheda?.file && ["valido", "rifiutato"].includes(scheda.stato)) {
    voci.push({
      chiave: `certificato:${scheda.file}:${scheda.stato}`, tipo: `certificato_${scheda.stato}`, quando: scheda.quando
    });
  }
  return { conti: {}, voci: [...voci, ...pagate] };
}

/**
 * Un numero che cambia quando qualcuno cambia qualcosa.
 *
 * Ogni modifica lascia una riga nel registro, e un file caricato una in media:
 * l'ultima di ciascuno basta a dire "da prima è successo qualcosa", con una
 * lettura sola e piccola. Le pagine aperte, quando cambia, rileggono i loro
 * dati (NovitaProvider).
 *
 * A chi è iscritto e basta contano solo le partite, le squadre e quello che
 * riguarda lui: la sua pagina non deve rileggersi a ogni bozza salvata dalla
 * redazione.
 */
async function segno(utente) {
  const ultima = { id: sql`max(${registroAttivita.id})::int` };
  if (["atleta", "socio"].includes(utente.ruolo)) {
    const [r] = await getDb().select(ultima).from(registroAttivita).where(or(
      inArray(registroAttivita.oggettoTipo, ["evento", "squadra"]),
      and(
        inArray(registroAttivita.oggettoTipo, ["atleta", "utente"]),
        eq(registroAttivita.oggettoId, utente.id)
      )
    ));
    return String(r.id ?? 0);
  }
  const [[r], [m]] = await Promise.all([
    getDb().select(ultima).from(registroAttivita),
    getDb().select({ id: sql`max(${media.id})::int` }).from(media)
  ]);
  return `${r.id ?? 0}.${m.id ?? 0}`;
}

/**
 * @returns {{ ruoli, stato, segno, conti, voci }}
 *   ruoli e stato dell'account: se qualcuno li cambia, la pagina aperta se ne
 *   accorge e porta la persona al posto giusto;
 *   segno: cambia quando sul sito è cambiato qualcosa;
 *   conti, per i numerini del menu: { richieste, certificati, fratelli, ricevute }.
 */
export async function componiNovita(utente) {
  const account = { ruoli: utente.ruoli, stato: utente.stato };
  if (utente.ruolo === "atleta") {
    const [suo, s] = await Promise.all([perAtleta(utente), segno(utente)]);
    return { ...account, segno: s, ...suo };
  }

  const pezzi = {};
  if (puo(utente, "iscrizioni.decidi_tutte") || puo(utente, "iscrizioni.decidi_proprie")) {
    pezzi.richieste = richieste(utente);
  }
  if (puo(utente, "certificato.controlla")) pezzi.certificati = certificati();
  if (puo(utente, "quote.gestisci")) {
    pezzi.fratelli = fratelli();
    pezzi.ricevute = ricevute();
  }

  const nomi = Object.keys(pezzi);
  const [s, mie, ...letti] = await Promise.all([
    segno(utente),
    // Anche chi allena e chi è socio aspetta che gli confermino la quota
    puo(utente, "iscrizione.propria") ? ricevuteMie(utente) : [],
    ...Object.values(pezzi)
  ]);

  return {
    ...account,
    segno: s,
    conti: Object.fromEntries(nomi.map((n, i) => [n, letti[i].quante])),
    voci: [...letti.flatMap((l) => l.voci), ...mie]
  };
}
