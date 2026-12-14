import {
  FaHeartbeat, FaEuroSign, FaIdCard, FaPhoneAlt, FaHourglassHalf,
  FaTimesCircle, FaFutbol, FaStethoscope, FaUserClock
} from "react-icons/fa";
import { statoCertificato, quantoManca } from "../../utils/certificato";
import { euro } from "../../utils/soldi";
import { elenco } from "../../utils/elenco";
import datiContatti from "../../data/Contatti.json";

/*
 * Le voci di "cosa manca" che il server scrive, divise per dove si
 * compilano: chi ha solo il telefono da scrivere, mandato all'iscrizione,
 * non troverebbe la casella.
 *
 * Le voci del certificato non stanno qui: del certificato si parla col suo
 * stato (manca, scaduto, respinto…), che dice molto più di "manca la
 * copia". Una voce nuova che il server aggiungesse domani finisce fra i
 * dati, dove sta tutto il resto del modulo.
 */
const DAI_CONTATTI = ["un numero di telefono", "il contatto di un genitore"];
const DEL_CERTIFICATO = ["la scadenza del certificato medico", "la copia del certificato medico"];

/** Dopo quanti giorni d'attesa conviene farsi sentire. */
const GIORNI_PAZIENZA = 7;

const CHIAMA = {
  href: `tel:${datiContatti.segreteria.phoneLink}`,
  azione: "Chiama la segreteria"
};

/* quantoManca dice "fra 12 giorni" ma anche "scade oggi": qui serve sempre
   una frase che cominci col verbo. */
function scadenzaDetta(giorni) {
  const detta = quantoManca(giorni);
  if (!detta) return "";
  return detta.startsWith("scad") ? detta : `scade ${detta}`;
}

/**
 * Il certificato, per ogni stato possibile.
 *
 * Una tabella e non una fila di condizioni, con un ripiego in fondo: uno
 * stato aggiunto domani deve comunque dire qualcosa. "tono: fatto" non è un
 * avviso ma una cosa a posto.
 */
function delCertificato(cert) {
  const tabella = {
    mancante: {
      tono: "attenzione",
      testo: "Senza il certificato non puoi allenarti né giocare. Una foto ben leggibile va bene.",
      azione: "Carica il certificato"
    },
    senza_file: {
      tono: "attenzione",
      testo: "Hai scritto la scadenza, ma manca la foto o il PDF del certificato.",
      azione: "Carica la copia"
    },
    da_controllare: {
      tono: "attesa",
      testo: "L'hai consegnato: la segreteria lo sta controllando. Non devi fare niente."
    },
    respinto: {
      tono: "allarme",
      testo: "La segreteria l'ha respinto: nella pagina Iscrizione trovi il motivo. Caricane uno nuovo.",
      azione: "Carica quello nuovo"
    },
    scaduto: {
      tono: "allarme",
      testo: "È scaduto: finché non lo rinnovi non puoi scendere in campo.",
      azione: "Carica quello nuovo"
    },
    in_scadenza: {
      tono: "attenzione",
      testo: `È valido, ma ${scadenzaDetta(cert.giorni)}: conviene prenotare subito la visita.`,
      azione: "Carica quello nuovo"
    },
    valido: { tono: "fatto", fatto: `Certificato valido, ${scadenzaDetta(cert.giorni)}` }
  };

  return tabella[cert.chiave] ?? { tono: "attenzione", testo: cert.etichetta, azione: "Vai al certificato" };
}

/**
 * La quota.
 *
 * È in due metà e la seconda si versa da gennaio: chi ha pagato la prima è
 * in regola fino ad allora, e dirgli "ti mancano 175 €" a settembre gli
 * farebbe credere di essere in ritardo.
 */
function dellaQuota(iscrizione, oggi) {
  const quota = iscrizione.quotaStagionaleCentesimi ?? null;
  if (quota == null) {
    return {
      tono: "attesa",
      testo: "La segreteria deve ancora dirti quanto pagare. Per ora non devi fare niente."
    };
  }

  const conto = iscrizione.conto ?? null;
  const dovuto = conto?.dovuto ?? quota;
  const versato = iscrizione.versatoCentesimi ?? 0;
  const resto = dovuto - versato;

  if (resto <= 0) return { tono: "fatto", fatto: versato > 0 ? `Quota pagata: ${euro(versato)}` : "Nessuna quota da pagare" };

  const inizioSeconda = iscrizione.stagione?.inizioSecondaMeta ?? null;
  const annoSeconda = inizioSeconda ? ` ${inizioSeconda.slice(0, 4)}` : "";
  const secondaGiaDovuta = inizioSeconda ? oggi >= new Date(`${inizioSeconda}T00:00:00`) : false;
  const inDueMeta = conto?.primaMeta != null && conto.secondaDovuta;

  if (inDueMeta && versato >= conto.primaMeta && !secondaGiaDovuta) {
    return { tono: "fatto", fatto: `Prima metà della quota pagata: la seconda (${euro(resto)}) da gennaio${annoSeconda}` };
  }

  let nota = "";
  if (inDueMeta && versato < conto.primaMeta) {
    nota = versato > 0
      ? ` Puoi pagare tutto adesso, oppure solo quello che manca alla prima metà (${euro(conto.primaMeta - versato)}) e il resto da gennaio${annoSeconda}.`
      : ` Puoi pagare tutto adesso, oppure metà adesso (${euro(conto.primaMeta)}) e metà da gennaio${annoSeconda}.`;
  }

  return { tono: "attenzione", testo: `Restano da pagare ${euro(resto)}.${nota}`, azione: `Paga ${euro(resto)}` };
}

