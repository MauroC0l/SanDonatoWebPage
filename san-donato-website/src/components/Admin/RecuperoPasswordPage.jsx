import { useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowLeft, FaArrowRight, FaEnvelope, FaExclamationCircle, FaPaperPlane } from "react-icons/fa";
import { chiediRecupero } from "../../api/adminApi";
import contatti from "../../data/Contatti.json";
import "../../css/Admin.css";

const LOGO = "/logo-polisportiva.png";

/**
 * "Password dimenticata": si scrive l'email e arriva un link.
 *
 * Il messaggio finale è lo stesso che l'indirizzo sia registrato o no, e lo
 * dice: "se è registrato". Una conferma più precisa direbbe a chiunque chi
 * ha un account qui.
 *
 * La segreteria resta scritta in fondo: chi non ha più accesso a quella
 * casella, o il giorno in cui le email sono finite, deve avere un'altra strada.
 */
export default function RecuperoPasswordPage() {
  const [email, setEmail] = useState("");
  const [errore, setErrore] = useState("");
  const [invio, setInvio] = useState(false);
  const [inviata, setInviata] = useState(false);

  const invia = async (evento) => {
    evento.preventDefault();
    if (!email.trim()) return setErrore("Scrivi l'email con cui entri.");

    setErrore("");
    setInvio(true);
    try {
      await chiediRecupero(email.trim());
      setInviata(true);
    } catch (err) {
      setErrore(err.message || "Richiesta non riuscita. Riprova fra poco.");
    } finally {
      setInvio(false);
    }
  };

  return (
    <div className="alg-page">
      <main className="alg-form-side">
        <div className="alg-back-row">
          <Link to="/login" className="alg-back">
            <FaArrowLeft className="alg-back-arrow" aria-hidden="true" />
            Torna all&apos;accesso
          </Link>
        </div>

        {inviata ? (
          <div className="alg-card alg-card-esito" role="status">
            <FaPaperPlane className="alg-esito-icona alg-icona-attesa" aria-hidden="true" />
            <h2 className="alg-title">Controlla la posta</h2>
            <p className="alg-lead">
              Se <strong>{email.trim()}</strong> è registrato, fra poco arriva un
              collegamento per scegliere la nuova password. Vale un&apos;ora.
            </p>
            <p className="adm-hint">
              Non arriva? Guarda nella posta indesiderata, oppure scrivi
              a <a className="adm-inline-link" href={`mailto:${contatti.recapiti.email}`}>{contatti.recapiti.email}</a>.
            </p>
          </div>
        ) : (
          <div className="alg-card">
            <img src={LOGO} alt="Polisportiva San Donato" className="alg-mobile-logo" />
            <p className="alg-eyebrow">Area riservata</p>
            <h2 className="alg-title">Password dimenticata</h2>
            <p className="alg-lead">Scrivi la tua email: ti mandiamo un collegamento per sceglierne una nuova.</p>

            <form onSubmit={invia} noValidate className="alg-form">
              <div className="alg-field">
                <FaEnvelope className="alg-field-icon" aria-hidden="true" />
                <input
                  id="rec-email"
                  type="email"
                  className="alg-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder=" "
                  autoComplete="email"
                  autoCapitalize="none"
                  autoFocus
                  disabled={invio}
                />
                <label htmlFor="rec-email" className="alg-label">Email</label>
              </div>

              {errore && (
                <div className="alg-alert" role="alert">
                  <FaExclamationCircle /> <span>{errore}</span>
                </div>
              )}

              <button type="submit" className="alg-submit" disabled={invio}>
                {invio ? (
                  <><span className="alg-btn-spinner" aria-hidden="true" /> Un attimo…</>
                ) : (
                  <>Mandami il collegamento <FaArrowRight className="alg-btn-arrow" /></>
                )}
              </button>
            </form>

            <p className="adm-hint">
              Non usi più quell&apos;indirizzo? Scrivi
              a <a className="adm-inline-link" href={`mailto:${contatti.recapiti.email}`}>{contatti.recapiti.email}</a>.
            </p>
          </div>
        )}

        <p className="alg-footer">A.S.D. Polisportiva San Donato — Torino</p>
      </main>
    </div>
  );
}
