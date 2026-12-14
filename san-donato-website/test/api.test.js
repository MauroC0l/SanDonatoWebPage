import { describe, it, expect, beforeAll } from "vitest";

/**
 * Prove contro l'API vera, con il database vero.
 *
 * Gli altri file provano funzioni singole. Qui si prova la cosa che
 * riguarda davvero il cliente: che, entrando con un certo account, dalla
 * rete arrivi soltanto quello che quell'account può vedere.
 *
 * È la differenza fra "il coach non vede le quote" e "il coach non le
 * riceve nemmeno". Nascondere una colonna nella schermata lascia il dato
 * nella risposta, e chiunque apra gli strumenti del browser se lo legge:
 * questi test guardano il JSON, non i pixel.
 *
 * SI SALTANO DA SOLI se l'API di sviluppo non è accesa, invece di fallire:
 * `npm test` deve poter girare anche senza Docker avviato — su una macchina
 * dove non c'è nulla in ascolto, un test rosso non segnalerebbe un difetto
 * del sito ma solo che manca un servizio.
 *
 * Per farli girare:  docker compose up -d  &&  npm run dev:api
 */

const BASE = process.env.API_PROVA || "http://localhost:3001/api";

/* Le stesse password con cui scripts/semina-dati-prova.mjs ha riempito il
   database: stanno nel file .env, perché questo file è pubblico. Senza, le
   prove qui sotto si saltano come quando l'API è spenta. */
try { process.loadEnvFile(".env"); } catch { /* nessun .env: si saltano */ }
const { ADMIN_EMAIL, ADMIN_PASSWORD, PASSWORD_PROVA } = process.env;

const CONTI = {
  admin: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  // Uno dei coach creati da scripts/semina-dati-prova.mjs, con squadre
  // assegnate: "coach@prova.local" è più vecchio e ha una password sua.
  coach: { email: "p012@prova.psd", password: PASSWORD_PROVA },
  atleta: { email: "p051@prova.psd", password: PASSWORD_PROVA },
  segreteria: { email: "p001@prova.psd", password: PASSWORD_PROVA }
};

let apiAccesa = false;

/** Fa una richiesta tenendosi il cookie di sessione, come farebbe un browser. */
function sessione() {
  let cookie = "";

  return async function chiedi(percorso, opzioni = {}) {
    const risposta = await fetch(`${BASE}${percorso}`, {
      ...opzioni,
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
        ...opzioni.headers
      }
    });

    const arrivato = risposta.headers.getSetCookie?.() ?? [];
    if (arrivato.length) cookie = arrivato.map((c) => c.split(";")[0]).join("; ");

    const testo = await risposta.text();
    let corpo;
    try { corpo = testo ? JSON.parse(testo) : null; } catch { corpo = testo; }

    return { stato: risposta.status, corpo };
  };
}

async function entra(chi) {
  const chiedi = sessione();
  const esito = await chiedi("/accesso", {
    method: "POST",
    body: JSON.stringify(CONTI[chi])
  });

  if (esito.stato !== 200) {
    throw new Error(`Accesso fallito come ${chi}: ${esito.stato} ${JSON.stringify(esito.corpo)}`);
  }

  return { chiedi, utente: esito.corpo.utente };
}

beforeAll(async () => {
  try {
    const risposta = await fetch(`${BASE}/io`, { signal: AbortSignal.timeout(2000) });
    apiAccesa = risposta.ok && Boolean(ADMIN_EMAIL && ADMIN_PASSWORD && PASSWORD_PROVA);
  } catch {
    apiAccesa = false;
  }

  if (!apiAccesa) {
    console.warn(
      `\n  API non raggiungibile su ${BASE}, o password mancanti in .env: le prove di integrazione vengono saltate.`
      + "\n  Per eseguirle:  docker compose up -d  &&  npm run dev:api\n"
    );
  }
});

const seAccesa = (nome, prova) => it(nome, async (contesto) => {
  if (!apiAccesa) return contesto.skip();
  await prova();
});

describe("accesso", () => {
  seAccesa("credenziali sbagliate danno 401, non un errore di sessione", async () => {
    const chiedi = sessione();
    const esito = await chiedi("/accesso", {
      method: "POST",
      body: JSON.stringify({ email: CONTI.admin.email, password: "sbagliata" })
    });

    expect(esito.stato).toBe(401);
    // Il messaggio non deve distinguere "email inesistente" da "password
    // sbagliata": distinguerli direbbe a chiunque quali indirizzi esistono.
    expect(esito.corpo.errore).toMatch(/non corretti/i);
  });

  seAccesa("senza sessione /api/io risponde 200 con nessuno", async () => {
    // 200 e non 401: "non sei entrato" è una risposta legittima a questa
    // domanda, e il front-end la fa a ogni avvio.
    const chiedi = sessione();
    const esito = await chiedi("/io");

    expect(esito.stato).toBe(200);
    expect(esito.corpo.utente).toBeNull();
  });
});

describe("password dimenticata", () => {
  /* Un indirizzo diverso a ogni richiesta: il freno è per chi chiama, e
     rilanciando la suite qualche volta di fila scatterebbe su queste prove. */
  const daAltrove = () => ({ "x-forwarded-for": `prova-${Date.now()}-${Math.random()}` });
  const chiediLink = (email) => sessione()("/recupero-password", {
    method: "POST", headers: daAltrove(), body: JSON.stringify({ email })
  });

  seAccesa("la risposta non dice se l'indirizzo è registrato", async () => {
    // Con Resend collegato 200 per tutti e due, senza 503 per tutti e due
    const vero = await chiediLink(CONTI.atleta.email);
    const inventato = await chiediLink(`nessuno-${Date.now()}@esempio.it`);

    expect([200, 503]).toContain(vero.stato);
    expect(inventato).toEqual(vero);
  });

  seAccesa("con un link inventato la password non cambia", async () => {
    const esito = await sessione()("/recupero-password", {
      method: "PUT",
      headers: daAltrove(),
      body: JSON.stringify({ gettone: "inventato", nuova: "una-password-qualunque" })
    });
    expect(esito.stato).toBe(400);
  });
});

describe("l'allenatore e le quote", () => {
  seAccesa("nell'elenco degli atleti non riceve nessun importo", async () => {
    const { chiedi } = await entra("coach");
    const esito = await chiedi("/admin/atleti");

    expect(esito.stato).toBe(200);
    expect(esito.corpo.atleti.length).toBeGreaterThan(0);

    for (const atleta of esito.corpo.atleti) {
      // Non "è nullo": proprio assente. Il taglio è sul server.
      expect("quotaStagionaleCentesimi" in atleta, atleta.nomeCompleto).toBe(false);
      expect("versatoCentesimi" in atleta, atleta.nomeCompleto).toBe(false);
    }
  });

  seAccesa("vede solo gli atleti delle proprie squadre", async () => {
    const { chiedi } = await entra("coach");
    const suoi = await chiedi("/admin/atleti");

    const { chiedi: chiediAdmin } = await entra("admin");
    const tutti = await chiediAdmin("/admin/atleti");

    expect(suoi.corpo.atleti.length).toBeLessThan(tutti.corpo.atleti.length);
  });

  seAccesa("la scheda di un atleta che non è suo non esiste", async () => {
    const { chiedi: chiediAdmin } = await entra("admin");
    const tutti = await chiediAdmin("/admin/atleti");

    const { chiedi } = await entra("coach");
    const suoi = await chiedi("/admin/atleti");
    const idSuoi = new Set(suoi.corpo.atleti.map((a) => a.utenteId));

    const estraneo = tutti.corpo.atleti.find((a) => !idSuoi.has(a.utenteId));
    expect(estraneo, "servono atleti fuori dalle squadre del coach").toBeTruthy();

    const esito = await chiedi(`/admin/atleti/${estraneo.utenteId}`);
    expect([403, 404]).toContain(esito.stato);
  });
});

describe("chi vede i dati non li modifica", () => {
  seAccesa("nemmeno l'amministratore riscrive l'anagrafica di un atleta", async () => {
    const { chiedi } = await entra("admin");
    const elenco = await chiedi("/admin/atleti");
    const qualcuno = elenco.corpo.atleti[0];

    const esito = await chiedi(`/admin/atleti/${qualcuno.utenteId}`, {
      method: "PATCH",
      body: JSON.stringify({ telefono: "3330000000", codiceFiscale: "RSSMRA80A01L219X" })
    });

    // O rifiuta la richiesta, o accetta ignorando i campi vietati: quello
    // che non deve succedere è che il dato cambi.
    if (esito.stato === 200) {
      const dopo = await chiedi(`/admin/atleti/${qualcuno.utenteId}`);
      expect(dopo.corpo.atleta.telefono).not.toBe("3330000000");
      expect(dopo.corpo.atleta.codiceFiscale).not.toBe("RSSMRA80A01L219X");
    } else {
      expect([400, 403]).toContain(esito.stato);
    }
  });
});

describe("l'atleta", () => {
  seAccesa("vede i propri conti ma non quelli degli altri", async () => {
    const { chiedi } = await entra("atleta");

    const mia = await chiedi("/iscrizione");
    expect(mia.stato).toBe(200);
    expect(mia.corpo.iscrizione).toHaveProperty("versatoCentesimi");

    // L'elenco degli atleti non è roba sua: non ha "atleti.leggi".
    const altrui = await chiedi("/admin/atleti");
    expect(altrui.stato).toBe(403);
  });

  seAccesa("è iscritto dal giorno del primo versamento", async () => {
    const { chiedi } = await entra("atleta");
    const mia = await chiedi("/iscrizione");

    const versamenti = mia.corpo.iscrizione.pagamenti;
    if (versamenti.length === 0) return; // niente versamenti, niente data

    expect(mia.corpo.iscrizione.iscrittoDal).toBe(versamenti[0].pagatoIl);
  });
});

