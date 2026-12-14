import { FaCheck, FaExternalLinkAlt, FaTimes } from "react-icons/fa";
import { CONSENSI } from "../../data/consensi";
import "../../css/Consensi.css";

/**
 * Un consenso: cosa si chiede, e la risposta.
 *
 * Due pulsanti, Sì e No, e nessuno dei due già scelto: una casella vuota
 * direbbe "no" senza che nessuno l'abbia detto. Quello obbligatorio non ha
 * il No, perché senza non si va avanti: è una presa visione, non un consenso.
 *
 * La usano la pagina dei consensi e il profilo.
 */
export default function VoceConsenso({ voce, valore, onRisposta, disabilitato = false, manca = false, nota = null }) {
  const idTitolo = `cns-${voce.tipo}`;

  return (
    <section className={`cns-voce ${manca ? "is-manca" : ""}`} role="group" aria-labelledby={idTitolo}>
      <div className="cns-testi">
        <h3 id={idTitolo}>{voce.titolo}</h3>
        <p>{voce.testo}</p>
        {voce.tipo === "informativa" && (
          <a href={CONSENSI.informativa.url} target="_blank" rel="noreferrer" className="adm-inline-link">
            Apri l&apos;informativa <FaExternalLinkAlt aria-hidden="true" />
          </a>
        )}
        {nota && <p className="cns-nota">{nota}</p>}
      </div>

      {voce.obbligatorio ? (
        <button
          type="button"
          className={`cns-letto ${valore ? "is-si" : ""}`}
          aria-pressed={valore === true}
          onClick={() => onRisposta(!valore)}
          disabled={disabilitato}
        >
          <span className="cns-casella" aria-hidden="true">{valore && <FaCheck />}</span> L&apos;ho letta
        </button>
      ) : (
        <div className="cns-scelta">
          {[[true, "Sì", FaCheck], [false, "No", FaTimes]].map(([risposta, testo, Icona]) => (
            <button
              key={testo}
              type="button"
              className={valore === risposta ? (risposta ? "is-si" : "is-no") : ""}
              aria-pressed={valore === risposta}
              onClick={() => onRisposta(risposta)}
              disabled={disabilitato}
            >
              <Icona aria-hidden="true" /> {testo}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
