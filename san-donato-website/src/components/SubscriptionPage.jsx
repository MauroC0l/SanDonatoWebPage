import { Link } from "react-router-dom";
import { FaArrowRight, FaUserPlus, FaRightToBracket, FaPhone, FaClock, FaFileLines } from "react-icons/fa6";
import "../css/SubscriptionPage.css";
import contatti from "../data/Contatti.json";
import { useDocumenti } from "../hooks/useDocumenti";
import { attesaAreaRiservata } from "../precarica";

const PAROLE = ["Iscriviti", "Calcio", "Pallavolo", "Basket", "Borgo San Donato", "Sport per tutti"];

const PASSI = [
  { titolo: "Crei il tuo account", testo: "Nome, email e lo sport che vuoi fare." },
  { titolo: "Ti mettiamo in una squadra", testo: "La scelgono l'allenatore o la segreteria, in base all'età e al campionato." },
  { titolo: "Completi l'iscrizione", testo: "Dalla tua area: i dati, un numero da chiamare, il certificato medico e la quota." },
  { titolo: "Vieni ad allenarti", testo: "Allenamenti e partite della tua squadra li trovi nella tua area e sul telefono." }
];

/**
 * Iscrizione. Tutte le strade portano alla registrazione del nostro sito:
 * il portale esterno che stava in un riquadro in fondo è stato tolto il 14
 * dicembre 2026, perché l'iscrizione si fa qui dentro.
 *
 * Un'apertura come le altre pagine, le strade possibili in una griglia
 * (l'account nuovo, l'accesso, le quote, la segreteria) e poi cosa succede
 * dopo, che è la domanda di chi sta per lasciare i propri dati.
 */
