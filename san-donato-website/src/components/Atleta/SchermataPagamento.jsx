import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaTimes, FaUniversity, FaMobileAlt, FaStore, FaReceipt, FaCheck, FaExternalLinkAlt, FaUpload } from "react-icons/fa";
import { FaRegCopy } from "react-icons/fa6";
import { useAuth } from "../../context/auth";
import { copiaTesto } from "../../utils/copia";
import { quandoSiPaga } from "../../utils/scadenzeQuota";
import { euro } from "../../utils/soldi";
import datiContatti from "../../data/Contatti.json";
import "../../css/Pagamento.css";

/**
 * Come si paga la quota.
 *
 * Dal sito non passa un euro, ed è una scelta: il coach, il 14 dicembre 2026,
 * ha deciso che ognuno paga per conto suo — con la propria banca — e poi
 * carica la ricevuta, che la segreteria controlla. Quindi qui ci sono le cose
 * che servono per farlo senza sbagliare: quanto, a chi, con che causale. E il
 * passo dopo, che è quello che si dimentica: caricare la ricevuta.
 */

const { pagamenti, sede, segreteria } = datiContatti;

const MODI = [
  { chiave: "bonifico", Icona: FaUniversity, titolo: "Bonifico bancario", nota: "Dalla tua banca, con i dati pronti da copiare." },
  { chiave: "satispay", Icona: FaMobileAlt, titolo: "Satispay", nota: "Si apre l'app sul negozio della Polisportiva." },
  { chiave: "sede", Icona: FaStore, titolo: "In segreteria", nota: `${segreteria.orariValue}, ${sede.address}.` }
];

/** Un dato da incollare nella banca, con il suo pulsante. */
function DaCopiare({ nome, valore, daIncollare = valore, copiato, onCopia }) {
  const fatto = copiato === nome;
  return (
    <div className="pag-dato">
      <span className="pag-dato-testi">
        <span className="pag-conto-etichetta">{nome}</span>
        <span className="pag-dato-valore">{valore}</span>
      </span>
      <button
        type="button"
        className="adm-btn adm-btn-ghost adm-btn-piccolo"
        onClick={() => onCopia(nome, daIncollare)}
        aria-label={`Copia ${nome}`}
      >
        {fatto ? <FaCheck aria-hidden="true" /> : <FaRegCopy aria-hidden="true" />}
        {fatto ? " Copiato" : " Copia"}
      </button>
    </div>
  );
}

export default function SchermataPagamento({ iscrizione, onRicevuta, onChiudi }) {
  const { user } = useAuth();
  const { conto, stagione } = iscrizione;
  const versato = iscrizione.versatoCentesimi ?? 0;
  const resta = Math.max(0, conto.dovuto - versato);
  const quando = quandoSiPaga({ conto, versato, stagione });

  const [modo, setModo] = useState("bonifico");
  const [copiato, setCopiato] = useState(null);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  // Esc chiude, come in qualunque finestra di sistema.
  useEffect(() => {
    const suTasto = (e) => { if (e.key === "Escape") onChiudi(); };
    document.addEventListener("keydown", suTasto);
    return () => document.removeEventListener("keydown", suTasto);
  }, [onChiudi]);

  const copia = async (nome, valore) => {
    if (!await copiaTesto(valore)) return;
    clearTimeout(timer.current);
    setCopiato(nome);
    timer.current = setTimeout(() => setCopiato(null), 2200);
  };

  /* Come la chiede il vademecum: COGNOME NOME ATLETA, SPORT e STAGIONE.
     Chi allena senza giocare non ha uno sport suo: resta fuori. */
  const sport = [...new Set((iscrizione.appartenenze ?? []).map((a) => a.sport))].join(" e ");
  const causale = [user?.cognomeNome, sport, `stagione ${stagione.nome}`].filter(Boolean).join(", ");

  return createPortal(
    <div
      className="pag-velo"
      role="dialog"
      aria-modal="true"
      aria-label="Paga la quota"
      onClick={(e) => { if (e.target === e.currentTarget) onChiudi(); }}
    >
      <div className="pag-finestra">
        <div className="pag-testa">
          <h2 className="pag-titolo">Paga la tua quota</h2>
          <button type="button" className="adm-icon-btn" onClick={onChiudi} aria-label="Chiudi">
            <FaTimes />
          </button>
        </div>

        <div className="pag-corpo">
          <section className="pag-sezione">
            <h3 className="pag-sezione-titolo">Quanto</h3>

            <div className="pag-conto">
              <div>
                <span className="pag-conto-etichetta">Quota {stagione.nome}</span>
                <span className="pag-conto-valore">{euro(conto.dovuto)}</span>
              </div>
              <div>
                <span className="pag-conto-etichetta">Già versato</span>
                <span className="pag-conto-valore">{euro(versato)}</span>
              </div>
              <div className="is-residuo">
                <span className="pag-conto-etichetta">Resta da versare</span>
                <span className="pag-conto-valore">{euro(resta)}</span>
              </div>
            </div>

            {quando && <p className="adm-hint">{quando.testo}</p>}

            <p className="pag-ricevuta">
              <FaReceipt aria-hidden="true" />
              <span>
                <strong>Dopo aver pagato, carica la ricevuta.</strong>{" "}
                {conto.dovuto > conto.acconto && versato < conto.acconto
                  ? `Dev'essere di ${euro(conto.acconto - versato)}, l'acconto, oppure di ${euro(resta)}, tutta la quota.`
                  : `Dev'essere di ${euro(resta)}.`}{" "}
                Il versamento compare quando la segreteria l&apos;ha controllata.
              </span>
            </p>
          </section>

          <section className="pag-sezione">
            <h3 className="pag-sezione-titolo">Come</h3>

            <div className="pag-modi">
              {MODI.map(({ chiave, Icona, titolo, nota }) => (
                <button
                  key={chiave}
                  type="button"
                  className={`pag-modo ${modo === chiave ? "is-scelto" : ""}`}
                  onClick={() => setModo(chiave)}
                  aria-pressed={modo === chiave}
                >
                  <Icona className="pag-modo-icona" aria-hidden="true" />
                  <span className="pag-modo-testi">
                    <strong>{titolo}</strong>
                    <span>{nota}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Su tutta la larghezza: l'IBAN non deve andare a capo a metà */}
          {modo !== "sede" && (
            <section className="pag-dati" aria-live="polite">
              {modo === "bonifico" ? (
                <>
                  <DaCopiare nome="IBAN" valore={pagamenti.ibanDisplay} daIncollare={pagamenti.ibanClean} copiato={copiato} onCopia={copia} />
                  <DaCopiare nome="Intestato a" valore={pagamenti.intestatario} copiato={copiato} onCopia={copia} />
                </>
              ) : (
                <a className="adm-btn adm-btn-primary" href={pagamenti.link} target="_blank" rel="noopener noreferrer">
                  Apri Satispay <FaExternalLinkAlt aria-hidden="true" />
                </a>
              )}
              <DaCopiare nome="Causale" valore={causale} copiato={copiato} onCopia={copia} />
            </section>
          )}
        </div>

        <div className="pag-piede">
          <span className="pag-piede-nota">Dubbi? Segreteria {segreteria.phoneDisplay}</span>
          <button type="button" className="adm-btn adm-btn-ghost" onClick={onChiudi}>Chiudi</button>
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => { onChiudi(); onRicevuta(); }}>
            <FaUpload aria-hidden="true" /> Ho pagato: carica la ricevuta
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
