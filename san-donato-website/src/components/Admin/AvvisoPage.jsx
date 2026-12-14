import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FaBullhorn, FaArrowLeft, FaSave, FaTimes, FaEye, FaExclamationCircle, FaImage, FaUpload, FaImages,
  FaTrashAlt, FaNewspaper, FaRegCalendarAlt, FaInfoCircle
} from "react-icons/fa";
import { getAvviso, creaAvviso, modificaAvviso, listPosts, uploadMedia, AuthError } from "../../api/adminApi";
import { prepareImage, formatSize } from "../../utils/prepareImage";
import { oggiRoma } from "../../utils/avvisi";
import { useAuth } from "../../context/auth";
import { useArea } from "../../context/area";
import { useDialoghi } from "../../context/dialoghi";
import Tendina from "./Tendina";
import CampoData from "./CampoData";
import SceltaDallaLibreria from "./SceltaDallaLibreria";
import AvvisoPopup from "../AvvisoPopup";
import TestaPagina from "../Interna/TestaPagina";
import "../../css/Admin.css";
import "../../css/admin/Avvisi.css";

/**
 * Un pop up della home, nuovo o da correggere.
 *
 * Due strade: scriverlo qui (titolo, testo, immagine), con la possibilità
 * di pubblicarlo anche come notizia; oppure mostrare una notizia già
 * pubblicata. Poi i giorni in cui si apre: mai nel passato, e mai
 * accavallati a quelli di un altro avviso — il server lo controlla e, se
 * succede, dice quale avviso occupa quei giorni.
 *
 * Aperto su un avviso del cestino (solo l'amministratore ci arriva) serve a
 * rimetterlo: le date vecchie sono passate, se ne scelgono di nuove.
 */

