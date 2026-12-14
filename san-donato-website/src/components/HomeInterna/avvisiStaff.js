import {
  FaUserCheck, FaHeartbeat, FaEuroSign, FaNewspaper, FaTrophy, FaClock,
  FaCheckDouble, FaTag, FaPen, FaSitemap, FaUsers, FaCalendarCheck,
  FaChalkboardTeacher, FaWallet, FaClipboardCheck, FaReceipt, FaIdCard, FaHourglassHalf
} from "react-icons/fa";
import { euro } from "../../utils/soldi";
import { elenco } from "../../utils/elenco";

/**
 * Gli avvisi di chi amministra qualcosa: amministratore, segreteria,
 * redazione, allenatori.
 *
 * Compare solo quello che ha un numero sopra lo zero: "0 richieste" è una
 * riga in più da leggere per sentirsi dire che non c'è niente da fare.
 *
 * "tono" è l'urgenza, e decide il gruppo: allarme, attenzione, info.
 * Dentro al gruppo l'ordine è quello scritto qui, dal danno che fa
 * aspettare: un certificato scaduto vuol dire un ragazzo in campo senza
 * copertura; una quota da incassare può aspettare la settimana prossima.
 *
 * Ogni avviso porta alla pagina con il filtro già messo.
 */
export function avvisiStaff(dati, { area, puoValidare = false, soloProprie = false }) {
  const voci = [];
  const aggiungi = (quando, voce) => { if (quando) voci.push(voce); };

  const cert = dati.certificati ?? {};
  const quote = dati.quote ?? {};
  const calendari = dati.calendari ?? {};
  const notizie = dati.notizie ?? {};

  // Un allenatore senza squadre trova un pannello vuoto: gli va detto perché
  aggiungi(dati.squadreAffidate?.length === 0, {
    chiave: "nessuna_squadra",
    tono: "attenzione",
    icona: FaSitemap,
    titolo: "Non hai ancora una squadra",
    testo: "Chiedi all'amministratore di affidartene una: da quel momento qui vedi atleti, partite e richieste."
  });

  aggiungi(cert.scaduti > 0, {
    chiave: "scaduti",
    tono: "allarme",
    icona: FaHeartbeat,
    titolo: "Certificati scaduti",
    conta: cert.scaduti,
    testo: soloProprie
      ? "Non possono allenarsi né giocare finché non lo rinnovano. Avvisali."
      : "Senza certificato valido non si gioca: va chiesto il rinnovo.",
    a: `${area}/atleti?certificato=scaduto`
  });

  aggiungi(dati.richieste > 0, {
    chiave: "richieste",
    tono: "attenzione",
    icona: FaUserCheck,
    titolo: "Richieste da decidere",
    conta: dati.richieste,
    testo: soloProprie
      ? "Nuovi iscritti del tuo sport: scegli in quale squadra metterli."
      : "Persone registrate che aspettano una squadra.",
    a: `${area}/richieste`
  });

  /* I gironi dei calendari ufficiali in cui compare una nostra squadra e
     che nessuno ha ancora collegato né scartato: finché restano così, le
     loro partite non arrivano nel calendario del sito. */
  aggiungi(calendari.daAssegnare > 0, {
    chiave: "gironi",
    tono: "attenzione",
    icona: FaCalendarCheck,
    titolo: "Gironi da assegnare",
    conta: calendari.daAssegnare,
    testo: `${calendari.tornei === 1 ? "In un torneo" : `In ${calendari.tornei} tornei`}: scegli la squadra, oppure scartali se non ci riguardano.`,
    a: `${area}/calendari`
  });

  aggiungi(calendari.nonRiuscite > 0, {
    chiave: "letture",
    tono: "attenzione",
    icona: FaCalendarCheck,
    titolo: "Tornei non letti",
    conta: calendari.nonRiuscite,
    testo: "L'ultima lettura dei file non è riuscita: le partite potrebbero non essere aggiornate.",
    a: `${area}/calendari`
  });

  // Solo a chi li controlla davvero: a un allenatore questo numero non dice
  // niente che possa risolvere lui.
  aggiungi(puoValidare && cert.daValidare > 0, {
    chiave: "da_validare",
    tono: "attenzione",
    icona: FaCheckDouble,
    titolo: "Certificati da controllare",
    conta: cert.daValidare,
    testo: "Gli atleti li hanno caricati: guardali e confermali.",
    a: `${area}/atleti?certificato=da_validare`
  });

  /* Una ricevuta ferma è un pagamento che il sito non sa: finché nessuno la
     guarda, quella persona risulta ancora in debito. */
  aggiungi(dati.ricevute > 0, {
    chiave: "ricevute",
    tono: "attenzione",
    icona: FaReceipt,
    titolo: "Ricevute da controllare",
    conta: dati.ricevute,
    testo: "Pagamenti caricati da chi ha versato: confermandoli entrano nei conti.",
    a: `${area}/ricevute`
  });

  aggiungi(dati.risultatiMancanti > 0, {
    chiave: "risultati",
    tono: "attenzione",
    icona: FaTrophy,
    titolo: "Risultati da inserire",
    conta: dati.risultatiMancanti,
    testo: "Partite già giocate a cui manca il punteggio.",
    a: `${area}/partite`
  });

  aggiungi(quote.parenteleDaControllare > 0, {
    chiave: "fratelli",
    tono: "attenzione",
    icona: FaUsers,
    titolo: "Fratelli da controllare",
    conta: quote.parenteleDaControllare,
    testo: "Richieste della quota famiglia: guarda se sono davvero fratelli.",
    // Con una sola si va dritti alla sua scheda
    a: quote.parenteleDaControllare === 1 && quote.primaParentela
      ? `${area}/atleti/${quote.primaParentela}`
      : `${area}/atleti?fratelli=da_controllare`
  });

  aggiungi(quote.senzaQuota > 0, {
    chiave: "senza_quota",
    tono: "attenzione",
    icona: FaTag,
    titolo: "Quote da decidere",
    conta: quote.senzaQuota,
    testo: "Atleti a cui non è ancora stato detto quanto pagano.",
    a: `${area}/atleti?quota=mancante`
  });

  aggiungi(notizie.inRevisione > 0, {
    chiave: "revisione",
    tono: "attenzione",
    icona: FaNewspaper,
    titolo: "Notizie da rivedere",
    conta: notizie.inRevisione,
    testo: "Scritte e in attesa di un controllo prima di uscire sul sito.",
    a: `${area}/notizie`
  });

  aggiungi(cert.inScadenza > 0, {
    chiave: "in_scadenza",
    tono: "info",
    icona: FaClock,
    titolo: "Certificati in scadenza",
    conta: cert.inScadenza,
    testo: "Scadono entro un mese: conviene ricordarlo adesso.",
    a: `${area}/atleti?certificato=in_scadenza`
  });

  aggiungi(quote.quanti > 0, {
    chiave: "da_incassare",
    tono: "info",
    icona: FaEuroSign,
    titolo: "Quote da incassare",
    conta: quote.quanti,
    testo: `In tutto ${euro(quote.daIncassare)} ancora da ricevere.`,
    a: `${area}/atleti?quota=aperta`
  });

  // Gli allenatori versano la quota anche loro, ma non stanno fra gli atleti
  aggiungi(dati.allenatori?.quanti > 0, {
    chiave: "allenatori",
    tono: "info",
    icona: FaChalkboardTeacher,
    titolo: "Quote allenatori da incassare",
    conta: dati.allenatori?.quanti,
    testo: `In tutto ${euro(dati.allenatori?.daIncassare)} ancora da ricevere dagli allenatori.`,
    a: `${area}/allenatori?quota=da_versare`
  });

  aggiungi(dati.soci?.quanti > 0, {
    chiave: "soci",
    tono: "info",
    icona: FaIdCard,
    titolo: "Quote soci da incassare",
    conta: dati.soci?.quanti,
    testo: `In tutto ${euro(dati.soci?.daIncassare)} ancora da ricevere da chi è socio e non gioca.`,
    a: `${area}/soci?quota=da_versare`
  });

  aggiungi(dati.squadre?.senzaAllenatore > 0, {
    chiave: "senza_allenatore",
    tono: "info",
    icona: FaSitemap,
    titolo: "Squadre senza allenatore",
    conta: dati.squadre?.senzaAllenatore,
    testo: "Nessuno può segnare partite e risultati per loro: associa un allenatore.",
    a: `${area}/squadre`
  });

  /* Spese del sito: un rinnovo vicino o uno spazio quasi pieno. Una voce
     sola anche se sono più cose: il dettaglio è nella pagina. */
  const spese = dati.spese?.avvisi ?? [];
  aggiungi(spese.length > 0, {
    chiave: "spese",
    tono: spese.some((a) => a.tipo === "rinnovo_passato") ? "attenzione" : "info",
    icona: FaWallet,
    titolo: "Spese del sito da guardare",
    conta: spese.length,
    testo: spese[0]?.testo,
    a: `${area}/spese`
  });

  aggiungi(notizie.bozze > 0, {
    chiave: "bozze",
    tono: "info",
    icona: FaPen,
    titolo: "Bozze da finire",
    conta: notizie.bozze,
    testo: "Notizie cominciate e non ancora pubblicate.",
    a: `${area}/notizie`
  });

  // Anche chi allena è un iscritto: i suoi dati e la sua quota
  return [...voci, ...avvisiPropri(dati.propria, { area })];
}

