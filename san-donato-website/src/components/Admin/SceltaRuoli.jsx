import { RUOLI } from "../../utils/ruoli";

/**
 * I ruoli di un account: caselle e non una tendina, perché se ne può avere
 * più d'uno (chi allena e gioca, chi sta in segreteria e allena) e con le
 * caselle si vede subito quali ci sono e quali no.
 *
 * @param scelti    ["coach", "atleta"]
 * @param onChange  riceve il nuovo elenco
 * @param bloccato  un ruolo che non si può togliere (il proprio "admin")
 * @param nome      per chi ascolta la pagina: di chi sono questi ruoli
 */
export default function SceltaRuoli({ scelti, onChange, bloccato = null, disabilitato = false, nome }) {
  const cambia = (valore) => onChange(
    scelti.includes(valore) ? scelti.filter((r) => r !== valore) : [...scelti, valore]
  );

  return (
    <fieldset className="srl" disabled={disabilitato}>
      <legend className="adm-solo-lettori">Ruoli di {nome}</legend>
      {RUOLI.map(({ valore, etichetta, spiegazione }) => (
        <label key={valore} className={`srl-voce ${scelti.includes(valore) ? "is-scelta" : ""}`}>
          <input
            type="checkbox"
            checked={scelti.includes(valore)}
            onChange={() => cambia(valore)}
            disabled={valore === bloccato}
          />
          <span className="srl-testi">
            <strong>{etichetta}</strong>
            <span>{valore === bloccato ? "Non puoi toglierlo da solo a te stesso." : spiegazione}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
