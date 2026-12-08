import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowLeft, FaArrowRight, FaCheckCircle, FaCheckDouble, FaExclamationCircle,
  FaEye, FaEyeSlash, FaShieldAlt
} from "react-icons/fa";
import { scegliNuovaPassword } from "../../api/adminApi";
import "../../css/Admin.css";

const LOGO = "/logo-polisportiva.png";

/**
 * La pagina a cui porta il link ricevuto per email.
 *
 * Il gettone sta dopo il "#" dell'indirizzo, che il browser non manda a
 * nessun server. Appena letto si toglie dalla barra: da lì finirebbe nella
 * cronologia di un computer condiviso, o in una schermata mandata a qualcuno.
 */
export default function NuovaPasswordPage() {
  const [gettone] = useState(() => window.location.hash.slice(1));
  const [nuova, setNuova] = useState("");
  const [conferma, setConferma] = useState("");
  const [mostra, setMostra] = useState(false);
  const [errore, setErrore] = useState("");
  const [invio, setInvio] = useState(false);
  const [fatto, setFatto] = useState(false);

  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);

  const invia = async (evento) => {
    evento.preventDefault();
    setErrore("");
    if (nuova.length < 10) return setErrore("La password deve avere almeno 10 caratteri.");
    if (nuova !== conferma) return setErrore("Le due password non coincidono.");

    setInvio(true);
    try {
      await scegliNuovaPassword(gettone, nuova);
      setFatto(true);
    } catch (err) {
      setErrore(err.message || "Cambio non riuscito.");
    } finally {
      setInvio(false);
    }
  };

  const campo = (id, etichetta, valore, cambia, Icona) => (
    <div className="alg-field">
      <Icona className="alg-field-icon" aria-hidden="true" />
      <input
        id={id}
        type={mostra ? "text" : "password"}
        className="alg-input alg-input-pw"
        value={valore}
        onChange={(e) => cambia(e.target.value)}
        placeholder=" "
        autoComplete="new-password"
        disabled={invio}
      />
      <label htmlFor={id} className="alg-label">{etichetta}</label>
      <button
        type="button"
        className="alg-reveal"
        onClick={() => setMostra((m) => !m)}
        disabled={invio}
        aria-label={mostra ? "Nascondi le password" : "Mostra le password"}
      >
        {mostra ? <FaEyeSlash /> : <FaEye />}
      </button>
    </div>
  );

  return (
    <div className="alg-page">
      <main className="alg-form-side">
        <div className="alg-back-row">
          <Link to="/login" className="alg-back">
            <FaArrowLeft className="alg-back-arrow" aria-hidden="true" />
            Torna all&apos;accesso
          </Link>
        </div>

        {fatto ? (
          <div className="alg-card alg-card-esito" role="status">
            <FaCheckCircle className="alg-esito-icona" aria-hidden="true" />
            <h2 className="alg-title">Password cambiata</h2>
            <p className="alg-lead">Da adesso entri con quella nuova. Le sessioni aperte altrove sono state chiuse.</p>
            <div className="alg-attesa-azioni">
              <Link to="/login" className="adm-btn adm-btn-primary">Accedi</Link>
            </div>
          </div>
        ) : !gettone ? (
          <div className="alg-card alg-card-esito">
            <FaExclamationCircle className="alg-esito-icona alg-icona-attesa" aria-hidden="true" />
            <h2 className="alg-title">Collegamento incompleto</h2>
            <p className="alg-lead">Apri questa pagina dal collegamento nell&apos;email, oppure chiedine uno nuovo.</p>
            <div className="alg-attesa-azioni">
              <Link to="/recupera-password" className="adm-btn adm-btn-primary">Chiedi un collegamento</Link>
            </div>
          </div>
        ) : (
          <div className="alg-card">
            <img src={LOGO} alt="Polisportiva San Donato" className="alg-mobile-logo" />
            <p className="alg-eyebrow">Sicurezza</p>
            <h2 className="alg-title">Scegli la nuova password</h2>

            <form onSubmit={invia} noValidate className="alg-form">
              {campo("np-nuova", "Nuova password", nuova, setNuova, FaShieldAlt)}
              {campo("np-conferma", "Ripetila", conferma, setConferma, FaCheckDouble)}
              <p className="adm-hint">Almeno 10 caratteri.</p>

              {errore && (
                <div className="alg-alert" role="alert">
                  <FaExclamationCircle />
                  <span>{errore} <Link to="/recupera-password" className="adm-inline-link">Chiedi un altro collegamento</Link></span>
                </div>
              )}

              <button type="submit" className="alg-submit" disabled={invio}>
                {invio ? (
                  <><span className="alg-btn-spinner" aria-hidden="true" /> Un attimo…</>
                ) : (
                  <>Salva <FaArrowRight className="alg-btn-arrow" /></>
                )}
              </button>
            </form>
          </div>
        )}

        <p className="alg-footer">A.S.D. Polisportiva San Donato — Torino</p>
      </main>
    </div>
  );
}
