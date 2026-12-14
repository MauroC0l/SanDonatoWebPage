import { euro } from "./soldi";

const giorno = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("it-IT", {
  day: "numeric", month: "long", year: "numeric"
});

/**
 * Quando va pagata la quota, detto a chi la deve pagare.
 *
 * Le regole sono del vademecum: 50 € di acconto all'iscrizione, il resto entro
 * novembre. Le cifre e le date arrivano dal server (server/stagioni.js): qui
 * c'è solo la frase, una sola per la home, la pagina Quota e la finestra dove
 * si paga.
 *
 * @returns null se non c'è niente da pagare, altrimenti { fase, testo }
 *   smesso    ha lasciato prima di gennaio, deve solo metà quota
 *   unica     meno dell'acconto: si versa in una volta
 *   acconto   non l'ha ancora versato
 *   saldo     l'acconto c'è, il resto ha ancora tempo
 *   scaduta   novembre è passato
 */
export function quandoSiPaga({ conto, versato = 0, stagione }, oggi = new Date()) {
  if (conto?.dovuto == null || versato >= conto.dovuto) return null;

  if (!conto.secondaDovuta) {
    return { fase: "smesso", testo: `Hai smesso prima di gennaio: devi solo metà della quota, ${euro(conto.dovuto)}.` };
  }

  if (conto.dovuto <= conto.acconto) return { fase: "unica", testo: "Si versa in una volta sola." };

  const entro = giorno(stagione.scadenzaSaldo);

  // "sv-SE" scrive la data come il server: 2026-11-30
  if (oggi.toLocaleDateString("sv-SE") > stagione.scadenzaSaldo) {
    return {
      fase: "scaduta",
      testo: `Andava saldata entro il ${entro}. Se ti sei iscritto dopo, chiedi in segreteria entro quando.`
    };
  }

  if (versato >= conto.acconto) return { fase: "saldo", testo: `L'acconto c'è: il resto va versato entro il ${entro}.` };

  return {
    fase: "acconto",
    testo: versato > 0
      ? `Per completare l'acconto mancano ${euro(conto.acconto - versato)}; il resto entro il ${entro}.`
      : `Si versano ${euro(conto.acconto)} di acconto all'iscrizione e il resto entro il ${entro}, oppure tutto subito.`
  };
}
