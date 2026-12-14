import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FaEuroSign, FaExclamationCircle, FaReceipt, FaInfoCircle } from "react-icons/fa";
import { getIscrizione, AuthError } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useDialoghi } from "../../context/dialoghi";
import { euro } from "../../utils/soldi";
import RiquadroQuota, { ElencoVersamenti } from "./RiquadroQuota";
import TestaPagina from "../Interna/TestaPagina";
import "../../css/Admin.css";
import "../../css/Quota.css";
import "../../css/AreaAtleta.css";

/**
 * Quota e versamenti: quanto si deve, quanto si è versato, quando.
 *
 * Una pagina sua e non una fascia in cima all'iscrizione: è la domanda che
 * una famiglia viene a fare più spesso di tutte — "siamo in regola?" — e
 * meritava un posto dove si arriva in un clic invece che scorrendo un
 * modulo di anagrafica.
 *
 * Si legge e basta. Non c'è niente da compilare qui: l'unica cosa che si
 * può fare è pagare, e lo fa il pulsante dentro alla fascia.
 */
export default function QuotaPage() {
  const navigate = useNavigate();
  const { sessionExpired } = useAuth();
  const { avvisa } = useDialoghi();

  const [iscrizione, setIscrizione] = useState(null);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  /* "?paga=1" arriva dal pulsante "Paga" della home: la finestra di
     pagamento si apre da sola. Letto una volta e poi tolto dall'indirizzo,
     così ricaricare la pagina o tornarci con "indietro" non la riapre. */
  const [parametri, setParametri] = useSearchParams();
  const [apriSubito] = useState(() => parametri.get("paga") === "1");
  useEffect(() => {
    if (parametri.has("paga")) setParametri({}, { replace: true });
  }, [parametri, setParametri]);

  const gestisciErrore = useCallback((err) => {
    if (err instanceof AuthError) {
      sessionExpired();
      navigate("/login", { replace: true });
      return;
    }
    setErrore(err.message || "Operazione non riuscita.");
    avvisa(err.message || "Operazione non riuscita.", "errore");
  }, [navigate, sessionExpired, avvisa]);

  useEffect(() => {
    let attivo = true;

    getIscrizione()
      .then((i) => {
        if (!attivo) return;
        setIscrizione(i);
        setCaricamento(false);
      })
      .catch((err) => {
        if (!attivo) return;
        gestisciErrore(err);
        setCaricamento(false);
      });

    return () => { attivo = false; };
  }, [gestisciErrore]);

  if (caricamento) {
    return (
      <div className="adm-page aa-pagina" aria-busy="true">
        <span className="adm-sagoma adm-sagoma-titolo" />
        <span className="adm-sagoma adm-sagoma-scheda" style={{ height: "12rem" }} />
        <span className="adm-sagoma adm-sagoma-scheda" />
      </div>
    );
  }

  const versamenti = iscrizione?.pagamenti ?? [];

  return (
    <div className="adm-page aa-pagina">
      <TestaPagina icona={FaEuroSign} campo={iscrizione?.appartenenza?.sport}>
        <div className="adm-head-left">
          <h1 className="adm-page-title">La tua quota</h1>
          <p className="adm-page-sub">
            Quanto resta da pagare quest&apos;anno, e quello che hai già versato.
          </p>
        </div>
      </TestaPagina>

      {errore && (
        <div className="adm-alert adm-alert-error" role="alert">
          <FaExclamationCircle /> <span>{errore}</span>
        </div>
      )}

      {/* La fascia senza il pulsante "tutti i versamenti": l'elenco è
          qui sotto, e una finestra che lo ripete coprirebbe la pagina per
          mostrare quello che c'era già. */}
      <RiquadroQuota iscrizione={iscrizione} conStorico={false} apriSubito={apriSubito} />

      <section className="adm-panel">
        <h2 className="adm-panel-title">
          <FaReceipt aria-hidden="true" /> Quello che hai già versato
        </h2>

        {versamenti.length === 0 ? (
          <p className="adm-hint">
            Non risulta ancora nessun versamento. Se hai già pagato, conserva
            la ricevuta: presto potrai caricarla da qui.
          </p>
        ) : (
          <>
            <ElencoVersamenti versamenti={versamenti} />

            <div className="qta-finestra-piede">
              <span>Totale versato</span>
              <strong>{euro(iscrizione?.versatoCentesimi ?? 0)}</strong>
            </div>
          </>
        )}

        {/* Chi ha pagato in contanti o con un bonifico non si vede comparire
            niente: meglio dirlo qui che lasciarlo scoprire. */}
        <p className="adm-hint qta-nota">
          <FaInfoCircle aria-hidden="true" />
          <span>
            Se qualcosa non torna, parlane con la segreteria portando la
            ricevuta.
          </span>
        </p>
      </section>
    </div>
  );
}
