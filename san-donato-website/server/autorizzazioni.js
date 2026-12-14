/**
 * Permessi, elencati per capacità e non sparsi in mezzo agli endpoint.
 *
 * Con i ruoli scritti dentro ai controlli ("se è admin oppure editor…"),
 * aggiungere un ruolo significa rileggere tutto il codice. Qui si aggiunge
 * una riga a questa tabella.
 */

import { and, eq } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { associazioniSquadra, squadre } from "../db/schema.js";
import { ruoliDi, statoPer } from "./ruoli.js";

const CAPACITA = {
  admin: [
    "notizie.leggi_bozze",
    "notizie.scrivi",
    "notizie.pubblica",
    "notizie.cestina",
    "media.carica",
    // I pop up della home (8 ottobre 2026): li fa chi scrive le notizie
    "avvisi.gestisci",
    /* Il cestino degli avvisi, dove un pop up finito resta 14 giorni:
       lo vede, lo svuota e ne rimette uno solo l'amministratore. */
    "avvisi.cestino",
    "eventi.gestisci_tutte",
    "squadre.gestisci",
    "utenti.gestisci",
    "utenti.crea",
    "iscritti.leggi",
    "iscrizioni.decidi_tutte",
    "atleti.leggi",
    "quote.gestisci",

    /* Decidere le tariffe è un'altra cosa dall'applicarle: quanto si paga
       è una delibera del consiglio, dire chi paga quanto è amministrazione
       quotidiana. La segreteria fa la seconda, non la prima. */
    "quote.tariffe",

    "certificato.controlla",
    // Il registro dice chi ha fatto cosa su tutto il sito: è uno strumento
    // di controllo, e chi controlla è chi amministra.
    "registro.leggi",

    /* Le fonti dei calendari ufficiali e il collegamento dei gironi alle
       squadre: decidono cosa entra nel calendario di tutte le squadre, e
       la società ha voluto che fosse una cosa dell'amministratore. */
    "calendari.gestisci",

    /* I documenti pubblicati sul sito (privacy, statuto, rendiconti…):
       sono atti ufficiali della società, e li cambia chi amministra. */
    "documenti.gestisci",

    /* I servizi esterni, i loro account e quanto costano (Spese sito, 29
       settembre 2026): è l'inventario di chi tiene in piedi il sito. */
    "spese.gestisci",

    /* Cancellare per sempre una notizia dal cestino prima dei 30 giorni:
       un gesto che non si annulla, e lo fa solo l'amministratore (28
       settembre 2026; la segreteria non ha la sezione Notizie). */
    "notizie.elimina"
  ],

  /**
   * Segreteria: vede tutti gli iscritti e i loro dati, e decide sulle
   * richieste di iscrizione.
   *
   * Non gestisce notizie né eventi: è un ruolo amministrativo, non
   * redazionale. E non ha "utenti.gestisci", che comprende il cambio di
   * ruolo altrui: promuovere qualcuno ad amministratore resta una cosa che
   * fa un amministratore.
   */
  segreteria: [
    "iscritti.leggi",
    "iscrizioni.decidi_tutte",

    /* Creare un account e consegnarne le credenziali, solo per chi si iscrive:
       atleti, allenatori e soci (14 dicembre 2026). I ruoli di chi c'è già
       restano cosa dell'amministratore. */
    "utenti.crea",
    "media.carica",
    // Il mestiere della segreteria: sapere di ogni atleta se ha pagato,
    // quanto, e se il certificato medico è valido. Su tutte le squadre,
    // perché è l'unica a vedere la società per intero.
    "atleti.leggi",
    "quote.gestisci",

    /* Guarda il certificato caricato e lo accetta o lo respinge. Non lo
       carica al posto dell'atleta: fino al 14 dicembre 2026 poteva, per chi
       lo portava su carta, poi la società ha deciso che lo carica lui. */
    "certificato.controlla"
  ],
  editor: [
    "notizie.leggi_bozze",
    "notizie.scrivi",
    "notizie.pubblica",
    "notizie.cestina",
    "media.carica",
    "avvisi.gestisci",
    // Solo per le squadre a cui è associato: la capacità apre la porta,
    // poi puoGestireSquadra() decide quale stanza.
    "eventi.gestisci_proprie"
  ],
  coach: [
    "media.carica",
    "eventi.gestisci_proprie",
    // Solo per le proprie squadre: chi allena una squadra sa chi ne fa
    // parte, ed è la persona giusta per dire di sì a chi chiede di entrarci.
    "iscrizioni.decidi_proprie",
    // Legge la scheda dei propri atleti ma non la scrive: quote e certificati
    // li registra la segreteria. All'allenatore serve saperlo, non deciderlo.
    "atleti.leggi",

    /**
     * Anche l'allenatore è iscritto alla società e versa la sua quota.
     *
     * La capacità serve al pannello per mostrargli la sezione
     * "Iscrizione", che sotto i prefissi dello staff non compare a
     * nessun altro. Non protegge niente sul server: /api/iscrizione
     * tocca solo la riga di chi chiede, e resta aperta a chiunque abbia
     * una sessione — un amministratore che gioca in prima squadra deve
     * poter compilare la sua.
     */
    "iscrizione.propria"
  ],
  /**
   * Un atleta non amministra niente. L'unica cosa che può fare è caricare i
   * propri documenti — il certificato medico — dalla pagina dell'iscrizione.
   *
   * "media.carica" è più larga di così: apre il caricamento di qualunque
   * file. Il rischio però è contenuto, perché il permesso di scrittura che
   * l'archivio rilascia vale per un file solo, di un tipo ammesso e sotto i
   * 25 MB, e ogni riga porta scritto chi l'ha caricata. Il guadagno è che il
   * certificato lo consegna direttamente chi ce l'ha in mano, invece di
   * passare dalla segreteria che lo riceve via email.
   */
  atleta: [
    "media.carica",

    /* Ce l'ha anche lui, e per la stessa ragione dell'allenatore: la sua
       area non consulta le capacità — le sezioni sono fisse — ma lasciarla
       fuori vorrebbe dire scrivere qui che un atleta non ha un'iscrizione
       da compilare, che è il contrario del vero. */
    "iscrizione.propria"
    // La libreria dei file non la vede: quella sfoglia il materiale di
    // tutti, e si apre a chi scrive le notizie. Un atleta carica il
    // proprio certificato e basta.
  ],

  /**
   * Un socio che non gioca: dirigente, accompagnatore, sostenitore.
   *
   * È iscritto alla società come gli altri e versa la sua quota: compila i
   * suoi dati e carica la ricevuta. Niente squadra, certificato o calendario.
   */
  socio: ["media.carica", "iscrizione.propria"]
};

