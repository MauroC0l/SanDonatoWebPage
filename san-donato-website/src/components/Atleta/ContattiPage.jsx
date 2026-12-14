import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaPhoneAlt, FaSave, FaExclamationCircle, FaPlus, FaTimes, FaInfoCircle
} from "react-icons/fa";
import { getIscrizione, salvaIscrizione, AuthError } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useNovita } from "../../context/novita";
import { fondiModulo } from "../../utils/modulo";
import { useDialoghi } from "../../context/dialoghi";
import { minorenne } from "../../utils/eta";
import Tendina from "../Admin/Tendina";
import TestaPagina from "../Interna/TestaPagina";
import "../../css/Admin.css";
import "../../css/Iscrizione.css";
import "../../css/AreaAtleta.css";

/*
 * Chi chiamare, e come.
 *
 * Una schermata sua e non un pezzo dell'iscrizione: i recapiti sono la cosa
 * che cambia più spesso di tutte — si cambia numero, si cambia casa, il
 * genitore che risponde a settembre non è quello che risponde a marzo — e
 * cercarli in fondo a un modulo di venti caselle è il modo di non
 * aggiornarli mai.
 */
const CONTATTI = [
  { prefisso: "tutore", titolo: "Chi chiamare per primo" },
  { prefisso: "tutore2", titolo: "Se non risponde" }
];

const CAMPI_CONTATTO = [
  { suffisso: "Nome", etichetta: "Nome e cognome", max: 120, seMinore: true },
  { suffisso: "Parentela", etichetta: "Chi è", tipo: "scelta" },
  { suffisso: "Telefono", etichetta: "Telefono", tipo: "tel", seMinore: true },
  { suffisso: "Email", etichetta: "Email", max: 255, tipo: "email" }
];

/* Chi risponde va saputo prima di chiamare: al telefono si comincia da
   "sono della polisportiva, parlo con la mamma di Marco?" */
const OPZIONI_PARENTELA = [
  "Madre", "Padre", "Nonna", "Nonno", "Zia", "Zio",
  "Sorella", "Fratello", "Tutore", "Altro"
].map((v) => ({ valore: v, etichetta: v }));

const VUOTO = {
  telefono: "",
  tutoreNome: "", tutoreParentela: "", tutoreTelefono: "", tutoreEmail: "",
  tutore2Nome: "", tutore2Parentela: "", tutore2Telefono: "", tutore2Email: ""
};

/*
 * I numeri di telefono: solo cifre, al massimo dieci (un cellulare
 * italiano; un fisso ne ha meno). Spazi, trattini e barre li scrive chi
 * copia il numero dalla rubrica, ma a chi lo compone servono le cifre.
 *
 * Il +39 (o 0039) davanti si toglie invece di trasformarlo in "39…": è il
 * modo in cui la rubrica del telefono incolla quasi ogni numero, e tenerlo
 * farebbe dodici cifre che non stanno nel campo.
 */
const CAMPI_TELEFONO = ["telefono", "tutoreTelefono", "tutore2Telefono"];
const CIFRE_TELEFONO = 10;

function cifreTelefono(valore) {
  const testo = String(valore ?? "").trim();
  const cifre = testo.replace(/\D/g, "");
  if (testo.startsWith("+39")) return cifre.slice(2);
  if (testo.startsWith("0039")) return cifre.slice(4);
  return cifre;
}

/* Quello che si scrive o si incolla non va oltre le dieci cifre. Quello già
   salvato no: tagliarlo senza dirlo cambierebbe il numero, e un numero
   troppo lungo lo segnala il modulo al salvataggio. */
const telefonoScritto = (valore) => cifreTelefono(valore).slice(0, CIFRE_TELEFONO);

/* Le proprietà comuni a ogni casella di telefono della pagina */
function propsTelefono(valore, cambia) {
  return {
    type: "tel",
    inputMode: "numeric",
    autoComplete: "tel-national",
    maxLength: CIFRE_TELEFONO,
    pattern: `[0-9]{6,${CIFRE_TELEFONO}}`,
    title: "Solo cifre, senza spazi: al massimo dieci.",
    value: valore,
    onChange: (e) => cambia(telefonoScritto(e.target.value)),
    /* maxLength taglierebbe l'incollato prima di togliergli spazi e +39:
       "+39 345 1234567" diventerebbe "39345123". Qui si pulisce intero. */
    onPaste: (e) => {
      e.preventDefault();
      cambia(telefonoScritto(e.clipboardData.getData("text")));
    }
  };
}

function daIscrizione(i) {
  const letto = { ...VUOTO };
  for (const chiave of Object.keys(VUOTO)) letto[chiave] = i?.[chiave] ?? "";
  // "345 1234567" salvato prima di questa regola si mostra "3451234567"
  for (const chiave of CAMPI_TELEFONO) letto[chiave] = cifreTelefono(letto[chiave]);
  return letto;
}

