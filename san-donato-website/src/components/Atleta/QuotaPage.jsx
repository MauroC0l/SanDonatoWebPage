import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FaEuroSign, FaExclamationCircle, FaReceipt, FaInfoCircle } from "react-icons/fa";
import { caricaRicevuta, getIscrizione, togliRicevuta, AuthError } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useNovita } from "../../context/novita";
import { useDialoghi } from "../../context/dialoghi";
import { euro } from "../../utils/soldi";
import RiquadroQuota, { ElencoVersamenti } from "./RiquadroQuota";
import Ricevute from "./Ricevute";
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
 * Non c'è niente da compilare: si vede quanto manca, come pagare, e dopo aver
 * pagato si carica la ricevuta. Solo il file — l'importo deve essere quello
 * della quota, e lo conferma chi la controlla.
 *
 * La stessa pagina per atleti, allenatori e soci.
 */
export default function QuotaPage() {
  const navigate = useNavigate();
  const { user, sessionExpired } = useAuth();
  const { versione } = useNovita();
  const { avvisa, conferma } = useDialoghi();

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
  }, [gestisciErrore, versione]);

  /* ---------- Ricevute ---------- */

  const scegliFile = useRef(null);
  const [occupato, setOccupato] = useState(false);

  const carica = async (evento) => {
    const file = evento.target.files?.[0];
    evento.target.value = "";
    if (!file) return;

    setErrore("");
    setOccupato(true);
    try {
      await caricaRicevuta(file, { title: `Ricevuta — ${user?.name ?? "iscritto"}` });
      setIscrizione(await getIscrizione());
      avvisa("Ricevuta caricata: la segreteria la controlla, poi il versamento compare qui.");
    } catch (err) {
      gestisciErrore(err);
    } finally {
      setOccupato(false);
    }
  };

  const togli = async (ricevuta) => {
    const ok = await conferma({
      titolo: "Togliere questa ricevuta?",
      testo: "Nessuno l'ha ancora controllata: il file viene cancellato, e puoi caricarne un altro.",
      conferma: "Togli",
      pericolo: true
    });
    if (!ok) return;

    setOccupato(true);
    try {
      await togliRicevuta(ricevuta.id);
      setIscrizione(await getIscrizione());
      avvisa("Ricevuta tolta.", "info");
    } catch (err) {
      gestisciErrore(err);
    } finally {
      setOccupato(false);
    }
  };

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

      <input
        ref={scegliFile}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        hidden
        onChange={carica}
      />

      <RiquadroQuota
        iscrizione={iscrizione}
        onRicevuta={() => scegliFile.current?.click()}
        caricando={occupato}
        apriSubito={apriSubito}
      />

      <Ricevute
        ricevute={iscrizione?.ricevute ?? []}
        onCarica={() => scegliFile.current?.click()}
        onTogli={togli}
        occupato={occupato}
        pagabile={(iscrizione?.conto?.residuo ?? 0) > 0}
      />

      <section className="adm-panel">
        <h2 className="adm-panel-title">
          <FaReceipt aria-hidden="true" /> Quello che hai già versato
        </h2>

        {versamenti.length === 0 ? (
          <p className="adm-hint">
            Non risulta ancora nessun versamento. Se hai già pagato, carica la
            ricevuta: compare qui appena la segreteria la conferma.
          </p>
        ) : (
          <>
            <ElencoVersamenti versamenti={versamenti} />

            <div className="qta-totale">
              <span>Totale versato</span>
              <strong>{euro(iscrizione?.versatoCentesimi ?? 0)}</strong>
            </div>
          </>
        )}

        <p className="adm-hint qta-nota">
          <FaInfoCircle aria-hidden="true" />
          <span>Se qualcosa non torna, parlane con la segreteria.</span>
        </p>
      </section>
    </div>
  );
}
