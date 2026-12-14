/**
 * Chi fa parte delle squadre, e cosa la società sa di loro.
 *
 * Chi è un atleta, qui dentro: una persona con una richiesta di iscrizione
 * ACCOLTA. Non serve una tabella "membri" a parte, perché accogliere una
 * richiesta è esattamente il gesto che mette qualcuno in squadra, ed è già
 * registrato. Una seconda tabella con le stesse informazioni sarebbe la
 * solita doppia verità.
 *
 * Il ruolo "atleta" dell'account NON è il criterio: un allenatore che gioca
 * anche in prima squadra ha ruolo coach ed è comunque un atleta per la
 * segreteria, che deve vedere la sua quota e il suo certificato.
 */

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "../db/client.js";
import {
  utenti, squadre, richiesteIscrizione, schedeAtleta, pagamenti, media, iscrizioniStagione
} from "../db/schema.js";
import { urlFile, urlLettura } from "./file.js";
import { minorenne } from "./eta.js";
import { consensiInBreve } from "./consensi.js";
import { importiPossibili, ricevuteDi } from "./ricevute.js";
import { ruoliDi } from "./ruoli.js";
import { legamiPerSegreteria, conParentelaDaControllare } from "./legami.js";
import {
  quotePerUtenti, quotaDi, versamentiDi, storicoStagioni, stagioneCorrente
} from "./stagioni.js";
import { assegnaQuoteAutomatiche } from "./quote.js";
import { manutenzioneStagioni } from "./manutenzione-stagioni.js";

/*
 * La tabella media entra due volte nella stessa interrogazione — una per il
 * certificato medico, una per l'immagine del profilo — e Postgres ha
 * bisogno di due nomi diversi per distinguerle.
 */
const immagineProfilo = alias(media, "immagine_profilo");

/**
 * Cosa manca perché l'iscrizione si possa dire completa.
 *
 * Sta qui e non nella schermata dell'atleta perché la stessa frase la
 * legge la segreteria sulla scheda di quella persona: due conti separati
 * vorrebbero dire un atleta convinto di aver finito e una segreteria che
 * lo cerca al telefono per un campo che nessuno gli ha mai chiesto.
 *
 * "certificatoRichiesto" spento serve a chi sta in società senza giocare:
 * un allenatore compila la stessa scheda e versa la sua quota, ma un
 * certificato di idoneità agonistica per una persona che sta a bordo campo
 * non lo chiede nessuno. Acceso per difetto, perché il caso normale è
 * l'atleta e un difetto sbagliato qui vorrebbe dire certificati non più
 * chiesti a chi scende in campo.
 */
export function cosaManca(scheda, { certificatoRichiesto = true } = {}) {
  const mancanti = [];

  if (!scheda?.dataNascita) mancanti.push("la data di nascita");
  if (!scheda?.codiceFiscale) mancanti.push("il codice fiscale");
  if (!scheda?.telefono) mancanti.push("un numero di telefono");

  /*
   * Per i minori serve un adulto da chiamare.
   *
   * Non è burocrazia: se un ragazzo si fa male in allenamento, il numero
   * che serve è quello, e serve in quel momento. Nome e telefono insieme —
   * un nome senza numero non si chiama, un numero senza nome non si sa chi
   * risponde.
   */
  if (minorenne(scheda?.dataNascita)) {
    if (!scheda?.tutoreNome || !scheda?.tutoreTelefono) {
      mancanti.push("il contatto di un genitore");
    }
  }

  if (certificatoRichiesto) {
    if (!scheda?.certificatoScadenza) mancanti.push("la scadenza del certificato medico");
    if (!scheda?.certificatoMediaId) mancanti.push("la copia del certificato medico");
  }

  return mancanti;
}

