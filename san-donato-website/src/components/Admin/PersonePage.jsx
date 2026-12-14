import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaUserPlus, FaExclamationCircle, FaCheckCircle, FaUsers,
  FaTimes, FaPlus, FaSearch, FaPencilAlt, FaKey, FaSave, FaChevronDown, FaUndo
} from "react-icons/fa";
import {
  listUtenti, createUtente, updateUtente, listSquadre,
  associaSquadra, dissociaSquadra, riapriRichiesta, AuthError
} from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useDialoghi } from "../../context/dialoghi";
import { RUOLI, elencoRuoli, nomeRuolo } from "../../utils/ruoli";
import SceltaRuoli from "./SceltaRuoli";
import Tendina from "./Tendina";
import Paginazione from "./Paginazione";
import { usePaginazione } from "../../hooks/usePaginazione";
import Ritratto from "./Ritratto";
import TestaPagina from "../Interna/TestaPagina";
import "../../css/Admin.css";
import "../../css/admin/Sistema.css";
import "../../css/Ritratto.css";

// Chi può essere associato a una squadra: la segreteria no, decide su
// tutte senza gestirne alcuna.
const GESTISCE_SQUADRE = ["admin", "editor", "coach"];

/*
 * Chi ha una scheda da iscritto: atleti e allenatori, che versano la quota
 * anche loro (vedi IscrizionePage).
 *
 * I loro dati, nome ed email compresi, li scrive solo la persona dalla
 * propria area: qui non si toccano (lo rifiuta anche il server). Allo staff
 * resta la password provvisoria. Ribadito dalla società il 28 settembre 2026.
 */
const HA_SCHEDA = ["atleta", "coach"];

function quandoAccesso(iso) {
  if (!iso) return { testo: "Mai entrato", allarme: true };

  const giorni = Math.floor((Date.now() - new Date(iso)) / 86400000);
  const data = new Date(iso).toLocaleDateString("it-IT", {
    day: "2-digit", month: "short", year: "numeric"
  });

  if (giorni === 0) return { testo: "Oggi", allarme: false };
  if (giorni === 1) return { testo: "Ieri", allarme: false };
  if (giorni < 60) return { testo: `${giorni} giorni fa`, allarme: false };

  // Oltre due mesi vale la pena accorgersene: o l'account non serve,
  // o la persona non è mai riuscita a usarlo.
  return { testo: `${data} (${Math.floor(giorni / 30)} mesi fa)`, allarme: true };
}

function dataBreve(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("it-IT", {
    day: "2-digit", month: "short", year: "numeric"
  });
}

/*
 * "Respinti" non è uno stato dell'account: in tabella quelle persone sono
 * "in_attesa" come chi aspetta ancora una risposta. La differenza sta
 * sull'ultima richiesta di iscrizione, e per chi guarda è enorme — uno
 * aspetta, l'altro si è già sentito dire di no e non ha modo di riprovare.
 */
const STATI = [
  { valore: "", etichetta: "Tutti" },
  { valore: "attivo", etichetta: "Attivi" },
  { valore: "in_attesa", etichetta: "In attesa" },
  { valore: "respinto", etichetta: "Respinti" },
  { valore: "sospeso", etichetta: "Sospesi" }
];

/**
 * Vero se la persona sta sotto a quel filtro di stato ("" = tutti).
 * Una regola sola, usata sia per filtrare sia per contare: il numerino
 * sulla pillola non può dire una cosa e l'elenco un'altra.
 */
function nelloStato(p, stato) {
  if (!stato) return true;
  if (stato === "respinto") return eRespinto(p);
  // "In attesa" vuol dire che una risposta deve ancora arrivare: chi
  // se l'è già sentita dire di no ha una voce sua.
  if (stato === "in_attesa") return p.stato === "in_attesa" && !eRespinto(p);
  return p.stato === stato;
}

/**
 * Vero se questa persona è ferma per un rifiuto.
 *
 * Serve anche che l'account non sia attivo. Nel flusso vero le due cose
 * vanno insieme — un rifiuto lascia l'account "in_attesa" — ma chi è già
 * dentro a una squadra e si è visto respingere la domanda per un SECONDO
 * sport non è bloccato da niente: scrivergli "richiesta respinta" accanto
 * ad "Attivo" direbbe due cose che si contraddicono.
 */
