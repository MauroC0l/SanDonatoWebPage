import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaExclamationCircle, FaPhoneAlt, FaEnvelope, FaRegClock, FaFileAlt, FaUsers
} from "react-icons/fa";
import { getCruscotto, getIscrizione, AuthError } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useNovita } from "../../context/novita";
import datiContatti from "../../data/Contatti.json";
import { leggiOrario, statoSegreteria } from "../Contatti/orari";
import {
  Testata, Riquadro, Avvisi, Appuntamenti, Notizie, HomeInAttesa
} from "../HomeInterna/HomeInterna";
import { avvisiAtleta } from "../HomeInterna/avvisiAtleta";
import SceltaSport from "../HomeInterna/SceltaSport";

const { segreteria, recapiti } = datiContatti;

/** A che punto è l'iscrizione, per chi una squadra non ce l'ha ancora. */
function Percorso({ sport }) {
  return (
    <Riquadro id="hi-percorso" titolo="Come funziona l'iscrizione">
      <ol className="adm-passi hi-percorso">
        <li className="is-fatto">
          <strong>Crei il tuo account</strong>
          <span>Fatto.</span>
        </li>
        <li className={sport ? "is-fatto" : "is-adesso"}>
          <strong>Scegli lo sport</strong>
          <span>{sport ?? "Calcio, pallavolo o basket."}</span>
        </li>
        <li className={sport ? "is-adesso" : ""}>
          <strong>La società ti mette in una squadra</strong>
          <span>Non devi fare niente: lo decidono l&apos;allenatore o la segreteria.</span>
        </li>
        <li>
          <strong>Completi l&apos;iscrizione</strong>
          <span>I tuoi dati, un numero da chiamare, il certificato medico e la quota.</span>
        </li>
      </ol>
    </Riquadro>
  );
}

function Segreteria({ adesso }) {
  const stato = statoSegreteria(leggiOrario(segreteria.orariValue), adesso);
  return (
    <Riquadro id="hi-segreteria" titolo="Ti serve una mano?">
      <ul className="hi-recapiti">
        <li>
          <a href={`tel:${segreteria.phoneLink}`}>
            <FaPhoneAlt aria-hidden="true" /> {segreteria.phoneDisplay}
            <span>{segreteria.contactName}, segreteria</span>
          </a>
        </li>
        <li>
          <a href={`mailto:${recapiti.email}`}><FaEnvelope aria-hidden="true" /> {recapiti.email}</a>
        </li>
        <li>
          <p>
            <FaRegClock aria-hidden="true" /> {segreteria.orariValue}
            {stato && <span className={stato.aperto ? "is-aperta" : ""}>{stato.testo}</span>}
          </p>
        </li>
      </ul>
    </Riquadro>
  );
}

function frase(appartenenza, avvisi) {
  if (!appartenenza) return "Per cominciare scegli lo sport che vuoi fare.";
  if (appartenenza.stato === "rifiutata") return "C'è un problema con la tua richiesta: leggi l'avviso qui sotto.";
  if (appartenenza.stato !== "approvata") {
    return "La tua iscrizione è partita. Qui trovi a che punto è e cosa conviene preparare.";
  }

  const daFare = avvisi.filter((v) => v.azione).length;
  if (daFare === 0) {
    return avvisi.length > 0
      ? "Hai fatto tutto quello che dovevi. Ora tocca alla segreteria."
      : "Sei a posto: iscrizione completa e quota in regola.";
  }
  return daFare === 1
    ? "Ti manca una cosa sola per essere in regola."
    : `Ti mancano ${daFare} cose per essere in regola.`;
}

/**
 * La prima schermata di un atleta — o, più spesso, di sua madre.
 *
 * Deve rispondere in un colpo d'occhio a "manca qualcosa?", e poi a "quando
 * si gioca?". Ha sempre qualcosa da dire, anche il giorno in cui ci si
 * iscrive: chi non ha ancora una squadra trova a che punto è, cosa
 * preparare, le partite del suo sport e chi chiamare.
 */