/** Le colonne della scheda, uguali in elenco e in dettaglio. */
const COLONNE_SCHEDA = {
  schedaId: schedeAtleta.id,
  dataNascita: schedeAtleta.dataNascita,
  luogoNascita: schedeAtleta.luogoNascita,
  provinciaNascita: schedeAtleta.provinciaNascita,
  codiceFiscale: schedeAtleta.codiceFiscale,
  tagliaMaglietta: schedeAtleta.tagliaMaglietta,
  telefono: schedeAtleta.telefono,
  indirizzo: schedeAtleta.indirizzo,
  civico: schedeAtleta.civico,
  citta: schedeAtleta.citta,
  provincia: schedeAtleta.provincia,
  cap: schedeAtleta.cap,
  tutoreNome: schedeAtleta.tutoreNome,
  tutoreParentela: schedeAtleta.tutoreParentela,
  tutoreTelefono: schedeAtleta.tutoreTelefono,
  tutoreEmail: schedeAtleta.tutoreEmail,
  tutore2Nome: schedeAtleta.tutore2Nome,
  tutore2Parentela: schedeAtleta.tutore2Parentela,
  tutore2Telefono: schedeAtleta.tutore2Telefono,
  tutore2Email: schedeAtleta.tutore2Email,
  tipoCertificato: schedeAtleta.tipoCertificato,
  certificatoScadenza: schedeAtleta.certificatoScadenza,
  certificatoMediaId: schedeAtleta.certificatoMediaId,
  certificatoStato: schedeAtleta.certificatoStato,
  certificatoValidatoIl: schedeAtleta.certificatoValidatoIl,
  certificatoMotivo: schedeAtleta.certificatoMotivo,
  note: schedeAtleta.note
};

/* La quota non sta più qui: è della stagione (server/stagioni.js). Quota,
   versato e ritiro si leggono per la stagione in corso con quotePerUtenti,
   in due interrogazioni per tutto l'elenco. */

/**
 * L'elenco degli atleti visibili a chi chiede.
 *
 * `squadreAmmesse` null significa tutte (amministratori e segreteria); un
 * elenco limita alle squadre indicate (un allenatore vede i propri).
 */
export async function elencaAtleti({
  squadreAmmesse = null, squadraId = null, conQuote = true, stagione = null
} = {}) {
  const db = getDb();
  const corrente = await stagioneCorrente();

  /* Una stagione passata si legge da quello che è rimasto scritto allora:
     le squadre di quell'anno, non quelle di oggi. */
  if (stagione && stagione.id !== corrente.id) {
    return elencaAtletiDiStagione({ squadreAmmesse, squadraId, conQuote, stagione });
  }

  const condizioni = [eq(richiesteIscrizione.stato, "approvata")];

  if (Array.isArray(squadreAmmesse)) {
    // Nessuna squadra significa nessun atleta, non tutti
    if (squadreAmmesse.length === 0) return [];
    condizioni.push(inArray(richiesteIscrizione.squadraId, squadreAmmesse));
  }

  if (squadraId) condizioni.push(eq(richiesteIscrizione.squadraId, Number(squadraId)));

  const righe = await db
    .select({
      utenteId: utenti.id,
      email: utenti.email,
      nome: utenti.nome,
      cognome: utenti.cognome,
      ruolo: utenti.ruolo,
      stato: utenti.stato,
      ultimoAccesso: utenti.ultimoAccesso,
      squadraId: squadre.id,
      squadra: squadre.nome,
      sport: squadre.sport,
      squadraColore: squadre.colore,
      immagineChiave: immagineProfilo.chiave,
      immagineUrlWp: immagineProfilo.urlOriginaleWp,
      ...COLONNE_SCHEDA
    })
    .from(richiesteIscrizione)
    .innerJoin(utenti, eq(utenti.id, richiesteIscrizione.utenteId))
    .innerJoin(squadre, eq(squadre.id, richiesteIscrizione.squadraId))
    .leftJoin(immagineProfilo, eq(immagineProfilo.id, utenti.immagineId))
    // leftJoin: un atleta appena inserito non ha ancora una scheda, e deve
    // comparire lo stesso — anzi, è proprio quello da compilare.
    .leftJoin(schedeAtleta, eq(schedeAtleta.utenteId, utenti.id))
    .where(and(...condizioni))
    .orderBy(asc(utenti.cognome), asc(utenti.nome), asc(utenti.id));

  /* Una riga per squadra diventa un atleta con le sue squadre: chi gioca in
     due categorie non deve comparire due volte nell'elenco. */
  const perUtente = new Map();

  for (const r of righe) {
    let atleta = perUtente.get(r.utenteId);

    if (!atleta) {
      atleta = {
        utenteId: r.utenteId,
        email: r.email,
        nome: r.nome,
        cognome: r.cognome,
        nomeCompleto: [r.nome, r.cognome].filter(Boolean).join(" ") || r.email,
        ruolo: r.ruolo,
        stato: r.stato,
        ultimoAccesso: r.ultimoAccesso,
        immagineUrl: urlFile(r.immagineChiave, r.immagineUrlWp),
        squadre: [],
        haScheda: r.schedaId != null,
        dataNascita: r.dataNascita,
        telefono: r.telefono,
        tipoCertificato: r.tipoCertificato,
        certificatoScadenza: r.certificatoScadenza,
        certificatoCaricato: r.certificatoMediaId != null,
        certificatoStato: r.certificatoStato,

        /**
         * Quote e versamenti solo a chi li tiene.
         *
         * Un allenatore deve sapere se il suo giocatore può scendere in
         * campo — cioè se il certificato è valido — ma quanto ha pagato e
         * quanto deve ancora sono affari fra quella famiglia e la
         * segreteria. Il taglio è QUI e non nella schermata: nascondere una
         * colonna lasciando il dato nella risposta significa consegnarlo
         * lo stesso a chiunque apra gli strumenti del browser.
         */
        ...(conQuote ? { quotaStagionaleCentesimi: null, versatoCentesimi: 0 } : {})
      };
      perUtente.set(r.utenteId, atleta);
    }

    atleta.squadre.push({
      id: r.squadraId, nome: r.squadra, sport: r.sport, colore: r.squadraColore
    });
  }

  const atleti = [...perUtente.values()];

  /* Prima il passaggio di stagione e gli abbandoni, poi le quote: chi non
     ha rinnovato non deve ricevere una quota che non paga. Poi chi gioca e
     non ha ancora una quota prende quella automatica: prima iscrizione,
     rinnovo o famiglia. Non la sceglie più nessuno. */
  await manutenzioneStagioni();
  await assegnaQuoteAutomatiche(atleti.map((a) => a.utenteId));

  await aggiungiConti(atleti, { conQuote, stagione: corrente });
  return atleti;
}

