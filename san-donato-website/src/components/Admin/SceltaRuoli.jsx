import { RUOLI, cambiaRuolo } from "../../utils/ruoli";

/**
 * I ruoli di un account: caselle e non una tendina, perché se ne può avere
 * più d'uno (chi allena e gioca, chi sta in segreteria e allena) e con le
 * caselle si vede subito quali ci sono e quali no.
 *
 * @param scelti    ["coach", "atleta"]
 * @param onChange  riceve il nuovo elenco
 * @param bloccato  un ruolo che non si può togliere (il proprio "admin")
 * @param nome      per chi ascolta la pagina: di chi sono questi ruoli
 * @param fra       i ruoli che si possono dare, se non tutti
 */
export default function SceltaRuoli({ scelti, onChange, bloccato = null, disabilitato = false, nome, fra = null }) {

  return (
    <fieldset className="srl" disabled={disabilitato}>
      <legend className="adm-solo-lettori">Ruoli di {nome}</legend>
      {RUOLI.filter((r) => !fra || fra.includes(r.valore)).map(({ valore, etichetta, spiegazione }) => (
        <label key={valore} className={`srl-voce ${scelti.includes(valore) ? "is-scelta" : ""}`}>
          <input
            type="checkbox"
            checked={scelti.includes(valore)}
            onChange={() => onChange(cambiaRuolo(scelti, valore))}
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
