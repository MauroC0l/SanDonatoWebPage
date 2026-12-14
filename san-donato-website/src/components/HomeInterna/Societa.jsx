import { FaEnvelope, FaFileAlt, FaPhoneAlt, FaRegClock } from "react-icons/fa";
import datiContatti from "../../data/Contatti.json";
import { leggiOrario, statoSegreteria } from "../Contatti/orari";
import { Riquadro } from "./HomeInterna";

const { segreteria, recapiti } = datiContatti;

/** Chi chiamare, e se a quest'ora risponde. Nella home di chi è iscritto. */
export function Segreteria({ adesso }) {
  const stato = statoSegreteria(leggiOrario(segreteria.orariValue), adesso);
  return (
    <Riquadro id="hi-segreteria" titolo="Ti serve una mano?">
      <ul className="hi-recapiti">
        <li>
          <a href={`tel:${segreteria.phoneLink}`}>
            <FaPhoneAlt aria-hidden="true" /> {segreteria.phoneDisplay}
            <span>{segreteria.contactName}, segreteria</span>
          </a>
        </li>
        <li>
          <a href={`mailto:${recapiti.email}`}><FaEnvelope aria-hidden="true" /> {recapiti.email}</a>
        </li>
        <li>
          <p>
            <FaRegClock aria-hidden="true" /> {segreteria.orariValue}
            {stato && <span className={stato.aperto ? "is-aperta" : ""}>{stato.testo}</span>}
          </p>
        </li>
      </ul>
    </Riquadro>
  );
}

/** Vademecum, statuto e gli altri documenti del menu del sito. */
export function DaLeggere({ documenti }) {
  if (!documenti?.length) return null;
  return (
    <Riquadro id="hi-documenti" titolo="Da leggere">
      <ul className="hi-elenco">
        {documenti.map((d) => (
          <li key={d.id}>
            <a href={d.url} target="_blank" rel="noreferrer" className="hi-documento">
              <FaFileAlt aria-hidden="true" />
              <span>
                <strong>{d.titolo}</strong>
                {d.descrizione && <span>{d.descrizione}</span>}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Riquadro>
  );
}
