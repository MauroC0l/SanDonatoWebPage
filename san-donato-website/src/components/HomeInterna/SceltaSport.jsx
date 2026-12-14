import { useState } from "react";
import { FaFutbol, FaVolleyballBall, FaBasketballBall } from "react-icons/fa";
import { scegliSport } from "../../api/adminApi";

const SPORT = [
  { nome: "Calcio", Icona: FaFutbol },
  { nome: "Pallavolo", Icona: FaVolleyballBall },
  { nome: "Basket", Icona: FaBasketballBall }
];

/**
 * Lo sport per cui ci si iscrive, scelto dalla home.
 *
 * "Aperta" per chi non l'ha ancora scelto; "chiusa" — dietro a "Ho sbagliato
 * sport" — per chi sta aspettando e deve potersi correggere senza che tre
 * pulsanti gli facciano credere di dover fare ancora qualcosa.
 */
export default function SceltaSport({ scelto = null, aperta = false, onFatto }) {
  const [visibile, setVisibile] = useState(aperta);
  const [invio, setInvio] = useState(null);
  const [errore, setErrore] = useState("");

  if (!visibile) {
    return (
      <button type="button" className="hi-sport-cambia" onClick={() => setVisibile(true)}>
        Ho sbagliato sport
      </button>
    );
  }

  const manda = async (sport) => {
    if (sport === scelto) { setVisibile(false); return; }
    setInvio(sport);
    setErrore("");
    try {
      await scegliSport(sport);
      await onFatto?.();
      setVisibile(false);
    } catch (err) {
      setErrore(err.message || "Non sono riuscito a salvare la scelta.");
    } finally {
      setInvio(null);
    }
  };

  return (
    <div className="hi-sport">
      <div className="hi-sport-scelte" role="group" aria-label="Scegli lo sport">
        {SPORT.map(({ nome, Icona }) => (
          <button
            key={nome}
            type="button"
            className={`hi-sport-voce ${nome === scelto ? "is-scelto" : ""}`}
            aria-pressed={nome === scelto}
            disabled={invio !== null}
            onClick={() => manda(nome)}
          >
            <Icona aria-hidden="true" /> {invio === nome ? "Un momento…" : nome}
          </button>
        ))}
      </div>
      {errore && <p className="hi-sport-errore" role="alert">{errore}</p>}
    </div>
  );
}
