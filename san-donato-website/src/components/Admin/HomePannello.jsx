import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaExclamationCircle, FaPen, FaPlus, FaSearch, FaBullhorn, FaRunning, FaSitemap,
  FaChalkboardTeacher, FaEuroSign, FaUserClock
} from "react-icons/fa";
import { getCruscotto, AuthError } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useArea } from "../../context/area";
import { useNovita } from "../../context/novita";
import { euro } from "../../utils/soldi";
import { byteLeggibili } from "../../utils/byte";
import { periodoLeggibile, giornoLeggibile } from "../../utils/avvisi";
import {
  Testata, Riquadro, Avvisi, Appuntamenti, Notizie, HomeInAttesa
} from "../HomeInterna/HomeInterna";
import { avvisiStaff } from "../HomeInterna/avvisiStaff";

/* Dove sta un appuntamento nel pannello: sbagliando sezione, un allenatore
   finirebbe su una pagina che non ha il permesso di aprire. */
const SEZIONE_DI = {
  partita: "partite",
  torneo: "partite",
  allenamento: "partite"
};

const NOME_RUOLO = {
  admin: "Amministrazione",
  segreteria: "Segreteria",
  editor: "Redazione",
  coach: "Allenatore"
};

/**
 * I pulsanti nella testata: le due cose che questa persona fa più spesso di
 * sua iniziativa, non perché qualcosa glielo chieda.
 *
 * "Nuova partita" non c'è (28 settembre 2026): le partite arrivano quasi
 * tutte dai calendari ufficiali.
 */
function scorciatoie(capacita, area) {
  const voci = [];
  if (capacita.includes("notizie.scrivi")) {
    voci.push({ a: `${area}/notizie/nuova`, icona: FaPen, testo: "Scrivi una notizia" });
  }
  if (capacita.includes("atleti.leggi")) {
    voci.push({ a: `${area}/atleti`, icona: FaSearch, testo: "Cerca un atleta" });
  }
  return voci;
}

/** I numeri da leggere e basta: non chiedono niente, ma da lì si entra nell'elenco. */
function numeriInBreve(dati, { area, soloProprie }) {
  return [
    dati.iscritti !== undefined && {
      icona: FaRunning,
      valore: dati.iscritti,
      etichetta: soloProprie ? "atleti nelle tue squadre" : "atleti in squadra",
      a: `${area}/atleti`
    },
    dati.squadre && { icona: FaSitemap, valore: dati.squadre.attive, etichetta: "squadre attive", a: `${area}/squadre` },
    dati.allenatori && { icona: FaChalkboardTeacher, valore: dati.allenatori.iscritti, etichetta: "allenatori iscritti", a: `${area}/allenatori` },
    dati.quote && {
      icona: FaEuroSign,
      valore: euro((dati.quote.incassato ?? 0) + (dati.allenatori?.incassato ?? 0)),
      etichetta: "incassati in questa stagione",
      a: `${area}/stagioni`
    },
    dati.account && { icona: FaUserClock, valore: dati.account.maiEntrati, etichetta: "account mai usati", a: `${area}/utenti` }
  ].filter(Boolean);
}

