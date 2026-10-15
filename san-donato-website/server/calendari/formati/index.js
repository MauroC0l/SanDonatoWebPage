/**
 * I formati di calendario ufficiale che il sito sa leggere.
 *
 * Aggiungere una federazione vuol dire aggiungere qui una voce: un nome da
 * mostrare all'amministratore, l'ORIGINE da cui si leggono i calendari e
 * una funzione che, dato il contenuto di un girone, restituisce le partite
 * di tutte le squadre nella forma comune (vedi leggiUispPallavolo). Tutto
 * il resto — trovare le nostre squadre, collegarle, scrivere il calendario,
 * accorgersi dei cambiamenti — è già uguale per tutti.
 *
 * L'origine dice dove stanno i calendari e come si prendono:
 *   - una cartella Google Drive con un foglio per girone (UISP);
 *   - una pagina web che risponde con tutte le partite (US ACLI, dal 15
 *     ottobre 2026).
 * In tutti e due i casi la lettura vede un elenco di "voci" — una per
 * girone — da scaricare e dare al lettore.
 *
 * Il formato è una colonna di testo e non un tipo enumerato del database
 * proprio per questo: un formato nuovo è codice nuovo, e non deve portarsi
 * dietro anche una migrazione.
 */

import { leggiUispPallavolo } from "./uisp-pallavolo.js";
import { leggiUsacliPallavolo } from "./usacli-pallavolo.js";
import { idCartella, indirizzoCartella, fogliDellaCartella, scaricaFoglio } from "../drive.js";
import { idUsacli, indirizzoUsacli, gironiUsacli, scaricaGironeUsacli } from "../usacli.js";

const DRIVE = {
  etichetta: "Cartella Google Drive",
  // Come il pannello chiama le voci lette: "3/14 file letti"
  unita: "file",
  segnaposto: "https://drive.google.com/drive/folders/…",
  aiuto: "Il collegamento che pubblica la federazione. La cartella deve essere aperta a chiunque abbia il link.",
  errore: "Incolla il collegamento della cartella Google Drive.",
  vuota: "La cartella risulta vuota o non leggibile. Non ho tolto niente dal calendario: "
    + "controlla che il collegamento sia giusto e che la cartella sia ancora pubblica.",
  id: idCartella,
  indirizzo: indirizzoCartella,
  elenca: fogliDellaCartella,
  scarica: scaricaFoglio
};

const USACLI = {
  etichetta: "Pagina del calendario US ACLI",
  unita: "gironi",
  segnaposto: "https://ivl.usacli.it/CalendarioView?…&territorio_id=1…",
  aiuto: "Il collegamento della pagina \"Calendario\" su ivl.usacli.it, con il territorio scelto. "
    + "Si leggono le partite di tutti i gironi del territorio, e si tengono le nostre.",
  errore: "Incolla il collegamento di una pagina del calendario di ivl.usacli.it con il territorio scelto (territorio_id).",
  vuota: "Il sito USACLI non ha restituito nessuna partita per questo collegamento. Non ho tolto niente "
    + "dal calendario: controlla il collegamento, o se i calendari sono ancora pubblicati.",
  id: idUsacli,
  indirizzo: indirizzoUsacli,
  elenca: gironiUsacli,
  scarica: scaricaGironeUsacli
};

export const FORMATI = {
  uisp_pallavolo: {
    nome: "UISP Pallavolo",
    descrizione: "Un foglio Excel per girone, dal modello \"CALENDARIO E RISULTATI\" della UISP Torino.",
    sport: "Pallavolo",
    // Come la federazione scrive di solito il nostro nome: il modulo parte da qui
    nomiPredefiniti: ["Pol. San Donato", "Polisportiva San Donato"],
    origine: DRIVE,
    leggi: leggiUispPallavolo
  },
  usacli_pallavolo: {
    nome: "US ACLI Pallavolo mista",
    descrizione: "Il calendario dell'Italian Volley League su ivl.usacli.it: tutte le partite del territorio, divise per girone.",
    sport: "Pallavolo",
    // Su USACLI le nostre squadre si chiamano "P.S.D. Hakalunu", "P.S.D. Hakalunu L"
    nomiPredefiniti: ["P.S.D.", "Pol. San Donato", "Polisportiva San Donato"],
    origine: USACLI,
    leggi: leggiUsacliPallavolo
  }
};

export const CODICI_FORMATO = Object.keys(FORMATI);

/** Quello che il pannello deve sapere dei formati, senza le funzioni. */
export function formatiPerPannello() {
  return Object.entries(FORMATI).map(([codice, f]) => ({
    codice,
    nome: f.nome,
    descrizione: f.descrizione,
    sport: f.sport,
    nomiPredefiniti: f.nomiPredefiniti,
    origine: {
      unita: f.origine.unita,
      etichetta: f.origine.etichetta,
      segnaposto: f.origine.segnaposto,
      aiuto: f.origine.aiuto
    }
  }));
}

/** L'indirizzo da aprire per vedere la fonte, qualunque sia il formato. */
export function indirizzoFonte(formato, cartella) {
  return (FORMATI[formato]?.origine ?? DRIVE).indirizzo(cartella);
}
