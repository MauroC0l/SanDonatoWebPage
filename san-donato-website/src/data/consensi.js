/**
 * I testi dei consensi, letti dal sito e dal server (server/consensi.js).
 *
 * SONO UNA BOZZA (14 dicembre 2026): partono dall'informativa 2023/24 della
 * società e vanno sostituiti con quelli che darà chi segue la privacy (DA-FARE,
 * domanda 14). Cambiando i testi cambia anche "versione": il sito li richiede
 * allora a tutti, perché chi ha accettato quelli di prima non ha accettato
 * questi. Tolta la bozza, "bozza" diventa false e l'avviso sparisce.
 *
 * Un file .js e non .json perché lo importa anche il server.
 *
 * "per": tutti, oppure solo chi gioca (atleta), oppure chi è iscritto
 * (atleti, allenatori, soci).
 */
export const CONSENSI = {
  versione: "bozza-2026-12-14",
  bozza: true,
  informativa: {
    titolo: "Informativa sulla protezione dei dati",
    // La pagina, non il file: il file lo cambia l'amministratore da Documenti
    url: "/privacy"
  },
  voci: [
    {
      tipo: "informativa",
      titolo: "Ho letto l'informativa",
      testo: "Come la Polisportiva usa i dati di chi si iscrive: per gestire l'iscrizione, per il tesseramento agli enti sportivi e per le comunicazioni sulle attività. Senza questi dati l'iscrizione non si può fare.",
      obbligatorio: true,
      per: "tutti"
    },
    {
      tipo: "salute",
      titolo: "Certificato medico",
      testo: "Acconsento a che la Polisportiva conservi il mio certificato medico, che contiene dati sulla salute. Lo aprono solo la segreteria, l'amministrazione e chi mi allena. Senza, il certificato non si può caricare e non si può giocare.",
      obbligatorio: false,
      per: "atleta"
    },
    {
      tipo: "foto_sito",
      titolo: "Foto e video sul sito e nelle bacheche",
      testo: "Acconsento alla pubblicazione di foto e video delle attività in cui mi si riconosce, sul sito della Polisportiva, sul periodico e nelle bacheche della sede.",
      obbligatorio: false,
      per: "iscritto"
    },
    {
      tipo: "foto_social",
      titolo: "Foto e video sui social",
      testo: "Acconsento alla pubblicazione delle stesse foto e video sulle pagine social della Polisportiva.",
      obbligatorio: false,
      per: "iscritto"
    },
    {
      tipo: "comunicazioni",
      titolo: "Iniziative e raccolte fondi",
      testo: "Voglio ricevere notizie su feste, iniziative e 5x1000. Convocazioni, quote e scadenze arrivano comunque: non dipendono da questa scelta.",
      obbligatorio: false,
      per: "iscritto"
    }
  ]
};
