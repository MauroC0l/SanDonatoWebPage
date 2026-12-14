import { useEffect, useId, useRef } from "react";
import { FaCheck, FaEyeDropper, FaLock, FaSave } from "react-icons/fa";
import { SPORT } from "../../utils/sport";

/* Colori lontani fra loro: nel calendario una squadra si riconosce da quello.
   Chi ne vuole un altro ha il contagocce. */
const COLORI = [
  ["#1565c0", "Blu"], ["#00838f", "Petrolio"], ["#2e7d32", "Verde"], ["#9e9d24", "Oliva"], ["#f9a825", "Giallo"],
  ["#ef6c00", "Arancio"], ["#c0392b", "Rosso"], ["#ad1457", "Magenta"], ["#6a1b9a", "Viola"], ["#6b7280", "Grigio"]
];

/**
 * La modifica di una squadra quando si guarda a griglia.
 *
 * Il modulo della lista ha tre campi affiancati: aperto in una griglia si
 * prendeva tutta la riga, e le schede intorno scappavano. Qui la scheda resta
 * al suo posto e larga uguale, e quello che si cambia — nome e colore — si
 * vede mentre lo si cambia. Invio salva, Esc lascia perdere.
 *
 * @param bozza     { nome, sport, colore }, il colore lo usa anche il bordo
 * @param iscritti  con degli iscritti lo sport non si cambia (lo dice il server)
 */
export default function ModificaSquadraScheda({ bozza, onChange, iscritti, occupato, onSalva, onAnnulla }) {
  const base = useId();
  const cambia = (campo) => (e) => onChange({ ...bozza, [campo]: e.target.value });
  const suo = COLORI.some(([c]) => c === bozza.colore.toLowerCase());
  const attuale = SPORT[bozza.sport];

  // Si parte dalla fine del nome: di solito si cambia l'anno, non tutto. Sul
  // telefono no: la tastiera che sale coprirebbe i colori.
  const nome = useRef(null);
  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    nome.current?.focus();
    nome.current?.setSelectionRange(80, 80);
  }, []);

  return (
    <form
      className="sqm"
      onSubmit={onSalva}
      onKeyDown={(e) => { if (e.key === "Escape" && !occupato) onAnnulla(); }}
    >
      <fieldset className="sqm-corpo" disabled={occupato}>
        <legend className="adm-solo-lettori">Modifica la squadra</legend>

        <label className="sqm-campo">
          <span className="adm-label">Nome</span>
          <input
            ref={nome}
            type="text"
            className="adm-input sqm-nome"
            value={bozza.nome}
            onChange={cambia("nome")}
            maxLength={80}
            required
          />
        </label>

        {iscritti > 0 ? (
          <p className="sqm-fermo">
            <attuale.Icona aria-hidden="true" style={{ color: attuale.colore }} />
            <strong>{attuale.nome}</strong>
            <span><FaLock aria-hidden="true" /> Ha {iscritti === 1 ? "un iscritto" : `${iscritti} iscritti`}: lo sport non si cambia</span>
          </p>
        ) : (
          <div className="sqm-campo" role="radiogroup" aria-labelledby={`${base}-sport`}>
            <span className="adm-label" id={`${base}-sport`}>Sport</span>
            <div className="sqm-sport">
              {Object.entries(SPORT).map(([valore, { nome, Icona, colore }]) => (
                <label key={valore} className="sqm-scelta">
                  <input type="radio" name={`${base}-sport`} value={valore} checked={bozza.sport === valore} onChange={cambia("sport")} />
                  <Icona aria-hidden="true" style={{ color: colore }} /> {nome}
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="sqm-campo" role="radiogroup" aria-labelledby={`${base}-colore`}>
          <span className="adm-label" id={`${base}-colore`}>Colore nel calendario</span>
          <div className="sqm-colori">
            {COLORI.map(([colore, nome]) => (
              <label key={colore} className="sqm-colore" style={{ "--c": colore }} title={nome}>
                <input
                  type="radio"
                  name={`${base}-colore`}
                  value={colore}
                  checked={bozza.colore.toLowerCase() === colore}
                  onChange={cambia("colore")}
                  aria-label={nome}
                />
                <FaCheck aria-hidden="true" />
              </label>
            ))}
            <label className={`sqm-colore sqm-altro ${suo ? "" : "is-scelto"}`} style={suo ? undefined : { "--c": bozza.colore }} title="Un altro colore">
              <input type="color" value={bozza.colore} onChange={cambia("colore")} aria-label="Un altro colore" />
              <FaEyeDropper aria-hidden="true" />
            </label>
          </div>
        </div>
      </fieldset>

      <div className="sqm-azioni">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onAnnulla} disabled={occupato}>Annulla</button>
        <button type="submit" className="adm-btn adm-btn-primary" disabled={occupato || !bozza.nome.trim()}>
          <FaSave aria-hidden="true" /> {occupato ? "Salvo…" : "Salva"}
        </button>
      </div>
    </form>
  );
}
