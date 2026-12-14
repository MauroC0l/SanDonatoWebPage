import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { FaArrowRight, FaExclamationCircle, FaInfoCircle, FaSignOutAlt } from "react-icons/fa";
import { getConsensi, rispondiConsensi, AuthError } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { areaDi } from "../../utils/percorsi";
import { CONSENSI } from "../../data/consensi";
import { MARCHIO } from "../AllPages/marchio";
import VoceConsenso from "../Interna/VoceConsenso";
import "../../css/Admin.css";
import "../../css/Consensi.css";

const PARENTELE = ["Madre", "Padre", "Tutore"];

/**
 * /consensi — le risposte sulla privacy, prima di entrare.
 *
 * Ci passa chi non ha ancora risposto: appena registrato, con un account
 * creato dalla segreteria, o quando cambiano i testi. Una volta sola: dopo, le
 * risposte si cambiano dal profilo.
 *
 * Chi risponde conta quanto la risposta: per un minorenne lo fa un genitore, e
 * il sito scrive chi. Se la data di nascita c'è già non lo si chiede.
 */
export default function ConsensiPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isChecking, ricarica, logout, sessionExpired } = useAuth();

  const [stato, setStato] = useState(null);
  const [risposte, setRisposte] = useState({});
  const [chi, setChi] = useState(null); // "io" | "genitore"
  const [genitore, setGenitore] = useState({ nome: "", parentela: "" });
  const [controllato, setControllato] = useState(false);
  const [invio, setInvio] = useState(false);
  const [errore, setErrore] = useState("");

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let attivo = true;
    getConsensi()
      .then((s) => { if (attivo) setStato(s); })
      .catch((err) => {
        if (!attivo) return;
        if (err instanceof AuthError) sessionExpired();
        else setErrore(err.message);
      });
    return () => { attivo = false; };
  }, [isAuthenticated, sessionExpired]);

  if (isChecking) {
    return <div className="adm-boot"><div className="adm-spinner" /><p>Verifica dell&apos;accesso…</p></div>;
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!user.consensiDaDare.length) return <Navigate to={areaDi(user.role)} replace />;

  const voci = CONSENSI.voci.filter((v) => stato?.daDare.includes(v.tipo));
  // A chi amministra e basta si chiede solo di leggere: non c'è un minorenne
  const iscritto = stato?.voci.length > 1;
  const chiediChi = iscritto && stato.minorenne === null;
  const perMinore = iscritto && (stato.minorenne || chi === "genitore");

  const mancanti = voci.filter((v) => (v.obbligatorio ? !risposte[v.tipo] : risposte[v.tipo] === undefined));
  const mancaChi = chiediChi && !chi;
  const mancaGenitore = perMinore && (genitore.nome.trim().length < 3 || !genitore.parentela);

  const invia = async (e) => {
    e.preventDefault();
    setControllato(true);
    if (mancaChi || mancaGenitore || mancanti.length) {
      const primo = document.querySelector(mancaChi || mancaGenitore ? "#cns-chi" : `[aria-labelledby="cns-${mancanti[0].tipo}"]`);
      primo?.scrollIntoView({ block: "center" });
      return;
    }
    setInvio(true);
    setErrore("");
    try {
      await rispondiConsensi({
        risposte,
        genitore: perMinore ? { nome: genitore.nome.trim(), parentela: genitore.parentela } : null
      });
      const aggiornato = await ricarica();
      navigate(areaDi(aggiornato?.role ?? user.role), { replace: true });
    } catch (err) {
      setErrore(err.message || "Salvataggio non riuscito.");
      setInvio(false);
    }
  };

  return (
    <div className="adm-shell cns">
      <form className="cns-foglio" onSubmit={invia} noValidate>
        <header className="cns-testa">
          <img src={MARCHIO.logo} alt="" width="56" height="56" />
          <div>
            <h1>Prima di entrare</h1>
            <p>
              {iscritto
                ? "Poche domande su come usiamo i tuoi dati. Le risposte si cambiano quando vuoi, dal tuo profilo."
                : "Leggi come la Polisportiva usa i dati delle persone."}
            </p>
          </div>
        </header>

        {CONSENSI.bozza && (
          <p className="adm-alert adm-alert-info">
            <FaInfoCircle aria-hidden="true" />
            <span>Testi provvisori: quelli definitivi li sta preparando la società. Quando arrivano te li richiediamo.</span>
          </p>
        )}

        {!stato ? (
          !errore && <div className="adm-loading"><div className="adm-spinner" /></div>
        ) : (
          <>
            {(chiediChi || perMinore) && (
              <section
                id="cns-chi"
                className={`cns-voce cns-chi ${controllato && (mancaChi || mancaGenitore) ? "is-manca" : ""}`}
                role="group"
                aria-labelledby="cns-chi-titolo"
              >
                <div className="cns-testi">
                  <h3 id="cns-chi-titolo">Chi risponde?</h3>
                  <p>{stato.minorenne
                    ? `${user.name} è minorenne: risponde un genitore, o chi ne fa le veci.`
                    : "Per chi ha meno di 18 anni risponde un genitore, o chi ne fa le veci."}</p>
                </div>

                {chiediChi && (
                  <div className="cns-scelta">
                    {[["io", "Sono maggiorenne"], ["genitore", "Sono un genitore"]].map(([valore, testo]) => (
                      <button key={valore} type="button" className={chi === valore ? "is-si" : ""} aria-pressed={chi === valore} onClick={() => setChi(valore)}>
                        {testo}
                      </button>
                    ))}
                  </div>
                )}

                {perMinore && (
                  <div className="cns-genitore">
                    <label className="adm-field">
                      <span className="adm-label">Nome e cognome del genitore</span>
                      <input
                        type="text"
                        className="adm-input"
                        value={genitore.nome}
                        maxLength={120}
                        autoComplete="name"
                        onChange={(e) => setGenitore({ ...genitore, nome: e.target.value })}
                      />
                    </label>
                    <div className="cns-scelta" role="group" aria-label="Chi sei per l'atleta">
                      {PARENTELE.map((p) => (
                        <button key={p} type="button" className={genitore.parentela === p ? "is-si" : ""} aria-pressed={genitore.parentela === p} onClick={() => setGenitore({ ...genitore, parentela: p })}>
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {voci.map((v) => (
              <VoceConsenso
                key={v.tipo}
                voce={v}
                valore={risposte[v.tipo]}
                onRisposta={(r) => setRisposte((p) => ({ ...p, [v.tipo]: r }))}
                disabilitato={invio}
                manca={controllato && mancanti.includes(v)}
              />
            ))}
          </>
        )}

        {errore && (
          <div className="adm-alert adm-alert-error" role="alert"><FaExclamationCircle /> <span>{errore}</span></div>
        )}

        <footer className="cns-piede">
          <button type="button" className="adm-btn adm-btn-ghost" onClick={logout}>
            <FaSignOutAlt aria-hidden="true" /> Esci
          </button>
          <button type="submit" className="adm-btn adm-btn-primary" disabled={invio || !stato}>
            {invio ? "Un momento…" : "Salva ed entra"} <FaArrowRight aria-hidden="true" />
          </button>
        </footer>
        {controllato && (mancaChi || mancaGenitore || mancanti.length > 0) && (
          <p className="cns-avviso" role="alert">Manca qualche risposta: sono quelle segnate in rosso.</p>
        )}
      </form>
    </div>
  );
}
