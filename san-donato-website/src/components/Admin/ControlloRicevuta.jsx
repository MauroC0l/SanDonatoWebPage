import { useState } from "react";
import { FaCheck, FaExternalLinkAlt, FaTimes } from "react-icons/fa";
import { decidiRicevuta } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useDialoghi } from "../../context/dialoghi";
import { euro } from "../../utils/soldi";
import CampoData from "./CampoData";
import Tendina from "./Tendina";
import "../../css/admin/Ricevute.css";

const METODI = [
  { valore: "bonifico", etichetta: "Bonifico" },
  { valore: "satispay", etichetta: "Satispay" },
  { valore: "pos", etichetta: "Carta o bancomat" },
  { valore: "contanti", etichetta: "Contanti" },
  { valore: "altro", etichetta: "Altro" }
];

/** Il file si guarda per primo: senza, non c'è niente da confermare. */
export function ApriRicevuta({ url }) {
  if (!url) return <p className="adm-hint">Il file non c&apos;è più: va respinta, e caricata di nuovo.</p>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="adm-btn adm-btn-secondary rci-apri">
      Apri la ricevuta <FaExternalLinkAlt aria-hidden="true" />
    </a>
  );
}

const oggi = () => new Date().toLocaleDateString("sv-SE"); // 2026-12-14

/**
 * Il controllo di una ricevuta: si apre il file e si dice cos'è.
 *
 * La cifra non si scrive: il sito propone l'acconto e quello che manca, e si
 * tocca quella che c'è sulla ricevuta. Se non è nessuna delle due, si respinge.
 * Giorno e modo si leggono sul foglio: il giorno parte da quello in cui è
 * arrivata, che quasi sempre è lo stesso.
 *
 * @param onFatto  dopo la decisione, per rileggere l'elenco
 * @param conApri  falso dove il pulsante per aprirla sta già accanto al nome
 */
export default function ControlloRicevuta({ ricevuta: r, onFatto, onErrore, conApri = true }) {
  const { user } = useAuth();
  const { avvisa, chiediTesto } = useDialoghi();

  const [quale, setQuale] = useState(r.importi.length === 1 ? r.importi[0].quale : "");
  const [pagatoIl, setPagatoIl] = useState(() => new Date(r.caricataIl).toLocaleDateString("sv-SE"));
  const [metodo, setMetodo] = useState("bonifico");
  const [occupato, setOccupato] = useState(false);

  const mia = r.utenteId === user?.id;

  const decidi = async (decisione, messaggio, tono) => {
    setOccupato(true);
    try {
      await decidiRicevuta(r.id, decisione);
      avvisa(messaggio, tono);
      await onFatto();
    } catch (err) {
      onErrore(err);
      setOccupato(false);
    }
  };

  const scelto = r.importi.find((i) => i.quale === quale);

  const respingi = async () => {
    const motivo = await chiediTesto({
      titolo: `Respingere la ricevuta di ${r.nomeCompleto}?`,
      testo: "Il motivo lo legge chi l'ha mandata: scrivi cosa deve rifare.",
      etichetta: "Motivo",
      segnaposto: r.importi.length
        ? `Es. l'importo non corrisponde: deve essere di ${r.importi.map((i) => euro(i.importoCentesimi)).join(" oppure ")}`
        : "Es. non si legge, carica una foto più nitida",
      obbligatorio: true,
      conferma: "Respingi",
      pericolo: true,
      massimo: 500
    });
    if (motivo) decidi({ azione: "respingi", motivo }, `Ricevuta di ${r.nomeCompleto} respinta.`, "info");
  };

  return (
    <div className="rci-controllo">
      {conApri && <ApriRicevuta url={r.url} />}

      {mia ? (
        <p className="adm-hint">È la tua: la deve controllare un&apos;altra persona.</p>
      ) : r.importi.length === 0 ? (
        <p className="adm-hint">
          {r.dovutoCentesimi == null
            ? "Non ha ancora una quota: assegnala dalla sua scheda, poi potrai confermare."
            : "La sua quota risulta già tutta versata."}
        </p>
      ) : (
        <>
          <div className="rci-importi" role="radiogroup" aria-label="Che importo c'è sulla ricevuta?">
            <span className="adm-label">Che importo c&apos;è scritto?</span>
            <div>
              {r.importi.map((i) => (
                <button
                  key={i.quale}
                  type="button"
                  role="radio"
                  aria-checked={quale === i.quale}
                  className={`rci-importo ${quale === i.quale ? "is-scelto" : ""}`}
                  onClick={() => setQuale(i.quale)}
                  disabled={occupato}
                >
                  <strong>{euro(i.importoCentesimi)}</strong> <span>{i.nome}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="adm-field rci-giorno">
            <span className="adm-label">Pagato il</span>
            <CampoData
              valore={`${pagatoIl}T00:00:00`}
              onChange={(v) => setPagatoIl(v ? new Date(v).toLocaleDateString("sv-SE") : oggi())}
              disabilitato={occupato}
              etichettaAria="Giorno del pagamento"
            />
          </div>

          <div className="adm-field rci-metodo">
            <span className="adm-label">Come</span>
            <Tendina valore={metodo} onChange={setMetodo} opzioni={METODI} disabilitato={occupato} etichettaAria="Come ha pagato" />
          </div>
        </>
      )}

      {!mia && (
        <div className="rci-bottoni">
          {r.importi.length > 0 && (
            <button
              type="button"
              className="adm-btn adm-btn-primary"
              onClick={() => decidi(
                { azione: "conferma", quale, pagatoIl, metodo },
                `Confermati ${euro(scelto.importoCentesimi)} di ${r.nomeCompleto}.`
              )}
              disabled={occupato || !scelto || !r.url}
            >
              <FaCheck aria-hidden="true" /> {scelto ? `Conferma ${euro(scelto.importoCentesimi)}` : "Conferma"}
            </button>
          )}
          <button type="button" className="adm-btn adm-btn-ghost" onClick={respingi} disabled={occupato}>
            <FaTimes aria-hidden="true" /> Respingi
          </button>
        </div>
      )}
    </div>
  );
}
