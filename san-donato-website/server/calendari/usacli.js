/**
 * Il calendario della pallavolo mista US ACLI ("Italian Volley League",
 * ivl.usacli.it), aggiunto il 15 ottobre 2026.
 *
 * Qui non ci sono file in una cartella: c'è una pagina pubblica che chiede
 * le partite a un indirizzo del sito stesso (/PartiteData), e quello
 * risponde in JSON. Le si chiede tutte quelle del territorio, a pagine, e
 * le si divide per girone: ogni girone fa la parte che per la UISP fa un
 * file, così il resto della lettura — trovare le nostre squadre, collegarle,
 * accorgersi dei cambiamenti — resta lo stesso.
 *
 * Nella risposta c'è molto più del necessario: nomi degli arbitri, referti,
 * provvedimenti disciplinari. Non si salva niente di tutto questo: il
 * lettore (formati/usacli-pallavolo.js) tiene solo data, squadre, palestra,
 * note e risultato.
 */

const ORIGINE = "https://ivl.usacli.it";

/* I filtri che il sito USACLI accetta, nell'ordine in cui li scrive lui.
   "territorio_id" è l'unico obbligatorio: senza, la pagina mostra tutta
   Italia. Gli altri restringono, se nel collegamento erano impostati. */
const FILTRI = ["territorio_id", "campionato_id", "girone_id", "societa_id"];

const PER_PAGINA = 200;
// Più di così vuol dire che qualcosa gira a vuoto: un territorio intero ne ha qualche centinaio
const PAGINE_MASSIME = 25;
const ATTESA_MS = 20_000;
const PAUSE_MS = [1_000, 3_000];

const aspetta = (ms) => new Promise((fatto) => setTimeout(fatto, ms));

/**
 * Quello che si conserva come "cartella" della fonte, a partire dal
 * collegamento che l'amministratore incolla: "territorio_id=1", più gli
 * altri filtri se nel collegamento c'erano. null se il collegamento non è
 * una pagina dei calendari USACLI.
 */
export function idUsacli(testo) {
  const t = String(testo ?? "").trim();
  if (!t) return null;

  let parametri;
  if (/^https?:\/\//i.test(t)) {
    let url;
    try { url = new URL(t); } catch { return null; }
    if (!/(^|\.)usacli\.it$/i.test(url.hostname)) return null;
    parametri = url.searchParams;
  } else {
    parametri = new URLSearchParams(t);
  }

  const scelti = [];
  for (const nome of FILTRI) {
    const valore = parametri.get(nome);
    if (valore && /^\d+$/.test(valore)) scelti.push(`${nome}=${valore}`);
  }

  return scelti[0]?.startsWith("territorio_id=") ? scelti.join("&") : null;
}

export function indirizzoUsacli(id) {
  return `${ORIGINE}/CalendarioView?pubblicato=1&CalendarioPubblico=1&${id}`;
}

async function chiedi(url) {
  let ultimo;

  for (let tentativo = 0; tentativo <= PAUSE_MS.length; tentativo++) {
    if (tentativo > 0) await aspetta(PAUSE_MS[tentativo - 1]);

    try {
      const risposta = await fetch(url, {
        signal: AbortSignal.timeout(ATTESA_MS),
        redirect: "follow",
        headers: { Accept: "application/json" }
      });
      if (risposta.status < 500) return risposta;
      ultimo = new Error(`ha risposto ${risposta.status}`);
    } catch (e) {
      ultimo = e;
    }
  }

  throw new Error(
    `Il sito USACLI non risponde (${ultimo?.cause?.code ?? ultimo?.message ?? "errore di rete"}), `
    + "nemmeno dopo tre tentativi. Non ho cambiato niente: riprovo alla prossima lettura."
  );
}

/**
 * Tutte le partite pubblicate che il collegamento comprende, a pagine.
 *
 * Lancia se una pagina non arriva o non ha la forma attesa: per la regola
 * di prudenza (vedi sincronizza.js) una lettura a metà non deve far
 * sembrare sparite le partite che mancano.
 */
async function tutteLePartite(id) {
  const filtri = new URLSearchParams(id);
  const righe = [];
  let totale = null;

  for (let pagina = 0; pagina < PAGINE_MASSIME; pagina++) {
    const url = new URL(`${ORIGINE}/PartiteData`);
    for (const nome of FILTRI) url.searchParams.set(nome, filtri.get(nome) ?? "null");
    url.searchParams.set("inizio_stagione", "null");
    url.searchParams.set("fine_stagione", "null");
    url.searchParams.set("squadra_id", "null");
    url.searchParams.set("pubblicato", "1");
    url.searchParams.set("limit", String(PER_PAGINA));
    url.searchParams.set("offset", String(pagina * PER_PAGINA));

    const risposta = await chiedi(url);
    if (!risposta.ok) throw new Error(`Il sito USACLI ha risposto ${risposta.status}.`);

    let dati;
    try {
      dati = await risposta.json();
    } catch {
      throw new Error("Il sito USACLI non ha restituito il calendario (la pagina è cambiata?): il lettore va aggiornato.");
    }
    if (!Array.isArray(dati?.rows) || typeof dati.total !== "number") {
      throw new Error("La risposta del sito USACLI non ha più la forma attesa: il lettore va aggiornato prima di fidarsi.");
    }

    totale = dati.total;
    righe.push(...dati.rows);
    if (!dati.rows.length || righe.length >= totale) break;
  }

  if (totale !== null && righe.length < totale) {
    throw new Error(`Dal sito USACLI sono arrivate ${righe.length} partite su ${totale}: non mi fido di una lettura a metà.`);
  }
  return righe;
}

/**
 * I gironi del collegamento, ciascuno con le sue partite già scaricate.
 *
 * La stessa forma delle voci di una cartella Drive ({ id, nome }), più le
 * righe: "scaricare" un girone, dopo, vuol dire solo restituirle.
 */
export async function gironiUsacli(id) {
  const perGirone = new Map();

  for (const r of await tutteLePartite(id)) {
    if (r.deleted_at || r.partita_deleted_at || r.girone_id == null) continue;
    const chiave = String(r.girone_id);
    if (!perGirone.has(chiave)) {
      perGirone.set(chiave, {
        id: `usacli-girone-${chiave}`,
        nome: [r.Campionato, r.GironeName].filter(Boolean).join(" · ") || `Girone ${chiave}`,
        tipo: "usacli",
        righe: []
      });
    }
    perGirone.get(chiave).righe.push(r);
  }

  return [...perGirone.values()];
}

export async function scaricaGironeUsacli(voce) {
  return voce.righe;
}