export default function HomeAtleta() {
  const navigate = useNavigate();
  const { user, sessionExpired, ricarica } = useAuth();
  const { versione } = useNovita();

  const [dati, setDati] = useState(null);
  const [iscrizione, setIscrizione] = useState(null);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");
  const [oggi] = useState(() => new Date());

  const gestisciErrore = useCallback((err) => {
    if (err instanceof AuthError) {
      sessionExpired();
      navigate("/login", { replace: true });
      return;
    }
    setErrore(err.message || "Caricamento non riuscito.");
  }, [navigate, sessionExpired]);

  /* Il cruscotto dice squadra, certificato e appuntamenti; l'iscrizione la
     quota e l'elenco completo di cosa manca. Se la seconda non arriva la
     home si mostra lo stesso, senza la quota. */
  const leggi = useCallback(async () => {
    const [c, i] = await Promise.all([getCruscotto(), getIscrizione().catch(() => null)]);
    return { c, i };
  }, []);

  useEffect(() => {
    let attivo = true;

    leggi()
      .then(({ c, i }) => {
        if (!attivo) return;
        setDati(c);
        setIscrizione(i);
      })
      .catch((err) => { if (attivo) gestisciErrore(err); })
      .finally(() => { if (attivo) setCaricamento(false); });

    return () => { attivo = false; };
  }, [leggi, gestisciErrore, versione]);

  // Scelto lo sport cambia anche l'account, che adesso aspetta una squadra
  const dopoLoSport = async () => {
    const [{ c, i }] = await Promise.all([leggi(), ricarica()]);
    setDati(c);
    setIscrizione(i);
  };

  if (caricamento) return <HomeInAttesa />;

  if (!dati) {
    return (
      <div className="adm-alert adm-alert-error" role="alert">
        <FaExclamationCircle /> <span>{errore || "Non riesco a leggere i tuoi dati."}</span>
      </div>
    );
  }

  const { appartenenza, appuntamenti, appuntamentiDi } = dati;
  const inSquadra = appartenenza?.stato === "approvata";
  const respinta = appartenenza?.stato === "rifiutata";
  const sport = appartenenza?.sportChiesto ?? null;
  const { avvisi, aPosto } = avvisiAtleta(dati, iscrizione, oggi);
  const nome = (user?.name ?? "").trim().split(/\s+/)[0] || "";

  const titoloAppuntamenti = {
    squadra: "Quando si gioca",
    sport: `Le prossime partite di ${sport}`,
    societa: "Le prossime partite della società"
  }[appuntamentiDi];

  return (
    <div className="adm-page hi">
      <Testata
        ruolo="La tua area"
        nome={nome}
        adesso={oggi}
        lato={inSquadra && (
          <span className="hi-squadra">
            <FaUsers aria-hidden="true" style={{ color: appartenenza.colore }} /> {appartenenza.squadra}
          </span>
        )}
      >
        {frase(appartenenza, avvisi)}
      </Testata>

      <div className="hi-colonne">
        <div className="hi-colonna">
          <Avvisi
            avvisi={avvisi}
            aPosto={aPosto}
            vuoto="Iscrizione completa e quota in regola. Buon allenamento!"
            dentro={(v) => v.sceltaSport && (
              <SceltaSport
                key={sport ?? "nessuno"}
                scelto={sport}
                aperta={v.sceltaSport === "aperta"}
                onFatto={dopoLoSport}
              />
            )}
          />

          {!inSquadra && !respinta && <Percorso sport={sport} />}

          <Riquadro
            id="hi-prossimi"
            titolo={titoloAppuntamenti}
            azione={{ a: inSquadra ? "/area-riservata/squadra" : "/calendario", testo: "Tutto il calendario" }}
          >
            {appuntamenti.length === 0 ? (
              <p className="hi-nota">
                Niente in programma, per ora. Quando c&apos;è un allenamento o una partita compare qui.
              </p>
            ) : (
              <Appuntamenti eventi={appuntamenti} adesso={oggi} />
            )}
          </Riquadro>
        </div>

        <div className="hi-colonna">
          <Segreteria adesso={oggi} />

          {dati.notizie?.length > 0 && (
            <Riquadro id="hi-notizie" titolo="Dalla Polisportiva" azione={{ a: "/news", testo: "Tutte le notizie" }}>
              <Notizie notizie={dati.notizie} adesso={oggi} linkDi={(n) => `/news/${n.id}`} />
            </Riquadro>
          )}

          {dati.documenti?.length > 0 && (
            <Riquadro id="hi-documenti" titolo="Da leggere">
              <ul className="hi-elenco">
                {dati.documenti.map((d) => (
                  <li key={d.id}>
                    <a href={d.url} target="_blank" rel="noreferrer" className="hi-documento">
                      <FaFileAlt aria-hidden="true" />
                      <span>
                        <strong>{d.titolo}</strong>
                        {d.descrizione && <span>{d.descrizione}</span>}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </Riquadro>
          )}
        </div>
      </div>
    </div>
  );
}