export default function SubscriptionPage() {
  const { phoneDisplay, phoneLink, contactName, orariValue } = contatti.segreteria;
  // Quello che l'amministratore pubblica: cambia a ogni stagione
  const { documenti } = useDocumenti("menu");
  const vademecum = documenti.find((d) => /vademecum/i.test(d.titolo));

  return (
    <div className="isc">
      {/* ---------- Apertura ---------- */}
      <section className="isc-eroe" aria-labelledby="isc-titolo">
        <div className="mv-aurora isc-aurora" aria-hidden="true" />
        <div className="isc-griglia-campo" aria-hidden="true" />
        <div className="isc-fantasma" aria-hidden="true" data-parallasse="0.12">GIOCA</div>

        <div className="isc-dentro">
          <p className="isc-occhiello" data-rivela>
            <span className="isc-punto" aria-hidden="true" /> Iscrizioni
          </p>
          <h1 id="isc-titolo" className="isc-titolo" data-rivela>
            <span className="isc-titolo-riga">Iscriviti alla</span>
            <span className="isc-titolo-riga mv-testo-vivo">Polisportiva</span>
          </h1>
          <div className="isc-eroe-basso" data-rivela style={{ "--mv-ritardo": "120ms" }}>
            <p className="isc-sottotitolo">
              Calcio, pallavolo e basket al Borgo San Donato, a Torino: dai più piccoli agli adulti.
            </p>
            <div className="isc-azioni">
              <Link to="/registrati" className="isc-btn isc-btn--pieno" data-magnete {...attesaAreaRiservata}>
                Iscriviti ora <FaArrowRight aria-hidden="true" />
              </Link>
              <Link to="/login" className="isc-btn isc-btn--vetro mv-vetro" {...attesaAreaRiservata}>
                <FaRightToBracket aria-hidden="true" /> Ho già un account
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="isc-fascia" aria-hidden="true">
        <div className="mv-nastro" style={{ "--mv-nastro-durata": "30s" }}>
          <div className="mv-nastro-traccia">
            {[0, 1].map((copia) => (
              <span className="isc-fascia-giro" key={copia}>
                {PAROLE.map((p) => <span key={p}>{p} <span className="isc-stella">✦</span></span>)}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ---------- Le strade ---------- */}
      <section className="isc-strade" aria-labelledby="isc-strade-titolo">
        <header className="isc-testa">
          <p className="isc-etichetta" data-rivela>Da dove partire</p>
          <h2 id="isc-strade-titolo" className="isc-h2" data-rivela>
            Scegli <em>la tua strada</em>.
          </h2>
        </header>

        <ul className="isc-bento" data-rivela-gruppo>
          <li className="isc-bento-cella isc-bento-cella--grande">
            <Link to="/registrati" className="isc-scheda isc-scheda--scura" data-inclina="4" {...attesaAreaRiservata}>
              <span className="mv-aurora isc-scheda-aurora" aria-hidden="true" />
              <span className="isc-scheda-icona" aria-hidden="true"><FaUserPlus /></span>
              <span className="isc-scheda-filigrana" aria-hidden="true"><FaUserPlus /></span>
              <span className="isc-scheda-titolo">Crea il tuo account</span>
              <span className="isc-scheda-testo">
                Nome, email e lo sport che vuoi fare: l&apos;iscrizione comincia da qui.
              </span>
              <span className="isc-scheda-azione">Iscriviti <FaArrowRight aria-hidden="true" /></span>
            </Link>
          </li>
          <li className="isc-bento-cella">
            <Link to="/login" className="isc-scheda" data-inclina="4" {...attesaAreaRiservata}>
              <span className="isc-scheda-icona" aria-hidden="true"><FaRightToBracket /></span>
              <span className="isc-scheda-titolo">Accedi</span>
              <span className="isc-scheda-testo">Hai già un account? Entra nella tua area riservata.</span>
              <span className="isc-scheda-azione">Accedi <FaArrowRight aria-hidden="true" /></span>
            </Link>
          </li>
          <li className="isc-bento-cella">
            <a
              href={vademecum?.url ?? "/contatti"}
              className="isc-scheda"
              data-inclina="4"
              {...(vademecum ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              <span className="isc-scheda-icona" aria-hidden="true"><FaFileLines /></span>
              <span className="isc-scheda-titolo">Quote e regole</span>
              <span className="isc-scheda-testo">
                {vademecum ? "Quanto costa, cosa serve e come funziona la stagione." : "Chiedi in segreteria quanto costa e cosa serve."}
              </span>
              <span className="isc-scheda-azione">
                {vademecum ? "Apri il vademecum" : "Contatti"} <FaArrowRight aria-hidden="true" />
              </span>
            </a>
          </li>
          <li className="isc-bento-cella isc-bento-cella--larga">
            <div className="isc-scheda isc-scheda--arancio">
              <span className="isc-scheda-icona" aria-hidden="true"><FaPhone /></span>
              <span className="isc-scheda-titolo">Hai domande? Chiedi alla segreteria</span>
              <span className="isc-segreteria">
                <a href={`tel:${phoneLink}`} className="isc-segreteria-tel">
                  <FaPhone aria-hidden="true" /> {phoneDisplay} · {contactName}
                </a>
                <span className="isc-segreteria-orari">
                  <FaClock aria-hidden="true" /> {orariValue}
                </span>
                <Link to="/contatti" className="isc-segreteria-link">
                  Tutti i contatti <FaArrowRight aria-hidden="true" />
                </Link>
              </span>
            </div>
          </li>
        </ul>
      </section>

      {/* ---------- Cosa succede dopo ---------- */}
      <section className="isc-passi" aria-labelledby="isc-passi-titolo">
        <header className="isc-testa">
          <h2 id="isc-passi-titolo" className="isc-h2" data-rivela>
            Come <em>funziona</em>.
          </h2>
        </header>
        <ol className="isc-passi-elenco" data-rivela-gruppo>
          {PASSI.map((p) => (
            <li key={p.titolo} className="isc-passo">
              <h3>{p.titolo}</h3>
              <p>{p.testo}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
