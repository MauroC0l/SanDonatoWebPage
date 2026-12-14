import { useState } from "react";
import { FaPlus, FaRandom } from "react-icons/fa";
import { createUtente } from "../../api/adminApi";
import { useDialoghi } from "../../context/dialoghi";
import { SPORT } from "../../utils/sport";
import { elencoRuoli } from "../../utils/ruoli";
import SceltaRuoli from "./SceltaRuoli";
import "../../css/Admin.css";
import "../../css/admin/Sistema.css";

const SPORT_ISCRIVIBILI = ["Calcio", "Pallavolo", "Basket"];

/* Senza le lettere che a voce o scritte a mano si confondono: 0 e O, 1 e l */
const LETTERE = "abcdefghkmnpqrstuvwxyz23456789";

/** "kmp4-x7rt-9wbd": si detta al telefono, e la si cambia al primo accesso. */
function passwordNuova() {
  const numeri = crypto.getRandomValues(new Uint8Array(12));
  return [...numeri].map((n, i) => (i && i % 4 === 0 ? "-" : "") + LETTERE[n % LETTERE.length]).join("");
}

/**
 * Creare un account e averne le credenziali da consegnare.
 *
 * Lo stesso modulo per l'amministratore (Utenti) e per la segreteria
 * (Richieste), che però può creare solo chi si iscrive: "fra" dice quali ruoli.
 *
 * Chi gioca può partire già con lo sport: compare fra le Richieste, e lo si
 * mette in squadra da lì.
 */
export default function NuovoAccount({ fra = null, ruoliIniziali = ["atleta"], onFatto, onAnnulla, onErrore }) {
  const { avvisa } = useDialoghi();
  const [f, setF] = useState(() => ({ email: "", nome: "", cognome: "", ruoli: ruoliIniziali, sport: "", password: passwordNuova() }));
  const [invio, setInvio] = useState(false);
  const cambia = (campi) => setF((p) => ({ ...p, ...campi }));
  const gioca = f.ruoli.includes("atleta");

  const crea = async (evento) => {
    evento.preventDefault();
    setInvio(true);
    const email = f.email.trim().toLowerCase();
    try {
      await createUtente({
        email,
        ruoli: f.ruoli,
        nome: f.nome.trim(),
        cognome: f.cognome.trim(),
        password: f.password,
        sport: gioca && f.sport ? f.sport : null
      });
      // Permanente: dentro c'è una password da copiare
      avvisa(
        `Account creato (${elencoRuoli(f.ruoli)}). Entra con ${email} e password ${f.password}: consegnagliela tu, `
        + "il sito non la manda. Al primo accesso ne sceglierà una sua.",
        "ok",
        { permanente: true }
      );
      await onFatto();
    } catch (err) {
      onErrore(err);
      setInvio(false);
    }
  };

  return (
    <form className="adm-panel adm-nuovo-utente" onSubmit={crea}>
      <h2 className="adm-panel-title">Nuovo account</h2>

      <div className="adm-due-colonne">
        <label className="adm-field">
          <span className="adm-label">Nome</span>
          <input type="text" className="adm-input" value={f.nome} onChange={(e) => cambia({ nome: e.target.value })} maxLength={80} required autoFocus />
        </label>
        <label className="adm-field">
          <span className="adm-label">Cognome</span>
          <input type="text" className="adm-input" value={f.cognome} onChange={(e) => cambia({ cognome: e.target.value })} maxLength={80} required />
        </label>
      </div>

      <label className="adm-field">
        <span className="adm-label">Email</span>
        <input type="email" className="adm-input" value={f.email} onChange={(e) => cambia({ email: e.target.value })} maxLength={255} required />
      </label>

      <div className="adm-field">
        <span className="adm-label">{fra ? "Che cosa fa" : "Ruoli"}</span>
        <SceltaRuoli scelti={f.ruoli} onChange={(ruoli) => cambia({ ruoli })} nome="questo account" fra={fra} />
      </div>

      {gioca && (
        <div className="adm-field">
          <span className="adm-label">Sport <em>(facoltativo)</em></span>
          <div className="adm-chip-group">
            {SPORT_ISCRIVIBILI.map((nome) => {
              const { Icona } = SPORT[nome];
              return (
                <button
                  key={nome}
                  type="button"
                  className={`adm-chip ${f.sport === nome ? "is-active" : ""}`}
                  style={{ gap: 7 }}
                  aria-pressed={f.sport === nome}
                  onClick={() => cambia({ sport: f.sport === nome ? "" : nome })}
                >
                  {Icona && <Icona aria-hidden="true" />} {nome}
                </button>
              );
            })}
          </div>
          <span className="adm-hint">Scegliendolo compare subito fra le Richieste, da mettere in squadra. Senza, lo sceglierà al primo accesso.</span>
        </div>
      )}

      <div className="adm-field">
        <label className="adm-label" htmlFor="nuovo-password">Password provvisoria</label>
        <div className="adm-campo-azione">
          <input id="nuovo-password" type="text" className="adm-input" value={f.password} onChange={(e) => cambia({ password: e.target.value })} minLength={10} maxLength={200} required />
          <button type="button" className="adm-btn adm-btn-ghost" onClick={() => cambia({ password: passwordNuova() })}>
            <FaRandom aria-hidden="true" /> Un&apos;altra
          </button>
        </div>
        <span className="adm-hint">Si vede apposta: va copiata e consegnata. Al primo accesso la persona ne sceglie una sua.</span>
      </div>

      <div className="adm-head-actions">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onAnnulla} disabled={invio}>Annulla</button>
        <button type="submit" className="adm-btn adm-btn-primary" disabled={invio || f.ruoli.length === 0}>
          <FaPlus aria-hidden="true" /> {invio ? "Un momento…" : "Crea"}
        </button>
      </div>
    </form>
  );
}
