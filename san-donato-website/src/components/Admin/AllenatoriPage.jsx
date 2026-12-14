import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  FaSearch, FaChalkboardTeacher, FaExclamationCircle, FaEuroSign,
  FaArrowRight, FaCheckCircle, FaUserClock, FaIdCard
} from "react-icons/fa";
import { listConQuotaFissa, AuthError } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useArea } from "../../context/area";
import { useDialoghi } from "../../context/dialoghi";
import { useNovita } from "../../context/novita";
import { useStagione } from "../../context/stagione";
import { euro } from "../../utils/soldi";
import Ritratto from "./Ritratto";
import LinguetteFiltro from "./LinguetteFiltro";
import TestaPagina from "../Interna/TestaPagina";
import "../../css/Admin.css";
import "../../css/Ritratto.css";
import "../../css/admin/Persone.css";

/**
 * Gli allenatori, oppure i soci che non giocano: tutti e solo loro, con la
 * loro quota.
 *
 * Sono iscritti come gli altri, ma nell'elenco degli atleti non compaiono:
 * quello nasce dalle squadre in cui si gioca. Qui la segreteria li vede e sa chi
 * ha già versato. Due voci di menu e una pagina sola, perché la domanda è la
 * stessa: cambiano i nomi e una colonna.
 *
 * La quota, che è fissa, gliela assegna il server aprendo questa pagina: vale
 * anche per chi nel sito non è mai entrato.
 */

const TESTI = {
  allenatori: {
    Icona: FaChalkboardTeacher,
    titolo: "Allenatori",
    uno: "allenatore",
    molti: "allenatori",
    cosa: "con le squadre che seguono e la loro quota",
    nessuno: "Nessun account ha il ruolo di allenatore",
    cerca: "Cerca per nome, email o squadra…",
    vuotoTitolo: "Ancora nessun allenatore",
    vuotoTesto: "Un account diventa allenatore dalla sezione Utenti: da lì gli si dà il ruolo e le squadre."
  },
  soci: {
    Icona: FaIdCard,
    titolo: "Soci",
    uno: "socio che non gioca",
    molti: "soci che non giocano",
    cosa: "con i recapiti e la loro quota",
    nessuno: "Nessuno è segnato come socio che non gioca",
    cerca: "Cerca per nome o email…",
    vuotoTitolo: "Ancora nessun socio",
    vuotoTesto: "Dirigenti, accompagnatori e sostenitori si registrano come tutti: da Richieste si tocca \"Non gioca\", e compaiono qui. Oppure si crea l'account da lì."
  }
};

const FILTRI = [
  { chiave: "", etichetta: "Tutti" },
  { chiave: "da_versare", etichetta: "Da versare" },
  { chiave: "mai_entrati", etichetta: "Mai entrati nel sito" }
];

function residuo(a) {
  if (a.dovutoCentesimi == null) return null;
  return a.dovutoCentesimi - a.versatoCentesimi;
}

