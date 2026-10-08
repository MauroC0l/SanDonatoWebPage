import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import AboutSection from "./AboutSection";
import EventDetailsModal from "../../components/EventDetailsModal";
import ResultsModal from "../../components/ResultsModal";
import NewsletterForm from "./NewsletterForm";
import NastroHome from "./NastroHome";
import AvvisoHome from "./AvvisoHome";
import { getLatestPostsByCategory } from "../../api/API.mjs";
import { fetchHomeEvents } from "../../api/calendarApi";
import {
  FaCalendarAlt, FaClock, FaYoutube, FaNewspaper, FaArrowRight,
  FaMapMarkerAlt, FaLock, FaTrophy, FaEnvelopeOpenText, FaPlay
} from "react-icons/fa";
import "../../css/HomePage.css";

// Per quanti giorni una notizia resta marcata come "NUOVA"
const GIORNI_BADGE_NUOVA = 2;

// Si basa sul campo ISO, l'unico confrontabile in modo affidabile:
// post.date è già formattato "gg/mm/aaaa" e new Date() lo interpreterebbe male.
// Sta fuori dal componente e riceve "adesso" perché il calcolo va fatto al
// caricamento dei dati, non a ogni render.
function eRecente(post, adesso, finestra = GIORNI_BADGE_NUOVA) {
  const data = new Date(post?.dateISO ?? "");
  if (isNaN(data.getTime())) return false;

  const giorni = (adesso - data.getTime()) / (1000 * 3600 * 24);
  return giorni >= 0 && giorni <= finestra;
}

