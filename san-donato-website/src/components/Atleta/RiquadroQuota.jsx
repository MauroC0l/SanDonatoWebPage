import { useState } from "react";
import { FaEuroSign, FaCheck, FaCheckCircle, FaCreditCard, FaHourglassHalf, FaReceipt, FaUpload } from "react-icons/fa";
import { euro } from "../../utils/soldi";
import { quandoSiPaga } from "../../utils/scadenzeQuota";
import { raggruppaPerAnno } from "../../utils/versamenti";
import Anello from "../Interna/Anello";
import SchermataPagamento from "./SchermataPagamento";
import "../../css/Interna.css";
import "../../css/Quota.css";
import "../../css/AreaAtleta.css";

/**
 * La propria quota: quanto si deve, quanto si è versato, quanto manca.
 *
 * I conti li legge e basta: paga per conto suo, carica la ricevuta, e il
 * versamento compare quando la segreteria l'ha controllata. Di cifre non ne
 * scrive nessuna (server/ricevute.js).
 *
 * Sta in cima alla pagina Quota e occupa tutta la larghezza: è la prima cosa
 * che una famiglia viene a controllare.
 */

const NOME_METODO = {
  contanti: "in contanti",
  bonifico: "con bonifico",
  satispay: "con Satispay",
  pos: "con il POS",
  altro: "altro"
};

function giorno(iso) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("it-IT", {
    day: "2-digit", month: "long", year: "numeric"
  });
}

/** Un pezzo della quota: quant'è, entro quando, e se è già stato versato. */
function Tappa({ fatta, cosa, importo, quando }) {
  return (
    <li className={fatta ? "is-fatta" : ""}>
      <span className="qta-tappa-segno" aria-hidden="true">{fatta && <FaCheck />}</span>
      <span>
        <strong>{cosa} {euro(importo)}</strong>
        <span>{fatta ? "versato" : quando}</span>
      </span>
    </li>
  );
}

/*
 * "apriSubito" lo passa la pagina della quota quando ci si arriva dal
 * pulsante "Paga" della home: chi l'ha premuto vuole pagare, non rileggere
 * la cifra e cercare un secondo pulsante. "onRicevuta" apre la scelta del file.
 */
