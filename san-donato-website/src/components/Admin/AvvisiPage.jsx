import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaPlus, FaPencilAlt, FaTrashAlt, FaEye, FaExclamationCircle, FaBullhorn,
  FaRegCalendarAlt, FaNewspaper, FaUndo, FaInfoCircle
} from "react-icons/fa";
import { listAvvisi, togliAvviso, eliminaAvvisoPerSempre, AuthError } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useNovita } from "../../context/novita";
import { useArea } from "../../context/area";
import { useDialoghi } from "../../context/dialoghi";
import AvvisoPopup from "../AvvisoPopup";
import { giornoLeggibile, periodoLeggibile, fraQuanto } from "../../utils/avvisi";
import TestaPagina from "../Interna/TestaPagina";
import "../../css/Admin.css";
import "../../css/admin/Avvisi.css";

/**
 * Pop up: gli avvisi che si aprono entrando nella home del sito.
 *
 * Chiesta l'8 ottobre 2026. Uno alla volta: quello in corso, poi quelli
 * in programma, ciascuno nei suoi giorni. Finito il periodo l'avviso
 * sparisce; l'amministratore lo ritrova per 14 giorni nel cestino degli
 * avvisi, in fondo alla pagina, che agli altri non compare.
 */

const ETICHETTA_STATO = {
  in_corso: "In corso",
  in_programma: "In programma",
  cestino: "Nel cestino"
};

