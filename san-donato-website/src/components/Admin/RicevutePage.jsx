import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaCheckCircle, FaExclamationCircle, FaExternalLinkAlt, FaReceipt, FaSearch, FaUndo } from "react-icons/fa";
import { decidiRicevuta, listRicevute, AuthError } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useArea } from "../../context/area";
import { useNovita } from "../../context/novita";
import { useDialoghi } from "../../context/dialoghi";
import { usePaginazione } from "../../hooks/usePaginazione";
import { euro } from "../../utils/soldi";
import { quantoFa } from "../../utils/fraQuanto";
import LinguetteFiltro from "./LinguetteFiltro";
import Paginazione from "./Paginazione";
import ControlloRicevuta, { ApriRicevuta } from "./ControlloRicevuta";
import TestaPagina from "../Interna/TestaPagina";
import "../../css/Admin.css";
import "../../css/admin/Persone.css";
import "../../css/admin/Ricevute.css";

const FILTRI = [
  { chiave: "da_controllare", etichetta: "Da controllare", tono: "attenzione" },
  { chiave: "confermata", etichetta: "Confermate" },
  { chiave: "respinta", etichetta: "Respinte" }
];

const giorno = (iso) => new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });

/**
 * Le ricevute dei pagamenti: il posto da cui entrano i versamenti.
 *
 * Si guardano una per una, dalla più vecchia. Confermarne una scrive il
 * versamento nei conti di quella persona; una conferma sbagliata si annulla da
 * "Confermate".
 */