export default function RiquadroQuota({ iscrizione, onRicevuta, caricando = false, apriSubito = false }) {
  const quota = iscrizione?.quotaStagionaleCentesimi ?? null;
  const versato = iscrizione?.versatoCentesimi ?? 0;
  const versamenti = iscrizione?.pagamenti ?? [];

  /* Quanto si deve davvero: chi smette prima di gennaio deve solo metà
     della quota. Il conto lo fa il server. */
  const conto = iscrizione?.conto ?? null;
  const dovuto = conto?.dovuto ?? quota;
  const stagione = iscrizione?.stagione ?? null;

  // Il residuo esiste solo se la quota è stata decisa: senza, "manca tutto"
  // e "non manca niente" sarebbero la stessa cosa scritta a caso.
  const manca = dovuto == null ? null : dovuto - versato;
  const saldata = manca != null && manca <= 0;
  const quando = quandoSiPaga({ conto, versato, stagione });
  const percentuale = dovuto ? Math.min(100, Math.round((versato / dovuto) * 100)) : 0;

  const pagabile = manca != null && manca > 0;
  const inControllo = (iscrizione?.ricevute ?? []).some((r) => r.stato === "da_controllare");
  const [pagamento, setPagamento] = useState(() => apriSubito && pagabile);

  // I versamenti arrivano dal più vecchio: l'ultimo è in fondo.
  const ultimo = versamenti.length ? versamenti[versamenti.length - 1] : null;

  return (
    <section className={`adm-panel qta ${saldata ? "is-saldata" : ""}`}>
      <div className="qta-riga">

        {/* La cifra che conta, grande quanto merita */}
        <div className="qta-testata">
          <span className="qta-occhiello">
            <FaEuroSign aria-hidden="true" /> La tua quota
            {stagione && <> · stagione {stagione.nome}</>}
          </span>

          {quota == null ? (
            <>
              <span className="qta-cifra qta-cifra-vuota">Da definire</span>
              <span className="qta-sotto">
                La segreteria non l&apos;ha ancora impostata per te.
              </span>
            </>
          ) : saldata ? (
            <>
              <span className="qta-cifra qta-cifra-ok">
                <FaCheckCircle aria-hidden="true" /> Saldata
              </span>
              <span className="qta-sotto">
                Hai versato {euro(versato)} su {euro(dovuto)}.
              </span>
            </>
          ) : (
            <>
              <span className="qta-cifra">{euro(manca)}</span>
              <span className="qta-sotto">
                ancora da versare, su una quota di {euro(quota)}
              </span>
              {/* Entro quando: va detto qui, dove si guarda la cifra, e non
                  solo nella finestra che si apre per pagare */}
              {quando && <span className="qta-sotto">{quando.testo}</span>}
            </>
          )}
          {iscrizione?.iscrittoDal && (
            <span className="qta-sotto">
              Iscritto dal {giorno(iscrizione.iscrittoDal)}, il giorno del primo versamento.
            </span>
          )}
        </div>

        {/* A che punto si è: quanto è fatto, e le due scadenze */}
        {quota != null && (
          <div className="qta-avanzamento">
            <Anello percento={percentuale} etichetta={`Versati ${euro(versato)} su ${euro(dovuto)}`} />

            <ul className="qta-tappe">
              {conto.secondaDovuta && dovuto > conto.acconto ? (
                <>
                  <Tappa fatta={versato >= conto.acconto} cosa="Acconto" importo={conto.acconto} quando="all'iscrizione" />
                  <Tappa fatta={saldata} cosa="Saldo" importo={dovuto - conto.acconto} quando={`entro il ${giorno(stagione.scadenzaSaldo)}`} />
                </>
              ) : (
                <Tappa fatta={saldata} cosa="Quota" importo={dovuto} quando="in una volta" />
              )}
            </ul>
          </div>
        )}

        {/* Cosa si può fare */}
        <div className="qta-azioni">
          {/* Senza quota decisa, o a quota saldata, non c'è niente da
              pagare: niente pulsante, invece di uno spento che chiede
              "perché non funziona?". La cifra qui accanto dice già tutto. */}
          {pagabile && (
            <div className="aa-scelte-quota">
              {/* Con una ricevuta in controllo pagare non è la cosa da fare
                  adesso: il pulsante resta, ma non si fa notare */}
              <button
                type="button"
                className={`adm-btn ${inControllo ? "adm-btn-ghost" : "adm-btn-arancio"}`}
                onClick={() => setPagamento(true)}
              >
                <FaCreditCard aria-hidden="true" />
                Paga quota{" "}
                <span className="aa-cifra-btn">{euro(manca)}</span>
              </button>
              <button type="button" className="adm-btn adm-btn-secondary" onClick={onRicevuta} disabled={caricando}>
                <FaUpload aria-hidden="true" />{" "}
                {caricando ? "Caricamento…" : inControllo ? "Carica un'altra ricevuta" : "Ho pagato: carica la ricevuta"}
              </button>
            </div>
          )}

          {inControllo && (
            <span className="qta-ultimo qta-in-controllo">
              <FaHourglassHalf aria-hidden="true" /> Una ricevuta è in controllo
            </span>
          )}

          {/*
            * L'ultimo versamento in chiaro.
            * La domanda vera è una sola — "l'ultimo bonifico è arrivato?" — e si
            * risponde senza aprire niente. Tutti gli altri sono più sotto.
            */}
          {ultimo && (
            <span className="qta-ultimo">
              <FaReceipt aria-hidden="true" />
              Ultimo: <strong>{euro(ultimo.importoCentesimi)}</strong> il {giorno(ultimo.pagatoIl)}
            </span>
          )}
        </div>
      </div>

      {pagamento && (
        <SchermataPagamento iscrizione={iscrizione} onRicevuta={onRicevuta} onChiudi={() => setPagamento(false)} />
      )}
    </section>
  );
}

/**
 * I versamenti, dal più recente.
 */
export function ElencoVersamenti({ versamenti }) {
  const perAnno = raggruppaPerAnno(versamenti);

  return (
    <div className="qta-anni">
      {perAnno.map(({ anno, righe, totale }) => (
        <section key={anno}>
          {/* L'anno come intestazione, con il suo totale.

              La quota è di una stagione, i versamenti si accumulano per
              sempre: senza l'anno davanti, tre bonifici del 2025 e due del
              2026 sono un elenco solo, e "quanto ho pagato quest'anno" non
              si risponde più. */}
          <h3 className="qta-anno">
            <span>{anno}</span>
            <span className="qta-anno-totale">{euro(totale)}</span>
          </h3>

          <ul className="qta-storico">
            {righe.map((v) => (
              <li key={v.id}>
                <span className="qta-storico-importo">{euro(v.importoCentesimi)}</span>

                <span className="qta-storico-testi">
                  <span className="qta-storico-quando">{giorno(v.pagatoIl)}</span>
                  <span className="qta-storico-come">
                    {NOME_METODO[v.metodo] ?? v.metodo}
                    {v.causale && ` · ${v.causale}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