export default function ContattiPage() {
  const navigate = useNavigate();
  const { user, sessionExpired } = useAuth();
  const { versione } = useNovita();
  const { avvisa } = useDialoghi();

  const [iscrizione, setIscrizione] = useState(null);
  const [form, setForm] = useState(VUOTO);
  // I campi come sono arrivati dal server, per riconoscere quelli toccati
  const arrivato = useRef(VUOTO);
  const [caricamento, setCaricamento] = useState(true);
  const [salvataggio, setSalvataggio] = useState(false);
  const [errore, setErrore] = useState("");

  /* Solo "è stato chiesto": se il secondo contatto è già compilato si apre
     da sé, e questo stato non serve a ricordarlo. */
  const [secondoChiesto, setSecondoChiesto] = useState(false);

  const gestisciErrore = useCallback((err) => {
    if (err instanceof AuthError) {
      sessionExpired();
      navigate("/login", { replace: true });
      return;
    }
    setErrore(err.message || "Operazione non riuscita.");
    avvisa(err.message || "Operazione non riuscita.", "errore");
  }, [navigate, sessionExpired, avvisa]);

  const carica = useCallback(() => {
    return getIscrizione()
      .then((i) => {
        const prima = arrivato.current;
        arrivato.current = daIscrizione(i);
        setIscrizione(i);
        setForm((f) => fondiModulo(f, prima, arrivato.current));
        setCaricamento(false);
      })
      .catch((err) => {
        gestisciErrore(err);
        setCaricamento(false);
      });
  }, [gestisciErrore]);

  useEffect(() => { carica(); }, [carica, versione]);

  const salva = async (evento) => {
    evento.preventDefault();
    setErrore("");
    setSalvataggio(true);

    try {
      const aggiornata = await salvaIscrizione({ ...form });
      setIscrizione(aggiornata);
      arrivato.current = daIscrizione(aggiornata);
      setForm(arrivato.current);
      avvisa("Contatti salvati.");
    } catch (err) {
      gestisciErrore(err);
    } finally {
      setSalvataggio(false);
    }
  };

  if (caricamento) {
    return (
      <div className="adm-loading">
        <div className="adm-spinner" />
        <p>Carico i tuoi contatti…</p>
      </div>
    );
  }

  const originale = iscrizione ? daIscrizione(iscrizione) : VUOTO;
  const sporco = Object.keys(VUOTO).some((c) => (form[c] ?? "") !== (originale[c] ?? ""));

  /* Minorenne si sa dalla data di nascita, che si scrive nell'iscrizione: da
     qui non si tocca, ma decide quali di questi campi sono obbligatori. */
  const minore = minorenne(iscrizione?.dataNascita);

  const mostraSecondo = secondoChiesto
    || CAMPI_CONTATTO.some((c) => form[`tutore2${c.suffisso}`]);

  /* Toglierlo vuol dire svuotarlo, non solo nasconderlo: un numero che resta
     scritto senza che nessuno lo veda è un numero che un giorno qualcuno
     chiama. */
  const togliSecondo = () => {
    setSecondoChiesto(false);
    setForm({
      ...form,
      tutore2Nome: "", tutore2Parentela: "",
      tutore2Telefono: "", tutore2Email: ""
    });
  };

  const mancaTelefono = !form.telefono;
  const mancaTutore = minore && (!form.tutoreNome || !form.tutoreTelefono);

  return (
    <div className="adm-page adm-editor-page aa-pagina">
      <TestaPagina icona={FaPhoneAlt} campo={iscrizione?.appartenenza?.sport}>
        <div className="adm-head-left">
          <h1 className="adm-page-title">I tuoi contatti</h1>
          <p className="adm-page-sub">
            Come ti si raggiunge, e chi si chiama se succede qualcosa in
            allenamento.
          </p>
        </div>

        {/* Sul telefono il pulsante sta solo nella barra in fondo */}
        {(sporco || salvataggio) && (
          <div className="adm-head-actions aa-solo-grande">
            <button
              type="submit"
              form="modulo-contatti"
              className="adm-btn adm-btn-primary"
              disabled={salvataggio}
            >
              <FaSave /> {salvataggio ? "Salvataggio…" : "Salva le modifiche"}
            </button>
          </div>
        )}
      </TestaPagina>

      {errore && (
        <div className="adm-alert adm-alert-error" role="alert">
          <FaExclamationCircle /> <span>{errore}</span>
        </div>
      )}

      {(mancaTelefono || mancaTutore) && (
        <div className="aa-manca" role="status">
          <p className="aa-manca-titolo" style={{ marginBottom: 0 }}>
            <FaInfoCircle aria-hidden="true" />
            <span>
              Per completare l&apos;iscrizione manca{" "}
              {[
                mancaTelefono && "il tuo numero di telefono",
                mancaTutore && "il contatto di un genitore"
              ].filter(Boolean).join(" e ")}.
            </span>
          </p>
        </div>
      )}

      <form id="modulo-contatti" onSubmit={salva}>
        <div className="isc-colonna">
          <section className="adm-panel">
            <h2 className="adm-panel-title aa-sezione-titolo">
              <span className={`aa-numero ${mancaTelefono ? "" : "is-fatto"}`} aria-hidden="true">1</span>
              Il tuo numero
            </h2>

            <fieldset className="adm-gruppo">
              <legend className="aa-nascosto">I tuoi recapiti</legend>

              <div className="adm-campi">
                <label className="adm-field">
                  <span className="adm-label">
                    Cellulare
                    <span className="adm-obbligatorio" title="Serve per completare l'iscrizione">*</span>
                  </span>
                  <input
                    className="adm-input"
                    {...propsTelefono(form.telefono, (v) => setForm({ ...form, telefono: v }))}
                    disabled={salvataggio}
                  />
                </label>

                {/* L'email sta sull'account e non sulla scheda: si cambia dal
                    profilo, perché è anche il modo con cui si entra nel
                    sito. Qui si legge, insieme al telefono, che è dove la si
                    cerca. */}
                <label className="adm-field">
                  <span className="adm-label">Email</span>
                  <input
                    type="email"
                    className="adm-input"
                    value={user?.email ?? ""}
                    readOnly
                    disabled
                  />
                  <span className="adm-hint">
                    È l&apos;indirizzo con cui entri: si cambia da <em>Profilo</em>.
                  </span>
                </label>
              </div>
            </fieldset>

          </section>

          <section className="adm-panel">
            <h2 className="adm-panel-title aa-sezione-titolo">
              <span className={`aa-numero ${mancaTutore ? "" : "is-fatto"}`} aria-hidden="true">2</span>
              Chi chiamare se serve
            </h2>

            <fieldset className="adm-gruppo">
              <legend className="aa-nascosto">Chi chiamare se serve</legend>
              <p className="adm-hint" style={{ marginTop: 0 }}>
                {minore
                  ? "Hai meno di diciotto anni: nome e telefono di un adulto servono per completare l'iscrizione."
                  : "Non è obbligatorio, ma è il primo numero che si cerca quando succede qualcosa."}
              </p>

              {CONTATTI.map((contatto, indice) => {
                if (indice > 0 && !mostraSecondo) return null;

                return (
                  <div className="isc-contatto" key={contatto.prefisso}>
                    <div className="isc-contatto-testa">
                      <span className="isc-contatto-titolo">{contatto.titolo}</span>

                      {indice > 0 && (
                        <button
                          type="button"
                          className="isc-togli"
                          onClick={togliSecondo}
                          disabled={salvataggio}
                        >
                          <FaTimes aria-hidden="true" /> Togli
                        </button>
                      )}
                    </div>

                    <div className="adm-campi">
                      {CAMPI_CONTATTO.map((c) => {
                        const chiave = `${contatto.prefisso}${c.suffisso}`;

                        /* L'asterisco solo sul primo: il secondo è un di più,
                           e un obbligo che compare quando si apre qualcosa di
                           facoltativo è una trappola. */
                        const richiesto = minore && indice === 0 && c.seMinore;

                        return (
                          <label className="adm-field" key={chiave}>
                            <span className="adm-label">
                              {c.etichetta}
                              {richiesto && (
                                <span className="adm-obbligatorio" title="Serve per completare l'iscrizione">*</span>
                              )}
                            </span>

                            {c.tipo === "scelta" ? (
                              <Tendina
                                valore={form[chiave]}
                                onChange={(v) => setForm({ ...form, [chiave]: v })}
                                opzioni={OPZIONI_PARENTELA}
                                disabilitato={salvataggio}
                                etichettaAria={`${c.etichetta} (${contatto.titolo})`}
                                segnaposto="Scegli…"
                              />
                            ) : c.tipo === "tel" ? (
                              <input
                                className="adm-input"
                                {...propsTelefono(form[chiave], (v) => setForm({ ...form, [chiave]: v }))}
                                disabled={salvataggio}
                                aria-label={`${c.etichetta} (${contatto.titolo})`}
                              />
                            ) : (
                              <input
                                type={c.tipo ?? "text"}
                                className="adm-input"
                                value={form[chiave]}
                                maxLength={c.max}
                                onChange={(e) => setForm({ ...form, [chiave]: e.target.value })}
                                disabled={salvataggio}
                                aria-label={`${c.etichetta} (${contatto.titolo})`}
                              />
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {!mostraSecondo && (
                <button
                  type="button"
                  className="adm-btn adm-btn-ghost isc-aggiungi"
                  onClick={() => setSecondoChiesto(true)}
                  disabled={salvataggio}
                >
                  <FaPlus aria-hidden="true" /> Aggiungi un altro contatto
                </button>
              )}
            </fieldset>
          </section>
        </div>

        {/* Salva sempre a portata di pollice: sul telefono la barra resta
            attaccata in fondo. Compare solo se c'è qualcosa da salvare. */}
        {(sporco || salvataggio) && (
          <div className="adm-barra-azioni-fissa">
            <span className="aa-barra-nota">
              <FaInfoCircle aria-hidden="true" /> Hai modifiche non salvate
            </span>
            <button
              type="button"
              className="adm-btn adm-btn-ghost"
              onClick={() => { setForm(originale); setSecondoChiesto(false); }}
              disabled={salvataggio}
            >
              Annulla
            </button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={salvataggio}>
              <FaSave /> {salvataggio ? "Salvataggio…" : "Salva"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