/** I ruoli di un account creato da chi non è amministratore. */
export const RUOLI_ISCRITTI = ["atleta", "coach", "socio"];

/**
 * Se è un amministratore.
 *
 * Il ruolo e non una capacità, perché qui la domanda è proprio quella:
 * ci sono cose — il mucchio di file ereditati dal vecchio sito — che si
 * mostrano a chi tiene in ordine la casa e a nessun altro. Inventare una
 * capacità "vedi le cartelle riservate" per un caso solo vorrebbe dire
 * una riga in più da tenere allineata a ogni ruolo nuovo.
 */
export function eAmministratore(utente) {
  return utente?.ruolo === "admin";
}

export function puo(utente, capacita) {
  if (!utente?.ruolo) return false;
  return (CAPACITA[utente.ruolo] ?? []).includes(capacita);
}

/** Tutte le capacità di un ruolo: il front-end le usa per mostrare o meno i pulsanti. */
export function capacitaDi(ruolo) {
  return CAPACITA[ruolo] ?? [];
}

/**
 * Tutte le viste di un account: { coach: { capacita, stato }, atleta: {…} }.
 *
 * Il front-end le riceve insieme, così passare da una all'altra non costa una
 * richiesta e due schede del browser possono stare su due viste diverse.
 */
export function visteDi(account) {
  const stato = account.statoAccount ?? account.stato;
  return Object.fromEntries(ruoliDi(account).map((r) => [
    r, { capacita: capacitaDi(r), stato: statoPer(r, stato) }
  ]));
}