export default function AvvisiPage() {
  const navigate = useNavigate();
  const area = useArea();
  const { sessionExpired } = useAuth();
  const { versione } = useNovita();
  const { avvisa, conferma } = useDialoghi();

  const [dati, setDati] = useState(null);
  const [errore, setErrore] = useState("");
  const [occupato, setOccupato] = useState(false);
  const [anteprima, setAnteprima] = useState(null);
  const chiudiAnteprima = useCallback(() => setAnteprima(null), []);

  const gestisciErrore = useCallback((err) => {
    if (err instanceof AuthError) {
      sessionExpired();
      navigate("/login", { replace: true });
      return;
    }
    avvisa(err.message || "Operazione non riuscita.", "errore");
  }, [navigate, sessionExpired, avvisa]);

  const ricarica = useCallback(() => listAvvisi()
    .then((d) => { setDati(d); setErrore(""); })
    .catch((err) => {
      if (err instanceof AuthError) gestisciErrore(err);
      else setErrore(err.message || "I pop up non si sono caricati.");
    }), [gestisciErrore]);

  useEffect(() => { ricarica(); }, [ricarica, versione]);

  const esegui = async (azione, messaggio) => {
    setOccupato(true);
    try {
      await azione();
      avvisa(messaggio);
      await ricarica();
    } catch (err) {
      gestisciErrore(err);
    } finally {
      setOccupato(false);
    }
  };

  const togli = async (a) => {
    const ok = await conferma({
      titolo: `Togliere "${a.titolo}"?`,
      testo: a.stato === "in_corso"
        ? "Smette subito di aprirsi in home e sparisce da questa pagina: non si potrà più recuperare."
        : "Non si aprirà nei giorni scelti e sparisce da questa pagina: non si potrà più recuperare.",
      conferma: "Togli",
      pericolo: true
    });
    if (ok) await esegui(() => togliAvviso(a.id), `"${a.titolo}" tolto.`);
  };

  const eliminaPerSempre = async (a) => {
    const ok = await conferma({
      titolo: `Cancellare per sempre "${a.titolo}"?`,
      testo: "Sparisce anche dal cestino, prima dei 14 giorni. Un'eventuale notizia collegata resta.",
      conferma: "Cancella per sempre",
      pericolo: true
    });
    if (ok) await esegui(() => eliminaAvvisoPerSempre(a.id), `"${a.titolo}" cancellato per sempre.`);
  };

  if (!dati && !errore) {
    return (
      <div className="adm-page avv-pagina" aria-busy="true">
        <span className="adm-sagoma adm-sagoma-titolo" />
        <span className="adm-sagoma adm-sagoma-riga" style={{ width: "min(80%, 30rem)" }} />
        <span className="adm-sagoma adm-sagoma-scheda" />
      </div>
    );
  }

  if (!dati) {
    return (
      <div className="adm-page avv-pagina">
        <div className="adm-alert adm-alert-error" role="alert">
          <FaExclamationCircle aria-hidden="true" /> <span>{errore}</span>
          <button type="button" className="adm-btn adm-btn-ghost adm-btn-piccolo" onClick={ricarica}>Riprova</button>
        </div>
      </div>
    );
  }

  const { oggi, inCorso, inProgramma, cestino, giorniCestino } = dati;

  /* ---------- Una scheda ---------- */
  const scheda = (a) => (
    <li key={a.id} className={`adm-panel avv-scheda is-${a.stato}`}>
      <div className="avv-miniatura" aria-hidden="true">
        {a.immagine ? <img src={a.immagine} alt="" loading="lazy" /> : <FaBullhorn />}
      </div>

      <div className="avv-corpo">
        <div className="avv-righe-alto">
          <span className={`avv-stato is-${a.stato}`}>{ETICHETTA_STATO[a.stato]}</span>
          {a.notizia && (
            <span className="avv-notizia">
              <FaNewspaper aria-hidden="true" />
              {a.tipo === "notizia" ? "Mostra una notizia" : "Anche come notizia"}
              {a.notizia.pubblicata === false && " (non ancora pubblicata)"}
            </span>
          )}
        </div>
        <h3 className="avv-titolo">{a.titolo}</h3>
        {a.testo && <p className="avv-testo">{a.testo}</p>}
        <p className="avv-periodo">
          <FaRegCalendarAlt aria-hidden="true" /> {periodoLeggibile(a.inizio, a.fine)}
          <span className="adm-hint">
            {a.stato === "in_corso" && ` · si apre in home fino al ${giornoLeggibile(a.fine, false)}`}
            {a.stato === "in_programma" && ` · comincia ${fraQuanto(oggi, a.inizio)}`}
            {a.stato === "cestino" && ` · sparisce per sempre il ${giornoLeggibile(a.sparisceIl, false)}`}
          </span>
        </p>

        <div className="avv-azioni">
          <button type="button" className="adm-btn adm-btn-ghost adm-btn-piccolo" onClick={() => setAnteprima(a)}>
            <FaEye aria-hidden="true" /> Anteprima
          </button>
          {a.stato === "cestino" ? (
            <>
              <button type="button" className="adm-btn adm-btn-secondary adm-btn-piccolo"
                onClick={() => navigate(`${area}/avvisi/${a.id}`)} disabled={occupato}>
                <FaUndo aria-hidden="true" /> Rimetti con date nuove
              </button>
              <button type="button" className="adm-btn adm-btn-ghost adm-btn-piccolo adm-btn-cancella"
                onClick={() => eliminaPerSempre(a)} disabled={occupato}>
                <FaTrashAlt aria-hidden="true" /> Cancella per sempre
              </button>
            </>
          ) : (
            <>
              <button type="button" className="adm-btn adm-btn-ghost adm-btn-piccolo"
                onClick={() => navigate(`${area}/avvisi/${a.id}`)} disabled={occupato}>
                <FaPencilAlt aria-hidden="true" /> Modifica
              </button>
              <button type="button" className="adm-btn adm-btn-ghost adm-btn-piccolo adm-btn-cancella"
                onClick={() => togli(a)} disabled={occupato}>
                <FaTrashAlt aria-hidden="true" /> Togli
              </button>
            </>
          )}
        </div>
      </div>
    </li>
  );

  return (
    <div className="adm-page avv-pagina">
      <TestaPagina icona={FaBullhorn} campo="Basket">
        <div className="adm-head-left">
          <h1 className="adm-page-title">Pop up</h1>
          <p className="adm-page-sub">
            L&apos;avviso che si apre a chi entra nella home del sito: un evento,
            una scadenza, una notizia da non perdere. Uno alla volta, nei giorni
            che scegli tu.
          </p>
        </div>
        <div className="adm-head-actions">
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => navigate(`${area}/avvisi/nuovo`)}>
            <FaPlus aria-hidden="true" /> Nuovo avviso
          </button>
        </div>
      </TestaPagina>

      <div className="adm-alert adm-alert-info avv-regole" role="note">
        <FaInfoCircle aria-hidden="true" />
        <span>
          In home si apre <strong>un avviso alla volta</strong>: i periodi di due avvisi non
          possono accavallarsi. Quando il periodo finisce l&apos;avviso <strong>sparisce</strong> dal
          sito e da questa pagina, e <strong>non si può più recuperare</strong>
          {cestino ? ` (tranne che dal cestino qui sotto, per ${giorniCestino} giorni).` : "."}
        </span>
      </div>

      {/* ---------- In corso ---------- */}
      <section className="adm-sezione" aria-labelledby="avv-in-corso">
        <div className="adm-sezione-testa">
          <div>
            <h2 className="adm-sezione-titolo" id="avv-in-corso">In home adesso</h2>
            <p className="adm-sezione-sotto">Si apre a ogni ingresso nella home, fino all&apos;ultimo giorno scelto.</p>
          </div>
        </div>
        {inCorso ? (
          <ul className="avv-elenco">{scheda(inCorso)}</ul>
        ) : (
          <div className="adm-vuoto-amico">
            <span className="adm-vuoto-icona"><FaBullhorn aria-hidden="true" /></span>
            <h2>Nessun pop up in home oggi</h2>
            <p>Chi entra nel sito vede la home e basta. Crea un avviso per farne aprire uno.</p>
            <button type="button" className="adm-btn adm-btn-arancio" onClick={() => navigate(`${area}/avvisi/nuovo`)}>
              <FaPlus aria-hidden="true" /> Nuovo avviso
            </button>
          </div>
        )}
      </section>

      {/* ---------- In programma ---------- */}
      <section className="adm-sezione" aria-labelledby="avv-in-programma">
        <div className="adm-sezione-testa">
          <div>
            <h2 className="adm-sezione-titolo" id="avv-in-programma">In programma</h2>
            <p className="adm-sezione-sotto">Avvisi pronti che cominceranno più avanti, nell&apos;ordine in cui si apriranno.</p>
          </div>
        </div>
        {inProgramma.length > 0 ? (
          <ul className="avv-elenco">{inProgramma.map(scheda)}</ul>
        ) : (
          <p className="adm-hint avv-vuoto">Nessun avviso in programma.</p>
        )}
      </section>

      {/* ---------- Cestino: solo l'amministratore ---------- */}
      {cestino && (
        <section className="adm-sezione" aria-labelledby="avv-cestino">
          <div className="adm-sezione-testa">
            <div>
              <h2 className="adm-sezione-titolo" id="avv-cestino">Cestino degli avvisi</h2>
              <p className="adm-sezione-sotto">
                Gli avvisi finiti o tolti restano qui {giorniCestino} giorni, poi spariscono per sempre.
                Lo vede solo l&apos;amministratore.
              </p>
            </div>
          </div>
          {cestino.length > 0 ? (
            <ul className="avv-elenco">{cestino.map(scheda)}</ul>
          ) : (
            <p className="adm-hint avv-vuoto">Il cestino è vuoto.</p>
          )}
        </section>
      )}

      {anteprima && <AvvisoPopup avviso={anteprima} onChiudi={chiudiAnteprima} anteprima />}
    </div>
  );
}
