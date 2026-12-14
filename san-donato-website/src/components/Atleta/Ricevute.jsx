import {
  FaCheckCircle, FaExternalLinkAlt, FaHourglassHalf, FaReceipt, FaTimesCircle, FaUpload
} from "react-icons/fa";
import { euro } from "../../utils/soldi";

const giorno = (iso) => new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });

/** A che punto è una ricevuta, detto a chi l'ha mandata. */
const STATI = {
  da_controllare: {
    Icona: FaHourglassHalf,
    titolo: "In controllo",
    testo: () => "La segreteria la sta guardando. Il versamento compare quando la conferma."
  },
  confermata: {
    Icona: FaCheckCircle,
    titolo: "Confermata",
    testo: (r) => (r.importoCentesimi ? `${r.causale}: ${euro(r.importoCentesimi)} versati.` : "Il versamento è registrato.")
  },
  respinta: {
    Icona: FaTimesCircle,
    titolo: "Respinta",
    testo: (r) => r.motivo
  }
};

/**
 * Le ricevute caricate in questa stagione. L'ultima respinta si può rifare da
 * qui; una che nessuno ha ancora guardato si può togliere.
 */
export default function Ricevute({ ricevute, onCarica, onTogli, occupato, pagabile }) {
  if (!ricevute.length) return null;

  return (
    <section className="adm-panel" aria-labelledby="ricevute-titolo">
      <h2 className="adm-panel-title" id="ricevute-titolo">
        <FaReceipt aria-hidden="true" /> Le ricevute che hai caricato
      </h2>

      <ul className="rcv-elenco">
        {ricevute.map((r, i) => {
          const { Icona, titolo, testo } = STATI[r.stato];
          return (
            <li key={r.id} className={`rcv-riga is-${r.stato}`}>
              <Icona className="rcv-segno" aria-hidden="true" />
              <div className="rcv-testi">
                <strong>{titolo}</strong>
                <p>{testo(r)}</p>
                <span>Caricata il {giorno(r.caricataIl)}</span>
              </div>
              <div className="rcv-azioni">
                {r.url && (
                  <a href={r.url} target="_blank" rel="noreferrer" className="adm-btn adm-btn-ghost adm-btn-piccolo">
                    Apri <FaExternalLinkAlt aria-hidden="true" />
                  </a>
                )}
                {r.stato === "da_controllare" && (
                  <button type="button" className="adm-btn adm-btn-ghost adm-btn-piccolo" onClick={() => onTogli(r)} disabled={occupato}>
                    Togli
                  </button>
                )}
                {r.stato === "respinta" && i === 0 && pagabile && (
                  <button type="button" className="adm-btn adm-btn-arancio adm-btn-piccolo" onClick={onCarica} disabled={occupato}>
                    <FaUpload aria-hidden="true" /> Carica quella giusta
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