const versoCampoData = (giorno) => (giorno ? `${giorno}T00:00:00` : "");
function giornoLocale(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const VUOTO = {
  tipo: "avviso",
  titolo: "",
  testo: "",
  immagineId: null,
  immagine: null,
  notiziaId: null,
  notiziaCollegata: null,
  ancheNotizia: false,
  inizio: "",
  fine: "",
  stato: null
};

export default function AvvisoPage() {
  const { id } = useParams();
  const nuovo = !id;
  const navigate = useNavigate();
  const area = useArea();
  const { user, sessionExpired } = useAuth();
  const { avvisa } = useDialoghi();
  const puoPubblicare = (user?.capabilities ?? []).includes("notizie.pubblica");

  const [modulo, setModulo] = useState(nuovo ? VUOTO : null);
  const [notizie, setNotizie] = useState([]);
  const [errore, setErrore] = useState("");
  const [occupato, setOccupato] = useState(false);
  const [caricamentoImmagine, setCaricamentoImmagine] = useState(false);
  const [libreriaAperta, setLibreriaAperta] = useState(false);
  const [anteprima, setAnteprima] = useState(false);
  const fileRef = useRef(null);
  const oggi = oggiRoma();

  const esci = useCallback(() => navigate(`${area}/avvisi`), [navigate, area]);
  const chiudiAnteprima = useCallback(() => setAnteprima(false), []);

  const gestisciErrore = useCallback((err) => {
    if (err instanceof AuthError) {
      sessionExpired();
      navigate("/login", { replace: true });
      return;
    }
    avvisa(err.message || "Operazione non riuscita.", "errore");
  }, [navigate, sessionExpired, avvisa]);

  // L'avviso da correggere
  useEffect(() => {
    if (nuovo) return;
    getAvviso(id)
      .then((a) => setModulo({
        tipo: a.tipo,
        titolo: a.tipo === "avviso" ? a.titolo : "",
        testo: a.tipo === "avviso" ? a.testo : "",
        immagineId: a.immagineId,
        immagine: a.tipo === "avviso" ? a.immagine : null,
        notiziaId: a.notizia?.id ?? null,
        notiziaCollegata: a.tipo === "avviso" ? a.notizia : null,
        ancheNotizia: false,
        // Rimettendo un avviso dal cestino le date si scelgono da capo
        inizio: a.stato === "cestino" ? "" : a.inizio,
        fine: a.stato === "cestino" ? "" : a.fine,
        stato: a.stato
      }))
      .catch((err) => {
        if (err instanceof AuthError) gestisciErrore(err);
        else setErrore(err.message || "L'avviso non si è caricato.");
      });
  }, [nuovo, id, gestisciErrore]);

  // Le ultime 50 notizie pubblicate (il massimo per richiesta), per la strada
  // "mostra una notizia": un pop up serve per una cosa recente
  useEffect(() => {
    listPosts({ status: "publish", perPage: 50 })
      .then(({ posts }) => setNotizie(posts))
      .catch(() => setNotizie([]));
  }, []);

  const aggiorna = (cambi) => setModulo((m) => ({ ...m, ...cambi }));

  /* ---------- Immagine ---------- */

  const caricaImmagine = async (evento) => {
    const file = evento.target.files?.[0];
    evento.target.value = "";
    if (!file) return;
    setCaricamentoImmagine(true);
    try {
      const leggera = await prepareImage(file);
      const media = await uploadMedia(leggera, { title: modulo.titolo || file.name, cartella: "notizie", tag: ["pop up"] });
      aggiorna({ immagineId: media.id, immagine: media.url });
      avvisa(leggera.size < file.size
        ? `Immagine caricata e alleggerita da ${formatSize(file.size)} a ${formatSize(leggera.size)}.`
        : "Immagine caricata.");
    } catch (err) {
      gestisciErrore(err);
    } finally {
      setCaricamentoImmagine(false);
    }
  };

  const scegliDallaLibreria = (file) => {
    if (!file) return;
    aggiorna({ immagineId: file.id, immagine: file.url });
    setLibreriaAperta(false);
  };

  /* ---------- Salvataggio ---------- */

  const salva = async (evento) => {
    evento.preventDefault();
    const m = modulo;
    if (!m.inizio || !m.fine) {
      avvisa("Scegli il primo e l'ultimo giorno in cui si apre.", "errore");
      return;
    }
    const corpo = m.tipo === "notizia"
      ? { tipo: "notizia", notiziaId: m.notiziaId ? Number(m.notiziaId) : null, inizio: m.inizio, fine: m.fine }
      : {
        tipo: "avviso",
        titolo: m.titolo.trim(),
        testo: m.testo.trim(),
        immagineId: m.immagineId,
        ancheNotizia: m.ancheNotizia,
        inizio: m.inizio,
        fine: m.fine
      };

    setOccupato(true);
    try {
      if (nuovo) {
        const { notiziaCreata } = await creaAvviso(corpo);
        avvisa(notiziaCreata
          ? (notiziaCreata.stato === "pubblicata"
            ? "Avviso creato, e pubblicato anche come notizia."
            : "Avviso creato. La notizia è andata in revisione: la pubblica chi può.")
          : "Avviso creato.");
      } else {
        await modificaAvviso(id, corpo);
        avvisa(modulo.stato === "cestino" ? "Avviso rimesso." : "Avviso salvato.");
      }
      navigate(`${area}/avvisi`, { replace: true });
    } catch (err) {
      gestisciErrore(err);
      setOccupato(false);
    }
  };

  const indietro = (
    <button type="button" className="adm-btn adm-btn-ghost avv-indietro" onClick={esci}>
      <FaArrowLeft aria-hidden="true" /> Pop up
    </button>
  );

  if (errore) {
    return (
      <div className="adm-page avv-pagina">
        {indietro}
        <div className="adm-alert adm-alert-error" role="alert">
          <FaExclamationCircle aria-hidden="true" /> <span>{errore}</span>
        </div>
      </div>
    );
  }

  if (!modulo) {
    return (
      <div className="adm-page avv-pagina" aria-busy="true">
        <span className="adm-sagoma adm-sagoma-titolo" />
        <span className="adm-sagoma adm-sagoma-scheda" />
      </div>
    );
  }

  const m = modulo;
  const rimetti = m.stato === "cestino";
  // Di un avviso già in corso il primo giorno è passato: resta quello
  const inizioBloccato = m.stato === "in_corso";
  const notiziaScelta = notizie.find((n) => String(n.id) === String(m.notiziaId));

  const datiAnteprima = m.tipo === "notizia"
    ? {
      titolo: notiziaScelta?.title ?? "Scegli una notizia",
      testo: notiziaScelta?.excerpt ?? "",
      immagine: notiziaScelta?.image ?? null,
      notizia: notiziaScelta ? { slug: notiziaScelta.slug } : null
    }
    : {
      titolo: m.titolo || "Il titolo dell'avviso",
      testo: m.testo,
      immagine: m.immagine,
      notizia: m.notiziaCollegata || m.ancheNotizia ? { slug: "anteprima" } : null
    };

  let titoloPagina = "Nuovo avviso";
  if (rimetti) titoloPagina = "Rimetti l'avviso";
  else if (!nuovo) titoloPagina = "Modifica l'avviso";

  return (
    <div className="adm-page avv-pagina">
      {indietro}
      <TestaPagina icona={FaBullhorn} campo="Basket">
        <div className="adm-head-left">
          <h1 className="adm-page-title">{titoloPagina}</h1>
          {rimetti && (
            <p className="adm-page-sub">Il periodo di prima è finito: scegli i giorni nuovi in cui si apre.</p>
          )}
        </div>
      </TestaPagina>

      <form className="avv-modulo" onSubmit={salva}>
        {/* ---------- Cosa mostra ---------- */}
        <section className="adm-panel avv-pannello">
          <h2 className="adm-panel-title">Cosa si apre</h2>
          <div className="adm-scelta-uscita avv-tipo">
            <label className="adm-check">
              <input type="radio" name="tipo" checked={m.tipo === "avviso"} onChange={() => aggiorna({ tipo: "avviso" })} disabled={occupato} />
              <span className="adm-check-box adm-check-tondo" aria-hidden="true" />
              <span>Scrivo un avviso</span>
            </label>
            <label className="adm-check">
              <input type="radio" name="tipo" checked={m.tipo === "notizia"} onChange={() => aggiorna({ tipo: "notizia" })} disabled={occupato} />
              <span className="adm-check-box adm-check-tondo" aria-hidden="true" />
              <span>Mostro una notizia già pubblicata</span>
            </label>
          </div>

          {m.tipo === "notizia" ? (
            <div className="adm-field">
              <span className="adm-label">La notizia</span>
              <Tendina
                valore={m.notiziaId ? String(m.notiziaId) : ""}
                onChange={(v) => aggiorna({ notiziaId: v })}
                opzioni={notizie.map((n) => ({
                  valore: String(n.id),
                  etichetta: n.title,
                  nota: n.status === "future" ? "programmata" : (n.dateISO ? new Date(n.dateISO).toLocaleDateString("it-IT") : "")
                }))}
                segnaposto="Scegli una notizia…"
                vuoto="Nessuna notizia pubblicata con questo nome."
                etichettaAria="Notizia da mostrare nel pop up"
                sovrapposta
                disabilitato={occupato}
              />
              <span className="adm-hint">
                Il pop up mostra titolo, sommario e copertina della notizia, con il pulsante &laquo;Leggi la notizia&raquo;.
              </span>
            </div>
          ) : (
            <>
              <label className="adm-field">
                <span className="adm-label">Titolo</span>
                <input className="adm-input" value={m.titolo} onChange={(e) => aggiorna({ titolo: e.target.value })}
                  placeholder="Es. Evento di inizio stagione, sabato 17 ottobre" maxLength={120} required disabled={occupato} />
              </label>
              <label className="adm-field">
                <span className="adm-label">Testo</span>
                <textarea className="adm-input" rows={5} value={m.testo} onChange={(e) => aggiorna({ testo: e.target.value })}
                  placeholder="Cosa, quando, dove. Gli a capo restano a capo." maxLength={2000} disabled={occupato} />
              </label>

              <div className="adm-field">
                <span className="adm-label"><FaImage aria-hidden="true" /> Immagine <em>(facoltativa)</em></span>
                {m.immagine ? (
                  <div className="avv-immagine-scelta">
                    <img src={m.immagine} alt="Immagine del pop up" />
                    <button type="button" className="adm-icon-btn adm-icon-danger" onClick={() => aggiorna({ immagineId: null, immagine: null })}
                      disabled={occupato} title="Togli l'immagine" aria-label="Togli l'immagine">
                      <FaTrashAlt />
                    </button>
                  </div>
                ) : (
                  <p className="adm-hint avv-senza-immagine">Senza immagine il pop up mostra solo il testo. Un volantino in verticale rende bene.</p>
                )}
                <div className="avv-immagine-azioni">
                  <button type="button" className="adm-btn adm-btn-secondary adm-btn-piccolo" onClick={() => fileRef.current?.click()}
                    disabled={occupato || caricamentoImmagine}>
                    <FaUpload aria-hidden="true" /> {caricamentoImmagine ? "Caricamento…" : (m.immagine ? "Sostituisci" : "Carica un'immagine")}
                  </button>
                  <button type="button" className="adm-btn adm-btn-ghost adm-btn-piccolo" onClick={() => setLibreriaAperta(true)} disabled={occupato}>
                    <FaImages aria-hidden="true" /> Dalla libreria
                  </button>
                </div>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={caricaImmagine} hidden />
              </div>

              {m.notiziaCollegata ? (
                <p className="avv-collegata">
                  <FaNewspaper aria-hidden="true" /> Pubblicato anche come notizia: &laquo;{m.notiziaCollegata.titolo}&raquo;.
                  <span className="adm-hint"> Le correzioni fatte qui non cambiano la notizia.</span>
                </p>
              ) : (
                <label className="adm-check avv-anche-notizia">
                  <input type="checkbox" checked={m.ancheNotizia} onChange={(e) => aggiorna({ ancheNotizia: e.target.checked })} disabled={occupato} />
                  <span className="adm-check-box" aria-hidden="true" />
                  <span>
                    <strong>Pubblica anche come notizia</strong>
                    <span className="adm-hint avv-check-nota">
                      {puoPubblicare
                        ? " Con lo stesso titolo, testo e immagine, in uscita il primo giorno dell'avviso. Il pop up porterà a «Leggi la notizia»."
                        : " Con lo stesso titolo, testo e immagine: andrà in revisione, la pubblica chi può."}
                    </span>
                  </span>
                </label>
              )}
            </>
          )}
        </section>

        {/* ---------- Quando ---------- */}
        <section className="adm-panel avv-pannello">
          <h2 className="adm-panel-title"><FaRegCalendarAlt aria-hidden="true" /> Quando si apre</h2>
          <div className="avv-date">
            <div className="adm-field">
              <span className="adm-label">Dal</span>
              <CampoData valore={versoCampoData(m.inizio)} onChange={(v) => aggiorna({ inizio: v ? giornoLocale(v) : "" })}
                minimo={`${oggi}T00:00:00`} disabilitato={occupato || inizioBloccato}
                etichettaAria="Primo giorno in cui si apre" segnaposto="Primo giorno" />
              {inizioBloccato && <span className="adm-hint">È già in corso: il primo giorno resta questo.</span>}
            </div>
            <div className="adm-field">
              <span className="adm-label">Al (compreso)</span>
              <CampoData valore={versoCampoData(m.fine)} onChange={(v) => aggiorna({ fine: v ? giornoLocale(v) : "" })}
                minimo={`${(m.inizio && m.inizio > oggi ? m.inizio : oggi)}T00:00:00`} disabilitato={occupato}
                etichettaAria="Ultimo giorno in cui si apre" segnaposto="Ultimo giorno" />
            </div>
          </div>
          {m.inizio && m.inizio > oggi && (
            <p className="adm-hint">Comincia più avanti: fino ad allora lo trovi fra gli avvisi &laquo;In programma&raquo;.</p>
          )}
          <div className="adm-alert adm-alert-info avv-regole" role="note">
            <FaInfoCircle aria-hidden="true" />
            <span>
              Niente date passate, e niente giorni già occupati da un altro avviso: in home se ne
              apre uno alla volta. <strong>Finito il periodo, l&apos;avviso sparisce e non si può più
              recuperare.</strong>
            </span>
          </div>
        </section>

        <div className="adm-scheda-azioni avv-pulsanti">
          <button type="submit" className="adm-btn adm-btn-primary" disabled={occupato || caricamentoImmagine}>
            <FaSave aria-hidden="true" /> {occupato ? "Salvataggio…" : (rimetti ? "Rimetti" : "Salva")}
          </button>
          <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setAnteprima(true)} disabled={occupato}>
            <FaEye aria-hidden="true" /> Anteprima
          </button>
          <button type="button" className="adm-btn adm-btn-ghost" onClick={esci} disabled={occupato}>
            <FaTimes aria-hidden="true" /> Annulla
          </button>
        </div>
      </form>

      {libreriaAperta && <SceltaDallaLibreria onScegli={scegliDallaLibreria} onChiudi={() => setLibreriaAperta(false)} />}
      {anteprima && <AvvisoPopup avviso={datiAnteprima} onChiudi={chiudiAnteprima} anteprima />}
    </div>
  );
}
