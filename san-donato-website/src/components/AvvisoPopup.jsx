import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import "../css/AvvisoPopup.css";

/**
 * Il pop up della home, disegnato una volta sola.
 *
 * Lo usa la home del sito con l'avviso del giorno, e lo usa il pannello
 * per l'anteprima: chi lo prepara vede esattamente quello che vedranno
 * gli altri, invece di immaginarlo.
 *
 * Sul computer immagine a sinistra e testo a destra; sul telefono uno
 * sotto l'altro, e la scheda scorre. Senza immagine, solo il testo.
 *
 * avviso: { titolo, testo, immagine, immagineAlt, notizia: { slug } | null }
 * anteprima: nel pannello il collegamento alla notizia non porta via
 */
export default function AvvisoPopup({ avviso, onChiudi, anteprima = false }) {
  const chiudiRef = useRef(null);

  useEffect(() => {
    const esc = (e) => { if (e.key === "Escape") onChiudi(); };
    window.addEventListener("keydown", esc);

    // La pagina sotto non deve scorrere mentre il pop up è aperto
    const overflowPrima = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    chiudiRef.current?.focus();

    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = overflowPrima;
    };
  }, [onChiudi]);

  const conImmagine = Boolean(avviso.immagine);

  return (
    <div className="avp-velo" onClick={onChiudi}>
      <div
        className={`avp-scheda ${conImmagine ? "" : "is-senza-immagine"}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="avp-titolo"
        onClick={(e) => e.stopPropagation()}
      >
        <button ref={chiudiRef} type="button" className="avp-chiudi" onClick={onChiudi} aria-label="Chiudi l'avviso">
          <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {conImmagine && (
          <div className="avp-immagine">
            <img src={avviso.immagine} alt={avviso.immagineAlt || ""} />
          </div>
        )}

        <div className="avp-testo">
          <p className="avp-occhiello">Polisportiva San Donato</p>
          <h2 className="avp-titolo" id="avp-titolo">{avviso.titolo}</h2>
          {avviso.testo && <p className="avp-paragrafo">{avviso.testo}</p>}

          <div className="avp-azioni">
            {avviso.notizia?.slug && (
              anteprima ? (
                <span className="avp-btn avp-btn-primario" aria-disabled="true">Leggi la notizia</span>
              ) : (
                <Link to={`/news/${avviso.notizia.slug}`} className="avp-btn avp-btn-primario" onClick={onChiudi}>
                  Leggi la notizia
                </Link>
              )
            )}
            <button
              type="button"
              className={`avp-btn ${avviso.notizia?.slug ? "avp-btn-secondario" : "avp-btn-primario"}`}
              onClick={onChiudi}
            >
              Continua sul sito
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