describe("notizie pubbliche", () => {
  seAccesa("l'elenco pubblico non contiene bozze né cestinate", async () => {
    const chiedi = sessione();
    const esito = await chiedi("/notizie?perPagina=50");

    expect(esito.stato).toBe(200);
    for (const notizia of esito.corpo.notizie) {
      expect(notizia.stato).toBe("pubblicata");
      // Pubblicata ma con data nel futuro vorrebbe dire programmata, e
      // programmata vuol dire che sul sito non ci deve ancora essere.
      expect(new Date(notizia.pubblicataIl).getTime()).toBeLessThanOrEqual(Date.now());
    }
  });

  seAccesa("il filtro per etichetta vuole un identificativo", async () => {
    const chiedi = sessione();
    const ok = await chiedi("/notizie?etichetta=1");
    expect(ok.stato).toBe(200);
    // Ogni notizia porta le sue etichette, anche vuote
    for (const n of ok.corpo.notizie) expect(Array.isArray(n.etichette)).toBe(true);
    expect((await chiedi("/notizie?etichetta=gossip")).stato).toBe(400);
  });
});

describe("libreria dei file", () => {
  seAccesa("non contiene certificati medici né foto del profilo", async () => {
    const { chiedi } = await entra("admin");
    const esito = await chiedi("/admin/media?perPagina=60");

    expect(esito.stato).toBe(200);

    for (const file of esito.corpo.media) {
      /*
       * Sono file sanitari di minorenni e ritratti personali: si guardano
       * uno alla volta da dove appartengono, non in una galleria.
       *
       * Il controllo è sull'INDIRIZZO e non sulla cartella mostrata a
       * schermo: quella è un'etichetta che chiunque può rinominare, mentre
       * il pezzo di percorso dentro all'archivio lo decide il server nel
       * momento in cui il file viene caricato, e non cambia più.
       */
      expect(file.url ?? "", `${file.id} non doveva essere in libreria`)
        .not.toMatch(new RegExp("/(certificati|profili)/"));
    }
  });

  seAccesa("un atleta non la sfoglia affatto", async () => {
    // Ha "media.carica" per il proprio certificato: caricare un file e
    // sfogliare l'archivio della società sono due cose diverse.
    const { chiedi } = await entra("atleta");
    expect((await chiedi("/admin/media")).stato).toBe(403);
  });

  seAccesa("un allenatore vede solo i file che ha caricato lui", async () => {
    /*
     * L'allenatore ha una libreria sua per le foto e i video della propria
     * squadra. Il taglio è sul server: la sua risposta dichiara "soloMie" e
     * non porta l'elenco di chi altro carica, che non lo riguarda.
     */
    const { chiedi: daCoach } = await entra("coach");
    const sua = await daCoach("/admin/media");

    expect(sua.stato).toBe(200);
    expect(sua.corpo.soloMie).toBe(true);
    expect(sua.corpo.persone).toBeUndefined();

    const { chiedi: daAdmin } = await entra("admin");
    const tutta = await daAdmin("/admin/media");

    expect(tutta.corpo.soloMie).toBe(false);
    expect(tutta.corpo.totale).toBeGreaterThan(sua.corpo.totale);
  });

  seAccesa("un allenatore non tocca i file di un altro", async () => {
    const { chiedi: daAdmin } = await entra("admin");
    const tutta = await daAdmin("/admin/media");

    const { chiedi: daCoach } = await entra("coach");
    const sua = await daCoach("/admin/media");
    const suoi = new Set(sua.corpo.media.map((m) => m.id));

    const altrui = tutta.corpo.media.find((m) => !suoi.has(m.id));
    expect(altrui, "serve almeno un file non suo").toBeTruthy();

    const esito = await daCoach(`/admin/media/${altrui.id}`, {
      method: "PATCH",
      body: JSON.stringify({ titolo: "non dovrei" })
    });

    expect(esito.stato).toBe(403);
  });

  seAccesa("le etichette si ripuliscono da sole", async () => {
    const { chiedi } = await entra("admin");
    const elenco = await chiedi("/admin/media?perPagina=1");
    const file = elenco.corpo.media[0];

    const prima = file.tag;

    const dopo = await chiedi(`/admin/media/${file.id}`, {
      method: "PATCH",
      body: JSON.stringify({ tag: ["  Natale ", "NATALE", "feste", ""] })
    });

    // Minuscole, senza spazi ai bordi, senza doppioni e senza vuoti.
    expect(dopo.corpo.media.tag).toEqual(["natale", "feste"]);

    // Rimesso com'era: i test non devono lasciare in giro etichette finte.
    await chiedi(`/admin/media/${file.id}`, {
      method: "PATCH",
      body: JSON.stringify({ tag: prima })
    });
  });
});

describe("partite ed eventi", () => {
  seAccesa("un allenatore mette a calendario solo partite", async () => {
    /*
     * Assemblee, feste e chiusure della sede sono cose della società: le
     * decide chi la amministra. Il controllo è sul server perché i campi
     * che a schermo non ci sono si mandano comunque a mano.
     */
    const { chiedi } = await entra("coach");
    const elenco = await chiedi("/admin/eventi?da=2026-01-01T00:00:00Z&a=2026-12-31T00:00:00Z");
    const squadraId = elenco.corpo.squadreAmmesse?.[0];

    expect(squadraId, "il coach di prova deve avere una squadra").toBeTruthy();

    const rifiutato = await chiedi("/admin/eventi", {
      method: "POST",
      body: JSON.stringify({
        squadraId,
        tipo: "riunione",
        titolo: "[prova] Assemblea che non deve nascere",
        inizio: "2026-12-01T18:00:00.000Z"
      })
    });

    expect(rifiutato.stato).toBe(403);
  });

  seAccesa("a una partita dell'allenatore la programmazione viene ignorata", async () => {
    // "Quando si vede sul sito" non ha senso per una partita, e il server
    // la scarta invece di fidarsi del modulo.
    const { chiedi } = await entra("coach");
    const elenco = await chiedi("/admin/eventi?da=2026-01-01T00:00:00Z&a=2026-12-31T00:00:00Z");
    const squadraId = elenco.corpo.squadreAmmesse?.[0];

    const creato = await chiedi("/admin/eventi", {
      method: "POST",
      body: JSON.stringify({
        squadraId,
        tipo: "partita",
        titolo: "[prova] Partita del test",
        inizio: "2026-12-02T18:00:00.000Z",
        visibileDal: "2026-12-01T00:00:00.000Z"
      })
    });

    expect(creato.stato).toBe(201);

    const riletta = await chiedi(`/admin/eventi/${creato.corpo.evento.id}`);
    expect(riletta.corpo.evento.visibileDal).toBeNull();

    // I test non lasciano in giro partite inventate.
    await chiedi(`/admin/eventi/${creato.corpo.evento.id}`, { method: "DELETE" });
  });
});

// Un PNG da 1×1: basta a passare dal caricamento vero, con i suoi controlli
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64");

async function caricaFile(chiedi, cartella) {
  const permesso = await chiedi("/admin/media", {
    method: "POST",
    body: JSON.stringify({ fase: "permesso", mime: "image/png", byte: PNG.length, cartella })
  });
  expect(permesso.stato).toBe(200);
  expect(permesso.corpo.chiave.startsWith(`${cartella}/`)).toBe(true);

  const put = await chiedi(permesso.corpo.urlDiCaricamento.replace(/^\/api/, ""), {
    method: "PUT", headers: { "Content-Type": "image/png" }, body: PNG
  });
  expect(put.stato).toBe(204);

  const registrato = await chiedi("/admin/media", {
    method: "POST",
    body: JSON.stringify({ fase: "registra", chiave: permesso.corpo.chiave, mime: "image/png", byte: PNG.length })
  });
  expect(registrato.stato).toBe(201);
  return registrato.corpo.media;
}

const caricaCertificato = (chiedi) => caricaFile(chiedi, "certificati");

const manda = (corpo, method = "POST") => ({ method, body: JSON.stringify(corpo) });

/** Le risposte sulla privacy, tutte sì se non si dice altro. */
const rispondi = (chiedi, risposte = {}, genitore = null) => chiedi("/consensi", manda({
  risposte: { informativa: true, salute: true, foto_sito: true, foto_social: true, comunicazioni: true, ...risposte }, genitore
}));

/** Una persona nuova che si registra da sola, con la sua sessione. */
async function registra(sport = "Pallavolo") {
  const chiedi = sessione();
  const email = `home.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@prova.psd`;
  const esito = await chiedi("/registrazione", {
    method: "POST",
    body: JSON.stringify({ email, password: PASSWORD_PROVA, nome: "Prova", cognome: "Home", sport })
  });
  expect(esito.stato).toBe(201);
  return { chiedi, id: esito.corpo.utente.id };
}

/** L'amministratore mette in una squadra del suo sport chi si è registrato. */
async function mettiInSquadra(daAdmin, utenteId) {
  const { richieste, squadreProponibili } = (await daAdmin("/admin/iscrizioni")).corpo;
  const sua = richieste.find((r) => r.utenteId === utenteId);
  const squadra = squadreProponibili.find((x) => x.sport === sua.sport);
  const esito = await daAdmin("/admin/iscrizioni", {
    method: "POST", body: JSON.stringify({ id: sua.id, approvata: true, squadraId: squadra.id })
  });
  expect(esito.stato).toBe(200);
  return squadra;
}