/** Il pop up che si apre a chi entra nel sito: quello di adesso e il prossimo. */
function PopUp({ avvisi, area }) {
  const { inCorso, prossimo, inProgramma } = avvisi;
  const voci = [
    inCorso && { ...inCorso, stato: "Adesso sul sito", quando: `fino al ${giornoLeggibile(inCorso.fine, false)}` },
    prossimo && {
      ...prossimo,
      stato: inProgramma > 1 ? `In programma, 1 di ${inProgramma}` : "In programma",
      quando: periodoLeggibile(prossimo.inizio, prossimo.fine)
    }
  ].filter(Boolean);

  return (
    <Riquadro id="hi-popup" titolo="Pop up del sito" azione={{ a: `${area}/avvisi`, testo: "Tutti" }}>
      {voci.length === 0 ? (
        <p className="hi-nota">
          Nessun avviso si apre a chi entra nel sito.{" "}
          <Link to={`${area}/avvisi/nuovo`} className="adm-inline-link"><FaPlus aria-hidden="true" /> Creane uno</Link>
        </p>
      ) : (
        <ul className="hi-elenco">
          {voci.map((v) => (
            <li key={v.id}>
              <Link to={`${area}/avvisi/${v.id}`} className="hi-notizia">
                <span className="hi-notizia-foto" aria-hidden="true">
                  {v.immagine ? <img src={v.immagine} alt="" /> : <FaBullhorn />}
                </span>
                <span className="hi-notizia-corpo">
                  <span className="hi-notizia-titolo">{v.titolo}</span>
                  <span className="hi-notizia-quando">{v.stato} · {v.quando}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Riquadro>
  );
}

/** Quanto si spende per il sito e quanto spazio resta nei piani gratuiti. */
function SpeseSito({ spese, area }) {
  return (
    <Riquadro id="hi-spese" titolo="Spese del sito" azione={{ a: `${area}/spese`, testo: "Apri" }}>
      <p className="hi-spese-cifra">
        <strong>{euro(spese.totali.mese)}</strong> al mese, {euro(spese.totali.anno)} all&apos;anno
      </p>
      {spese.usi.map((u) => {
        const percento = u.quota == null ? 0 : Math.min(100, u.quota * 100);
        return (
          <div key={u.servizioId} className="hi-uso">
            <span>{u.misura === "database" ? "Database" : "File"}</span>
            <span className="hi-uso-cifre">{byteLeggibili(u.byte)} di {byteLeggibili(u.sogliaByte)}</span>
            <span className={`hi-uso-barra ${percento >= 80 ? "is-alta" : ""}`} aria-hidden="true">
              <span style={{ width: `${Math.max(percento, 0.5)}%` }} />
            </span>
          </div>
        );
      })}
    </Riquadro>
  );
}

/**
 * La prima schermata di chi amministra qualcosa.
 *
 * Risponde a "cosa devo fare adesso?" e lascia farlo con un tocco: gli
 * avvisi in cima, per urgenza, e di fianco quello che si legge e basta.
 * Quello che compare dipende dalle capacità, non dal nome del ruolo: la
 * risposta arriva già composta dal server.
 */
export default function HomePannello() {
  const navigate = useNavigate();
  const { user, sessionExpired } = useAuth();
  const area = useArea();
  const { versione } = useNovita();

  const capacita = user?.capabilities ?? [];
  // Chi segue solo le proprie squadre: l'allenatore, e chi scrive le notizie
  const soloProprie = capacita.includes("eventi.gestisci_proprie")
    && !capacita.includes("eventi.gestisci_tutte");

  const [dati, setDati] = useState(null);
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

  useEffect(() => {
    let attivo = true;

    getCruscotto()
      .then((c) => { if (attivo) setDati(c); })
      .catch((err) => { if (attivo) gestisciErrore(err); })
      .finally(() => { if (attivo) setCaricamento(false); });

    return () => { attivo = false; };
  }, [gestisciErrore, versione]);

  if (caricamento) return <HomeInAttesa />;

  if (!dati) {
    return (
      <div className="adm-page">
        <div className="adm-alert adm-alert-error" role="alert">
          <FaExclamationCircle /> <span>{errore || "Non riesco a leggere la situazione."}</span>
        </div>
      </div>
    );
  }

  const avvisi = avvisiStaff(dati, {
    area,
    puoValidare: capacita.includes("certificato.controlla"),
    soloProprie
  });
  const azioni = scorciatoie(capacita, area);
  const numeri = numeriInBreve(dati, { area, soloProprie });
  const nome = (user?.name ?? "").split(" ")[0] || "";
  const affidate = dati.squadreAffidate ?? [];
  // Senza squadre una partita non la si può salvare: non si propone
  const puoAggiungere = dati.squadreAffidate === undefined || affidate.length > 0;

  return (
    <div className="adm-page hi">
      <Testata
        ruolo={NOME_RUOLO[user?.role] ?? "Area riservata"}
        nome={nome}
        adesso={adesso}
        lato={azioni.length > 0 && azioni.map(({ a, icona: Icona, testo }) => (
          <Link key={a} to={a} className="adm-btn adm-btn-ghost">
            <Icona aria-hidden="true" /> {testo}
          </Link>
        ))}
      >
        {affidate.length > 0 && `Alleni ${affidate.map((s) => s.nome).join(", ")}.`}
      </Testata>

      <div className="hi-colonne">
        <div className="hi-colonna">
          <Avvisi avvisi={avvisi} vuoto="Niente in sospeso. Quando arriva qualcosa lo trovi qui." />

          {dati.prossimi && (
            <Riquadro
              id="hi-prossimi"
              titolo={soloProprie ? "I tuoi prossimi impegni" : "I prossimi appuntamenti"}
              azione={{ a: `${area}/partite`, testo: "Tutte le partite" }}
            >
              {dati.prossimi.length === 0 ? (
                <p className="hi-nota">
                  Niente in calendario. Le partite dei campionati arrivano da sole; le altre si aggiungono a mano.{" "}
                  {puoAggiungere && (
                    <Link to={`${area}/partite/nuova`} className="adm-inline-link">
                      <FaPlus aria-hidden="true" /> Aggiungi una partita
                    </Link>
                  )}
                </p>
              ) : (
                <Appuntamenti
                  eventi={dati.prossimi}
                  adesso={adesso}
                  linkDi={(e) => `${area}/${SEZIONE_DI[e.tipo] ?? "eventi"}/${e.id}`}
                />
              )}
            </Riquadro>
          )}
        </div>

        <div className="hi-colonna">
          {numeri.length > 0 && (
            <Riquadro id="hi-numeri" titolo="In breve">
              <ul className="hi-numeri">
                {numeri.map((n) => (
                  <li key={n.etichetta}>
                    <Link to={n.a} className="hi-numero">
                      <n.icona aria-hidden="true" /> <strong>{n.valore}</strong> <span>{n.etichetta}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Riquadro>
          )}

          {dati.avvisi && <PopUp avvisi={dati.avvisi} area={area} />}

          {dati.ultimeNotizie?.length > 0 && (
            <Riquadro id="hi-notizie" titolo="Ultime notizie" azione={{ a: `${area}/notizie`, testo: "Tutte" }}>
              <Notizie notizie={dati.ultimeNotizie} adesso={adesso} linkDi={(n) => `${area}/notizie/${n.id}`} />
            </Riquadro>
          )}

          {dati.spese && <SpeseSito spese={dati.spese} area={area} />}
        </div>
      </div>
    </div>
  );
}
