/**
 * I consensi: cosa chiedere a chi, e cosa ha risposto.
 *
 * I testi stanno in src/data/consensi.js, con una VERSIONE: finché la
 * società non manda quelli definitivi sono una bozza. Cambiando la versione il
 * sito li richiede a tutti, perché chi ha accettato il testo di prima non ha
 * accettato quello nuovo.
 *
 * Le regole:
 *   - le spunte sono separate e nessuna è già messa;
 *   - solo la presa visione dell'informativa è obbligatoria per entrare. Non è
 *     un consenso: dice che la si è letta;
 *   - ogni risposta è una riga nuova in "consensi", compreso un "no" e
 *     compreso un ritiro. Vale l'ultima;
 *   - per un minorenne risponde un genitore, e si scrive chi. Se più tardi la
 *     data di nascita dice che quella persona è minorenne e aveva risposto da
 *     sé, si richiede.
 */

import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { CONSENSI as testi } from "../src/data/consensi.js";
import { getDb } from "../db/client.js";
import { consensi, schedeAtleta } from "../db/schema.js";
import { minorenne } from "./eta.js";
import { haRuolo } from "./ruoli.js";
import { RUOLI_ISCRITTI } from "./autorizzazioni.js";
import { ErroreHttp } from "./risposte.js";
import { valida } from "./validazione.js";

export const VERSIONE_CONSENSI = testi.versione;

/** Cosa va chiesto a questa persona: chi sta solo in segreteria non gioca. */
export function vociPer(utente) {
  return testi.voci.filter((v) => (
    v.per === "tutti"
    || (v.per === "atleta" && haRuolo(utente, "atleta"))
    || (v.per === "iscritto" && RUOLI_ISCRITTI.some((r) => haRuolo(utente, r)))
  ));
}

/**
 * Cosa manca, date le ultime risposte. Senza database, per provarla da sola.
 *
 * @param ultime  { tipo: { versione, accettato, genitoreNome } }
 * @param minore  vero se la data di nascita dice che è minorenne
 * @returns i tipi da chiedere
 */
export function daChiedere(voci, ultime, minore) {
  return voci
    .filter(({ tipo, obbligatorio }) => {
      const r = ultime[tipo];
      if (!r || r.versione !== VERSIONE_CONSENSI) return true;
      if (obbligatorio && !r.accettato) return true;
      return minore && !r.genitoreNome;
    })
    .map((v) => v.tipo);
}

/** L'ultima risposta di ogni tipo. */
async function ultimeRisposte(utenteId) {
  const righe = await getDb()
    .selectDistinctOn([consensi.tipo], {
      tipo: consensi.tipo,
      versione: consensi.versione,
      accettato: consensi.accettato,
      genitoreNome: consensi.genitoreNome,
      genitoreParentela: consensi.genitoreParentela,
      quando: consensi.quando
    })
    .from(consensi)
    .where(eq(consensi.utenteId, Number(utenteId)))
    .orderBy(consensi.tipo, desc(consensi.id));
  return Object.fromEntries(righe.map((r) => [r.tipo, r]));
}

async function eMinorenne(utenteId) {
  const [scheda] = await getDb()
    .select({ dataNascita: schedeAtleta.dataNascita })
    .from(schedeAtleta)
    .where(eq(schedeAtleta.utenteId, Number(utenteId)))
    .limit(1);
  return scheda?.dataNascita ? minorenne(scheda.dataNascita) : null;
}

/** I tipi a cui questa persona deve ancora rispondere: la pagina la ferma lì. */
export async function consensiDaDare(utente) {
  const [ultime, minore] = await Promise.all([ultimeRisposte(utente.id), eMinorenne(utente.id)]);
  return daChiedere(vociPer(utente), ultime, minore);
}

/** Le proprie risposte, per la pagina dei consensi e per il profilo. */
export async function leggiConsensi(utente) {
  const [ultime, minore] = await Promise.all([ultimeRisposte(utente.id), eMinorenne(utente.id)]);
  const voci = vociPer(utente);
  return {
    versione: VERSIONE_CONSENSI,
    daDare: daChiedere(voci, ultime, minore),
    // null: la data di nascita non c'è ancora, e lo dice chi compila
    minorenne: minore,
    voci: voci.map(({ tipo }) => {
      const r = ultime[tipo];
      return {
        tipo,
        accettato: r?.versione === VERSIONE_CONSENSI ? r.accettato : null,
        quando: r?.quando ?? null,
        genitore: r?.genitoreNome ? { nome: r.genitoreNome, parentela: r.genitoreParentela } : null
      };
    })
  };
}

const schemaRisposte = z.object({
  risposte: z.record(z.string(), z.boolean()),
  genitore: z.object({
    nome: z.string().trim().min(3, "Scrivi nome e cognome del genitore.").max(120),
    parentela: z.string().trim().min(2, "Scrivi chi sei per l'atleta: madre, padre, tutore.").max(40)
  }).nullable().optional()
});

/**
 * Scrive le risposte date. Accetta solo i tipi che riguardano la persona.
 *
 * @returns i tipi cambiati rispetto a prima, con la risposta nuova
 */
export async function registraConsensi(utente, corpo) {
  const { risposte, genitore } = valida(schemaRisposte, corpo);
  const voci = vociPer(utente).filter((v) => risposte[v.tipo] !== undefined);
  if (!voci.length) throw new ErroreHttp(400, "Non c'è nessuna risposta da salvare.");

  const negata = voci.find((v) => v.obbligatorio && !risposte[v.tipo]);
  if (negata) throw new ErroreHttp(400, `Senza "${negata.titolo}" non si può andare avanti.`);

  if (await eMinorenne(utente.id) && !genitore) {
    throw new ErroreHttp(400, "Per un minorenne risponde un genitore: scrivi chi sei.");
  }

  const prima = await ultimeRisposte(utente.id);
  await getDb().insert(consensi).values(voci.map((v) => ({
    utenteId: utente.id,
    tipo: v.tipo,
    versione: VERSIONE_CONSENSI,
    accettato: risposte[v.tipo],
    genitoreNome: genitore?.nome ?? null,
    genitoreParentela: genitore?.parentela ?? null
  })));

  return voci
    .filter((v) => prima[v.tipo]?.accettato !== risposte[v.tipo])
    .map((v) => ({ tipo: v.tipo, titolo: v.titolo, accettato: risposte[v.tipo], prima: prima[v.tipo]?.accettato ?? null }));
}

/** Ha accettato, con il testo di adesso? */
export async function haAccettato(utenteId, tipo) {
  const r = (await ultimeRisposte(utenteId))[tipo];
  return Boolean(r?.accettato && r.versione === VERSIONE_CONSENSI);
}

/** Quello che serve a chi apre la scheda: si possono pubblicare le sue foto? */
export async function consensiInBreve(utenteId) {
  const ultime = await ultimeRisposte(utenteId);
  const risposta = (tipo) => (ultime[tipo]?.versione === VERSIONE_CONSENSI ? ultime[tipo].accettato : null);
  return { fotoSito: risposta("foto_sito"), fotoSocial: risposta("foto_social"), salute: risposta("salute") };
}
