import { Suspense, useEffect } from "react";
import { precaricaQuandoLibero } from "../../utils/precarica";
import { pigra } from "../../utils/pigra";
import { Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { AuthProvider } from "../../context/AuthProvider";
import { DialoghiProvider } from "./DialoghiProvider";
import { useAuth } from "../../context/auth";
import { useArea } from "../../context/area";
import { AREA_ATLETA } from "../../utils/percorsi";
import AdminLayout from "./AdminLayout";
import LoginPage from "./LoginPage";
import RegistrazionePage from "./RegistrazionePage";
import PostsListPage from "./PostsListPage";
import EventiListPage from "./EventiListPage";

// L'editor delle notizie porta con sé TipTap: si carica solo quando si apre
// davvero una notizia, non all'ingresso nell'area riservata.
const importaPostEditorPage = () => import("./PostEditorPage");
const PostEditorPage = pigra(importaPostEditorPage);
const importaEventoEditorPage = () => import("./EventoEditorPage");
const EventoEditorPage = pigra(importaEventoEditorPage);
const importaPersonePage = () => import("./PersonePage");
const PersonePage = pigra(importaPersonePage);
const importaAtletiPage = () => import("./AtletiPage");
const AtletiPage = pigra(importaAtletiPage);
const importaSchedaAtletaPage = () => import("./SchedaAtletaPage");
const SchedaAtletaPage = pigra(importaSchedaAtletaPage);
const importaIscrizioniPage = () => import("./IscrizioniPage");
const IscrizioniPage = pigra(importaIscrizioniPage);
const importaCambioPasswordPage = () => import("./CambioPasswordPage");
const CambioPasswordPage = pigra(importaCambioPasswordPage);
const importaProfiloPage = () => import("./ProfiloPage");
const ProfiloPage = pigra(importaProfiloPage);
const importaAttesaSquadraPage = () => import("./AttesaSquadraPage");
const AttesaSquadraPage = pigra(importaAttesaSquadraPage);
const importaRegistroPage = () => import("./RegistroPage");
const RegistroPage = pigra(importaRegistroPage);
const importaLibreriaPage = () => import("./LibreriaPage");
const LibreriaPage = pigra(importaLibreriaPage);
const importaQuotePage = () => import("./QuotePage");
const QuotePage = pigra(importaQuotePage);
const importaAllenatoriPage = () => import("./AllenatoriPage");
const AllenatoriPage = pigra(importaAllenatoriPage);
const importaStagioniPage = () => import("./StagioniPage");
const StagioniPage = pigra(importaStagioniPage);
const importaSquadrePage = () => import("./SquadrePage");
const SquadrePage = pigra(importaSquadrePage);
const importaCalendariUfficialiPage = () => import("./CalendariUfficialiPage");
const CalendariUfficialiPage = pigra(importaCalendariUfficialiPage);
const importaDocumentiPage = () => import("./DocumentiPage");
const DocumentiPage = pigra(importaDocumentiPage);
const importaSpesePage = () => import("./SpesePage");
const importaAvvisiPage = () => import("./AvvisiPage");
const AvvisiPage = pigra(importaAvvisiPage);
const importaAvvisoPage = () => import("./AvvisoPage");
const AvvisoPage = pigra(importaAvvisoPage);
const SpesePage = pigra(importaSpesePage);
const importaServizioPage = () => import("./ServizioPage");
const ServizioPage = pigra(importaServizioPage);
const importaRecuperoPasswordPage = () => import("./RecuperoPasswordPage");
const RecuperoPasswordPage = pigra(importaRecuperoPasswordPage);
const NuovaPasswordPage = pigra(() => import("./NuovaPasswordPage"));
const importaSceltaPasswordPage = () => import("./SceltaPasswordPage");
const SceltaPasswordPage = pigra(importaSceltaPasswordPage);
const ConsensiPage = pigra(() => import("./ConsensiPage"));
const importaRicevutePage = () => import("./RicevutePage");
const RicevutePage = pigra(importaRicevutePage);
const HomeSocio = pigra(() => import("./HomeSocio"));
const importaHomePannello = () => import("./HomePannello");
const HomePannello = pigra(importaHomePannello);

// Area dell'atleta
const importaAreaAtletaLayout = () => import("../Atleta/AreaAtletaLayout");
const AreaAtletaLayout = pigra(importaAreaAtletaLayout);
const importaSquadraPage = () => import("../Atleta/SquadraPage");
const SquadraPage = pigra(importaSquadraPage);
const importaIscrizionePage = () => import("../Atleta/IscrizionePage");
const IscrizionePage = pigra(importaIscrizionePage);
const importaContattiPage = () => import("../Atleta/ContattiPage");
const ContattiPage = pigra(importaContattiPage);
const importaQuotaPage = () => import("../Atleta/QuotaPage");
const QuotaPage = pigra(importaQuotaPage);
const importaHomeAtleta = () => import("../Atleta/HomeAtleta");
const HomeAtleta = pigra(importaHomeAtleta);

function Attesa({ cosa }) {
  return (
    <div className="adm-loading">
      <div className="adm-spinner" />
      <p>Apertura {cosa}…</p>
    </div>
  );
}

/** Scorciatoia per non ripetere <Suspense> a ogni rotta pigra. */
function Pigra({ cosa, children }) {
  return <Suspense fallback={<Attesa cosa={cosa} />}>{children}</Suspense>;
}

/**
 * Sbarra una sezione a chi non ha la capacità che serve.
 *
 * Il vero controllo è sul server, e resta lì. Questo evita solo che chi
 * scrive a mano /admin/utenti senza esserne titolato veda una pagina che si
 * riempie di errori: lo rimanda al proprio ingresso, che è una risposta più
 * utile di un elenco vuoto.
 */
function Riservato({ una, children }) {
  const { user } = useAuth();
  const area = useArea();
  const capacita = user?.capabilities ?? [];

  if (user?.role === "atleta") return <Navigate to={AREA_ATLETA} replace />;

  // Chi aspetta ancora una squadra non ha sezioni: solo la propria scheda,
  // che è fuori da questo controllo.
  if (user?.stato === "in_attesa") return <Navigate to={area} replace />;

  const ammesso = una.some((c) => capacita.includes(c));
  return ammesso ? children : <Navigate to={area} replace />;
}

/**
 * Dove si atterra entrando.
 *
 * Non è un elenco, ed è cambiato apposta: prima si finiva dritti sulle
 * notizie o sugli eventi, e toccava scoprire da soli se ci fosse qualcosa da
 * fare. Il cruscotto si compone sulle capacità di chi guarda, quindi una
 * pagina sola va bene per tutti i ruoli.
 */
function Ingresso() {
  const { user } = useAuth();

  // Un atleta capitato sotto un prefisso dello staff ha sbagliato porta.
  if (user?.role === "atleta") return <Navigate to={AREA_ATLETA} replace />;

  if (user?.stato === "in_attesa") {
    return <Pigra cosa="della tua scheda"><AttesaSquadraPage /></Pigra>;
  }

  // Chi è iscritto e non gioca: le sue cose, e quello che succede in società
  if (user?.role === "socio") return <Pigra cosa="della tua area"><HomeSocio /></Pigra>;

  /**
   * Una home vera, non un rimbalzo.
   *
   * Prima si finiva dritti su un elenco — le notizie per un redattore, gli
   * eventi per un allenatore — e toccava scoprire da soli se ci fosse
   * qualcosa da fare. Il cruscotto si compone sulle capacita di chi guarda,
   * quindi una pagina sola va bene per tutti i ruoli.
   */
  return <Pigra cosa="della tua area"><HomePannello /></Pigra>;
}

/** Vecchio indirizzo .../modifica/:id verso il nuovo .../notizie/:id. */
function VecchiaModifica() {
  const { id } = useParams();
  const area = useArea();
  return <Navigate to={`${area}/notizie/${id}`} replace />;
}

/** Rimanda all'ingresso della propria area, qualunque essa sia. */
function AllIngresso() {
  const area = useArea();
  return <Navigate to={area} replace />;
}

/**
 * Radice dell'area riservata, montata su più percorsi:
 *
 *   /login, /registrati, /recupera-password   le schermate d'ingresso
 *   /admin, /segreteria, /editor, /coach, /socio   il pannello
 *   /area-riservata                           l'area dell'atleta
 *
 * Passano tutte da qui perché condividono lo stato della sessione, e perché
 * così autenticazione e chiamate di scrittura restano in un bundle unico:
 * chi visita il sito pubblico non ne scarica una riga.
 */
/* Le schermate dell'area, da scaricare in anticipo una volta entrati: il
   primo clic su ciascuna non deve più mostrare la rotella. */
const SCHERMATE = [
  importaEventoEditorPage,
  importaPersonePage,
  importaAtletiPage,
  importaSchedaAtletaPage,
  importaIscrizioniPage,
  importaCambioPasswordPage,
  importaProfiloPage,
  importaAttesaSquadraPage,
  importaRegistroPage,
  importaLibreriaPage,
  importaQuotePage,
  importaAllenatoriPage,
  importaRicevutePage,
  importaStagioniPage,
  importaSquadrePage,
  importaCalendariUfficialiPage,
  importaDocumentiPage,
  importaSpesePage,
  importaAvvisiPage,
  importaAvvisoPage,
  importaServizioPage,
  importaRecuperoPasswordPage,
  importaSceltaPasswordPage,
  importaHomePannello,
  importaAreaAtletaLayout,
  importaSquadraPage,
  importaIscrizionePage,
  importaContattiPage,
  importaQuotaPage,
  importaHomeAtleta,
  importaPostEditorPage
];

export default function AdminRoot({ section }) {
  /* Cambiando ruolo cambia il prefisso, ma le schermate sono gli stessi
     componenti: senza una chiave resterebbero aperte con i dati di prima, e
     la home dell'allenatore mostrerebbe i numeri dell'amministratore. */
  const area = useLocation().pathname.split("/")[1];

  // Solo dentro all'area: dalla pagina di accesso non si sa ancora chi entra
  useEffect(() => {
    if (section === "staff" || section === "atleta") precaricaQuandoLibero(SCHERMATE);
  }, [section]);

  if (section === "login") {
    return (
      <AuthProvider>
        <DialoghiProvider>
          <LoginPage />
        </DialoghiProvider>
      </AuthProvider>
    );
  }

  if (section === "registrazione") {
    return (
      <AuthProvider>
        <DialoghiProvider>
          <RegistrazionePage />
        </DialoghiProvider>
      </AuthProvider>
    );
  }

  if (section === "recupero") {
    return (
      <Suspense fallback={<Attesa cosa="della schermata" />}>
        <RecuperoPasswordPage />
      </Suspense>
    );
  }

  if (section === "nuova-password") {
    return (
      <Suspense fallback={<Attesa cosa="della schermata" />}>
        <NuovaPasswordPage />
      </Suspense>
    );
  }

  if (section === "scelta-password") {
    return (
      <AuthProvider>
        <DialoghiProvider>
          <Pigra cosa="della schermata"><SceltaPasswordPage /></Pigra>
        </DialoghiProvider>
      </AuthProvider>
    );
  }

  if (section === "consensi") {
    return (
      <AuthProvider>
        <DialoghiProvider>
          <Pigra cosa="della schermata"><ConsensiPage /></Pigra>
        </DialoghiProvider>
      </AuthProvider>
    );
  }

  if (section === "atleta") {
    return (
      <AuthProvider>
        <DialoghiProvider>
          <Routes key={area}>
            <Route element={<Pigra cosa="della tua area"><AreaAtletaLayout /></Pigra>}>
              {/* All ingresso non un menu ne un modulo, ma la risposta alle
                  tre domande vere: posso giocare, cosa devo fare, quando si
                  gioca. Il profilo e una voce come le altre. */}
              <Route index element={<Pigra cosa="della tua area"><HomeAtleta /></Pigra>} />
              <Route path="profilo" element={<Pigra cosa="del profilo"><ProfiloPage /></Pigra>} />
              <Route path="squadra" element={<Pigra cosa="del calendario"><SquadraPage /></Pigra>} />
              <Route path="iscrizione" element={<Pigra cosa="dell'iscrizione"><IscrizionePage /></Pigra>} />
              <Route path="contatti" element={<Pigra cosa="dei contatti"><ContattiPage /></Pigra>} />
              <Route path="quota" element={<Pigra cosa="della quota"><QuotaPage /></Pigra>} />
              <Route
                path="password"
                element={<Pigra cosa="della schermata"><CambioPasswordPage /></Pigra>}
              />
              <Route path="*" element={<Navigate to={AREA_ATLETA} replace />} />
            </Route>
          </Routes>
        </DialoghiProvider>
      </AuthProvider>
    );
  }

  return (
    <AuthProvider>
      <DialoghiProvider>
        <Routes key={area}>
          <Route element={<AdminLayout />}>
            <Route index element={<Ingresso />} />

            {/* ---------- Notizie ---------- */}
            <Route
              path="notizie"
              element={<Riservato una={["notizie.leggi_bozze"]}><PostsListPage /></Riservato>}
            />
            <Route
              path="notizie/nuova"
              element={
                <Riservato una={["notizie.scrivi"]}>
                  <Pigra cosa="dell'editor"><PostEditorPage /></Pigra>
                </Riservato>
              }
            />
            <Route
              path="notizie/:id"
              element={
                <Riservato una={["notizie.scrivi"]}>
                  <Pigra cosa="dell'editor"><PostEditorPage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Pop up della home ---------- */}
            <Route
              path="avvisi"
              element={
                <Riservato una={["avvisi.gestisci"]}>
                  <Pigra cosa="dei pop up"><AvvisiPage /></Pigra>
                </Riservato>
              }
            />
            <Route
              path="avvisi/nuovo"
              element={
                <Riservato una={["avvisi.gestisci"]}>
                  <Pigra cosa="dell'avviso"><AvvisoPage /></Pigra>
                </Riservato>
              }
            />
            <Route
              path="avvisi/:id"
              element={
                <Riservato una={["avvisi.gestisci"]}>
                  <Pigra cosa="dell'avviso"><AvvisoPage /></Pigra>
                </Riservato>
              }
            />

            {/* Indirizzi vecchi, già finiti in qualche segnalibro */}
            <Route path="nuova" element={<AllIngresso />} />
            <Route path="modifica/:id" element={<VecchiaModifica />} />

            {/* ---------- Eventi ---------- */}
            {/* ---------- Partite ----------
                Le mette a calendario anche un allenatore, per le proprie
                squadre. Il modulo chiede avversario, risultato e parziali. */}
            <Route
              path="partite"
              element={
                <Riservato una={["eventi.gestisci_tutte", "eventi.gestisci_proprie"]}>
                  <EventiListPage genere="partite" />
                </Riservato>
              }
            />
            <Route
              path="partite/nuova"
              element={
                <Riservato una={["eventi.gestisci_tutte", "eventi.gestisci_proprie"]}>
                  <Pigra cosa="della partita"><EventoEditorPage genere="partite" /></Pigra>
                </Riservato>
              }
            />
            <Route
              path="partite/:id"
              element={
                <Riservato una={["eventi.gestisci_tutte", "eventi.gestisci_proprie"]}>
                  <Pigra cosa="della partita"><EventoEditorPage genere="partite" /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Eventi ----------
                Assemblee, feste, chiusure della sede: cose della società,
                quindi solo chi amministra. Modulo diverso, stesso
                calendario. */}
            <Route
              path="eventi"
              element={
                <Riservato una={["eventi.gestisci_tutte"]}>
                  <EventiListPage genere="eventi" />
                </Riservato>
              }
            />
            <Route
              path="eventi/nuovo"
              element={
                <Riservato una={["eventi.gestisci_tutte"]}>
                  <Pigra cosa="dell'evento"><EventoEditorPage genere="eventi" /></Pigra>
                </Riservato>
              }
            />
            <Route
              path="eventi/:id"
              element={
                <Riservato una={["eventi.gestisci_tutte"]}>
                  <Pigra cosa="dell'evento"><EventoEditorPage genere="eventi" /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Calendari ufficiali ----------
                I tornei e i loro gironi: si gestiscono qui. L'iscrizione di
                una squadra a un girone invece si fa da Squadre. */}
            <Route
              path="calendari"
              element={
                <Riservato una={["calendari.gestisci"]}>
                  <Pigra cosa="dei calendari"><CalendariUfficialiPage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Richieste di appartenenza ---------- */}
            <Route
              path="richieste"
              element={
                <Riservato una={["iscrizioni.decidi_tutte", "iscrizioni.decidi_proprie"]}>
                  <Pigra cosa="delle richieste"><IscrizioniPage /></Pigra>
                </Riservato>
              }
            />
            <Route path="iscrizioni" element={<AllIngresso />} />

            {/* ---------- Atleti ---------- */}
            <Route
              path="atleti"
              element={
                <Riservato una={["atleti.leggi"]}>
                  <Pigra cosa="degli atleti"><AtletiPage /></Pigra>
                </Riservato>
              }
            />
            <Route
              path="atleti/:id"
              element={
                <Riservato una={["atleti.leggi"]}>
                  <Pigra cosa="della scheda"><SchedaAtletaPage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Utenti ---------- */}
            <Route
              path="utenti"
              element={
                <Riservato una={["utenti.gestisci"]}>
                  <Pigra cosa="dell'elenco"><PersonePage /></Pigra>
                </Riservato>
              }
            />
            <Route path="persone" element={<AllIngresso />} />

            {/* ---------- Squadre ---------- */}
            <Route
              path="squadre"
              element={
                <Riservato una={["squadre.gestisci"]}>
                  <Pigra cosa="delle squadre"><SquadrePage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Tariffe della stagione ----------
                Le legge chi assegna le quote, le decide chi amministra:
                la differenza la fa il server, non questa rotta. */}
            <Route
              path="quote"
              element={
                <Riservato una={["quote.gestisci"]}>
                  <Pigra cosa="delle tariffe"><QuotePage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Ricevute dei pagamenti ---------- */}
            <Route
              path="ricevute"
              element={
                <Riservato una={["quote.gestisci"]}>
                  <Pigra cosa="delle ricevute"><RicevutePage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Allenatori e soci, con la loro quota ----------
                Due elenchi fatti allo stesso modo: la chiave fa ripartire la
                pagina da capo passando dall'uno all'altro. */}
            <Route
              path="allenatori"
              element={
                <Riservato una={["quote.gestisci"]}>
                  <Pigra cosa="degli allenatori"><AllenatoriPage key="allenatori" chi="allenatori" /></Pigra>
                </Riservato>
              }
            />
            <Route
              path="soci"
              element={
                <Riservato una={["quote.gestisci"]}>
                  <Pigra cosa="dei soci"><AllenatoriPage key="soci" chi="soci" /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Le stagioni e i loro numeri ---------- */}
            <Route
              path="stagioni"
              element={
                <Riservato una={["quote.gestisci"]}>
                  <Pigra cosa="delle stagioni"><StagioniPage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Libreria dei file ---------- */}
            <Route
              path="libreria"
              element={
                <Riservato una={["notizie.scrivi", "eventi.gestisci_tutte", "eventi.gestisci_proprie"]}>
                  <Pigra cosa="della libreria"><LibreriaPage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Documenti del sito ----------
                Statuto, privacy, policy, rendiconti: atti ufficiali della
                società, quindi solo chi amministra. */}
            <Route
              path="documenti"
              element={
                <Riservato una={["documenti.gestisci"]}>
                  <Pigra cosa="dei documenti"><DocumentiPage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Spese sito ----------
                I servizi esterni, i loro account e i costi: solo chi
                amministra. */}
            <Route
              path="spese"
              element={
                <Riservato una={["spese.gestisci"]}>
                  <Pigra cosa="delle spese"><SpesePage /></Pigra>
                </Riservato>
              }
            />
            <Route
              path="spese/nuovo"
              element={
                <Riservato una={["spese.gestisci"]}>
                  <Pigra cosa="del servizio"><ServizioPage /></Pigra>
                </Riservato>
              }
            />
            <Route
              path="spese/:id"
              element={
                <Riservato una={["spese.gestisci"]}>
                  <Pigra cosa="del servizio"><ServizioPage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- Registro delle attività ---------- */}
            <Route
              path="registro"
              element={
                <Riservato una={["registro.leggi"]}>
                  <Pigra cosa="del registro"><RegistroPage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- La propria iscrizione ----------
                Le stesse schermate dell'atleta, sotto il prefisso di chi le
                apre: allenatori e soci compilano i loro dati, scrivono i loro
                recapiti e pagano la loro quota senza passare da
                /area-riservata, che è l'area di chi gioca e li rimbalzerebbe
                indietro. A chi non scende in campo non si chiede il
                certificato. */}
            <Route
              path="iscrizione"
              element={
                <Riservato una={["iscrizione.propria"]}>
                  <Pigra cosa="dell'iscrizione"><IscrizionePage /></Pigra>
                </Riservato>
              }
            />
            <Route
              path="contatti"
              element={
                <Riservato una={["iscrizione.propria"]}>
                  <Pigra cosa="dei contatti"><ContattiPage /></Pigra>
                </Riservato>
              }
            />
            <Route
              path="quota"
              element={
                <Riservato una={["iscrizione.propria"]}>
                  <Pigra cosa="della quota"><QuotaPage /></Pigra>
                </Riservato>
              }
            />

            {/* ---------- La propria scheda ----------
                Fuori da <Riservato>: è l'unica pagina che chiunque sia
                entrato deve poter aprire, compreso chi aspetta una squadra. */}
            <Route
              path="profilo"
              element={<Pigra cosa="del profilo"><ProfiloPage /></Pigra>}
            />

            {/* Cambio password volontario: quello obbligatorio lo impone
                AdminLayout prima di mostrare qualunque altra cosa. */}
            <Route
              path="password"
              element={<Pigra cosa="della schermata"><CambioPasswordPage /></Pigra>}
            />

            <Route path="*" element={<AllIngresso />} />
          </Route>
        </Routes>
      </DialoghiProvider>
    </AuthProvider>
  );
}