describe("certificato medico", () => {
  seAccesa("lo carica l'atleta, la segreteria lo approva e da lì non si cambia più", async () => {
    const { chiedi: daAdmin } = await entra("admin");
    const { chiedi, id } = await registra();
    await mettiInSquadra(daAdmin, id);
    expect((await rispondi(chiedi)).stato).toBe(200);

    /* Un certificato che scade fra parecchio: il blocco si apre da solo negli
       ultimi tre mesi, e su uno in scadenza non si vedrebbe. */
    const certificatoScadenza = new Date(Date.now() + 300 * 86400000).toISOString().slice(0, 10);
    const file = await caricaCertificato(chiedi);
    const scritto = await chiedi("/iscrizione", {
      method: "PATCH", body: JSON.stringify({ certificatoMediaId: file.id, certificatoScadenza })
    });
    expect(scritto.stato).toBe(200);

    const approvato = await daAdmin(`/admin/atleti/${id}/certificato`, {
      method: "POST", body: JSON.stringify({ approva: true })
    });
    expect(approvato.stato).toBe(200);
    expect(approvato.corpo.atleta.certificatoStato).toBe("valido");

    const cambiato = await chiedi("/iscrizione", {
      method: "PATCH", body: JSON.stringify({ certificatoScadenza: "2030-01-01" })
    });
    expect(cambiato.stato).toBe(409);
  });

  seAccesa("chi lavora in società non lo scrive al posto dell'atleta", async () => {
    const { chiedi } = await entra("admin");
    const { atleti } = (await chiedi("/admin/atleti")).corpo;
    const esito = await chiedi(`/admin/atleti/${atleti[0].utenteId}`, {
      method: "PATCH", body: JSON.stringify({ certificatoScadenza: "2030-01-01" })
    });
    expect(esito.stato).toBe(400);
  });

  seAccesa("respingerlo senza motivo non si può", async () => {
    // "Respinto" e basta costringe la famiglia a telefonare per sapere
    // cosa rifare: è la telefonata che il sito dovrebbe risparmiare.
    const { chiedi } = await entra("admin");
    const elenco = await chiedi("/admin/atleti");
    const atleta = elenco.corpo.atleti.find((a) => a.certificatoScadenza);

    const esito = await chiedi(`/admin/atleti/${atleta.utenteId}/certificato`, {
      method: "POST",
      body: JSON.stringify({ approva: false })
    });

    expect(esito.stato).toBe(400);
  });
});

describe("tariffe della stagione", () => {
  seAccesa("la quota si assegna scegliendo una tariffa", async () => {
    const { chiedi } = await entra("admin");

    const listino = await chiedi("/admin/quote");
    expect(listino.stato).toBe(200);

    const tariffa = listino.corpo.tariffe.find((t) => t.attiva);
    expect(tariffa, "servono tariffe: vedi la sezione Quote").toBeTruthy();

    const elenco = await chiedi("/admin/atleti");
    const atleta = elenco.corpo.atleti[0];
    const primaTariffa = atleta.tipoQuotaId ?? null;

    const esito = await chiedi(`/admin/atleti/${atleta.utenteId}`, {
      method: "PATCH",
      body: JSON.stringify({ tipoQuotaId: tariffa.id })
    });

    expect(esito.stato).toBe(200);
    // L'importo lo copia il server dalla tariffa: chi assegna non lo batte.
    expect(esito.corpo.atleta.quotaStagionaleCentesimi).toBe(tariffa.importoCentesimi);
    expect(esito.corpo.atleta.tipoQuota).toBe(tariffa.nome);

    // Rimesso com'era: i test non cambiano i conti della società.
    await chiedi(`/admin/atleti/${atleta.utenteId}`, {
      method: "PATCH",
      body: JSON.stringify({ tipoQuotaId: primaTariffa })
    });
  });

  seAccesa("una tariffa inventata viene rifiutata", async () => {
    const { chiedi } = await entra("admin");
    const elenco = await chiedi("/admin/atleti");

    const esito = await chiedi(`/admin/atleti/${elenco.corpo.atleti[0].utenteId}`, {
      method: "PATCH",
      body: JSON.stringify({ tipoQuotaId: 999999 })
    });

    expect(esito.stato).toBe(400);
  });

  seAccesa("la segreteria le applica ma non le decide", async () => {
    /*
     * Due mestieri diversi: quanto si paga è una delibera del consiglio,
     * dire chi paga quanto è amministrazione quotidiana.
     */
    const { chiedi } = await entra("segreteria");

    // Leggerle sì: le servono per sceglierle.
    expect((await chiedi("/admin/quote")).stato).toBe(200);

    const creata = await chiedi("/admin/quote", {
      method: "POST",
      body: JSON.stringify({ nome: "Tariffa di prova", importoCentesimi: 100 })
    });

    expect(creata.stato).toBe(403);
  });
});

describe("calendari ufficiali", () => {
  seAccesa("li gestisce solo l'amministratore", async () => {
    /* Decidono cosa entra nel calendario di tutte le squadre: né la
       segreteria né un allenatore, neanche in sola lettura. */
    for (const chi of ["segreteria", "coach", "atleta"]) {
      const { chiedi } = await entra(chi);
      expect((await chiedi("/admin/calendari")).stato, chi).toBe(403);
      expect((await chiedi("/admin/calendari/lettura", { method: "POST", body: "{}" })).stato, chi).toBe(403);
    }

    const { chiedi } = await entra("admin");
    const esito = await chiedi("/admin/calendari");
    expect(esito.stato).toBe(200);
    expect(esito.corpo.formati.map((f) => f.codice)).toContain("uisp_pallavolo");
  });

  seAccesa("una fonte con un collegamento che non è una cartella viene rifiutata", async () => {
    const { chiedi } = await entra("admin");
    const esito = await chiedi("/admin/calendari", {
      method: "POST",
      body: JSON.stringify({
        nome: "Prova", formato: "uisp_pallavolo",
        cartella: "https://example.com/calendario.pdf", nomiNostri: ["Pol. San Donato"]
      })
    });

    expect(esito.stato).toBe(400);
  });

  seAccesa("la lettura notturna non parte senza il segreto giusto", async () => {
    const chiedi = sessione();
    const senza = await chiedi("/cron/calendari");
    const sbagliato = await chiedi("/cron/calendari", { headers: { Authorization: "Bearer sbagliato" } });

    // 503 se il segreto non è configurato, 401 se è sbagliato: mai 200
    expect([401, 503]).toContain(senza.stato);
    expect([401, 503]).toContain(sbagliato.stato);
  });
});

