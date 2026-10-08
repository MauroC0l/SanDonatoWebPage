import React, { useEffect, useRef, useState } from "react";
import "../../css/AvvisoHome.css";

/*
 * Popup che compare a ogni ingresso nella home.
 *
 * Per ora il contenuto è scritto qui: quando ci sarà il pannello, lo
 * creerà la redazione come una notizia. Finché resta così, per cambiare
 * avviso basta modificare AVVISO e mettere l'immagine in public/avvisi/.
 *
 * "fino" è l'ultimo istante in cui mostrarlo: passato l'evento, il popup
 * smette di comparire da solo, anche se nessuno si ricorda di toglierlo.
 */
const AVVISO = {
  fino: "2026-10-17T23:59:59",
  immagine: "/avvisi/viking-row-2026.jpg",
  altImmagine: "Volantino del Viking Row: presentazione squadre e foto, sabato 17 ottobre 2026 alle 17:30 in via Le Chiuse 20/A, Torino. A seguire aperitivo.",
  occhiello: "Evento PSD di inizio stagione",
  titolo: "Presentazione squadre e Viking Row con tamburo",
  quando: "Sabato 17 ottobre · dalle 17:30 in sede",
  testo: [
    "Vesti i colori arancio blu della PSD.",
    "A seguire foto squadre e aperitivo offerto."
  ],
  saluto: "Vi aspettiamo!"
};

export default function AvvisoHome() {
  const [aperto, setAperto] = useState(() => new Date() <= new Date(AVVISO.fino));
  const chiudiRef = useRef(null);

  useEffect(() => {
    if (!aperto) return undefined;

    const esc = (e) => { if (e.key === "Escape") setAperto(false); };
    window.addEventListener("keydown", esc);

    // La pagina sotto non deve scorrere mentre il popup è aperto
    const overflowPrima = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    chiudiRef.current?.focus();

    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = overflowPrima;
    };
  }, [aperto]);

  if (!aperto) return null;

  return (
    <div className="avh-velo" onClick={() => setAperto(false)}>
      <div
        className="avh-scheda"
        role="dialog"
        aria-modal="true"
        aria-labelledby="avh-titolo"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={chiudiRef}
          type="button"
          className="avh-chiudi"
          onClick={() => setAperto(false)}
          aria-label="Chiudi l'avviso"
        >
          <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="avh-immagine">
          <img src={AVVISO.immagine} alt={AVVISO.altImmagine} width="720" height="1280" />
        </div>

        <div className="avh-testo">
          <p className="avh-occhiello">{AVVISO.occhiello}</p>
          <h2 className="avh-titolo" id="avh-titolo">{AVVISO.titolo}</h2>
          <p className="avh-quando">{AVVISO.quando}</p>
          {AVVISO.testo.map((riga) => <p key={riga} className="avh-paragrafo">{riga}</p>)}
          <p className="avh-saluto">{AVVISO.saluto}</p>
          <button type="button" className="avh-ok" onClick={() => setAperto(false)}>
            Continua sul sito
          </button>
        </div>
      </div>
    </div>
  );
}