function giorniDa(iso, oggi) {
  return iso ? Math.floor((oggi - new Date(iso)) / 86400000) : 0;
}

/* Chi una squadra non ce l'ha: la sua iscrizione non si può ancora
   compilare (lo decide il server), ma la home ha comunque da dire a che
   punto è la richiesta e cosa conviene fare nel frattempo. */
function senzaSquadra(appartenenza, oggi) {
  const visita = {
    chiave: "visita",
    tono: "info",
    icona: FaStethoscope,
    titolo: "Prenota già la visita medica",
    testo: "Per allenarsi serve il certificato medico. È la cosa che richiede più tempo: se ce l'hai pronto, appena sei in squadra lo carichi e cominci."
  };

  if (!appartenenza) {
    return [{
      chiave: "scegli_sport",
      tono: "attenzione",
      icona: FaFutbol,
      titolo: "Scegli il tuo sport",
      testo: "Non risulti in nessuna squadra. Dicci cosa vuoi fare e la società ti mette in quella giusta.",
      sceltaSport: "aperta"
    }, visita];
  }

  if (appartenenza.stato === "rifiutata") {
    return [{
      chiave: "respinta",
      tono: "allarme",
      icona: FaTimesCircle,
      titolo: `Richiesta per ${appartenenza.sportChiesto} respinta`,
      testo: `${appartenenza.motivoRifiuto ? `Motivo: ${appartenenza.motivoRifiuto.replace(/\.$/, "")}. ` : ""}Per rifarla parlane con la segreteria: può riaprirla lei.`,
      ...CHIAMA
    }];
  }

  const giorni = giorniDa(appartenenza.richiestaIl, oggi);
  const tardi = giorni >= GIORNI_PAZIENZA;

  return [{
    chiave: "in_attesa",
    tono: tardi ? "attenzione" : "attesa",
    icona: tardi ? FaUserClock : FaHourglassHalf,
    titolo: tardi ? `Aspetti una squadra da ${giorni} giorni` : "Stai aspettando una squadra",
    testo: `${appartenenza.sportChiesto}: la squadra la scelgono l'allenatore o la segreteria, in base all'età e al campionato. ${
      tardi ? "Conviene farsi sentire." : "Appena succede lo leggi qui, e si aprono le altre pagine."}`,
    sceltaSport: "chiusa",
    ...(tardi ? CHIAMA : {})
  }, visita];
}

/**
 * Gli avvisi della home di un atleta, e quello che invece è a posto.
 *
 * @param dati        il cruscotto (/api/cruscotto)
 * @param iscrizione  /api/iscrizione, o null se non si è letta: la home si
 *                    mostra lo stesso, senza la quota
 * @returns { avvisi, aPosto }  aPosto è un elenco di frasi brevi
 */
export function avvisiAtleta(dati, iscrizione, oggi) {
  const { appartenenza } = dati;
  if (appartenenza?.stato !== "approvata") return { avvisi: senzaSquadra(appartenenza, oggi), aPosto: [] };

  const manca = iscrizione?.manca ?? dati.manca ?? [];
  const mancaDati = manca.filter((m) => !DAI_CONTATTI.includes(m) && !DEL_CERTIFICATO.includes(m));
  const mancaContatti = manca.filter((m) => DAI_CONTATTI.includes(m));

  const cert = statoCertificato(dati.certificatoScadenza, oggi, {
    fileCaricato: dati.certificatoCaricato,
    validazione: dati.certificatoStato
  });

  const voci = [
    iscrizione?.certificatoRichiesto !== false && {
      chiave: "certificato",
      icona: FaHeartbeat,
      titolo: "Certificato medico",
      a: "/area-riservata/iscrizione#certificato",
      ...delCertificato(cert)
    },
    {
      chiave: "dati",
      icona: FaIdCard,
      titolo: "I tuoi dati",
      a: "/area-riservata/iscrizione#dati",
      ...(mancaDati.length === 0
        ? { tono: "fatto", fatto: "Dati completi" }
        : { tono: "attenzione", testo: `Manca ${elenco(mancaDati)}.`, azione: "Completa i dati" })
    },
    {
      chiave: "contatti",
      icona: FaPhoneAlt,
      titolo: "Un numero per chiamarti",
      a: "/area-riservata/contatti",
      ...(mancaContatti.length === 0
        ? { tono: "fatto", fatto: "Contatti completi" }
        : { tono: "attenzione", testo: `Manca ${elenco(mancaContatti)}.`, azione: "Aggiungi i contatti" })
    },
    iscrizione && {
      chiave: "quota",
      icona: FaEuroSign,
      titolo: "Quota",
      a: "/area-riservata/quota?paga=1",
      ...dellaQuota(iscrizione, oggi)
    }
  ].filter(Boolean);

  return {
    avvisi: voci.filter((v) => v.tono !== "fatto")
      // Chi aspetta qualcun altro non ha niente da premere
      .map((v) => (v.tono === "attesa" ? { ...v, a: undefined } : v)),
    aPosto: voci.filter((v) => v.tono === "fatto").map((v) => v.fatto)
  };
}