/** Quanto manca alla diretta, aggiornato ogni secondo. */
function ContoAllaRovescia({ quando, alTermine }) {
  const [mancano, setMancano] = useState("");

  useEffect(() => {
    const obiettivo = new Date(quando).getTime();

    const battito = setInterval(() => {
      const distanza = obiettivo - Date.now();

      if (distanza < 0) {
        clearInterval(battito);
        if (alTermine) alTermine();
        return;
      }

      const ore = Math.floor((distanza % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minuti = Math.floor((distanza % (1000 * 60 * 60)) / (1000 * 60));
      const secondi = Math.floor((distanza % (1000 * 60)) / 1000);

      setMancano([ore, minuti, secondi].map((n) => String(n).padStart(2, "0")).join(":"));
    }, 1000);

    return () => clearInterval(battito);
  }, [quando, alTermine]);

  if (!mancano) return null;

  return (
    <div className="hs-conto">
      <span className="hs-conto-etichetta">Si comincia fra</span>
      <span className="hs-conto-cifre">{mancano}</span>
    </div>
  );
}

/*
 * Quello che la home ha mostrato l'ultima volta, finché la pagina resta
 * aperta nel browser.
 *
 * Tornando alla home da un'altra pagina, notizie e partite comparivano
 * dopo un attimo di rotella: la home le richiedeva da capo ogni volta.
 * Adesso si mostrano subito quelle di prima, e intanto si chiedono quelle
 * nuove: se nel frattempo è cambiato qualcosa, si aggiorna da sola.
 */
let ricordo = null;

export default function HomePage() {
  const [ultimeNotizie, setUltimeNotizie] = useState(() => ricordo?.ultimeNotizie ?? []);
  const [eventiSettimana, setEventiSettimana] = useState(() => ricordo?.eventiSettimana ?? []);
  const [eventiOggi, setEventiOggi] = useState(() => ricordo?.eventiOggi ?? []);
  const [caricamento, setCaricamento] = useState(() => !ricordo);
  const [erroreNotizie, setErroreNotizie] = useState("");

  const [eventoScelto, setEventoScelto] = useState(null);
  const [mostraRisultati, setMostraRisultati] = useState(false);
  const [mostraNewsletter, setMostraNewsletter] = useState(false);

  // Serve solo a ridisegnare quando il conto alla rovescia arriva a zero:
  // da quel momento "fra poco" diventa "in onda".
  const [, setBattito] = useState(0);

  const navigate = useNavigate();

  const nomeGiorno = (d) => new Date(d)
    .toLocaleDateString("it-IT", { weekday: "short" })
    .toUpperCase()
    .replace(".", "");

  const giornoMese = (d) => new Date(d).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" });
  const oraDi = (d) => new Date(d).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });

  /** In onda da un quarto d'ora prima fino a due ore e mezza dopo l'inizio. */
  const eInOnda = (quando) => {
    if (!quando) return false;
    const minuti = Math.floor((new Date(quando) - new Date()) / 60000);
    return minuti <= 15 && minuti > -150;
  };

  const finitoIlConto = useCallback(() => setBattito((b) => b + 1), []);

  useEffect(() => {
    let attivo = true;

    async function carica() {
      // allSettled e non all: se le notizie non rispondono il calendario deve
      // comunque comparire, e viceversa. Un guasto solo non svuota la home.
      const [notizie, calendario] = await Promise.allSettled([
        getLatestPostsByCategory(),
        fetchHomeEvents()
      ]);

      if (!attivo) return;

      if (notizie.status === "fulfilled") {
        const tutte = [];
        Object.values(notizie.value || {}).forEach((perSport) => {
          if (Array.isArray(perSport)) tutte.push(...perSport);
        });
        tutte.sort((a, b) => new Date(b.dateISO) - new Date(a.dateISO));

        // "Nuova" si decide una volta sola, qui: la finestra è di giorni, e
        // ricalcolarla a ogni ridisegno non cambierebbe mai niente.
        const adesso = Date.now();
        // Una in grande e sei sotto: due file da tre riempiono la colonna
        const ultime = tutte.slice(0, 7).map((post) => ({ ...post, recente: eRecente(post, adesso) }));
        setUltimeNotizie(ultime);
        ricordo = { ...ricordo, ultimeNotizie: ultime };
      } else {
        console.error("Errore caricamento notizie:", notizie.reason);
        setErroreNotizie(notizie.reason?.message || "Notizie non disponibili.");
      }

      if (calendario.status === "fulfilled") {
        setEventiOggi(calendario.value.todayEvents || []);
        setEventiSettimana(calendario.value.weekEvents || []);
        ricordo = {
          ...ricordo,
          eventiOggi: calendario.value.todayEvents || [],
          eventiSettimana: calendario.value.weekEvents || []
        };
      } else {
        console.error("Errore caricamento calendario:", calendario.reason);
      }

      setCaricamento(false);
    }

    carica();
    return () => { attivo = false; };
  }, []);

  /* Le dirette che ha senso mostrare adesso: da due ore fa alle prossime
     dodici. Più indietro è finita, più avanti non interessa ancora. */
  const dirette = eventiOggi.filter((ev) => {
    if (!ev.hasTime) return false;
    const ore = (ev.start - new Date()) / (1000 * 60 * 60);
    return ore >= -2 && ore <= 12;
  });

  /* La prima notizia fa da copertina, le altre le stanno sotto in fila.
     Dare a tutte e sette lo stesso peso vuol dire non dire quale conta. */
  const [inEvidenza, ...altreNotizie] = ultimeNotizie;

  /* Per la prima schermata: la diretta in corso se c'è, altrimenti il
     primo appuntamento che deve ancora cominciare. */
  const direttaInOnda = dirette.find((d) => eInOnda(d.start));
  const prossimo = direttaInOnda || eventiSettimana[0] || null;

  return (
    <div className="hp-root">
      <AboutSection
        prossimo={prossimo}
        inOnda={Boolean(direttaInOnda)}
        caricamento={caricamento}
        onApriEvento={setEventoScelto}
      />

      <NastroHome />

      {/* ---------- Notizie ---------- */}
      <section className="hs-sezione hs-sezione-notizie" aria-labelledby="hs-t-notizie">
        <div className="hs-contenitore">

          <header className="hs-intestazione">
            <div data-rivela>
              <span className="hs-occhiello">In Polisportiva</span>
              <h2 id="hs-t-notizie" className="hs-titolo">
                Cosa succede in <em>questi giorni</em>
              </h2>
            </div>
            <div className="hs-intestazione-lato" data-rivela style={{ "--mv-ritardo": "120ms" }}>
              <p className="hs-sottotitolo">
                Risultati, eventi e novità dalle nostre squadre, appena succedono.
              </p>
              <button type="button" className="hs-vedi-tutte" onClick={() => navigate("/news")}>
                Tutte le notizie <FaArrowRight aria-hidden="true" />
              </button>
            </div>
          </header>

          {caricamento ? (
            /* Rettangoli grigi della forma giusta invece di una rotella:
               la pagina non salta quando i dati arrivano, perché lo
               spazio è già quello definitivo. */
            <div className="hs-notizie-griglia" aria-hidden="true">
              <div className="hs-posto hs-posto-grande"><div className="hs-scheletro hs-scheletro-grande" /></div>
              <div className="hs-notizie-fila">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="hs-posto"><div className="hs-scheletro" /></div>
                ))}
              </div>
            </div>
          ) : erroreNotizie ? (
            <p className="hs-vuoto">{erroreNotizie}</p>
          ) : ultimeNotizie.length === 0 ? (
            <p className="hs-vuoto">Nessuna notizia pubblicata.</p>
          ) : (
            /* La chiave obbliga React a creare una griglia nuova invece di
               riusare quella delle sagome grigie: riusandola cambierebbe
               solo gli attributi, e il movimento — che si accorge degli
               elementi aggiunti, non degli attributi cambiati — non
               vedrebbe mai le schede, rimaste invisibili. */
            <div className="hs-notizie-griglia" key="notizie">
              {/* Le schede stanno dentro a un involucro che compare
                  allo scorrimento: la scheda stessa si inclina sotto
                  al puntatore, e due trasformazioni sullo stesso
                  elemento si cancellerebbero a vicenda. */}
              <div className="hs-posto hs-posto-grande" data-rivela="zoom">
                <NotiziaGrande notizia={inEvidenza} />
              </div>

              <div className="hs-notizie-fila" data-rivela-gruppo>
                {altreNotizie.map((n) => (
                  <div key={n.id} className="hs-posto">
                    <NotiziaPiccola notizia={n} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ---------- In campo: dirette e settimana ---------- */}
      <section className="hs-campo" aria-labelledby="hs-t-campo">
        <div className="mv-aurora hs-campo-aurora" aria-hidden="true" />
        <div className="hs-campo-reticolo" aria-hidden="true" />

        <div className="hs-contenitore hs-campo-dentro">
          <header className="hs-intestazione" data-rivela>
            <div>
              <span className="hs-occhiello hs-occhiello-chiaro">
                <span className="hs-pulsante-live" aria-hidden="true" /> In campo
              </span>
              <h2 id="hs-t-campo" className="hs-titolo">
                Dirette e <em>settimana</em>
              </h2>
            </div>
          </header>

          <div className="hs-campo-bento" data-rivela-gruppo>

            <section className="hs-scheda hs-scheda-live" aria-labelledby="hs-t-live">
              <div className="hs-scheda-testa">
                <h3 id="hs-t-live" className="hs-blocco-titolo">
                  <FaYoutube className="hs-youtube" aria-hidden="true" /> Live center
                </h3>
              </div>

              {caricamento ? (
                <div className="hs-scheletro hs-scheletro-riga" />
              ) : dirette.length === 0 ? (
                <p className="hs-vuoto hs-vuoto-piccolo">
                  Nessuna diretta in programma per oggi.
                </p>
              ) : (
                <ul className="hs-dirette">
                  {dirette.map((diretta, posizione) => {
                    const inOnda = eInOnda(diretta.start);
                    // La prossima resta chiusa finché non comincia: un
                    // collegamento che porta a una diretta non ancora
                    // aperta è solo un vicolo cieco.
                    const chiusa = posizione === 0 && !inOnda;
                    const dove = diretta.diretta || "https://youtube.com/@PolisportivaSanDonato";

                    return (
                      <li key={diretta.id} className={`hs-diretta ${inOnda ? "is-onda" : ""}`}>
                        <div className="hs-diretta-alto">
                          {inOnda
                            ? <span className="hs-targhetta hs-targhetta-onda">In onda</span>
                            : <span className="hs-targhetta">Oggi {oraDi(diretta.start)}</span>}
                          <span className="hs-targhetta hs-targhetta-categoria">{diretta.category}</span>
                        </div>

                        <p className="hs-diretta-titolo">{diretta.title}</p>

                        <p className="hs-diretta-dove">
                          <FaMapMarkerAlt aria-hidden="true" />
                          {diretta.location || "Sede da definire"}
                        </p>

                        {chiusa && (
                          <ContoAllaRovescia quando={diretta.start} alTermine={finitoIlConto} />
                        )}

                        {chiusa ? (
                          <span className="hs-bottone hs-bottone-chiuso">
                            <FaLock aria-hidden="true" /> In attesa dell&apos;inizio
                          </span>
                        ) : (
                          <a
                            href={dove}
                            target="_blank"
                            rel="noreferrer"
                            className={`hs-bottone ${inOnda ? "hs-bottone-onda" : "hs-bottone-vuoto"}`}
                          >
                            <FaPlay aria-hidden="true" />
                            {inOnda ? "Guarda ora" : "Vai al canale"}
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="hs-scheda hs-scheda-agenda" aria-labelledby="hs-t-agenda">
              <div className="hs-scheda-testa">
                <h3 id="hs-t-agenda" className="hs-blocco-titolo">
                  <FaCalendarAlt aria-hidden="true" /> Questa settimana
                </h3>
                {!caricamento && (
                  <button
                    type="button"
                    className="hs-risultati"
                    onClick={() => setMostraRisultati(true)}
                  >
                    <FaTrophy aria-hidden="true" /> Risultati
                  </button>
                )}
              </div>

              {caricamento ? (
                <div className="hs-scheletro hs-scheletro-riga" />
              ) : eventiSettimana.length === 0 ? (
                <p className="hs-vuoto hs-vuoto-piccolo">Nessun appuntamento in programma.</p>
              ) : (
                <ul className="hs-agenda">
                  {eventiSettimana.map((evento) => (
                    <li key={evento.id}>
                      <button
                        type="button"
                        className="hs-appuntamento"
                        style={{ "--hs-colore": evento.color }}
                        onClick={() => setEventoScelto(evento)}
                      >
                        <span className="hs-quando">
                          <span className="hs-quando-giorno">{nomeGiorno(evento.start)}</span>
                          <span className="hs-quando-data">{giornoMese(evento.start)}</span>
                        </span>

                        <span className="hs-appuntamento-testi">
                          <span className="hs-appuntamento-titolo">{evento.title}</span>
                          <span className="hs-appuntamento-meta">
                            <span>
                              <FaClock aria-hidden="true" />
                              {evento.hasTime ? oraDi(evento.start) : "tutto il giorno"}
                            </span>
                            <span className="hs-appuntamento-luogo">
                              <FaMapMarkerAlt aria-hidden="true" />
                              {evento.location || "da definire"}
                            </span>
                          </span>
                        </span>

                        <FaArrowRight className="hs-appuntamento-freccia" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <Link to="/calendario" className="hs-calendario">
                Apri il calendario completo <FaArrowRight aria-hidden="true" />
              </Link>
            </section>
          </div>
        </div>
      </section>

      {/* ---------- Newsletter ---------- */}
      <section className="hs-sezione hs-sezione-newsletter" aria-label="Newsletter">
        <div className="hs-contenitore">
          {/* L'involucro compare, il pulsante dentro si inclina: come per
              le notizie, due trasformazioni sullo stesso elemento si
              cancellerebbero a vicenda. */}
          <div className="hs-posto" data-rivela="zoom">
            <button
              type="button"
              className="hs-newsletter"
              onClick={() => setMostraNewsletter(true)}
              data-inclina="3"
            >
              <FaEnvelopeOpenText className="hs-newsletter-filigrana" aria-hidden="true" />
              <span className="hs-newsletter-testi">
                <span className="hs-newsletter-occhiello">Newsletter</span>
                <strong>Resta aggiornato</strong>
                <span>Risultati e notizie nella tua posta, senza doverli cercare.</span>
              </span>
              <span className="hs-newsletter-azione">
                Iscriviti <FaArrowRight aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
      </section>

      {eventoScelto && (
        <EventDetailsModal event={eventoScelto} onClose={() => setEventoScelto(null)} />
      )}

      {mostraRisultati && <ResultsModal onClose={() => setMostraRisultati(false)} />}
      {mostraNewsletter && <NewsletterForm onClose={() => setMostraNewsletter(false)} />}

      {/* Il pop up deciso dal pannello (scheda Pop up), se oggi ce n'è uno */}
      <AvvisoHome />
    </div>
  );
}

/* =====================================================
   Le schede delle notizie
   ===================================================== */

/**
 * La prima etichetta della notizia, quando ne ha una.
 *
 * Una sola: in home le schede sono piccole, e l'elenco completo sta
 * nell'archivio. Senza etichette niente targhetta, invece di un "Altro"
 * che non distingue niente.
 */
function Categoria({ etichette }) {
  const prima = Array.isArray(etichette) ? etichette[0] : null;
  if (!prima?.nome) return null;
  return <span className="hs-categoria">{prima.nome}</span>;
}

function NotiziaGrande({ notizia }) {
  if (!notizia) return null;

  const sfondo = notizia.image || "/logo-poli-sfondo.jpg";

  return (
    /* La scheda È il collegamento, invece di contenerne uno che si allarga
       con un riempimento trasparente: così tutta l'area è cliccabile, si
       raggiunge con il tabulatore e si può aprire in una scheda nuova col
       tasto centrale — cosa che un div con onClick non permette. */
    <Link
      to={`/news/${notizia.id}`}
      state={{ post: notizia }}
      className="hs-notizia hs-notizia-grande"
      data-inclina="4"
    >
      <span className="hs-foto" style={{ backgroundImage: `url(${sfondo})` }} aria-hidden="true" />
      <span className="hs-velo" aria-hidden="true" />
      <span className="hs-evidenza">In evidenza</span>

      <span className="hs-notizia-testi">
        <span className="hs-notizia-etichette">
          {notizia.recente && <span className="hs-nuova">Nuova</span>}
          <Categoria etichette={notizia.etichette} />
          <span className="hs-data">{notizia.date}</span>
        </span>

        <span className="hs-notizia-titolo">{notizia.title}</span>
        <span className="hs-leggi">Leggi la notizia <FaArrowRight aria-hidden="true" /></span>
      </span>
    </Link>
  );
}

function NotiziaPiccola({ notizia }) {
  const sfondo = notizia.image || "/logo-poli-sfondo.jpg";

  return (
    <Link
      to={`/news/${notizia.id}`}
      state={{ post: notizia }}
      className="hs-notizia hs-notizia-piccola"
      data-inclina="6"
    >
      <span className="hs-miniatura" style={{ backgroundImage: `url(${sfondo})` }} aria-hidden="true" />

      <span className="hs-notizia-testi">
        <span className="hs-notizia-etichette">
          {notizia.recente && <span className="hs-nuova">Nuova</span>}
          <Categoria etichette={notizia.etichette} />
          <span className="hs-data">{notizia.date}</span>
        </span>

        <span className="hs-notizia-titolo">{notizia.title}</span>
      </span>
    </Link>
  );
}
