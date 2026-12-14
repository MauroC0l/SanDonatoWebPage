import { lazy } from "react";

/**
 * Una pagina scaricata solo quando serve, che sopravvive a una pubblicazione.
 *
 * Ogni pubblicazione cambia i nomi dei file delle pagine e toglie i vecchi.
 * Chi ha il sito aperto in quel momento ha ancora i nomi di prima: cliccando
 * su una pagina mai aperta, il file non c'è più e restava una pagina bianca.
 * Qui invece la pagina si ricarica da sola, una volta, e prende la versione
 * nuova: l'indirizzo è già quello giusto, quindi si arriva dove si voleva.
 *
 * Una volta sola: se dopo la ricarica il file manca ancora, o se non c'è
 * connessione, ricaricare non serve e si mostra un messaggio
 * (components/ErrorePagina.jsx).
 *
 * La stessa cosa, per il file principale, la fa lo script in index.html: se
 * manca quello, questo codice non è mai partito.
 */

// La stessa chiave che usa index.html
const CHIAVE = "psd:ricaricata";
const PAUSA = 60_000;

function ricaricaUnaVolta() {
  if (navigator.onLine === false) return false;
  try {
    const ultima = Number(sessionStorage.getItem(CHIAVE) ?? 0);
    if (Date.now() - ultima < PAUSA) return false;
    sessionStorage.setItem(CHIAVE, String(Date.now()));
  } catch {
    // Senza poterselo ricordare si rischierebbe di ricaricare all'infinito
    return false;
  }
  window.location.reload();
  return true;
}

export function pigra(importa) {
  return lazy(() => importa().catch((errore) => {
    if (!ricaricaUnaVolta()) throw errore;
    // La pagina se ne sta andando: fino ad allora resta l'attesa, non l'errore
    return new Promise(() => {});
  }));
}