/**
 * Può gestire gli eventi di QUESTA squadra?
 *
 * Serve una domanda al database perché il permesso non dipende solo dal
 * ruolo: un coach comanda sulle proprie squadre e su nessun'altra. Con il
 * solo controllo di capacità, un allenatore potrebbe modificare gli eventi
 * di tutte e venti.
 */
export async function puoGestireSquadra(utente, squadraId) {
  if (!utente) return false;
  if (puo(utente, "eventi.gestisci_tutte")) return true;
  if (!puo(utente, "eventi.gestisci_proprie")) return false;

  const righe = await getDb()
    .select({ id: associazioniSquadra.id })
    .from(associazioniSquadra)
    .where(and(
      eq(associazioniSquadra.utenteId, utente.id),
      eq(associazioniSquadra.squadraId, Number(squadraId))
    ))
    .limit(1);

  return righe.length > 0;
}

/** Gli id delle squadre che questa persona può gestire, o null se tutte. */
export async function squadreGestibili(utente) {
  if (puo(utente, "eventi.gestisci_tutte")) return null;

  const righe = await getDb()
    .select({ squadraId: associazioniSquadra.squadraId })
    .from(associazioniSquadra)
    .where(eq(associazioniSquadra.utenteId, utente.id));

  return righe.map((r) => r.squadraId);
}

/**
 * Gli id delle squadre di cui questa persona può vedere gli atleti, null se
 * tutte, elenco vuoto se nessuna.
 *
 * Non si può riusare squadreGestibili(): quella parte da "eventi.gestisci_tutte"
 * e la segreteria non ce l'ha, quindi le risponderebbe con le sue associazioni,
 * che sono zero. La segreteria deve vedere tutti gli atleti pur non gestendo
 * nessuna squadra — è esattamente il caso che il suo ruolo esiste per coprire.
 */
export async function squadreConAtletiVisibili(utente) {
  if (puo(utente, "quote.gestisci")) return null;
  if (!puo(utente, "atleti.leggi")) return [];

  const righe = await getDb()
    .select({ squadraId: associazioniSquadra.squadraId })
    .from(associazioniSquadra)
    .where(eq(associazioniSquadra.utenteId, utente.id));

  return righe.map((r) => r.squadraId);
}

/**
 * Gli sport delle squadre che questa persona gestisce, o null se le
 * gestisce tutte.
 *
 * Serve per le richieste di iscrizione: chi si registra sceglie lo sport,
 * non la squadra, quindi una richiesta appena arrivata NON ha una squadra
 * su cui filtrare. Un allenatore di Calcio Allievi vede le richieste di
 * chi ha chiesto "Calcio" e poi decide in quale squadra metterlo.
 */
export async function sportGestibili(utente) {
  if (puo(utente, "iscrizioni.decidi_tutte")) return null;
  if (!puo(utente, "iscrizioni.decidi_proprie")) return [];

  const righe = await getDb()
    .select({ sport: squadre.sport })
    .from(associazioniSquadra)
    .innerJoin(squadre, eq(squadre.id, associazioniSquadra.squadraId))
    .where(eq(associazioniSquadra.utenteId, utente.id));

  return [...new Set(righe.map((r) => r.sport))];
}

/**
 * Può decidere su una richiesta di questo sport?
 *
 * Segreteria e amministratori su tutte; un allenatore solo sugli sport
 * che allena. La squadra vera la sceglie al momento della decisione, e
 * che sia una delle sue lo verifica puoGestireSquadra.
 */
export async function puoDecidereSport(utente, sport) {
  if (!utente) return false;
  if (puo(utente, "iscrizioni.decidi_tutte")) return true;

  const sportSuoi = await sportGestibili(utente);
  return Array.isArray(sportSuoi) && sportSuoi.includes(sport);
}