export default function AllenatoriPage({ chi = "allenatori" }) {
  const navigate = useNavigate();
  const area = useArea();
  const t = TESTI[chi];
  const { sessionExpired } = useAuth();
  const { avvisa } = useDialoghi();
  const { stagioneId } = useStagione();
  const { versione } = useNovita();

  const [persone, setPersone] = useState([]);
  const [stagione, setStagione] = useState(null);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");
  const [ricerca, setRicerca] = useState("");
  // Dalla home si arriva già filtrati: ?quota=da_versare
  const [parametri] = useSearchParams();
  const [filtro, setFiltro] = useState(() => (parametri.get("quota") === "da_versare" ? "da_versare" : ""));

  const gestisciErrore = useCallback((err) => {
    if (err instanceof AuthError) {
      sessionExpired();
      navigate("/login", { replace: true });
      return;
    }
    setErrore(err.message || "Caricamento non riuscito.");
    avvisa(err.message || "Caricamento non riuscito.", "errore");
  }, [navigate, sessionExpired, avvisa]);

  useEffect(() => {
    let attivo = true;
    listConQuotaFissa(chi, { stagioneId })
      .then(({ persone: elenco, stagione: s }) => {
        if (!attivo) return;
        setPersone(elenco);
        setStagione(s);
        setCaricamento(false);
      })
      .catch((err) => {
        if (!attivo) return;
        gestisciErrore(err);
        setCaricamento(false);
      });
    return () => { attivo = false; };
  }, [chi, gestisciErrore, stagioneId, versione]);

  const conConto = useMemo(
    () => persone.map((a) => ({ ...a, manca: residuo(a) })),
    [persone]
  );

  const visibili = useMemo(() => {
    const cercato = ricerca.trim().toLowerCase();
    return conConto.filter((a) => {
      if (filtro === "da_versare" && !(a.manca > 0)) return false;
      if (filtro === "mai_entrati" && a.ultimoAccesso) return false;
      if (!cercato) return true;
      return `${a.nomeCompleto} ${a.email} ${a.allena.map((s) => s.nome).join(" ")}`
        .toLowerCase().includes(cercato);
    });
  }, [conConto, ricerca, filtro]);

  const riepilogo = useMemo(() => ({
    daVersare: conConto.filter((a) => a.manca > 0).length,
    daIncassare: conConto.reduce((s, a) => s + (a.manca > 0 ? a.manca : 0), 0),
    maiEntrati: conConto.filter((a) => !a.ultimoAccesso).length
  }), [conConto]);

  if (caricamento) {
    return (
      <div className="adm-page" aria-busy="true" aria-label={`Caricamento: ${t.titolo}`}>
        <span className="adm-sagoma adm-sagoma-titolo" />
        <span className="adm-sagoma adm-sagoma-riga" style={{ width: "40%" }} />
        <span className="adm-sagoma adm-sagoma-scheda" />
        <span className="adm-sagoma adm-sagoma-scheda" />
      </div>
    );
  }

  const voci = FILTRI.map((f) => ({
    ...f,
    conta: f.chiave === "" ? persone.length
      : f.chiave === "da_versare" ? riepilogo.daVersare
        : riepilogo.maiEntrati,
    tono: f.chiave === "" ? undefined : "attenzione"
  }));

  const azzera = () => { setFiltro(""); setRicerca(""); };

  return (
    <div className="adm-page prs-pagina">
      <TestaPagina icona={t.Icona} campo="Pallavolo">
        <div className="adm-head-left">
          <h1 className="adm-page-title">{t.titolo}</h1>
          <p className="adm-page-sub">
            {persone.length === 0 ? t.nessuno : `${persone.length} ${persone.length === 1 ? t.uno : t.molti}, ${t.cosa}`}
            {stagione && ` · stagione ${stagione.nome}`}.
          </p>
        </div>
      </TestaPagina>

      {errore && (
        <div className="adm-alert adm-alert-error" role="alert">
          <FaExclamationCircle /> <span>{errore}</span>
        </div>
      )}

      {/* ---------- Da sistemare ----------
          Le stesse due domande dei filtri, dette come compiti e solo se
          c'è qualcosa: chi deve ancora versare, e chi non ha mai aperto il
          sito — quello va avvisato di persona, il sito da solo non lo
          raggiunge. */}
      {persone.length > 0 && (riepilogo.daVersare > 0 || riepilogo.maiEntrati > 0) ? (
        <section className="adm-sezione prs-da-fare" aria-labelledby="persone-da-fare">
          <div className="adm-sezione-testa">
            <div>
              <h2 className="adm-sezione-titolo" id="persone-da-fare">Da sistemare</h2>
              <p className="adm-sezione-sotto">Tocca una voce per vedere solo quelle persone.</p>
            </div>
          </div>
          <div className="adm-azioni-rapide">
            {riepilogo.daVersare > 0 && (
              <button
                type="button"
                className={`adm-tessera-azione ${filtro === "da_versare" ? "is-scelta" : ""}`}
                onClick={() => setFiltro(filtro === "da_versare" ? "" : "da_versare")}
                aria-pressed={filtro === "da_versare"}
              >
                <span className="adm-tessera-icona"><FaEuroSign aria-hidden="true" /></span>
                <span className="adm-tessera-titolo">
                  {riepilogo.daVersare === 1 ? "1 quota da versare" : `${riepilogo.daVersare} quote da versare`}
                </span>
                <span className="adm-tessera-testo">{euro(riepilogo.daIncassare)} ancora da incassare</span>
                <FaArrowRight className="adm-tessera-freccia" aria-hidden="true" />
              </button>
            )}
            {riepilogo.maiEntrati > 0 && (
              <button
                type="button"
                className={`adm-tessera-azione is-attenzione ${filtro === "mai_entrati" ? "is-scelta" : ""}`}
                onClick={() => setFiltro(filtro === "mai_entrati" ? "" : "mai_entrati")}
                aria-pressed={filtro === "mai_entrati"}
              >
                <span className="adm-tessera-icona"><FaUserClock aria-hidden="true" /></span>
                <span className="adm-tessera-titolo">
                  {riepilogo.maiEntrati === 1 ? "1 mai entrato nel sito" : `${riepilogo.maiEntrati} mai entrati nel sito`}
                </span>
                <span className="adm-tessera-testo">Non hanno visto la loro quota: vanno avvisati di persona</span>
                <FaArrowRight className="adm-tessera-freccia" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>
      ) : persone.length > 0 && (
        <p className="prs-tutto-ok" role="status">
          <FaCheckCircle aria-hidden="true" />
          <span><strong>Tutto in ordine.</strong> Hanno versato tutti la loro quota, e sono entrati nel sito.</span>
        </p>
      )}

      {persone.length > 0 && (
        <div className="prs-filtri">
          <LinguetteFiltro
            voci={voci}
            attiva={filtro}
            onCambia={setFiltro}
            etichetta="Chi mostrare"
          />
          <div className="prs-cerca">
            <div className="adm-search">
              <FaSearch className="adm-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="adm-input"
                value={ricerca}
                onChange={(e) => setRicerca(e.target.value)}
                placeholder={t.cerca}
                aria-label={t.cerca}
              />
            </div>
          </div>
        </div>
      )}

      {visibili.length === 0 ? (
        persone.length === 0 ? (
          <div className="adm-vuoto-amico">
            <span className="adm-vuoto-icona"><t.Icona aria-hidden="true" /></span>
            <h2>{t.vuotoTitolo}</h2>
            <p>{t.vuotoTesto}</p>
          </div>
        ) : (
          <div className="adm-vuoto-amico">
            <span className="adm-vuoto-icona">
              {filtro && !ricerca.trim() ? <FaCheckCircle aria-hidden="true" /> : <FaSearch aria-hidden="true" />}
            </span>
            <h2>
              {filtro === "da_versare" && !ricerca.trim() ? "Nessuna quota da versare"
                : filtro === "mai_entrati" && !ricerca.trim() ? "Sono entrati tutti"
                  : "Nessuno corrisponde"}
            </h2>
            <p>
              {filtro && !ricerca.trim()
                ? "Qui non c'è niente da sistemare."
                : "Prova a cercare in un altro modo, o togli i filtri."}
            </p>
            <button type="button" className="adm-btn adm-btn-primary" onClick={azzera}>
              Mostra tutti
            </button>
          </div>
        )
      ) : (
        <ul className="adm-atleti prs-elenco">
          {visibili.map((a) => (
            <li key={a.utenteId}>
              <div
                className={`adm-atleta-riga adm-allenatore-riga prs-riga ${
                  a.quotaCentesimi == null || !a.ultimoAccesso ? "is-attenzione" : ""
                }`}
              >
                <Ritratto nome={a.nomeCompleto} url={a.immagineUrl} dimensione="m" />

                <div className="adm-atleta-chi">
                  {/* La scheda è la stessa degli atleti, senza il certificato:
                      da lì si legge l'anagrafica e si cambia la quota */}
                  <Link to={`${area}/atleti/${a.utenteId}`} className="adm-atleta-nome prs-nome-link">{a.nomeCompleto}</Link>
                  <span className="adm-atleta-sotto">
                    <a href={`mailto:${a.email}`} className="adm-email">{a.email}</a>
                  </span>
                  {!a.ultimoAccesso && (
                    <span className="adm-atleta-nota adm-atleta-nota-attenzione">
                      <FaUserClock aria-hidden="true" /> mai entrato nel sito
                    </span>
                  )}
                </div>

                <div className="adm-atleta-cert prs-stato">
                  {chi === "soci" ? (
                    <>
                      <span className="prs-stato-cosa">Telefono</span>
                      {a.telefono
                        ? <a href={`tel:${a.telefono}`} className="prs-allena">{a.telefono}</a>
                        : <span className="prs-allena">Non l&apos;ha ancora scritto</span>}
                    </>
                  ) : (
                    <>
                      <span className="prs-stato-cosa">Allena</span>
                      <span className="prs-allena">
                        {a.allena.length ? a.allena.map((s) => s.nome).join(", ") : "Nessuna squadra affidata"}
                      </span>
                      {a.gioca.length > 0 && (
                        <span className="adm-atleta-nota">gioca in {a.gioca.join(", ")}</span>
                      )}
                    </>
                  )}
                </div>

                <div className="adm-atleta-quota prs-stato">
                  <span className="prs-stato-cosa">Quota</span>
                  {a.quotaCentesimi == null ? (
                    <span className="prs-pastiglia is-attenzione">
                      <FaEuroSign aria-hidden="true" /> Non impostata
                    </span>
                  ) : (
                    <>
                      <span className={`prs-pastiglia ${a.manca > 0 ? "is-aperta" : "is-ok"}`}>
                        <FaEuroSign aria-hidden="true" />
                        {a.manca > 0 ? `${euro(a.manca)} da versare` : "Saldata"}
                      </span>
                      <span className="adm-atleta-nota">
                        {euro(a.versatoCentesimi)} di {euro(a.dovutoCentesimi)}
                        {a.tipoQuota && ` · ${a.tipoQuota}`}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