export default function RicevutePage() {
  const navigate = useNavigate();
  const { sessionExpired } = useAuth();
  const area = useArea();
  const { versione, fresche } = useNovita();
  const { avvisa, conferma } = useDialoghi();

  const [stato, setStato] = useState("da_controllare");
  const [dati, setDati] = useState({ stato: null, ricevute: [], conti: {} });
  const [errore, setErrore] = useState("");
  const [ricerca, setRicerca] = useState("");
  const caricamento = dati.stato === null;

  const gestisciErrore = useCallback((err) => {
    if (err instanceof AuthError) {
      sessionExpired();
      navigate("/login", { replace: true });
      return;
    }
    setErrore(err.message || "Operazione non riuscita.");
    avvisa(err.message || "Operazione non riuscita.", "errore");
  }, [navigate, sessionExpired, avvisa]);

  const leggi = useCallback(() => listRicevute(stato)
    .then((d) => { setDati({ ...d, stato }); setErrore(""); })
    .catch((err) => { gestisciErrore(err); setDati((d) => ({ ...d, stato })); }), [stato, gestisciErrore]);

  useEffect(() => { leggi(); }, [leggi, versione]);

  const visibili = useMemo(() => {
    const cercato = ricerca.trim().toLowerCase();
    if (!cercato) return dati.ricevute;
    return dati.ricevute.filter((r) => `${r.nomeCompleto} ${r.email}`.toLowerCase().includes(cercato));
  }, [dati.ricevute, ricerca]);

  const { pagina, pagine, setPagina, visibili: dellaPagina, totale } = usePaginazione(visibili, 15);

  const riapri = async (r) => {
    const ok = await conferma({
      titolo: `Annullare la conferma di ${r.nomeCompleto}?`,
      testo: `Il versamento di ${euro(r.importoCentesimi)} sparisce dai suoi conti, e la ricevuta torna da controllare.`,
      conferma: "Annulla la conferma",
      pericolo: true
    });
    if (!ok) return;
    try {
      await decidiRicevuta(r.id, { azione: "riapri" });
      avvisa(`La ricevuta di ${r.nomeCompleto} è di nuovo da controllare.`, "info");
      await leggi();
    } catch (err) {
      gestisciErrore(err);
    }
  };

  if (caricamento) {
    return (
      <div className="adm-page" aria-busy="true" aria-label="Caricamento delle ricevute">
        <span className="adm-sagoma adm-sagoma-titolo" />
        <span className="adm-sagoma adm-sagoma-scheda" />
        <span className="adm-sagoma adm-sagoma-scheda" />
      </div>
    );
  }

  const aspettano = dati.conti.da_controllare ?? 0;

  return (
    <div className="adm-page">
      <TestaPagina icona={FaReceipt} campo="Basket">
        <div className="adm-head-left">
          <h1 className="adm-page-title">Ricevute</h1>
          <p className="adm-page-sub">
            {aspettano === 0
              ? "Niente da controllare. Quando qualcuno carica la ricevuta di un pagamento, compare qui."
              : `${aspettano === 1 ? "Una ricevuta aspetta" : `${aspettano} ricevute aspettano`} un controllo: confermandola, il versamento entra nei conti.`}
          </p>
        </div>
      </TestaPagina>

      {errore && (
        <div className="adm-alert adm-alert-error" role="alert"><FaExclamationCircle /> <span>{errore}</span></div>
      )}

      <div className="prs-filtri">
        <LinguetteFiltro
          voci={FILTRI.map((f) => ({ ...f, conta: dati.conti[f.chiave] ?? 0 }))}
          attiva={stato}
          onCambia={(s) => { setStato(s); setPagina(1); }}
          etichetta="Quali ricevute mostrare"
        />
        <div className="prs-cerca">
          <div className="adm-search">
            <FaSearch className="adm-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="adm-input"
              value={ricerca}
              onChange={(e) => setRicerca(e.target.value)}
              placeholder="Cerca per nome o email…"
              aria-label="Cerca fra le ricevute"
            />
          </div>
        </div>
      </div>

      {visibili.length === 0 ? (
        <div className="adm-vuoto-amico">
          <span className="adm-vuoto-icona">{ricerca ? <FaSearch aria-hidden="true" /> : <FaCheckCircle aria-hidden="true" />}</span>
          <h2>{ricerca ? "Nessuno corrisponde" : stato === "da_controllare" ? "Hai controllato tutto" : "Nessuna ricevuta qui"}</h2>
          <p>{ricerca
            ? "Prova a cercare in un altro modo."
            : stato === "da_controllare"
              ? "La prossima compare da sola, senza aggiornare la pagina."
              : "Qui restano quelle già decise."}</p>
        </div>
      ) : (
        <ul className="rci-elenco" aria-busy={dati.stato !== stato}>
          {dellaPagina.map((r) => (
            <li key={r.id} className={`rci-scheda ${fresche.has(`ricevuta:${r.id}`) ? "is-appena-arrivata" : ""}`}>
              <div className="rci-testa">
                <div className="rci-chi">
                  <Link to={`${area}/atleti/${r.utenteId}`} className="rci-nome">{r.nomeCompleto}</Link>{" "}
                  {fresche.has(`ricevuta:${r.id}`) && <span className="int-nuova">Appena arrivata</span>}
                  <p>
                    Caricata {quantoFa(r.caricataIl)} · stagione {r.stagione}
                    {r.dovutoCentesimi != null && (
                      <> · {r.tipoQuota ?? "quota"}: versati {euro(r.versatoCentesimi)} su {euro(r.dovutoCentesimi)}</>
                    )}
                  </p>
                </div>
                {r.stato === "da_controllare" && <ApriRicevuta url={r.url} />}
              </div>

              {r.stato === "da_controllare" ? (
                <ControlloRicevuta ricevuta={r} onFatto={leggi} onErrore={gestisciErrore} conApri={false} />
              ) : (
                <div className="rci-decisa">
                  <p>
                    {r.stato === "confermata"
                      ? <><strong>{euro(r.importoCentesimi ?? 0)}</strong> {r.causale}{r.pagatoIl && <>, pagato il {giorno(`${r.pagatoIl}T12:00:00`)}</>}</>
                      : <><strong>Motivo:</strong> {r.motivo}</>}
                  </p>
                  <div className="rci-bottoni">
                    {r.url && (
                      <a href={r.url} target="_blank" rel="noreferrer" className="adm-btn adm-btn-ghost adm-btn-piccolo">
                        Apri <FaExternalLinkAlt aria-hidden="true" />
                      </a>
                    )}
                    {r.stato === "confermata" && (
                      <button type="button" className="adm-btn adm-btn-ghost adm-btn-piccolo" onClick={() => riapri(r)}>
                        <FaUndo aria-hidden="true" /> Annulla
                      </button>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Paginazione pagina={pagina} pagine={pagine} onCambia={setPagina} totale={totale} nome={["ricevuta", "ricevute"]} />
    </div>
  );
}