describe("calendario da abbonare", () => {
  seAccesa("ogni squadra ha il suo file iCal, pubblico", async () => {
    const chiedi = sessione();
    const { corpo } = await chiedi("/squadre");
    const squadra = corpo.squadre[0];

    const risposta = await fetch(`${BASE}/calendario/${squadra.id}.ics`);
    expect(risposta.status).toBe(200);
    expect(risposta.headers.get("content-type")).toMatch(/^text\/calendar/);

    const testo = await risposta.text();
    expect(testo.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(testo).toContain(`X-WR-CALNAME:${squadra.nome}`);
  });

  seAccesa("una squadra che non esiste dà 404", async () => {
    expect((await fetch(`${BASE}/calendario/999999.ics`)).status).toBe(404);
    expect((await fetch(`${BASE}/calendario/non-un-numero`)).status).toBe(404);
  });
});

describe("l'allenatore mette a calendario", () => {
  seAccesa("partite e allenamenti delle sue squadre, ma non gli appuntamenti della società", async () => {
    /* Il modulo gli proponeva "Allenamento" e il server lo rifiutava con
       un 403: i due elenchi dei tipi non coincidevano. */
    const { chiedi } = await entra("coach");
    const { corpo } = await chiedi("/admin/eventi");
    const squadraId = corpo.squadreAmmesse[0];

    const nuovo = (tipo) => chiedi("/admin/eventi", {
      method: "POST",
      body: JSON.stringify({
        squadraId, tipo, titolo: `Prova ${tipo}`,
        inizio: new Date(Date.now() + 7 * 86_400_000).toISOString()
      })
    });

    const allenamento = await nuovo("allenamento");
    expect(allenamento.stato).toBe(201);
    expect((await nuovo("riunione")).stato).toBe(403);

    // In ordine: la prova non lascia allenamenti finti nel calendario
    await chiedi(`/admin/eventi/${allenamento.corpo.evento.id}`, { method: "DELETE" });
  });
});

describe("cancellare una squadra", () => {
  seAccesa("si cancella solo una squadra vuota", async () => {
    const { chiedi } = await entra("admin");

    // Vuota: nata adesso, senza partite né iscritti né calendari
    const creata = await chiedi("/admin/squadre", {
      method: "POST",
      body: JSON.stringify({ nome: `Prova cancellazione ${Date.now()}`, sport: "Calcio" })
    });
    expect(creata.stato).toBe(201);
    expect((await chiedi(`/admin/squadre/${creata.corpo.squadra.id}`, { method: "DELETE" })).stato).toBe(200);

    // Con qualcosa dentro: si rifiuta, e dice perché
    const { corpo } = await chiedi("/admin/squadre");
    const piena = corpo.squadre.find((s) => s.eventi > 0 || s.atleti > 0);
    const rifiuto = await chiedi(`/admin/squadre/${piena.id}`, { method: "DELETE" });
    expect(rifiuto.stato).toBe(409);
    expect(rifiuto.corpo.errore).toMatch(/Disattivala/);
  });

  seAccesa("la segreteria non cancella squadre", async () => {
    const { chiedi } = await entra("segreteria");
    expect((await chiedi("/admin/squadre/1", { method: "DELETE" })).stato).toBe(403);
  });
});

describe("allenatori", () => {
  seAccesa("la segreteria li vede tutti, con la quota della stagione", async () => {
    const { chiedi } = await entra("segreteria");
    const esito = await chiedi("/admin/allenatori");

    expect(esito.stato).toBe(200);
    expect(esito.corpo.stagione.nome).toMatch(/^\d{4}\/\d{2}$/);
    expect(esito.corpo.persone.length).toBeGreaterThan(0);
    // Aprire l'elenco assegna la quota a chi non l'aveva: nessuno resta senza
    expect(esito.corpo.persone.every((a) => a.quotaCentesimi != null)).toBe(true);
  });

  seAccesa("l'allenatore non vede l'elenco della cassa", async () => {
    const { chiedi } = await entra("coach");
    expect((await chiedi("/admin/allenatori")).stato).toBe(403);
  });
});

describe("ritiro durante la stagione", () => {
  seAccesa("segnato e annullato, il conto segue", async () => {
    const { chiedi } = await entra("admin");
    const elenco = await chiedi("/admin/atleti");
    const atleta = elenco.corpo.atleti.find((a) => !a.ritirato && a.quotaStagionaleCentesimi);
    expect(atleta, "serve un atleta con una quota").toBeTruthy();

    const ritirato = await chiedi(`/admin/atleti/${atleta.utenteId}/ritiro`, {
      method: "POST",
      body: JSON.stringify({ motivo: "Prova automatica" })
    });
    expect(ritirato.stato).toBe(200);
    expect(ritirato.corpo.atleta.ritirato).toBe(true);

    // La stagione è appena cominciata: il ritiro è prima di gennaio solo
    // fra luglio e dicembre, e allora la seconda metà non è dovuta.
    const mese = Number(ritirato.corpo.atleta.ritiratoIl.slice(5, 7));
    expect(ritirato.corpo.atleta.conto.secondaDovuta).toBe(mese < 7);

    const annullato = await chiedi(`/admin/atleti/${atleta.utenteId}/ritiro`, { method: "DELETE" });
    expect(annullato.stato).toBe(200);
    expect(annullato.corpo.atleta.ritirato).toBe(false);
  });

  seAccesa("una data futura viene rifiutata", async () => {
    const { chiedi } = await entra("admin");
    const elenco = await chiedi("/admin/atleti");
    const esito = await chiedi(`/admin/atleti/${elenco.corpo.atleti[0].utenteId}/ritiro`, {
      method: "POST",
      body: JSON.stringify({ data: "2099-01-01" })
    });
    expect(esito.stato).toBe(400);
  });
});

describe("stagioni e quote automatiche", () => {
  seAccesa("chi tiene i conti vede i numeri di ogni stagione, l'allenatore solo l'elenco", async () => {
    const segreteria = await entra("segreteria");
    const conti = await segreteria.chiedi("/admin/stagioni");
    expect(conti.stato).toBe(200);
    const inCorso = conti.corpo.stagioni.find((s) => s.inCorso);
    expect(inCorso).toBeTruthy();
    expect(inCorso.quote).toBeTruthy();

    const coach = await entra("coach");
    const elenco = await coach.chiedi("/admin/stagioni");
    expect(elenco.stato).toBe(200);
    expect(elenco.corpo.stagioni[0].quote).toBeUndefined();
  });

  seAccesa("una stagione passata si guarda con le squadre di allora", async () => {
    const { chiedi } = await entra("admin");
    const { corpo } = await chiedi("/admin/stagioni");
    const passata = corpo.stagioni.find((s) => s.passata);
    if (!passata) return; // nessuna stagione passata in questo database

    const atleti = await chiedi(`/admin/atleti?stagione=${passata.id}`);
    expect(atleti.stato).toBe(200);
    expect(atleti.corpo.stagione.id).toBe(passata.id);

    expect((await chiedi("/admin/atleti?stagione=999999")).stato).toBe(404);
  });

  seAccesa("le tariffe automatiche non si cancellano", async () => {
    const { chiedi } = await entra("admin");
    const { corpo } = await chiedi("/admin/quote");
    const automatica = corpo.tariffe.find((t) => t.automatica);
    expect(automatica, "la migrazione 0025 le crea sempre").toBeTruthy();

    const esito = await chiedi(`/admin/quote/${automatica.id}`, { method: "DELETE" });
    expect(esito.stato).toBe(409);
  });
});

describe("abbandono", () => {
  seAccesa("la segreteria lo segna e lo toglie, e il conto segue la regola di gennaio", async () => {
    const { chiedi } = await entra("segreteria");
    const elenco = await chiedi("/admin/atleti");
    const atleta = elenco.corpo.atleti.find((a) => !a.ritirato && !a.abbandonato && a.quotaStagionaleCentesimi);
    expect(atleta, "serve un atleta attivo con una quota").toBeTruthy();

    const segnato = await chiedi(`/admin/atleti/${atleta.utenteId}/abbandono`, { method: "POST" });
    expect(segnato.stato).toBe(200);
    expect(segnato.corpo.atleta.abbandonato).toBe(true);
    // Prima di gennaio: la seconda metà non è dovuta, la prima sì
    expect(segnato.corpo.atleta.conto.secondaDovuta).toBe(new Date().getMonth() < 6 ? true : false);
    expect(segnato.corpo.atleta.conto.dovuto).toBeGreaterThan(0);

    const tolto = await chiedi(`/admin/atleti/${atleta.utenteId}/abbandono`, { method: "DELETE" });
    expect(tolto.stato).toBe(200);
    expect(tolto.corpo.atleta.abbandonato).toBe(false);
  });

  seAccesa("l'allenatore non lo può segnare", async () => {
    const { chiedi } = await entra("coach");
    expect((await chiedi("/admin/atleti/1/abbandono", { method: "POST" })).stato).toBe(403);
  });

  seAccesa("il cron delle stagioni vuole il segreto", async () => {
    const senza = await fetch(`${BASE}/cron/stagioni`);
    expect(senza.status).toBe(401);
  });
});

describe("etichette e cestino delle notizie", () => {
  seAccesa("si crea, si rinomina e si cancella un'etichetta", async () => {
    const { chiedi } = await entra("admin");
    const nome = `Prova ${Date.now()}`;

    const creata = await chiedi("/admin/etichette", { method: "POST", body: JSON.stringify({ nome }) });
    expect(creata.stato).toBe(201);
    const id = creata.corpo.etichetta.id;

    // Lo stesso nome con altre maiuscole è la stessa etichetta
    const doppia = await chiedi("/admin/etichette", { method: "POST", body: JSON.stringify({ nome: nome.toUpperCase() }) });
    expect(doppia.stato).toBe(409);

    const rinominata = await chiedi(`/admin/etichette/${id}`, { method: "PATCH", body: JSON.stringify({ nome: `${nome} bis` }) });
    expect(rinominata.stato).toBe(200);

    expect((await chiedi(`/admin/etichette/${id}`, { method: "DELETE" })).stato).toBe(200);
  });

  seAccesa("una notizia va nel cestino, torna, e si cancella per sempre solo dal cestino", async () => {
    const { chiedi } = await entra("admin");
    const creata = await chiedi("/admin/notizie", {
      method: "POST",
      body: JSON.stringify({ titolo: "Notizia di prova del cestino", contenuto: "<p>Prova</p>" })
    });
    expect(creata.stato).toBe(201);
    const id = creata.corpo.notizia.id;

    // Fuori dal cestino non si cancella per sempre
    expect((await chiedi(`/admin/notizie/${id}?definitiva=1`, { method: "DELETE" })).stato).toBe(409);

    expect((await chiedi(`/admin/notizie/${id}`, { method: "DELETE" })).stato).toBe(200);
    const cestino = await chiedi("/admin/notizie?stato=cestino");
    expect(cestino.corpo.notizie.some((n) => n.id === id)).toBe(true);

    const ripristinata = await chiedi(`/admin/notizie/${id}`, { method: "PATCH", body: JSON.stringify({ stato: "bozza" }) });
    expect(ripristinata.corpo.notizia.stato).toBe("bozza");

    await chiedi(`/admin/notizie/${id}`, { method: "DELETE" });
    expect((await chiedi(`/admin/notizie/${id}?definitiva=1`, { method: "DELETE" })).stato).toBe(200);
    expect((await chiedi(`/admin/notizie/${id}`)).stato).toBe(404);
  });

  seAccesa("cambiare solo il titolo non tocca il testo", async () => {
    const { chiedi } = await entra("admin");
    const creata = await chiedi("/admin/notizie", {
      method: "POST",
      body: JSON.stringify({
        titolo: "Notizia di prova con foto",
        contenuto: '<p>Le foto:</p><p><img src="https://esempio.it/a.jpg" alt="a" /></p>'
      })
    });
    const id = creata.corpo.notizia.id;
    const prima = (await chiedi(`/admin/notizie/${id}`)).corpo.notizia.contenuto;

    await chiedi(`/admin/notizie/${id}`, { method: "PATCH", body: JSON.stringify({ titolo: "Titolo corretto" }) });
    const dopo = (await chiedi(`/admin/notizie/${id}`)).corpo.notizia;

    expect(dopo.titolo).toBe("Titolo corretto");
    expect(dopo.contenuto).toBe(prima);
    expect(dopo.contenuto).toContain("https://esempio.it/a.jpg");

    await chiedi(`/admin/notizie/${id}`, { method: "DELETE" });
    await chiedi(`/admin/notizie/${id}?definitiva=1`, { method: "DELETE" });
  });
});

describe("i dati dell'atleta si controllano sul server", () => {
  seAccesa("il telefono si ripulisce e ha al massimo dieci cifre", async () => {
    const { chiedi } = await entra("atleta");
    const prima = (await chiedi("/iscrizione")).corpo.iscrizione;

    const ok = await chiedi("/iscrizione", { method: "PATCH", body: JSON.stringify({ telefono: "+39 345 123-4567" }) });
    expect(ok.stato).toBe(200);
    expect((await chiedi("/iscrizione")).corpo.iscrizione.telefono).toBe("3451234567");

    const lungo = await chiedi("/iscrizione", { method: "PATCH", body: JSON.stringify({ telefono: "345123456789" }) });
    expect(lungo.stato).toBe(400);

    // Rimesso com'era
    await chiedi("/iscrizione", { method: "PATCH", body: JSON.stringify({ telefono: prima.telefono ?? "" }) });
  });

  seAccesa("un codice fiscale nuovo e sbagliato viene rifiutato", async () => {
    const { chiedi } = await entra("atleta");
    const esito = await chiedi("/iscrizione", { method: "PATCH", body: JSON.stringify({ codiceFiscale: "RSSMRA80A01L219A" }) });
    expect(esito.stato).toBe(400);
  });
});

describe("documenti del sito", () => {
  seAccesa("il sito legge solo i pubblicati, per sezione", async () => {
    const chiedi = sessione();
    const tutti = await chiedi("/documenti");
    expect(tutti.stato).toBe(200);
    expect(tutti.corpo.documenti.length).toBeGreaterThan(0);
    const privacy = await chiedi("/documenti?sezione=privacy");
    expect(privacy.corpo.documenti.every((d) => d.sezione === "privacy")).toBe(true);
    expect((await chiedi("/documenti?sezione=segreti")).stato).toBe(400);
  });

  seAccesa("l'amministratore aggiunge, nasconde, riordina e toglie", async () => {
    const { chiedi } = await entra("admin");
    const creato = await chiedi("/admin/documenti", {
      method: "POST",
      body: JSON.stringify({ sezione: "privacy", titolo: "Documento di prova", url: "/documenti/PSD_STATUTO.pdf" })
    });
    expect(creato.stato).toBe(201);
    const id = creato.corpo.documento.id;

    // Un indirizzo che non è un file del sito né un indirizzo web si rifiuta
    const cattivo = await chiedi(`/admin/documenti/${id}`, { method: "PATCH", body: JSON.stringify({ url: "javascript:alert(1)" }) });
    expect(cattivo.stato).toBe(400);

    await chiedi(`/admin/documenti/${id}`, { method: "PATCH", body: JSON.stringify({ pubblicato: false }) });
    const pubblici = await sessione()("/documenti?sezione=privacy");
    expect(pubblici.corpo.documenti.some((d) => d.id === id)).toBe(false);

    const elenco = await chiedi("/admin/documenti");
    const ids = elenco.corpo.documenti.filter((d) => d.sezione === "privacy").map((d) => d.id).reverse();
    expect((await chiedi("/admin/documenti/ordine", { method: "PUT", body: JSON.stringify({ sezione: "privacy", ids }) })).stato).toBe(200);

    expect((await chiedi(`/admin/documenti/${id}`, { method: "DELETE" })).stato).toBe(200);
    // Rimesso l'ordine di prima
    await chiedi("/admin/documenti/ordine", { method: "PUT", body: JSON.stringify({ sezione: "privacy", ids: ids.filter((x) => x !== id).reverse() }) });
  });

  seAccesa("la segreteria non gestisce i documenti", async () => {
    const { chiedi } = await entra("segreteria");
    expect((await chiedi("/admin/documenti")).stato).toBe(403);
  });
});

describe("regole del 28 settembre", () => {
  seAccesa("nessuno dello staff corregge l'anagrafica di un atleta", async () => {
    for (const ruolo of ["segreteria", "admin"]) {
      const staff = await entra(ruolo);
      const elenco = await staff.chiedi("/admin/atleti");
      const atleta = elenco.corpo.atleti.find((a) => a.haScheda);

      const esito = await staff.chiedi(`/admin/atleti/${atleta.utenteId}`, { method: "PATCH", body: JSON.stringify({ telefono: "+39 333 123 4567" }) });
      if (esito.stato === 200) {
        const dopo = (await staff.chiedi(`/admin/atleti/${atleta.utenteId}`)).corpo.atleta;
        expect(dopo.telefono).not.toBe("3331234567");
      } else {
        expect([400, 403]).toContain(esito.stato);
      }
    }

    const coach = await entra("coach");
    const suoi = await coach.chiedi("/admin/atleti");
    const suo = suoi.corpo.atleti[0];
    const no = await coach.chiedi(`/admin/atleti/${suo.utenteId}`, { method: "PATCH", body: JSON.stringify({ telefono: "3330000000" }) });
    expect(no.stato).toBe(403);
  });

  seAccesa("da Utenti l'amministratore non cambia nome o email di un atleta, la password sì", async () => {
    const admin = await entra("admin");
    const elenco = (await admin.chiedi("/admin/utenti")).corpo;
    const atleta = (elenco.utenti ?? elenco).find((u) => u.ruoli.join() === "atleta" && u.email !== "p051@prova.psd");

    expect((await admin.chiedi("/admin/utenti", { method: "PATCH", body: JSON.stringify({ id: atleta.id, nome: "Cambiato" }) })).stato).toBe(403);
    expect((await admin.chiedi("/admin/utenti", { method: "PATCH", body: JSON.stringify({ id: atleta.id, email: "altra@prova.psd" }) })).stato).toBe(403);
    expect((await admin.chiedi("/admin/utenti", { method: "PATCH", body: JSON.stringify({ id: atleta.id, password: "provvisoria2026" }) })).stato).toBe(200);
  });

  seAccesa("solo l'amministratore cancella per sempre dal cestino", async () => {
    const admin = await entra("admin");
    const creata = await admin.chiedi("/admin/notizie", { method: "POST", body: JSON.stringify({ titolo: "Da cancellare per prova", contenuto: "<p>x</p>" }) });
    const id = creata.corpo.notizia.id;
    await admin.chiedi(`/admin/notizie/${id}`, { method: "DELETE" });

    const editor = sessione();
    await editor("/accesso", { method: "POST", body: JSON.stringify({ email: "p004@prova.psd", password: PASSWORD_PROVA }) });
    expect((await editor(`/admin/notizie/${id}?definitiva=1`, { method: "DELETE" })).stato).toBe(403);
    expect((await editor("/admin/notizie", { method: "DELETE" })).stato).toBe(403);

    const segr = await entra("segreteria");
    expect((await segr.chiedi(`/admin/notizie/${id}?definitiva=1`, { method: "DELETE" })).stato).toBe(403);

    expect((await admin.chiedi(`/admin/notizie/${id}?definitiva=1`, { method: "DELETE" })).stato).toBe(200);
  });
});

describe("quota famiglia fra fratelli", () => {
  seAccesa("lo sconto va solo a chi lo chiede, e il fratello più grande vede l'avviso", async () => {
    const { carattereDiControllo } = await import("../server/codice-fiscale.js");
    const cf = (p) => p + carattereDiControllo(p);
    const segna = Date.now();
    const admin = await entra("admin");
    const segr = await entra("segreteria");
    const squadre = (await admin.chiedi("/admin/squadre")).corpo;
    const calcio = (squadre.squadre ?? squadre).find((q) => q.sport === "Calcio");

    async function iscrivi(nome, codice) {
      const s = sessione();
      const email = `${nome}.${segna}@prova.psd`;
      await s("/registrazione", { method: "POST", body: JSON.stringify({ email, password: "una-password-qualunque", nome, cognome: "Prova", sport: "Calcio" }) });
      const r = (await admin.chiedi("/admin/iscrizioni")).corpo.richieste.find((x) => x.email === email);
      await admin.chiedi("/admin/iscrizioni", { method: "POST", body: JSON.stringify({ id: r.id, approvata: true, squadraId: calcio.id }) });
      const io = sessione();
      await io("/accesso", { method: "POST", body: JSON.stringify({ email, password: "una-password-qualunque" }) });
      await io("/iscrizione", { method: "PATCH", body: JSON.stringify({ codiceFiscale: codice }) });
      return { io, id: (await io("/io")).corpo.utente.id };
    }
    const tipo = async (id) => (await segr.chiedi(`/admin/atleti/${id}`)).corpo.atleta.tipoQuota;

    const cfA = cf(`PRVGRN${String(segna).slice(-2)}A01L219`.slice(0, 15));
    const cfB = cf(`PRVPCL${String(segna).slice(-2)}B41L219`.slice(0, 15));
    const a = await iscrivi("grande", cfA);
    const b = await iscrivi("piccola", cfB);
    const primaA = await tipo(a.id);

    await b.io("/iscrizione/fratelli", { method: "POST", body: JSON.stringify({ codiceFiscale: cfA }) });
    const lB = (await segr.chiedi(`/admin/atleti/${b.id}`)).corpo.atleta.legami.find((l) => l.stato === "in_attesa");
    expect(lB.avviso).toBeNull();
    await segr.chiedi(`/admin/atleti/${b.id}/legami`, { method: "PATCH", body: JSON.stringify({ legameId: lB.id, conferma: true }) });
    expect(await tipo(b.id)).toBe("Famiglia");
    expect(await tipo(a.id)).toBe(primaA);

    await a.io("/iscrizione/fratelli", { method: "POST", body: JSON.stringify({ codiceFiscale: cfB }) });
    const lA = (await segr.chiedi(`/admin/atleti/${a.id}`)).corpo.atleta.legami.find((l) => l.stato === "in_attesa" && l.laSua);
    expect(lA.avviso).toMatch(/già stato usato/);
  });
});

describe("certificati nell'archivio riservato", () => {
  seAccesa("un certificato non ha indirizzo pubblico e lo apre solo chi può", async () => {
    const atleta = await entra("atleta");
    const file = await caricaCertificato(atleta.chiedi);
    // Non un indirizzo dell'archivio: la nostra rotta, che controlla la sessione
    expect(file.url).toBe(`/api/file/${file.id}`);

    expect((await atleta.chiedi(`/file/${file.id}`)).stato).toBe(200);
    expect((await sessione()(`/file/${file.id}`)).stato).toBe(401);

    // Non ancora collegato a una scheda: lo vede la segreteria, l'allenatore no
    expect((await (await entra("admin")).chiedi(`/file/${file.id}`)).stato).toBe(200);
    expect((await (await entra("coach")).chiedi(`/file/${file.id}`)).stato).toBe(404);
  });

  seAccesa("un atleta non si collega il certificato di un altro", async () => {
    const admin = await entra("admin");
    const altrui = await caricaCertificato(admin.chiedi);

    const atleta = await entra("atleta");
    const esito = await atleta.chiedi("/iscrizione", {
      method: "PATCH",
      body: JSON.stringify({ certificatoMediaId: altrui.id })
    });
    // 400 per il file altrui, oppure 409 se il suo certificato valido è bloccato: collegato mai
    expect([400, 409]).toContain(esito.stato);
    expect((await atleta.chiedi(`/file/${altrui.id}`)).stato).toBe(404);
  });
});

/*
 * Il giro di chi si registra da solo, che è il modo in cui nascono tutti
 * gli account: prima atleta in attesa, poi — se è un allenatore o lavora in
 * segreteria — promosso dall'amministratore.
 */
describe("dalla registrazione alla home", () => {
  const mandaSport = (chiedi, sport) =>
    chiedi("/iscrizione/sport", { method: "POST", body: JSON.stringify({ sport }) });

  seAccesa("appena iscritti la home ha già qualcosa da mostrare", async () => {
    const { chiedi } = await registra();
    const { cruscotto } = (await chiedi("/cruscotto")).corpo;

    expect(cruscotto.appartenenza).toMatchObject({ stato: "in_attesa", sportChiesto: "Pallavolo" });
    expect(cruscotto.appartenenza.richiestaIl).toBeTruthy();
    expect(["sport", "societa"]).toContain(cruscotto.appuntamentiDi);
    // Partite e non allenamenti: quelli sono della squadra di qualcun altro
    for (const e of cruscotto.appuntamenti) expect(["partita", "torneo"]).toContain(e.tipo);
    expect(Array.isArray(cruscotto.notizie)).toBe(true);
    expect(Array.isArray(cruscotto.documenti)).toBe(true);
  });

  seAccesa("finché si aspetta si può correggere lo sport, e la richiesta resta una", async () => {
    const { chiedi, id } = await registra("Calcio");
    expect((await mandaSport(chiedi, "Basket")).stato).toBe(200);
    expect((await mandaSport(chiedi, "Cricket")).stato).toBe(400);

    const admin = await entra("admin");
    const sue = (await admin.chiedi("/admin/iscrizioni")).corpo.richieste.filter((r) => r.utenteId === id);
    expect(sue).toHaveLength(1);
    expect(sue[0].sport).toBe("Basket");
  });

  seAccesa("deciso sulla richiesta, lo sport non si cambia più da soli", async () => {
    const { chiedi, id } = await registra();
    const admin = await entra("admin");
    const sua = (await admin.chiedi("/admin/iscrizioni")).corpo.richieste.find((r) => r.utenteId === id);
    await admin.chiedi("/admin/iscrizioni", { method: "POST", body: JSON.stringify({ id: sua.id, approvata: false, motivo: "Prova" }) });

    expect((await mandaSport(chiedi, "Calcio")).stato).toBe(409);
  });

  seAccesa("lo sport lo sceglie solo un atleta", async () => {
    const coach = await entra("coach");
    expect((await mandaSport(coach.chiedi, "Calcio")).stato).toBe(403);
    expect((await mandaSport(sessione(), "Calcio")).stato).toBe(401);
  });

  seAccesa("chi viene promosso allenatore entra subito, e la sua richiesta sparisce dalla coda", async () => {
    const { chiedi, id } = await registra();
    const admin = await entra("admin");

    const esito = await admin.chiedi("/admin/utenti", { method: "PATCH", body: JSON.stringify({ id, ruoli: ["coach"] }) });
    expect(esito.corpo.utente).toMatchObject({ ruoli: ["coach"], stato: "attivo" });

    const coda = (await admin.chiedi("/admin/iscrizioni?stato=tutte")).corpo.richieste;
    expect(coda.some((r) => r.utenteId === id)).toBe(false);

    // E la sua home gli dice che non ha ancora una squadra
    const { cruscotto } = (await chiedi("/cruscotto")).corpo;
    expect(cruscotto.squadreAffidate).toEqual([]);
    expect(cruscotto.propria.manca.length).toBeGreaterThan(0);
  });

  seAccesa("cambiare ruolo non riapre un account sospeso", async () => {
    const { id } = await registra();
    const admin = await entra("admin");
    const cambia = (dati) => admin.chiedi("/admin/utenti", { method: "PATCH", body: JSON.stringify({ id, ...dati }) });

    await cambia({ stato: "sospeso" });
    expect((await cambia({ ruoli: ["editor"] })).corpo.utente.stato).toBe("sospeso");
  });
});

/*
 * Quello che fa comparire le cose nelle pagine già aperte: si prova il giro
 * intero, perché è la chiave della voce a dire al browser "questa è nuova".
 */
describe("le novità per chi ha la pagina aperta", () => {
  const novita = async (chiedi) => (await chiedi("/novita")).corpo;

  seAccesa("una registrazione compare a chi decide, e sparisce quando è decisa", async () => {
    const admin = await entra("admin");
    const prima = await novita(admin.chiedi);

    const { chiedi, id } = await registra("Pallavolo");
    const dopo = await novita(admin.chiedi);
    const nuove = dopo.voci.filter((v) => !prima.voci.some((p) => p.chiave === v.chiave));
    expect(dopo.conti.richieste).toBe(prima.conti.richieste + 1);
    expect(nuove).toEqual([expect.objectContaining({ tipo: "richiesta", nome: "Prova Home", dettaglio: "Pallavolo" })]);

    // Dall'altra parte: prima niente, poi la squadra e l'account attivo
    expect(await novita(chiedi)).toMatchObject({ ruoli: ["atleta"], stato: "in_attesa", voci: [] });
    const squadra = await mettiInSquadra(admin.chiedi, id);
    expect(await novita(chiedi)).toMatchObject({
      stato: "attivo", voci: [expect.objectContaining({ chiave: `squadra:${squadra.id}`, tipo: "squadra", nome: squadra.nome })]
    });
    expect((await novita(admin.chiedi)).conti.richieste).toBe(prima.conti.richieste);
  });

  seAccesa("i conti sono gli stessi della home", async () => {
    const { chiedi } = await entra("admin");
    const { conti } = await novita(chiedi);
    const { cruscotto } = (await chiedi("/cruscotto")).corpo;
    expect(conti.richieste).toBe(cruscotto.richieste);
    expect(conti.certificati).toBe(cruscotto.certificati.daValidare);
  });

  seAccesa("a un allenatore arrivano solo le richieste dei suoi sport", async () => {
    const { chiedi } = await entra("coach");
    const { conti, voci } = await novita(chiedi);
    const sue = (await chiedi("/admin/iscrizioni")).corpo.richieste;
    expect(conti).toEqual({ richieste: sue.length });
    const ids = new Set(sue.map((r) => r.id));
    for (const v of voci) expect(ids.has(v.id)).toBe(true);
  });

  seAccesa("senza accesso non si chiede", async () => {
    expect((await sessione()("/novita")).stato).toBe(401);
  });
});

/*
 * Un account, più ruoli (server/ruoli.js). Si prova con l'API vera perché la
 * vista arriva in un'intestazione, e un'intestazione la scrive chiunque.
 */
describe("più ruoli con un account solo", () => {
  const come = (chiedi, vista) => (percorso, opzioni = {}) => chiedi(percorso, { ...opzioni, headers: { "X-Vista": vista } });
  const cambiaRuoli = (admin, id, ruoli) => admin.chiedi("/admin/utenti", { method: "PATCH", body: JSON.stringify({ id, ruoli }) });

  seAccesa("chiedere una vista che non si ha non dà niente in più", async () => {
    const { chiedi } = await registra();
    for (const vista of ["admin", "segreteria", "coach", "editor"]) {
      const finto = come(chiedi, vista);
      expect((await finto("/admin/utenti")).stato, vista).toBe(403);
      expect((await finto("/admin/atleti")).stato, vista).toBe(403);
      expect((await finto("/io")).corpo.utente, vista).toMatchObject({ ruolo: "atleta", ruoli: ["atleta"] });
    }
  });

  seAccesa("allenatore e atleta: due home, due permessi, la stessa persona", async () => {
    const { chiedi, id } = await registra("Pallavolo");
    const admin = await entra("admin");
    expect((await cambiaRuoli(admin, id, ["atleta", "coach"])).corpo.utente.ruoli).toEqual(["coach", "atleta"]);

    const coach = come(chiedi, "coach");
    const atleta = come(chiedi, "atleta");

    // Vuole anche giocare: la richiesta resta in coda, e solo lì aspetta
    const coda = (await admin.chiedi("/admin/iscrizioni")).corpo.richieste;
    expect(coda.some((r) => r.utenteId === id)).toBe(true);
    const { utente } = (await chiedi("/io")).corpo;
    expect(utente.viste.coach.stato).toBe("attivo");
    expect(utente.viste.atleta.stato).toBe("in_attesa");

    expect((await coach("/cruscotto")).corpo.cruscotto.genere).toBe("staff");
    expect((await atleta("/cruscotto")).corpo.cruscotto.genere).toBe("atleta");
    expect((await coach("/admin/atleti")).stato).toBe(200);
    expect((await atleta("/admin/atleti")).stato).toBe(403);

    // Da allenatore i propri dati si scrivono, anche se da atleta si aspetta
    const scrivi = { method: "PATCH", body: JSON.stringify({ telefono: "3331234567" }) };
    expect((await atleta("/iscrizione", scrivi)).stato).toBe(403);
    expect((await coach("/iscrizione", scrivi)).stato).toBe(200);

    // Compare fra gli allenatori, e la sua quota è una sola
    const allenatori = (await admin.chiedi("/admin/allenatori")).corpo.persone;
    const suo = allenatori.find((a) => a.utenteId === id);
    expect(suo).toBeTruthy();
    await mettiInSquadra(admin.chiedi, id);
    expect((await atleta("/iscrizione")).corpo.iscrizione.quotaStagionaleCentesimi).toBe(suo.quotaCentesimi);
    expect((await atleta("/cruscotto")).corpo.cruscotto.appartenenza.stato).toBe("approvata");
  });

  seAccesa("segreteria e allenatore: ogni vista vede i suoi atleti", async () => {
    const { chiedi, id } = await registra();
    const admin = await entra("admin");
    await cambiaRuoli(admin, id, ["segreteria", "coach"]);

    const tutti = (await come(chiedi, "segreteria")("/admin/atleti")).corpo.atleti;
    const suoi = (await come(chiedi, "coach")("/admin/atleti")).corpo.atleti;
    expect(tutti.length).toBeGreaterThan(0);
    expect(suoi).toEqual([]); // nessuna squadra affidata
    expect((await come(chiedi, "coach")("/admin/quote")).stato).toBe(403);
  });

  seAccesa("togliendo un ruolo, la sessione aperta lo perde subito", async () => {
    const { chiedi, id } = await registra();
    const admin = await entra("admin");
    await cambiaRuoli(admin, id, ["admin", "atleta"]);
    expect((await come(chiedi, "admin")("/admin/utenti")).stato).toBe(200);

    await cambiaRuoli(admin, id, ["atleta"]);
    expect((await come(chiedi, "admin")("/admin/utenti")).stato).toBe(403);
  });

  seAccesa("un account ha almeno un ruolo, e nessuno si toglie da solo l'amministrazione", async () => {
    const admin = await entra("admin");
    const { id } = await registra();
    expect((await cambiaRuoli(admin, id, [])).stato).toBe(400);
    expect((await cambiaRuoli(admin, id, ["presidente"])).stato).toBe(400);
    expect((await cambiaRuoli(admin, admin.utente.id, ["coach"])).stato).toBe(400);

    // Aggiungersene uno invece sì
    expect((await cambiaRuoli(admin, admin.utente.id, ["admin", "coach"])).corpo.utente.ruoli).toEqual(["admin", "coach"]);
    expect((await cambiaRuoli(admin, admin.utente.id, ["admin"])).corpo.utente.ruoli).toEqual(["admin"]);
  });
});

describe("ricevute dei pagamenti", () => {
  /** Un atleta in squadra, con la sua quota, e una ricevuta appena mandata. */
  async function conRicevuta(admin) {
    const { chiedi, id } = await registra();
    await mettiInSquadra(admin.chiedi, id);
    const file = await caricaFile(chiedi, "ricevute");
    expect((await chiedi("/iscrizione/ricevute", manda({ mediaId: file.id }))).stato).toBe(201);
    const [ricevuta] = (await chiedi("/iscrizione")).corpo.iscrizione.ricevute;
    return { chiedi, id, file, ricevuta };
  }
  const inCoda = async (daChi, id) => (await daChi.chiedi("/admin/ricevute")).corpo.ricevute.find((r) => r.utenteId === id);
  const oggi = new Date().toLocaleDateString("sv-SE");
  const conferma = (quale) => manda({ azione: "conferma", quale, pagatoIl: oggi, metodo: "satispay" });

  seAccesa("acconto, poi saldo: le cifre le mette il sito, e il conto torna", async () => {
    const segr = await entra("segreteria");
    const { chiedi, id, ricevuta } = await conRicevuta(await entra("admin"));
    expect(ricevuta.stato).toBe("da_controllare");
    expect((await chiedi("/iscrizione")).corpo.iscrizione.versatoCentesimi).toBe(0);

    const vista = await inCoda(segr, id);
    const { dovutoCentesimi } = vista;
    expect(vista.importi).toEqual([
      { quale: "acconto", nome: "Acconto", importoCentesimi: 5000 },
      { quale: "saldo", nome: "Tutta la quota", importoCentesimi: dovutoCentesimi }
    ]);

    expect((await segr.chiedi(`/admin/ricevute/${ricevuta.id}`, conferma("acconto"))).stato).toBe(200);
    // Due volte la stessa non si conferma: scriverebbe due versamenti
    expect((await segr.chiedi(`/admin/ricevute/${ricevuta.id}`, conferma("acconto"))).stato).toBe(409);

    let { iscrizione } = (await chiedi("/iscrizione")).corpo;
    expect(iscrizione).toMatchObject({ versatoCentesimi: 5000, conto: { residuo: dovutoCentesimi - 5000 } });
    expect(iscrizione.pagamenti).toMatchObject([{ importoCentesimi: 5000, metodo: "satispay", pagatoIl: oggi }]);

    // La seconda: l'acconto c'è già, resta solo il saldo
    const altra = await caricaFile(chiedi, "ricevute");
    await chiedi("/iscrizione/ricevute", manda({ mediaId: altra.id }));
    const seconda = await inCoda(segr, id);
    expect(seconda.importi).toEqual([{ quale: "saldo", nome: "Saldo", importoCentesimi: dovutoCentesimi - 5000 }]);
    expect((await segr.chiedi(`/admin/ricevute/${seconda.id}`, conferma("acconto"))).stato).toBe(409);
    expect((await segr.chiedi(`/admin/ricevute/${seconda.id}`, conferma("saldo"))).stato).toBe(200);
    ({ iscrizione } = (await chiedi("/iscrizione")).corpo);
    expect(iscrizione.conto.residuo).toBe(0);

    // Saldata: non se ne caricano altre. Annullando la conferma il versamento sparisce
    const terza = await caricaFile(chiedi, "ricevute");
    expect((await chiedi("/iscrizione/ricevute", manda({ mediaId: terza.id }))).stato).toBe(409);
    expect((await segr.chiedi(`/admin/ricevute/${seconda.id}`, manda({ azione: "riapri" }))).stato).toBe(200);
    ({ iscrizione } = (await chiedi("/iscrizione")).corpo);
    expect(iscrizione.versatoCentesimi).toBe(5000);
    expect(iscrizione.ricevute[0].stato).toBe("da_controllare");
  });

  seAccesa("due conferme insieme scrivono un versamento solo", async () => {
    const segr = await entra("segreteria");
    const { chiedi, ricevuta } = await conRicevuta(await entra("admin"));
    const esiti = await Promise.all([1, 2, 3].map(() => segr.chiedi(`/admin/ricevute/${ricevuta.id}`, conferma("acconto"))));
    expect(esiti.map((e) => e.stato).sort()).toEqual([200, 409, 409]);
    expect((await chiedi("/iscrizione")).corpo.iscrizione.pagamenti).toHaveLength(1);
  });

  seAccesa("respinta con il motivo, e chi l'ha mandata lo legge", async () => {
    const segr = await entra("segreteria");
    const { chiedi, ricevuta } = await conRicevuta(await entra("admin"));
    expect((await segr.chiedi(`/admin/ricevute/${ricevuta.id}`, manda({ azione: "respingi" }))).stato).toBe(400);
    expect((await segr.chiedi(`/admin/ricevute/${ricevuta.id}`, manda({ azione: "respingi", motivo: "Sono 40 euro" }))).stato).toBe(200);
    const { iscrizione } = (await chiedi("/iscrizione")).corpo;
    expect(iscrizione.ricevute[0]).toMatchObject({ stato: "respinta", motivo: "Sono 40 euro" });
    expect(iscrizione.versatoCentesimi).toBe(0);
    const { voci } = (await chiedi("/novita")).corpo;
    expect(voci.some((v) => v.tipo === "ricevuta_respinta")).toBe(true);
  });

  seAccesa("il file lo aprono lui e chi tiene i conti, non l'allenatore", async () => {
    const admin = await entra("admin");
    const { chiedi, file, ricevuta } = await conRicevuta(admin);
    expect(ricevuta.url).toBe(`/api/file/${file.id}`);
    expect((await chiedi(`/file/${file.id}`)).stato).toBe(200);
    expect((await (await entra("segreteria")).chiedi(`/file/${file.id}`)).stato).toBe(200);
    expect((await (await entra("coach")).chiedi(`/file/${file.id}`)).stato).toBe(404);
    expect((await (await entra("coach")).chiedi("/admin/ricevute")).stato).toBe(403);
    expect((await (await registra()).chiedi(`/file/${file.id}`)).stato).toBe(404);
  });

  seAccesa("il file di un altro non si collega, e lo stesso non vale due volte", async () => {
    const admin = await entra("admin");
    const { chiedi, file } = await conRicevuta(admin);
    const altro = await conRicevuta(admin);
    expect((await chiedi("/iscrizione/ricevute", manda({ mediaId: altro.file.id }))).stato).toBe(400);
    expect((await chiedi("/iscrizione/ricevute", manda({ mediaId: file.id }))).stato).toBe(400);
    const certificato = await caricaCertificato(chiedi);
    expect((await chiedi("/iscrizione/ricevute", manda({ mediaId: certificato.id }))).stato).toBe(400);
  });

  seAccesa("tolta finché nessuno l'ha guardata, e il file sparisce", async () => {
    const admin = await entra("admin");
    const { chiedi, file, ricevuta } = await conRicevuta(admin);
    const altro = await conRicevuta(admin);
    expect((await altro.chiedi(`/iscrizione/ricevute?id=${ricevuta.id}`, { method: "DELETE" })).stato).toBe(404);
    expect((await chiedi(`/iscrizione/ricevute?id=${ricevuta.id}`, { method: "DELETE" })).stato).toBe(200);
    expect((await chiedi("/iscrizione")).corpo.iscrizione.ricevute).toEqual([]);
    expect((await chiedi(`/file/${file.id}`)).stato).toBe(404);
  });

  seAccesa("nessuno conferma la propria", async () => {
    const admin = await entra("admin");
    const { chiedi, id, ricevuta } = await conRicevuta(admin);
    await admin.chiedi("/admin/utenti", manda({ id, ruoli: ["segreteria", "atleta"] }, "PATCH"));
    const daSegreteria = (p, o) => chiedi(p, { ...o, headers: { "X-Vista": "segreteria" } });
    expect((await daSegreteria(`/admin/ricevute/${ricevuta.id}`, conferma("acconto"))).stato).toBe(403);
    expect((await admin.chiedi(`/admin/ricevute/${ricevuta.id}`, conferma("acconto"))).stato).toBe(200);
  });
});

describe("soci che non giocano", () => {
  const inAttesa = async (daChi, id) => (await daChi.chiedi("/admin/iscrizioni")).corpo.richieste.find((r) => r.utenteId === id);

  seAccesa("da atleta in attesa a socio: entra, ha la sua quota, esce dalla coda", async () => {
    const segr = await entra("segreteria");
    const { chiedi, id } = await registra("Calcio");
    const richiesta = await inAttesa(segr, id);

    // Un allenatore non lo decide
    expect((await (await entra("coach")).chiedi("/admin/iscrizioni", manda({ id: richiesta.id, socio: true }))).stato).toBe(403);
    expect((await segr.chiedi("/admin/iscrizioni", manda({ id: richiesta.id, socio: true }))).stato).toBe(200);
    expect(await inAttesa(segr, id)).toBeUndefined();

    const { utente } = (await chiedi("/io")).corpo;
    expect(utente).toMatchObject({ ruolo: "socio", ruoli: ["socio"], stato: "attivo" });
    const { iscrizione } = (await chiedi("/iscrizione")).corpo;
    expect(iscrizione).toMatchObject({ tipoQuota: "Socio non atleta", certificatoRichiesto: false });
    expect(iscrizione.manca).not.toContain("la copia del certificato medico");
    expect((await chiedi("/cruscotto")).corpo.cruscotto.genere).toBe("socio");
    expect((await chiedi("/admin/atleti")).stato).toBe(403);

    const { persone } = (await segr.chiedi("/admin/allenatori?chi=soci")).corpo;
    expect(persone.find((p) => p.utenteId === id)).toMatchObject({ quotaCentesimi: iscrizione.quotaStagionaleCentesimi });
    expect((await segr.chiedi(`/admin/atleti/${id}`)).corpo.atleta.certificatoRichiesto).toBe(false);

    // Anche i suoi dati li scrive solo lui
    const admin = await entra("admin");
    expect((await admin.chiedi("/admin/utenti", manda({ id, nome: "Altro" }, "PATCH"))).stato).toBe(403);
  });

  seAccesa("chi gioca già in una squadra non diventa socio per sbaglio", async () => {
    const admin = await entra("admin");
    const { id } = await registra("Pallavolo");
    await mettiInSquadra(admin.chiedi, id);
    // Chi gioca resta atleta anche se gli si spunta "Socio": la sua quota comprende tutto
    const { utente } = (await admin.chiedi("/admin/utenti", manda({ id, ruoli: ["atleta", "socio"] }, "PATCH"))).corpo;
    expect(utente.ruoli).toEqual(["atleta"]);
  });
});

describe("account creati dalla segreteria", () => {
  const nuovo = (extra) => manda({
    email: `creato.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@prova.psd`,
    password: PASSWORD_PROVA, nome: "Creato", cognome: "Segreteria", ...extra
  });

  seAccesa("atleti, allenatori e soci sì; amministratori, segreteria e redattori no", async () => {
    const { chiedi } = await entra("segreteria");
    for (const ruolo of ["atleta", "coach", "socio"]) expect((await chiedi("/admin/utenti", nuovo({ ruoli: [ruolo] }))).stato, ruolo).toBe(201);
    for (const ruolo of ["admin", "segreteria", "editor"]) expect((await chiedi("/admin/utenti", nuovo({ ruoli: [ruolo, "atleta"] }))).stato, ruolo).toBe(403);
    // Quelli che ci sono già non li vede e non li tocca
    expect((await chiedi("/admin/utenti")).stato).toBe(403);
    expect((await chiedi("/admin/utenti", manda({ id: 1, ruoli: ["atleta"] }, "PATCH"))).stato).toBe(403);
    expect((await (await entra("coach")).chiedi("/admin/utenti", nuovo({ ruoli: ["atleta"] }))).stato).toBe(403);
  });

  seAccesa("con lo sport compare fra le richieste, e al primo accesso cambia la password", async () => {
    const { chiedi } = await entra("segreteria");
    const { utente } = (await chiedi("/admin/utenti", nuovo({ ruoli: ["atleta"], sport: "Basket" }))).corpo;
    const richiesta = (await chiedi("/admin/iscrizioni")).corpo.richieste.find((r) => r.utenteId === utente.id);
    expect(richiesta).toMatchObject({ sport: "Basket", statoUtente: "in_attesa" });

    const suo = sessione();
    const entrato = await suo("/accesso", manda({ email: utente.email, password: PASSWORD_PROVA }));
    expect(entrato.corpo.utente.deveCambiarePassword).toBe(true);
    expect(entrato.corpo.utente.consensiDaDare).toContain("informativa");
  });
});

describe("consensi", () => {
  seAccesa("finché non si risponde mancano, e senza l'informativa non si va avanti", async () => {
    const { chiedi } = await registra();
    const daDare = async () => (await chiedi("/io")).corpo.utente.consensiDaDare;
    expect(await daDare()).toEqual(["informativa", "salute", "foto_sito", "foto_social", "comunicazioni"]);
    expect((await rispondi(chiedi, { informativa: false })).stato).toBe(400);
    expect((await rispondi(chiedi, { foto_sito: false })).stato).toBe(200);
    expect(await daDare()).toEqual([]);

    // Un "no" è una risposta: non si richiede, e si può cambiare
    const { voci } = (await chiedi("/consensi")).corpo;
    expect(voci.find((v) => v.tipo === "foto_sito").accettato).toBe(false);
    expect((await chiedi("/consensi", manda({ risposte: { foto_sito: true } }))).corpo.voci.find((v) => v.tipo === "foto_sito").accettato).toBe(true);
  });

  seAccesa("a chi sta solo in segreteria si chiede solo di leggere", async () => {
    const { voci } = (await (await entra("segreteria")).chiedi("/consensi")).corpo;
    expect(voci.map((v) => v.tipo)).toEqual(["informativa"]);
  });

  seAccesa("chi ha risposto da sé e poi risulta minorenne deve far rispondere un genitore", async () => {
    const admin = await entra("admin");
    const { chiedi, id } = await registra();
    await mettiInSquadra(admin.chiedi, id);
    await rispondi(chiedi);
    const nato = `${new Date().getFullYear() - 12}-03-10`;
    expect((await chiedi("/iscrizione", manda({ dataNascita: nato }, "PATCH"))).stato).toBe(200);
    expect((await chiedi("/io")).corpo.utente.consensiDaDare).toHaveLength(5);

    expect((await rispondi(chiedi)).stato).toBe(400);
    expect((await rispondi(chiedi, {}, { nome: "Anna Prova", parentela: "Madre" })).stato).toBe(200);
    expect((await chiedi("/io")).corpo.utente.consensiDaDare).toEqual([]);
  });

  seAccesa("senza il consenso il certificato non si carica, e ritirandolo sparisce", async () => {
    const admin = await entra("admin");
    const { chiedi, id } = await registra();
    await mettiInSquadra(admin.chiedi, id);
    await rispondi(chiedi, { salute: false });
    const file = await caricaCertificato(chiedi);
    expect((await chiedi("/iscrizione", manda({ certificatoMediaId: file.id }, "PATCH"))).stato).toBe(409);

    await chiedi("/consensi", manda({ risposte: { salute: true } }));
    expect((await chiedi("/iscrizione", manda({ certificatoMediaId: file.id, certificatoScadenza: "2030-01-01" }, "PATCH"))).stato).toBe(200);
    await chiedi("/consensi", manda({ risposte: { salute: false } }));
    expect((await chiedi("/iscrizione")).corpo.iscrizione).toMatchObject({ certificatoMediaId: null, certificatoScadenza: null });
    expect((await chiedi(`/file/${file.id}`)).stato).toBe(404);
  });

  seAccesa("chi lo allena sa se può pubblicarne le foto, e nessun altro risponde per lui", async () => {
    const admin = await entra("admin");
    const { chiedi, id } = await registra();
    await mettiInSquadra(admin.chiedi, id);
    const privacy = async () => (await admin.chiedi(`/admin/atleti/${id}`)).corpo.atleta.privacy;
    expect(await privacy()).toEqual({ fotoSito: null, fotoSocial: null, salute: null });
    await rispondi(chiedi, { foto_social: false });
    expect(await privacy()).toEqual({ fotoSito: true, fotoSocial: false, salute: true });
  });
});

describe("le pagine aperte si accorgono dei cambiamenti", () => {
  const segno = async (chiedi) => (await chiedi("/novita")).corpo.segno;

  seAccesa("una modifica qualunque cambia il segno dello staff", async () => {
    const admin = await entra("admin");
    const segr = await entra("segreteria");
    const prima = await segno(segr.chiedi);
    expect(await segno(segr.chiedi)).toBe(prima);
    const { corpo } = await admin.chiedi("/admin/squadre", manda({ nome: `Segno ${Date.now()}`, sport: "Basket", colore: "#123456" }));
    const dopo = await segno(segr.chiedi);
    expect(dopo).not.toBe(prima);
    await admin.chiedi(`/admin/squadre/${corpo.squadra.id}`, { method: "DELETE" });
  });

  seAccesa("a un atleta solo quello che lo riguarda, e mai quello degli altri", async () => {
    const admin = await entra("admin");
    const a = await registra();
    const b = await registra();
    const prima = await segno(a.chiedi);
    await rispondi(b.chiedi);
    expect(await segno(a.chiedi)).toBe(prima);
    await mettiInSquadra(admin.chiedi, a.id);
    await admin.chiedi("/admin/utenti", manda({ id: a.id, ruoli: ["atleta", "coach"] }, "PATCH"));
    expect((await a.chiedi("/novita", { headers: { "X-Vista": "atleta" } })).corpo).toMatchObject({ ruoli: ["coach", "atleta"] });
  });
});
