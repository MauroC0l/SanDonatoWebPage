import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaCalendarAlt, FaMapMarkerAlt, FaTrophy, FaExclamationCircle,
  FaHourglassHalf, FaVideo
} from "react-icons/fa";
import { getProfilo, eventiDiSquadra, AuthError } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useNovita } from "../../context/novita";
import { linkMappa } from "../../utils/linkMappa";
import { fraQuanto } from "../../utils/fraQuanto";
import { SPORT } from "../../utils/sport";
import ChipSport from "../Interna/ChipSport";
import DataGrande from "../Interna/DataGrande";
import LineeCampo from "../Interna/LineeCampo";
import AbbonaCalendario from "./AbbonaCalendario";
import "../../css/Admin.css";
import "../../css/AreaAtleta.css";
import "../../css/Interna.css";

/** Quanto avanti si guarda, e quanto indietro. */
const GIORNI_AVANTI = 120;
const GIORNI_INDIETRO = 60;

const NOME_TIPO = {
  partita: "Partita",
  allenamento: "Allenamento",
  torneo: "Torneo",
  riunione: "Riunione",
  evento: "Evento",
  altro: ""
};

function ora(iso) {
  return new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}

function IconaSport({ sport }) {
  const { Icona, colore } = SPORT[sport] ?? SPORT.Societa;
  return <Icona aria-hidden="true" style={{ color: colore }} />;
}

/** Il luogo, con la mappa se si sa dov'è. */
function Luogo({ evento }) {
  if (!evento.luogo) return null;
  const mappa = linkMappa(evento);
  const testo = <><FaMapMarkerAlt aria-hidden="true" /> {evento.luogo}</>;
  return mappa
    ? <a href={mappa} target="_blank" rel="noreferrer" className="adm-inline-link">{testo}</a>
    : <span>{testo}</span>;
}

/**
 * La squadra, sul suo campo, e dentro il prossimo appuntamento in grande.
 *
 * "Domani a che ora, e dove?" è la domanda per cui si apre questa pagina il
 * venerdì sera, e in un elenco di righe tutte uguali andava cercata.
 */
function TestataSquadra({ squadra, prossimo, adesso }) {
  const fra = prossimo && fraQuanto(prossimo.inizio, adesso);

  return (
    <header className="int-squadra">
      <LineeCampo sport={squadra?.sport} />
      <div className="int-squadra-chi">
        {squadra?.sport && <ChipSport sport={squadra.sport} />}
        <h1 className="adm-page-title">{squadra?.squadra ?? "La tua squadra"}</h1>
      </div>

      {prossimo && (
        <article className="int-prossimo">
          <DataGrande quando={prossimo.inizio} colore={squadra?.colore} />
          <div className="int-prossimo-testi">
            <span className="int-prossimo-fra">{fra ?? "Il prossimo"}</span>
            <h2 className="int-prossimo-titolo">{prossimo.titolo}</h2>
            <div className="int-prossimo-dettagli">
              <span>
                {[!prossimo.tuttoIlGiorno && `ore ${ora(prossimo.inizio)}`, NOME_TIPO[prossimo.tipo]].filter(Boolean).join(" · ")}
              </span>
              <Luogo evento={prossimo} />
              {prossimo.diretta && (
                <a href={prossimo.diretta} target="_blank" rel="noreferrer"><FaVideo aria-hidden="true" /> Diretta</a>
              )}
            </div>
            {prossimo.descrizione && <span className="int-prossimo-dettagli">{prossimo.descrizione}</span>}
          </div>
        </article>
      )}
    </header>
  );
}

/**
 * Un blocco di appuntamenti — quelli in programma, oppure quelli già svolti.
 *
 * Definito qui fuori e non dentro al componente: creato a ogni render, React
 * lo tratterebbe come un tipo nuovo ogni volta e rimonterebbe l'intero elenco
 * a ogni battuta, perdendo posizione dello scorrimento e stato interno.
 */