const SOLO_TELEFONO = "un numero di telefono";

/**
 * La propria iscrizione di chi allena o è socio: cosa manca, e la quota.
 *
 * @param tono  per un allenatore sono cose da sapere, dopo quelle della sua
 *              squadra; per un socio sono le uniche, e sono da fare
 */
export function avvisiPropri(propria, { area, tono = "info" }) {
  if (!propria) return [];
  const voci = [];

  const manca = propria.manca ?? [];
  if (manca.length > 0) {
    voci.push({
      chiave: "propria_dati",
      tono,
      icona: FaClipboardCheck,
      titolo: "La tua iscrizione è da completare",
      testo: `Manca ${elenco(manca)}.`,
      // Il telefono sta nei contatti, tutto il resto nel modulo
      a: manca.length === 1 && manca[0] === SOLO_TELEFONO ? `${area}/contatti` : `${area}/iscrizione`
    });
  }

  if (propria.residuoCentesimi > 0) {
    const { stato, motivo } = propria.ricevuta ?? {};
    if (stato === "da_controllare") {
      voci.push({
        chiave: "propria_quota", tono: "attesa", icona: FaHourglassHalf, titolo: "La tua ricevuta è in controllo",
        testo: "La segreteria la sta guardando: non devi fare niente."
      });
    } else {
      voci.push({
        chiave: "propria_quota",
        tono: stato === "respinta" ? "attenzione" : tono,
        icona: FaEuroSign,
        titolo: stato === "respinta" ? "La tua ricevuta è stata respinta" : "La tua quota",
        testo: stato === "respinta" ? `${motivo.replace(/\.$/, "")}. Caricane un'altra.` : `Restano da versare ${euro(propria.residuoCentesimi)}. Dopo aver pagato carica la ricevuta.`,
        a: `${area}/quota`
      });
    }
  }

  return voci;
}