/**
 * Gli atleti di una stagione passata: chi aveva un'iscrizione con almeno
 * una squadra. Le squadre sono quelle fotografate allora — la squadra può
 * non esistere più, o chiamarsi in un altro modo — mentre nome e
 * certificato sono quelli di oggi: sono della persona, non della stagione.
 */
async function elencaAtletiDiStagione({ squadreAmmesse, squadraId, conQuote, stagione }) {
  if (Array.isArray(squadreAmmesse) && squadreAmmesse.length === 0) return [];

  const righe = await getDb()
    .select({
      utenteId: utenti.id,
      email: utenti.email,
      nome: utenti.nome,
      cognome: utenti.cognome,
      ruolo: utenti.ruolo,
      stato: utenti.stato,
      ultimoAccesso: utenti.ultimoAccesso,
      squadreAllora: iscrizioniStagione.squadre,
      immagineChiave: immagineProfilo.chiave,
      immagineUrlWp: immagineProfilo.urlOriginaleWp,
      ...COLONNE_SCHEDA
    })
    .from(iscrizioniStagione)
    .innerJoin(utenti, eq(utenti.id, iscrizioniStagione.utenteId))
    .leftJoin(immagineProfilo, eq(immagineProfilo.id, utenti.immagineId))
    .leftJoin(schedeAtleta, eq(schedeAtleta.utenteId, utenti.id))
    .where(eq(iscrizioniStagione.stagioneId, stagione.id))
    .orderBy(asc(utenti.cognome), asc(utenti.nome), asc(utenti.id));

  const atleti = righe
    .map((r) => ({ ...r, squadreAllora: Array.isArray(r.squadreAllora) ? r.squadreAllora : [] }))
    .filter((r) => r.squadreAllora.length > 0)
    .filter((r) => !Array.isArray(squadreAmmesse) || r.squadreAllora.some((q) => squadreAmmesse.includes(q.id)))
    .filter((r) => !squadraId || r.squadreAllora.some((q) => q.id === Number(squadraId)))
    .map((r) => ({
      utenteId: r.utenteId,
      email: r.email,
      nome: r.nome,
      cognome: r.cognome,
      nomeCompleto: [r.nome, r.cognome].filter(Boolean).join(" ") || r.email,
      ruolo: r.ruolo,
      stato: r.stato,
      ultimoAccesso: r.ultimoAccesso,
      immagineUrl: urlFile(r.immagineChiave, r.immagineUrlWp),
      squadre: r.squadreAllora.map((q) => ({ id: q.id, nome: q.nome, sport: q.sport, colore: q.colore ?? null })),
      haScheda: r.schedaId != null,
      dataNascita: r.dataNascita,
      telefono: r.telefono,
      tipoCertificato: r.tipoCertificato,
      certificatoScadenza: r.certificatoScadenza,
      certificatoCaricato: r.certificatoMediaId != null,
      certificatoStato: r.certificatoStato
    }));

  await aggiungiConti(atleti, { conQuote, stagione });
  return atleti;
}