function eRespinto(persona) {
  return persona.richiesta?.stato === "rifiutata" && persona.stato !== "attivo";
}

/** Una voce "etichetta / valore" della scheda. */
function Dato({ etichetta, children }) {
  return (
    <div className="adm-dato">
      <dt className="adm-dato-etichetta">{etichetta}</dt>
      <dd className="adm-dato-valore">{children}</dd>
    </div>
  );
}

export default function PersonePage() {
  const navigate = useNavigate();
  const { user, sessionExpired } = useAuth();

  // Segreteria e amministratori: sono i due ruoli con "iscrizioni.decidi_tutte".
  const decideIscrizioni = (user?.capabilities ?? []).includes("iscrizioni.decidi_tutte");
  const { avvisa, conferma, chiediTesto } = useDialoghi();

  const [persone, setPersone] = useState([]);
  const [squadre, setSquadre] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");
  const [nuovo, setNuovo] = useState(null);

  /** L'account che si sta modificando, con i campi in corso di scrittura. */
  // Quale scheda e aperta: una sola per volta, perche aprirle tutte
  // riporterebbe alla pagina lunghissima di prima.
  const [apertaId, setApertaId] = useState(null);

  const [modifica, setModifica] = useState(null);
  const [salvataggio, setSalvataggio] = useState(false);

  // Ricerca e filtri lavorano sui dati già scaricati: con qualche centinaio
  // di persone chiedere al server a ogni lettera sarebbe uno spreco, e la
  // risposta arriverebbe più lenta di quanto si digita.
  const [ricerca, setRicerca] = useState("");
  const [filtroRuolo, setFiltroRuolo] = useState("");
  const [filtroStato, setFiltroStato] = useState("");

  const gestisciErrore = useCallback((err) => {
    if (err instanceof AuthError) {
      sessionExpired();
      navigate("/login", { replace: true });
      return;
    }
    setErrore(err.message || "Operazione non riuscita.");
    avvisa(err.message || "Operazione non riuscita.", "errore");
  }, [navigate, sessionExpired, avvisa]);

  const ricarica = useCallback(() => {
    // Promise.all e non due await in fila: le due richieste sono
    // indipendenti, e in sequenza costerebbero il doppio dell'attesa.
    return Promise.all([listUtenti(), listSquadre()])
      .then(([elencoPersone, elencoSquadre]) => {
        setPersone(elencoPersone);
        setSquadre(elencoSquadre);
        setCaricamento(false);
      })
      .catch((err) => {
        gestisciErrore(err);
        setCaricamento(false);
      });
  }, [gestisciErrore]);

  // L'effetto non tocca lo stato in modo sincrono: gli aggiornamenti
  // avvengono solo quando le richieste tornano.
  useEffect(() => { ricarica(); }, [ricarica]);

  /* ---------- Modifica dei dati ---------- */

  const apriModifica = (persona) => setModifica({
    id: persona.id,
    nome: persona.nome ?? "",
    cognome: persona.cognome ?? "",
    email: persona.email
  });

  const salvaModifica = async (evento) => {
    evento.preventDefault();
    setErrore("");
    setSalvataggio(true);

    try {
      await updateUtente({
        id: modifica.id,
        nome: modifica.nome.trim(),
        cognome: modifica.cognome.trim(),
        email: modifica.email.trim().toLowerCase()
      });
      avvisa("Dati aggiornati.");
      setModifica(null);
      await ricarica();
    } catch (err) {
      gestisciErrore(err);
    } finally {
      setSalvataggio(false);
    }
  };

  const nuovaPassword = async (persona) => {
    const password = await chiediTesto({
      titolo: `Nuova password per ${persona.nomeCompleto}`,
      testo: "Almeno 10 caratteri. Gliela dovrai consegnare a voce o su un canale "
        + "sicuro: il sito non la manda a nessuno. Al primo accesso dovrà cambiarla.",
      etichetta: "Password provvisoria",
      monolinea: true,
      obbligatorio: true,
      conferma: "Imposta",
      massimo: 200
    });
    if (password === null) return;

    if (password.length < 10) {
      avvisa("La password deve avere almeno 10 caratteri.", "errore");
      return;
    }

    try {
      await updateUtente({ id: persona.id, password });
      // Permanente: dentro c'è una password da copiare, e un avviso che
      // sparisce da solo dopo quattro secondi se la porterebbe via.
      avvisa(
        `Password di ${persona.nomeCompleto}: ${password} — consegnagliela adesso.`,
        "ok",
        { permanente: true }
      );
      await ricarica();
    } catch (err) {
      gestisciErrore(err);
    }
  };

  /* ---------- Ruolo, stato, squadre ---------- */

  /* I ruoli si spuntano e poi si salvano, tutti insieme: salvando a ogni
     spunta, passare da atleta ad allenatore vorrebbe dire attraversare un
     momento in cui la persona è tutte e due le cose, o nessuna. */
  const [bozzaRuoli, setBozzaRuoli] = useState(null); // { id, ruoli }
  const ruoliScelti = (persona) => (bozzaRuoli?.id === persona.id ? bozzaRuoli.ruoli : persona.ruoli);
  const ruoliCambiati = (persona) => {
    const scelti = ruoliScelti(persona);
    return scelti.length !== persona.ruoli.length || scelti.some((r) => !persona.ruoli.includes(r));
  };

  const salvaRuoli = async (persona) => {
    const ruoli = ruoliScelti(persona);
    const aggiunti = ruoli.filter((r) => !persona.ruoli.includes(r));
    const tolti = persona.ruoli.filter((r) => !ruoli.includes(r));

    // Cambia cosa quella persona può fare sul sito: chi diventa
    // amministratore da quel momento tocca tutto. Si dice cosa cambia, e si
    // chiede.
    const ok = await conferma({
      titolo: `${persona.nomeCompleto}: ${elencoRuoli(ruoli)}?`,
      testo: [
        aggiunti.length && `Si aggiunge: ${elencoRuoli(aggiunti)}.`,
        tolti.length && `Si toglie: ${elencoRuoli(tolti)}.`,
        tolti.includes("atleta") && persona.stato === "in_attesa"
          && "Non aspetta più una squadra: la sua richiesta di iscrizione esce dalla coda.",
        ruoli.length > 1 && "Passa da un ruolo all'altro dalla barra in alto, con lo stesso account."
      ].filter(Boolean).join(" "),
      conferma: "Salva i ruoli",
      pericolo: aggiunti.includes("admin")
    });
    if (!ok) return;

    setErrore("");
    setSalvataggio(true);
    try {
      await updateUtente({ id: persona.id, ruoli });
      avvisa(`${persona.nomeCompleto}: ${elencoRuoli(ruoli)}.`);
      setBozzaRuoli(null);
      await ricarica();
    } catch (err) {
      gestisciErrore(err);
    } finally {
      setSalvataggio(false);
    }
  };

  const cambiaStato = async (persona) => {
    const sospeso = persona.stato === "sospeso";

    const ok = await conferma({
      titolo: sospeso ? "Riammettere questa persona?" : "Sospendere questo account?",
      testo: sospeso
        ? `${persona.nomeCompleto} torna a poter entrare nell'area riservata.`
        : `${persona.nomeCompleto} non potrà più entrare e le sue sessioni aperte `
          + "cadono subito. Quello che ha scritto resta al suo posto, con il suo nome.",
      conferma: sospeso ? "Riammetti" : "Sospendi",
      pericolo: !sospeso
    });
    if (!ok) return;

    setErrore("");
    try {
      await updateUtente({ id: persona.id, stato: sospeso ? "attivo" : "sospeso" });
      avvisa(
        sospeso
          ? `${persona.nomeCompleto} può entrare di nuovo.`
          : `${persona.nomeCompleto} non può più entrare. Le sue notizie restano.`
      );
      await ricarica();
    } catch (err) {
      gestisciErrore(err);
    }
  };

  const associa = async (persona, squadraId) => {
    if (!squadraId) return;
    setErrore("");
    try {
      await associaSquadra(persona.id, Number(squadraId));
      await ricarica();
    } catch (err) {
      gestisciErrore(err);
    }
  };

  const dissocia = async (persona, squadra) => {
    const ok = await conferma({
      titolo: `Togliere ${persona.nomeCompleto} da ${squadra.nome}?`,
      testo: "Smetterà di poterne gestire eventi e materiale. Gli eventi già "
        + "inseriti restano nel calendario.",
      conferma: "Togli",
      pericolo: true
    });
    if (!ok) return;

    setErrore("");
    try {
      await dissociaSquadra(persona.id, squadra.id);
      avvisa(`${persona.nomeCompleto} non gestisce più ${squadra.nome}.`, "info");
      await ricarica();
    } catch (err) {
      gestisciErrore(err);
    }
  };

  const creaPersona = async (evento) => {
    evento.preventDefault();
    setErrore("");

    try {
      await createUtente({
        email: nuovo.email.trim().toLowerCase(),
        ruoli: nuovo.ruoli,
        nome: nuovo.nome.trim() || undefined,
        cognome: nuovo.cognome.trim() || undefined,
        password: nuovo.password
      });

      avvisa(
        `Account creato per ${nuovo.email}, password "${nuovo.password}". ` +
        "Comunicagliela a voce o su un canale sicuro: il sito non la manda.",
        "ok",
        { permanente: true }
      );
      setNuovo(null);
      await ricarica();
    } catch (err) {
      gestisciErrore(err);
    }
  };

  /**
   * Rimette in coda la richiesta di chi è stato respinto.
   *
   * È l'unica via d'uscita per quell'account: con l'email già presa non
   * ci si può registrare una seconda volta, quindi senza questo pulsante
   * un "no" dato per sbaglio è definitivo.
   */
  const riabilita = async (persona) => {
    const ok = await conferma({
      titolo: `Riaprire la richiesta di ${persona.nomeCompleto}?`,
      testo: `Torna fra quelle da decidere, per ${persona.richiesta.sport}, e il `
        + "motivo del rifiuto viene cancellato. Del rifiuto resta traccia nel registro.",
      conferma: "Riapri"
    });
    if (!ok) return;

    try {
      await riapriRichiesta(persona.richiesta.id);
      await ricarica();
      avvisa(`La richiesta di ${persona.nomeCompleto} è di nuovo in attesa.`);
    } catch (err) {
      gestisciErrore(err);
    }
  };

  /* ---------- Filtri ---------- */

  const visibili = useMemo(() => {
    const cercato = ricerca.trim().toLowerCase();

    return persone.filter((p) => {
      if (filtroRuolo && !p.ruoli.includes(filtroRuolo)) return false;
      if (!nelloStato(p, filtroStato)) return false;
      if (!cercato) return true;

      // Si cerca anche fra le squadre: "chi c'è negli Allievi" è una domanda
      // che ci si fa più spesso di quanto sembri.
      return (
        p.nomeCompleto.toLowerCase().includes(cercato) ||
        p.email.toLowerCase().includes(cercato) ||
        p.squadre.some((s) => s.nome.toLowerCase().includes(cercato))
      );
    });
  }, [persone, ricerca, filtroRuolo, filtroStato]);

  /* Quanti sotto a ogni pillola di stato, dentro al ruolo scelto: "In
     attesa 4" dice se c'è da fare prima ancora di toccare il filtro. */
  const quantiPerStato = useMemo(() => {
    const delRuolo = filtroRuolo ? persone.filter((p) => p.ruoli.includes(filtroRuolo)) : persone;
    return Object.fromEntries(STATI.map((s) => [s.valore, delRuolo.filter((p) => nelloStato(p, s.valore)).length]));
  }, [persone, filtroRuolo]);

  const opzioniSquadra = useMemo(() => [...squadre]
    .sort((a, b) => a.sport.localeCompare(b.sport) || a.nome.localeCompare(b.nome)),
    [squadre]);

  const { pagina, pagine, setPagina, visibili: dellaPagina, totale } = usePaginazione(visibili, 25);

  if (caricamento) {
    return (
      <div className="adm-loading">
        <div className="adm-spinner" />
        <p>Caricamento delle persone…</p>
      </div>
    );
  }

  const filtrato = Boolean(ricerca.trim() || filtroRuolo || filtroStato);

  return (
    <div className="adm-page ute-pagina">
      <TestaPagina icona={FaUsers} campo="Pallavolo">
        <div className="adm-head-left">
          <h1 className="adm-page-title">Utenti</h1>
          <p className="adm-page-sub">
            {filtrato
              ? `${visibili.length} di ${persone.length}`
              : `${persone.length} account`}
            {" "}· chi entra nel sito, con quali ruoli e su quali squadre.
            Con la freccia accanto a una persona le cambi ruoli, squadre o
            password. I dati di atleti e allenatori li scrivono solo loro.
            In fondo all&apos;elenco chi non entra da tempo.
          </p>
        </div>

        <div className="adm-head-actions">
          <button
            type="button"
            className="adm-btn adm-btn-primary"
            onClick={() => setNuovo({ email: "", ruoli: ["coach"], nome: "", cognome: "", password: "" })}
          >
            <FaUserPlus /> Nuovo account
          </button>
        </div>
      </TestaPagina>

      {errore && (
        <div className="adm-alert adm-alert-error" role="alert">
          <FaExclamationCircle /> <span>{errore}</span>
        </div>
      )}

      {nuovo && (
        <form className="adm-panel adm-nuovo-utente" onSubmit={creaPersona}>
          <h2 className="adm-panel-title">Nuovo account</h2>

          <label className="adm-field">
            <span className="adm-label">Email</span>
            <input
              type="email"
              className="adm-input"
              value={nuovo.email}
              onChange={(e) => setNuovo({ ...nuovo, email: e.target.value })}
              required
              autoFocus
            />
          </label>

          <div className="adm-field">
            <span className="adm-label">Ruoli</span>
            <SceltaRuoli
              scelti={nuovo.ruoli}
              onChange={(ruoli) => setNuovo({ ...nuovo, ruoli })}
              nome="questo account"
            />
          </div>

          <div className="adm-due-colonne">
            <label className="adm-field">
              <span className="adm-label">Nome</span>
              <input
                type="text"
                className="adm-input"
                value={nuovo.nome}
                onChange={(e) => setNuovo({ ...nuovo, nome: e.target.value })}
              />
            </label>

            <label className="adm-field">
              <span className="adm-label">Cognome</span>
              <input
                type="text"
                className="adm-input"
                value={nuovo.cognome}
                onChange={(e) => setNuovo({ ...nuovo, cognome: e.target.value })}
              />
            </label>
          </div>

          <label className="adm-field">
            <span className="adm-label">Password provvisoria</span>
            <input
              type="text"
              className="adm-input"
              value={nuovo.password}
              onChange={(e) => setNuovo({ ...nuovo, password: e.target.value })}
              minLength={10}
              required
            />
            <span className="adm-hint">
              Almeno 10 caratteri. È in chiaro apposta: va copiata e consegnata,
              e la persona potrà farsela cambiare.
            </span>
          </label>

          <div className="adm-head-actions">
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setNuovo(null)}>
              Annulla
            </button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={nuovo.ruoli.length === 0}>
              <FaPlus /> Crea
            </button>
          </div>
        </form>
      )}

      {/* Con centocinquanta righe, trovare una persona scorrendo è una
          piccola tortura. La ricerca lavora sui dati già in pagina. */}
      <div className="adm-toolbar">
        <div className="adm-search">
          <FaSearch className="adm-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="adm-input"
            value={ricerca}
            onChange={(e) => setRicerca(e.target.value)}
            placeholder="Cerca per nome, email o squadra…"
            aria-label="Cerca fra le persone"
          />
        </div>

        <Tendina
          className="adm-filter-select"
          valore={filtroRuolo}
          onChange={setFiltroRuolo}
          opzioni={[
            { valore: "", etichetta: "Tutti i ruoli" },
            ...RUOLI.map((r) => ({ valore: r.valore, etichetta: r.etichetta }))
          ]}
          segnaposto="Tutti i ruoli"
          etichettaAria="Filtra per ruolo"
        />

        <div className="adm-chip-group ute-stati" role="group" aria-label="Filtra per stato">
          {STATI.map((s) => (
            <button
              key={s.valore}
              type="button"
              className={`adm-chip ${filtroStato === s.valore ? "is-active" : ""}`}
              onClick={() => setFiltroStato(s.valore)}
              aria-pressed={filtroStato === s.valore}
            >
              {s.etichetta}
              <span className="ute-quanti">{quantiPerStato[s.valore]}</span>
            </button>
          ))}
        </div>
      </div>

      {visibili.length === 0 ? (
        <div className="adm-vuoto-amico">
          <span className="adm-vuoto-icona"><FaUsers /></span>
          <h2>{persone.length === 0 ? "Nessun account" : "Nessuno trovato"}</h2>
          <p>
            {persone.length === 0
              ? "Crea il primo account con il pulsante in alto."
              : "Nessuno corrisponde a questa ricerca: prova con un'altra parola o togli un filtro."}
          </p>
        </div>
      ) : (
        <div className="adm-tabella-scorrevole">
          {/* adm-tabella-persone: sul telefono ogni riga diventa una scheda */}
          <table className="adm-tabella adm-tabella-persone">
            <thead>
              <tr>
                <th scope="col">Persona</th>
                <th scope="col">Ruoli</th>
                <th scope="col">Stato</th>
                <th scope="col">Ultimo accesso</th>
                <th scope="col" className="adm-col-azioni">
                  <span className="adm-solo-lettori">Azioni</span>
                </th>
              </tr>
            </thead>

            <tbody>
              {dellaPagina.map((persona) => {
                const accesso = quandoAccesso(persona.ultimoAccesso);
                const seStesso = persona.id === user?.id;
                const puoAvereSquadre = persona.ruoli.some((r) => GESTISCE_SQUADRE.includes(r));
                const inModifica = modifica?.id === persona.id;
                const aperta = apertaId === persona.id || inModifica;

                return [
                  <tr
                    key={persona.id}
                    className={`adm-riga ${aperta ? "is-aperta" : ""} ${persona.stato === "sospeso" ? "is-spento" : ""}`}
                  >
                    {/* Foto a sinistra del nome: in un elenco di
                        centocinquanta account si scorre con l'occhio, e una
                        colonna di sole parole obbliga a leggerle tutte. */}
                    <td className="adm-cella-persona">
                      <Ritratto
                        nome={persona.nomeCompleto}
                        url={persona.immagineUrl}
                        dimensione="s"
                      />

                      <span className="adm-cella-testi">
                        <span className="adm-cella-nome">
                          {persona.nomeCompleto}
                          {seStesso && <span className="adm-role-tag adm-tag-ok">tu</span>}
                        </span>
                        <a href={`mailto:${persona.email}`} className="adm-cella-email">
                          {persona.email}
                        </a>
                      </span>
                    </td>

                    <td>
                      <span className="adm-role-tags">
                        {persona.ruoli.map((r) => <span key={r} className="adm-role-tag">{nomeRuolo(r)}</span>)}
                      </span>
                    </td>

                    <td>
                      {persona.stato === "sospeso" && (
                        <span className="adm-status adm-status-respinta">Sospeso</span>
                      )}
                      {persona.stato === "in_attesa" && !eRespinto(persona) && (
                        <span className="adm-status adm-status-draft">In attesa</span>
                      )}
                      {eRespinto(persona) && (
                        <span
                          className="adm-status adm-status-respinta"
                          title={persona.richiesta.motivoRifiuto || "Nessun motivo indicato"}
                        >
                          Richiesta respinta
                        </span>
                      )}
                      {persona.stato === "attivo" && !persona.deveCambiarePassword && (
                        <span className="adm-status adm-status-publish">Attivo</span>
                      )}
                      {persona.deveCambiarePassword && (
                        <span className="adm-status adm-status-pending" title="Deve ancora scegliere una password sua">
                          Password da cambiare
                        </span>
                      )}
                    </td>

                    <td className={accesso.allarme ? "adm-accesso-vecchio" : ""}>
                      {accesso.testo}
                    </td>

                    <td className="adm-col-azioni">
                      <button
                        type="button"
                        className="adm-icon-btn adm-utente-apri"
                        onClick={() => { setModifica(null); setApertaId(aperta ? null : persona.id); }}
                        aria-expanded={aperta}
                        aria-label={`${aperta ? "Chiudi" : "Apri"} la scheda di ${persona.nomeCompleto}`}
                        title={aperta ? "Chiudi" : "Apri"}
                      >
                        <FaChevronDown />
                      </button>
                    </td>
                  </tr>,

                  /* La riga dei dettagli è una riga a sé che occupa tutte le
                     colonne: dentro a una cella della riga principale la
                     tabella si deformerebbe, e ogni scheda aperta cambierebbe
                     la larghezza delle colonne di tutte le altre. */
                  aperta && (
                    <tr key={`${persona.id}-dettaglio`} className="adm-riga-dettaglio">
                      <td colSpan={5}>
                        {inModifica ? (
                          <form onSubmit={salvaModifica} aria-labelledby={`account-${persona.id}`}>
                            {/* Un titolo che dice cosa si sta cambiando:
                                senza, tre caselle comparse al posto della
                                scheda non si capiva se fossero già il
                                modulo o ancora la scheda da leggere. */}
                            <p className="adm-gruppo-titolo" id={`account-${persona.id}`}>
                              Dati dell&apos;account di {persona.nomeCompleto}
                            </p>
                            <div className="adm-campi">
                              <label className="adm-field">
                                <span className="adm-label">Nome</span>
                                <input
                                  type="text"
                                  className="adm-input"
                                  value={modifica.nome}
                                  maxLength={80}
                                  onChange={(e) => setModifica({ ...modifica, nome: e.target.value })}
                                  autoFocus
                                  disabled={salvataggio}
                                />
                              </label>

                              <label className="adm-field">
                                <span className="adm-label">Cognome</span>
                                <input
                                  type="text"
                                  className="adm-input"
                                  value={modifica.cognome}
                                  maxLength={80}
                                  onChange={(e) => setModifica({ ...modifica, cognome: e.target.value })}
                                  disabled={salvataggio}
                                />
                              </label>

                              <label className="adm-field adm-campo-largo">
                                <span className="adm-label">Email</span>
                                <input
                                  type="email"
                                  className="adm-input"
                                  value={modifica.email}
                                  maxLength={255}
                                  onChange={(e) => setModifica({ ...modifica, email: e.target.value })}
                                  required
                                  disabled={salvataggio}
                                />
                                <span className="adm-hint">
                                  È anche il nome con cui entra: cambiandola, il prossimo
                                  accesso va fatto con quella nuova.
                                </span>
                              </label>
                            </div>

                            <div className="adm-scheda-azioni">
                              <button
                                type="button"
                                className="adm-btn adm-btn-ghost"
                                onClick={() => setModifica(null)}
                                disabled={salvataggio}
                              >
                                Annulla
                              </button>
                              <button type="submit" className="adm-btn adm-btn-primary" disabled={salvataggio}>
                                <FaSave /> {salvataggio ? "Salvataggio…" : "Salva"}
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="adm-dettaglio-griglia">
                            <div className="adm-dettaglio-parte">
                              <span className="adm-dato-etichetta">Ruoli</span>
                              <SceltaRuoli
                                scelti={ruoliScelti(persona)}
                                onChange={(ruoli) => setBozzaRuoli({ id: persona.id, ruoli })}
                                // Togliersi da soli l'amministrazione lascerebbe
                                // il sito senza nessuno che possa rimediare
                                bloccato={seStesso ? "admin" : null}
                                disabilitato={salvataggio}
                                nome={persona.nomeCompleto}
                              />
                              {ruoliCambiati(persona) && (
                                <div className="srl-azioni">
                                  <button
                                    type="button"
                                    className="adm-btn adm-btn-ghost"
                                    onClick={() => setBozzaRuoli(null)}
                                    disabled={salvataggio}
                                  >
                                    Annulla
                                  </button>
                                  <button
                                    type="button"
                                    className="adm-btn adm-btn-primary"
                                    onClick={() => salvaRuoli(persona)}
                                    disabled={salvataggio || ruoliScelti(persona).length === 0}
                                  >
                                    <FaSave /> Salva i ruoli
                                  </button>
                                </div>
                              )}
                              {ruoliScelti(persona).length === 0 && (
                                <span className="adm-hint">Serve almeno un ruolo.</span>
                              )}
                              <span className="adm-hint">
                                Account creato il {dataBreve(persona.creatoIl)}.
                              </span>
                            </div>

                            {puoAvereSquadre && (
                              <div className="adm-dettaglio-parte">
                                <span className="adm-dato-etichetta">Squadre che gestisce</span>

                                <div className="adm-squadre-riga">
                                  {persona.squadre.map((s) => (
                                    <span key={s.id} className="adm-chip adm-chip-squadra">
                                      {s.nome}
                                      <button
                                        type="button"
                                        onClick={() => dissocia(persona, s)}
                                        title={`Togli ${persona.nomeCompleto} da ${s.nome}`}
                                      >
                                        <FaTimes />
                                      </button>
                                    </span>
                                  ))}

                                  {/* La tendina resta sempre sul segnaposto:
                                      non mostra una scelta, esegue un'azione. */}
                                  <Tendina
                                    className="tnd-mini"
                                    valore=""
                                    onChange={(v) => associa(persona, v)}
                                    opzioni={opzioniSquadra
                                      .filter((s) => !persona.squadre.some((p) => p.id === s.id))
                                      .map((s) => ({
                                        valore: String(s.id),
                                        etichetta: s.nome,
                                        gruppo: s.sport === "Societa" ? "Società" : s.sport,
                                        colore: s.colore
                                      }))}
                                    segnaposto="+ squadra…"
                                    vuoto="Già in tutte le squadre."
                                    sovrapposta
                                    etichettaAria={`Aggiungi una squadra a ${persona.nomeCompleto}`}
                                  />
                                </div>
                              </div>
                            )}

                            <div className="adm-dettaglio-parte adm-dettaglio-azioni">
                              <span className="adm-dato-etichetta">Azioni</span>

                              <div className="adm-scheda-azioni">
                                {/* Solo per gli account dello staff: i dati
                                    di atleti e allenatori sono loro. */}
                                {!persona.ruoli.some((r) => HA_SCHEDA.includes(r)) && (
                                  <button
                                    type="button"
                                    className="adm-btn adm-btn-secondary"
                                    onClick={() => apriModifica(persona)}
                                    title="Nome, cognome ed email con cui entra"
                                  >
                                    <FaPencilAlt /> Modifica i dati
                                  </button>
                                )}

                                <button
                                  type="button"
                                  className="adm-btn adm-btn-ghost"
                                  onClick={() => nuovaPassword(persona)}
                                >
                                  <FaKey /> Nuova password
                                </button>

                                <button
                                  type="button"
                                  className="adm-btn adm-btn-ghost"
                                  onClick={() => cambiaStato(persona)}
                                  disabled={seStesso}
                                  title={seStesso ? "Non puoi disattivare il tuo account" : ""}
                                >
                                  {persona.stato === "sospeso" ? "Riammetti" : "Sospendi"}
                                </button>

                                {/* Solo a chi decide sulle iscrizioni:
                                    annullare il no di qualcun altro sta un
                                    gradino sopra all'amministrazione di un
                                    account. */}
                                {eRespinto(persona) && decideIscrizioni && (
                                  <button
                                    type="button"
                                    className="adm-btn adm-btn-secondary"
                                    onClick={() => riabilita(persona)}
                                  >
                                    <FaUndo /> Riapri la richiesta
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                ];
              })}
            </tbody>
          </table>
        </div>
      )}

      <Paginazione
        pagina={pagina}
        pagine={pagine}
        onCambia={setPagina}
        totale={totale}
        nome={["account", "account"]}
      />
    </div>
  );
}
