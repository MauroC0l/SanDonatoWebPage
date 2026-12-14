import { Link } from "react-router-dom";
import { FaArrowRight, FaCheck, FaCheckCircle, FaMapMarkerAlt } from "react-icons/fa";
import { linkMappa } from "../../utils/linkMappa";
import { fraQuanto } from "../../utils/fraQuanto";
import DataGrande from "../Interna/DataGrande";
import SenzaFoto from "../Interna/SenzaFoto";
import "../../css/Admin.css";
import "../../css/Interna.css";
import "../../css/HomeInterna.css";

/**
 * I pezzi di cui sono fatte TUTTE le home dell'area riservata: atleta,
 * allenatore, segreteria, redazione, amministratore.
 *
 * La forma è una sola: la testata, poi due colonne. A sinistra quello che
 * chiede qualcosa — gli avvisi, gli appuntamenti — a destra quello che si
 * legge e basta. Sul telefono le colonne si mettono una sotto l'altra, in
 * quest'ordine. Cosa ci va dentro lo decidono HomePannello e HomeAtleta.
 */

/** "Allenatore · lunedì 14 dicembre" sopra al saluto, e a destra quello che serve subito. */
export function Testata({ ruolo, nome, adesso, children, lato }) {
  return (
    <header className="hi-testata">
      <div className="hi-testata-saluto">
        <p className="hi-testata-sopra">
          {ruolo} · {adesso.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="hi-testata-titolo">Ciao{nome && ` ${nome}`}</h1>
        {children && <p className="hi-testata-testo">{children}</p>}
      </div>
      {lato && <div className="hi-testata-lato">{lato}</div>}
    </header>
  );
}

/** Un riquadro con il titolo, e se serve un collegamento alla pagina intera. */
export function Riquadro({ id, titolo, conta, azione, className = "", children }) {
  return (
    <section className={`hi-riquadro ${className}`} aria-labelledby={id}>
      <header className="hi-riquadro-testa">
        <h2 className="hi-riquadro-titolo" id={id}>
          {titolo}
          {conta > 0 && <span className="hi-riquadro-conta">{conta}</span>}
        </h2>
        {azione && <Link to={azione.a} className="hi-riquadro-azione">{azione.testo}</Link>}
      </header>
      {children}
    </section>
  );
}

/* L'ordine è l'urgenza. "attesa" sta con "info": sono tutte e due cose da
   sapere, ma la prima dice che adesso tocca a qualcun altro. */
const GRUPPI = [
  { nome: "Urgente", toni: ["allarme"] },
  { nome: "Da fare", toni: ["attenzione"] },
  { nome: "Da sapere", toni: ["attesa", "info"] }
];

function Avviso({ avviso, principale, children }) {
  const { icona: Icona, tono, conta, titolo, testo, a, href, azione } = avviso;

  const corpo = (
    <>
      <span className="hi-avviso-icona"><Icona aria-hidden="true" /></span>
      <span className="hi-avviso-corpo">
        <span className="hi-avviso-titolo">
          {conta != null && <span className="hi-avviso-conta">{conta}</span>} {titolo}
        </span>
        <span className="hi-avviso-testo">{testo}</span>
      </span>
      {azione && (
        <span className={`hi-avviso-azione ${principale ? "is-principale" : ""}`}>
          {azione} <FaArrowRight aria-hidden="true" />
        </span>
      )}
      {!azione && (a || href) && <FaArrowRight className="hi-avviso-freccia" aria-hidden="true" />}
    </>
  );

  return (
    <li className={`hi-avviso is-${tono}`}>
      {a && <Link to={a} className="hi-avviso-riga">{corpo}</Link>}
      {!a && href && <a href={href} className="hi-avviso-riga">{corpo}</a>}
      {!a && !href && <div className="hi-avviso-riga">{corpo}</div>}
      {children}
    </li>
  );
}

/**
 * Gli avvisi, divisi per urgenza.
 *
 * Un riquadro solo con le righe dentro, e non una scheda per avviso: si
 * scorrono dall'alto in basso come una lista della spesa, e il numero di
 * cose da guardare si capisce senza contarle.
 *
 * @param aPosto  frasi brevi su quello che invece è in regola
 * @param vuoto   cosa dire quando non c'è nessun avviso
 * @param dentro  (avviso) => contenuto in più sotto alla riga, o niente
 */
export function Avvisi({ avvisi, aPosto = [], vuoto = "Non c'è niente che ti aspetta.", dentro }) {
  const gruppi = GRUPPI
    .map((g) => ({ ...g, voci: avvisi.filter((v) => g.toni.includes(v.tono)) }))
    .filter((g) => g.voci.length > 0);
  // Il primo pulsante è quello da premere adesso, e si distingue dagli altri
  const primo = gruppi.flatMap((g) => g.voci).find((v) => v.azione);

  return (
    <Riquadro id="hi-avvisi" titolo="Avvisi" conta={avvisi.length} className="hi-avvisi">
      {gruppi.length === 0 && (
        <div className="hi-in-ordine">
          <FaCheckCircle aria-hidden="true" />
          <div>
            <strong>Tutto in ordine</strong>
            <p>{vuoto}</p>
          </div>
        </div>
      )}

      {gruppi.map((g) => (
        <div key={g.nome} className="hi-gruppo">
          <h3 className="hi-gruppo-nome">{g.nome}</h3>
          <ul className="hi-elenco">
            {g.voci.map((v) => (
              <Avviso key={v.chiave} avviso={v} principale={v === primo}>{dentro?.(v)}</Avviso>
            ))}
          </ul>
        </div>
      ))}

      {aPosto.length > 0 && (
        <div className="hi-aposto">
          <h3 className="hi-gruppo-nome">A posto</h3>
          <ul>
            {aPosto.map((frase) => <li key={frase}><FaCheck aria-hidden="true" /> {frase}</li>)}
          </ul>
        </div>
      )}
    </Riquadro>
  );
}

const NOME_TIPO = {
  partita: "Partita",
  torneo: "Torneo",
  allenamento: "Allenamento",
  riunione: "Riunione"
};

function ora(iso) {
  return new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}

/** Il luogo: con la mappa per chi ci deve andare, testo semplice se la riga porta già altrove. */
function Luogo({ evento, conMappa }) {
  if (!evento.luogo) return null;
  const mappa = conMappa ? linkMappa(evento) : null;
  const testo = <><FaMapMarkerAlt aria-hidden="true" /> {evento.luogo}</>;
  return mappa
    ? <a href={mappa} target="_blank" rel="noreferrer" className="hi-evento-luogo">{testo}</a>
    : <span className="hi-evento-luogo">{testo}</span>;
}

/**
 * Gli appuntamenti, con la data grande come su un calendario da muro.
 *
 * @param linkDi  (evento) => indirizzo della riga. Senza, la riga non si
 *                apre e il luogo porta alla mappa.
 */
export function Appuntamenti({ eventi, linkDi, adesso }) {
  return (
    <ul className="hi-elenco">
      {eventi.map((e) => {
        const fra = fraQuanto(e.inizio, adesso);
        const nonSulSito = e.visibileDal && new Date(e.visibileDal) > adesso;
        const corpo = (
          <>
            <DataGrande quando={e.inizio} colore={e.colore} />
            <span className="hi-evento-corpo">
              <span className="hi-evento-titolo">{e.titolo}</span>
              <span className="hi-evento-dettagli">
                {fra && <strong className={fra === "Oggi" || fra === "Domani" ? "is-vicino" : ""}>{fra}</strong>}
                {fra && " · "}
                {[
                  !e.tuttoIlGiorno && `ore ${ora(e.inizio)}`,
                  NOME_TIPO[e.tipo] ?? "Evento",
                  e.squadra
                ].filter(Boolean).join(" · ")}
              </span>
              <Luogo evento={e} conMappa={!linkDi} />
              {nonSulSito && <span className="adm-status adm-status-future hi-evento-stato">Non ancora sul sito</span>}
            </span>
            {linkDi && <FaArrowRight className="hi-avviso-freccia" aria-hidden="true" />}
          </>
        );

        return (
          <li key={e.id}>
            {linkDi
              ? <Link to={linkDi(e)} className="hi-evento">{corpo}</Link>
              : <div className="hi-evento">{corpo}</div>}
          </li>
        );
      })}
    </ul>
  );
}

const NOME_STATO = { bozza: "Bozza", in_revisione: "Da rivedere" };

/** Le notizie, con la miniatura. Alla redazione si dice anche se non sono ancora uscite. */
export function Notizie({ notizie, linkDi, adesso }) {
  return (
    <ul className="hi-elenco">
      {notizie.map((n) => {
        const uscita = n.pubblicataIl ? new Date(n.pubblicataIl) : null;
        const stato = NOME_STATO[n.stato] ?? (uscita > adesso ? "Programmata" : null);
        return (
          <li key={n.id}>
            <Link to={linkDi(n)} className="hi-notizia">
              <span className="hi-notizia-foto" aria-hidden="true">
                {n.copertina ? <img src={n.copertina} alt="" loading="lazy" decoding="async" /> : <SenzaFoto />}
              </span>
              <span className="hi-notizia-corpo">
                <span className="hi-notizia-titolo">{n.titolo}</span>
                <span className="hi-notizia-quando">
                  {[stato, uscita?.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })]
                    .filter(Boolean).join(" · ")}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** La forma di quello che sta per arrivare. */
export function HomeInAttesa() {
  return (
    <div className="adm-page hi" aria-busy="true" aria-label="Un momento…">
      <div className="adm-sagoma hi-sagoma-testata" />
      <div className="hi-colonne">
        <div className="adm-sagoma hi-sagoma-grande" />
        <div className="adm-sagoma hi-sagoma-media" />
      </div>
    </div>
  );
}