/** Ritiro per tutti, quota e versato solo a chi tiene i conti. */
async function aggiungiConti(atleti, { conQuote, stagione }) {
  /* La stagione di ciascuno. Il ritiro lo sanno tutti — anche un
     allenatore deve sapere che un ragazzo ha smesso — i soldi solo chi
     tiene i conti. */
  const conti = await quotePerUtenti(atleti.map((a) => a.utenteId), stagione);
  // Solo a chi tiene i conti, come i legami stessi
  const parentele = conQuote ? await conParentelaDaControllare(atleti.map((a) => a.utenteId)) : new Set();
  for (const a of atleti) {
    const q = conti.get(a.utenteId);
    a.ritirato = q?.stato === "ritirata";
    a.ritiratoIl = q?.ritiratoIl ?? null;
    a.abbandonato = q?.stato === "abbandonata";
    a.abbandonatoIl = q?.abbandonataIl ?? null;
    a.statoStagione = q?.stato ?? null;
    if (conQuote) {
      a.quotaStagionaleCentesimi = q?.quotaCentesimi ?? null;
      a.versatoCentesimi = q?.versatoCentesimi ?? 0;
      // Quanto è dovuto davvero: senza la seconda metà per chi ha smesso prima di gennaio
      a.dovutoCentesimi = q?.dovutoCentesimi ?? null;
      a.parentelaDaControllare = parentele.has(a.utenteId);
    }
  }
}