function Elenco({ titolo, voci, vuoto, colore, passato = false, scorre = false }) {
  return (
    <section className="adm-panel">
      <h2 className="adm-panel-title">{titolo}</h2>

      {voci.length === 0 ? (
        <p className="adm-hint" style={{ marginTop: 0 }}>{vuoto}</p>
      ) : (
        <ul className={`atl-eventi ${scorre ? "atl-eventi-scorre" : ""}`}>
          {voci.map((e) => (
              <li key={e.id} className={`atl-evento ${passato ? "is-passato" : ""}`}>
                <DataGrande quando={e.inizio} colore={colore} />

                <div className="atl-evento-cosa">
                  <span className="atl-evento-titolo">{e.titolo}</span>

                  <div className="atl-evento-meta">
                    <span>{[!e.tuttoIlGiorno && `ore ${ora(e.inizio)}`, NOME_TIPO[e.tipo]].filter(Boolean).join(" · ")}</span>
                    <Luogo evento={e} />

                    {e.risultato && (
                      <span className="adm-risultato"><FaTrophy aria-hidden="true" /> {e.risultato}</span>
                    )}

                    {e.diretta && !passato && (
                      <a href={e.diretta} target="_blank" rel="noreferrer" className="adm-inline-link">
                        <FaVideo aria-hidden="true" /> Diretta
                      </a>
                    )}
                  </div>

                  {e.descrizione && <p className="atl-evento-note">{e.descrizione}</p>}
                </div>
              </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Gli appuntamenti della propria squadra.
 *
 * Legge dall'API pubblica degli eventi, la stessa che alimenta il calendario
 * del sito: un atleta non ha il permesso di gestire gli eventi, e non deve
 * averlo per poterli guardare. Qui il calendario è solo ristretto alla sua
 * squadra e ridotto all'osso, perché la domanda è sempre la stessa —
 * quand'è il prossimo allenamento e dove si gioca domenica.
 */
export default function SquadraPage() {
  const navigate = useNavigate();
  const { sessionExpired } = useAuth();
  const { versione } = useNovita();

  // Tutte le squadre di cui fa parte, e quale si sta guardando.
  const [squadre, setSquadre] = useState([]);
  const [sceltaId, setSceltaId] = useState(null);
  const [eventi, setEventi] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");

  const [adesso] = useState(() => new Date());

  const gestisciErrore = useCallback((err) => {
    if (err instanceof AuthError) {
      sessionExpired();
      navigate("/login", { replace: true });
      return;
    }
    setErrore(err.message || "Caricamento non riuscito.");
  }, [navigate, sessionExpired]);

  // Le squadre si leggono una volta sola: cambiare quella guardata non
  // deve rifare il giro del profilo.
  useEffect(() => {
    let attivo = true;

    getProfilo()
      .then((profilo) => {
        if (!attivo) return;

        const sue = profilo.appartenenze ?? [];
        setSquadre(sue);
        // Riletta da sola: si resta sulla squadra che si stava guardando
        setSceltaId((prima) => (sue.some((s) => s.squadraId === prima) ? prima : sue[0]?.squadraId ?? null));

        // Nessuna squadra: non c'è niente da caricare, e l'attesa finisce qui.
        if (sue.length === 0) setCaricamento(false);
      })
      .catch((err) => {
        if (!attivo) return;
        gestisciErrore(err);
        setCaricamento(false);
      });

    return () => { attivo = false; };
  }, [gestisciErrore, versione]);

  useEffect(() => {
    if (!sceltaId) return;
    let attivo = true;

    eventiDiSquadra(sceltaId, {
      da: new Date(adesso.getTime() - GIORNI_INDIETRO * 86400000),
      a: new Date(adesso.getTime() + GIORNI_AVANTI * 86400000)
    })
      .then((elenco) => {
        if (!attivo) return;
        setEventi(elenco);
        setCaricamento(false);
      })
      .catch((err) => {
        if (!attivo) return;
        gestisciErrore(err);
        setCaricamento(false);
      });

    return () => { attivo = false; };
  }, [sceltaId, gestisciErrore, adesso, versione]);

  /* Prossimi e passati separati, e i passati dal più recente: sono due
     domande diverse, "cosa devo fare" e "com'è andata". */
  const { prossimi, passati } = useMemo(() => {
    const limite = adesso.getTime();
    const avanti = [];
    const indietro = [];

    for (const e of eventi) {
      const fine = new Date(e.fine ?? e.inizio).getTime();
      (fine >= limite ? avanti : indietro).push(e);
    }

    indietro.reverse();
    return { prossimi: avanti, passati: indietro };
  }, [eventi, adesso]);

  if (caricamento) {
    return (
      <div className="adm-page aa-pagina" aria-busy="true">
        <span className="adm-sagoma adm-sagoma-titolo" />
        <span className="adm-sagoma adm-sagoma-scheda" style={{ height: "8rem" }} />
        <span className="adm-sagoma adm-sagoma-scheda" />
        <span className="adm-sagoma adm-sagoma-scheda" />
      </div>
    );
  }

  const scelta = squadre.find((s) => s.squadraId === sceltaId) ?? squadre[0] ?? null;

  if (squadre.length === 0) {
    return (
      <div className="adm-page aa-pagina">
        <div className="adm-vuoto-amico">
          <span className="adm-vuoto-icona"><FaHourglassHalf aria-hidden="true" /></span>
          <h1>Non hai ancora una squadra</h1>
          <p>
            Appena l&apos;allenatore o la segreteria ti assegnano a una squadra,
            qui troverai allenamenti e partite.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="adm-page aa-pagina">
      {/* I pulsanti compaiono solo a chi ha più di una squadra: con una
          sola, una fila di scelte da cui non si può scegliere è rumore.
          Portano lo sport scritto perché è quello che distingue davvero —
          "Under 14" da solo non dice se è il volley o il calcio. */}
      {squadre.length > 1 && (
        <div className="atl-squadre" role="tablist" aria-label="Le tue squadre">
          {squadre.map((s) => {
            const attiva = s.squadraId === sceltaId;

            return (
              <button
                key={s.squadraId}
                type="button"
                role="tab"
                aria-selected={attiva}
                className={`atl-squadra ${attiva ? "is-attiva" : ""}`}
                onClick={() => { setCaricamento(true); setSceltaId(s.squadraId); }}
              >
                <IconaSport sport={s.sport} />
                <span className="atl-squadra-nome">{s.squadra}</span>
                <span className="atl-squadra-sport">{s.sport}</span>
              </button>
            );
          })}
        </div>
      )}

      <TestataSquadra squadra={scelta} prossimo={prossimi[0]} adesso={adesso} />

      {errore && (
        <div className="adm-alert adm-alert-error" role="alert">
          <FaExclamationCircle /> <span>{errore}</span>
        </div>
      )}

      {eventi.length === 0 ? (
        <div className="adm-vuoto-amico">
          <span className="adm-vuoto-icona"><FaCalendarAlt aria-hidden="true" /></span>
          <h2>Nessun appuntamento in calendario</h2>
          <p>
            Allenamenti e partite li inserisce l&apos;allenatore: appena lo
            fa, compaiono qui. Intanto puoi già aggiungere il calendario al
            telefono, qui sotto.
          </p>
        </div>
      ) : (
        <>
          <Elenco
            titolo={prossimi.length > 1 ? "Poi" : "In programma"}
            voci={prossimi.slice(1)}
            colore={scelta?.colore}
            vuoto={prossimi.length ? "Nient'altro in programma nei prossimi mesi." : "Niente in programma nei prossimi mesi."}
          />
          {/* I già svolti scorrono dentro al riquadro dopo i primi cinque:
              sono la parte che interessa meno — "com'è andata" contro
              "cosa devo fare" — e per intero spingevano il resto della
              pagina fuori dallo schermo. */}
          <Elenco
            titolo="Già svolti"
            voci={passati}
            colore={scelta?.colore}
            vuoto="Niente negli ultimi due mesi."
            passato
            scorre
          />
        </>
      )}

      {/* In fondo e non in cima: prima si guarda il calendario, poi ci si
          chiede come averlo sul telefono. C'è anche a calendario vuoto,
          perché le partite arriveranno e l'abbonamento le porterà da sé. */}
      {scelta?.squadraId && <AbbonaCalendario squadraId={scelta.squadraId} nome={scelta.squadra} />}
    </div>
  );
}