/** La scheda completa di una persona, versamenti inclusi. */
export async function trovaAtleta(utenteId, { squadreAmmesse = null, conQuote = true, stagione: chiesta = null } = {}) {
  const db = getDb();
  const id = Number(utenteId);

  const [anagrafica] = await db
    .select({
      utenteId: utenti.id,
      email: utenti.email,
      nome: utenti.nome,
      cognome: utenti.cognome,
      ruolo: utenti.ruolo,
      altriRuoli: utenti.altriRuoli,
      stato: utenti.stato,
      ultimoAccesso: utenti.ultimoAccesso,
      creatoIl: utenti.creatoIl,
      ...COLONNE_SCHEDA,
      certificatoChiave: media.chiave,
      certificatoUrlWp: media.urlOriginaleWp,
      certificatoMime: media.mime,
      immagineChiave: immagineProfilo.chiave,
      immagineUrlWp: immagineProfilo.urlOriginaleWp
    })
    .from(utenti)
    .leftJoin(schedeAtleta, eq(schedeAtleta.utenteId, utenti.id))
    .leftJoin(media, eq(media.id, schedeAtleta.certificatoMediaId))
    .leftJoin(immagineProfilo, eq(immagineProfilo.id, utenti.immagineId))
    .where(eq(utenti.id, id))
    .limit(1);

  if (!anagrafica) return null;

  const squadreSue = await db
    .select({
      id: squadre.id,
      nome: squadre.nome,
      sport: squadre.sport,
      colore: squadre.colore,
      dal: richiesteIscrizione.decisaIl
    })
    .from(richiesteIscrizione)
    .innerJoin(squadre, eq(squadre.id, richiesteIscrizione.squadraId))
    .where(and(
      eq(richiesteIscrizione.utenteId, id),
      eq(richiesteIscrizione.stato, "approvata")
    ));

  /**
   * Un allenatore apre solo le schede dei propri atleti.
   *
   * Il controllo sta qui e non sul front-end, perché l'indirizzo della
   * scheda si può scrivere a mano: senza, basterebbe cambiare il numero
   * nella barra per leggere il certificato medico di chiunque.
   */
  if (Array.isArray(squadreAmmesse)) {
    const suo = squadreSue.some((s) => squadreAmmesse.includes(s.id));
    if (!suo) return null;
  }

  /* La stagione in corso: quota, conto in due metà, ritiro. Il ritiro lo
     vede anche un allenatore; soldi e versamenti solo chi tiene i conti —
     vedi la nota in elencaAtleti: senza "quote.gestisci" non partono
     proprio, non vengono nascosti a schermo. */
  const stagione = await quotaDi(id, chiesta);

  const versamenti = conQuote ? await versamentiDi(id, stagione.stagione.id) : [];

  // Come i versamenti: si chiedono solo a chi li può vedere.
  const legami = conQuote ? await legamiPerSegreteria(id) : [];

  // Le stagioni passate: squadre e ritiro per tutti, i conti solo a chi li tiene
  const storico = await storicoStagioni(id, { conQuote });

  /* La data di iscrizione è quella del PRIMO versamento di sempre: iscritti
     alla società lo si è da quando si è pagato, in qualunque stagione. */
  const [primo] = conQuote ? await db
    .select({ pagatoIl: sql`min(${pagamenti.pagatoIl})` })
    .from(pagamenti)
    .where(eq(pagamenti.utenteId, id)) : [];
  const iscrittoDal = primo?.pagatoIl ?? null;

  const ruoli = ruoliDi(anagrafica);
  const certificatoRichiesto = ruoli.includes("atleta") || squadreSue.length > 0;

  // Se si possono pubblicare le sue foto: lo deve sapere anche chi lo allena
  const privacy = await consensiInBreve(id);
  const nomeCompleto = [anagrafica.nome, anagrafica.cognome].filter(Boolean).join(" ") || anagrafica.email;
  // Con quello che serve per controllarle dalla scheda, come dalla pagina Ricevute
  const ricevute = conQuote ? (await ricevuteDi(id, stagione.stagione.id)).map((r) => ({
    ...r, utenteId: id, nomeCompleto, dovutoCentesimi: stagione.dovutoCentesimi, importi: importiPossibili(stagione.conto)
  })) : [];

  return {
    utenteId: anagrafica.utenteId,
    email: anagrafica.email,
    nome: anagrafica.nome,
    cognome: anagrafica.cognome,
    nomeCompleto,
    ruolo: anagrafica.ruolo,
    ruoli,
    privacy,
    stato: anagrafica.stato,
    ultimoAccesso: anagrafica.ultimoAccesso,
    creatoIl: anagrafica.creatoIl,
    immagineUrl: urlFile(anagrafica.immagineChiave, anagrafica.immagineUrlWp),

    haScheda: anagrafica.schedaId != null,

    /* Cosa manca, calcolato una volta sola dal server: la segreteria lo
       vede sulla scheda, l'atleta nella sua area, ed è lo stesso elenco. A chi
       non gioca — allenatori e soci — il certificato non si chiede. */
    certificatoRichiesto,
    manca: cosaManca(anagrafica, { certificatoRichiesto }),
    minorenne: minorenne(anagrafica.dataNascita),

    dataNascita: anagrafica.dataNascita,
    luogoNascita: anagrafica.luogoNascita,
    provinciaNascita: anagrafica.provinciaNascita,
    codiceFiscale: anagrafica.codiceFiscale,
    tagliaMaglietta: anagrafica.tagliaMaglietta,
    telefono: anagrafica.telefono,
    indirizzo: anagrafica.indirizzo,
    civico: anagrafica.civico,
    citta: anagrafica.citta,
    provincia: anagrafica.provincia,
    cap: anagrafica.cap,
    tutoreNome: anagrafica.tutoreNome,
    tutoreParentela: anagrafica.tutoreParentela,
    tutoreTelefono: anagrafica.tutoreTelefono,
    tutoreEmail: anagrafica.tutoreEmail,
    tutore2Nome: anagrafica.tutore2Nome,
    tutore2Parentela: anagrafica.tutore2Parentela,
    tutore2Telefono: anagrafica.tutore2Telefono,
    tutore2Email: anagrafica.tutore2Email,
    note: anagrafica.note,

    tipoCertificato: anagrafica.tipoCertificato,
    certificatoScadenza: anagrafica.certificatoScadenza,
    certificatoStato: anagrafica.certificatoStato,
    certificatoValidatoIl: anagrafica.certificatoValidatoIl,
    certificatoMotivo: anagrafica.certificatoMotivo,
    certificatoMediaId: anagrafica.certificatoMediaId ?? null,
    certificatoUrl: anagrafica.certificatoMediaId
      ? urlLettura({ id: anagrafica.certificatoMediaId, chiave: anagrafica.certificatoChiave, urlWp: anagrafica.certificatoUrlWp })
      : null,
    certificatoMime: anagrafica.certificatoMime ?? null,

    // La stagione in corso e il ritiro, per tutti quelli che aprono la scheda
    stagione: stagione.stagione,
    ritirato: stagione.stato === "ritirata",
    ritiratoIl: stagione.ritiratoIl,
    abbandonato: stagione.stato === "abbandonata",
    abbandonatoIl: stagione.abbandonataIl,
    abbandonoAutomatico: stagione.abbandonoAutomatico,
    statoStagione: stagione.stato ?? null,
    storico,

    ...(conQuote ? {
      quotaStagionaleCentesimi: stagione.quotaCentesimi,
      tipoQuotaId: stagione.tipoQuotaId,
      tipoQuota: stagione.tipoQuota,
      versatoCentesimi: stagione.versatoCentesimi,
      // Le due metà della quota e quanto resta da versare, già calcolati
      conto: stagione.conto,
      motivoRitiro: stagione.motivoRitiro,
      pagamenti: versamenti,
      ricevute,
      iscrittoDal,

      /* I fratelli dichiarati stanno con le quote e non con l'anagrafica,
         perché servono a una cosa sola: decidere se applicare la tariffa
         agevolata. All'allenatore non arrivano, come non gli arrivano i
         conti — e per la stessa ragione. */
      legami
    } : {}),

    squadre: squadreSue
  };
}

/**
 * Scrive la scheda, creandola se non c'era.
 *
 * Una sola istruzione con "on conflict do update" invece di leggere e poi
 * decidere: fra la lettura e la scrittura, due persone che salvano la stessa
 * scheda nello stesso momento creerebbero due righe, e l'indice unico
 * farebbe fallire la seconda con un errore che nessuno saprebbe spiegare.
 */
/* I campi che, cambiando, rimettono in discussione il certificato. */
const CAMPI_CERTIFICATO = ["tipoCertificato", "certificatoScadenza", "certificatoMediaId"];

export async function salvaScheda(utenteId, campi, autoreId) {
  const db = getDb();
  const adesso = new Date();

  /*
   * Toccare il certificato lo riporta "da validare".
   *
   * Senza, basterebbe far approvare un foglio buono e poi sostituirlo con
   * un altro: il sito continuerebbe a dire "valido" mostrando un file che
   * nessuno ha guardato. Chi ha il permesso di validare lo fa dal proprio
   * comando apposta, non salvando la scheda.
   */
  const tocca = CAMPI_CERTIFICATO.some((c) => campi[c] !== undefined);

  const daScrivere = tocca
    ? {
      ...campi,
      certificatoStato: "da_validare",
      certificatoValidatoDa: null,
      certificatoValidatoIl: null,
      certificatoMotivo: null
    }
    : campi;

  const [salvata] = await db
    .insert(schedeAtleta)
    .values({ utenteId: Number(utenteId), ...daScrivere, aggiornataDa: autoreId, aggiornataIl: adesso })
    .onConflictDoUpdate({
      target: schedeAtleta.utenteId,
      set: { ...daScrivere, aggiornataDa: autoreId, aggiornataIl: adesso }
    })
    .returning({ id: schedeAtleta.id });

  return salvata;
}

/**
 * Approva o respinge il certificato di un atleta.
 *
 * Lo fa chi ha "certificato.controlla": segreteria e amministratori. Un
 * rifiuto senza motivo obbligherebbe la famiglia a telefonare per sapere
 * cosa c'era di sbagliato, quindi il motivo è obbligatorio.
 */
export async function validaCertificato(utenteId, { approva, motivo }, autoreId) {
  const [salvata] = await getDb()
    .update(schedeAtleta)
    .set({
      certificatoStato: approva ? "valido" : "rifiutato",
      certificatoValidatoDa: autoreId,
      certificatoValidatoIl: new Date(),
      certificatoMotivo: approva ? null : (motivo ?? null)
    })
    .where(eq(schedeAtleta.utenteId, Number(utenteId)))
    .returning({ id: schedeAtleta.id, stato: schedeAtleta.certificatoStato });

  return salvata ?? null;
}
