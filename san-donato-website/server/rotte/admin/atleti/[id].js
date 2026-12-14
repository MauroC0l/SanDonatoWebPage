/**
 * /api/admin/atleti/:id — la scheda di un atleta.
 *
 *   GET    anagrafica, certificato, quota e versamenti
 *   PATCH  la quota della stagione (quote.gestisci)
 *
 * LA REGOLA: chi vede i dati di una persona non li modifica. Anagrafica,
 * recapiti, tutore e note sono dell'atleta, e li scrive lui dalla propria
 * area (/api/iscrizione). Nemmeno un amministratore li tocca da qui: il 28
 * settembre 2026 la società l'ha aperto per un giorno e poi l'ha ribadito.
 * All'amministratore resta la password provvisoria, da Utenti.
 *
 * Lo schema elenca il solo campo ammesso invece di escludere quelli vietati:
 * un campo aggiunto domani alla tabella non diventa scrivibile per sbaglio.
 *
 * L'identificativo è quello dell'UTENTE, non della riga della scheda: la
 * scheda potrebbe non esistere ancora, e allora il primo salvataggio la crea.
 */

import { z } from "zod";
import { trovaAtleta } from "../../../atleti.js";
import { puo, squadreConAtletiVisibili } from "../../../autorizzazioni.js";
import { richiedeCapacita } from "../../../autenticazione.js";
import { annota } from "../../../registro.js";
import { json, errore, conGestioneErrori, ErroreHttp } from "../../../risposte.js";
import { leggiCorpo, parametri } from "../../../richiesta.js";
import { valida } from "../../../validazione.js";
import { trovaTipoQuota } from "../../../quote.js";
import { salvaQuotaStagione, stagioneRichiesta } from "../../../stagioni.js";

/**
 * Quello che può scrivere chi tiene i conti: la quota, e basta.
 *
 * La quota si assegna SCEGLIENDO UNA TARIFFA, non battendo un importo:
 * le tariffe le decide l'amministratore una volta per tutte, e chi
 * assegna sceglie fra quelle. Sessanta importi scritti a mano ogni anno
 * vogliono dire qualche 200 al posto di 250 e gli sconti applicati a
 * memoria, senza poter più rispondere a "quanti hanno lo sconto fratello".
 *
 * null toglie la quota: è una richiesta legittima — un tesserato che passa
 * a dirigente non paga più.
 */
const schemaQuota = z.object({
  tipoQuotaId: z.coerce.number().int().positive().nullable().optional()
});

function idRichiesto(req) {
  const id = Number(parametri(req).id);
  if (!Number.isInteger(id) || id <= 0) throw new ErroreHttp(400, "Identificativo non valido.");
  return id;
}

async function leggi(req, res) {
  const ammesse = await squadreConAtletiVisibili(req.utente);
  const atleta = await trovaAtleta(idRichiesto(req), {
    squadreAmmesse: ammesse,
    // Vedi la nota in server/atleti.js: al coach i conti non arrivano proprio
    conQuote: puo(req.utente, "quote.gestisci"),
    // Il selettore della stagione: le passate si guardano, non si modificano
    stagione: await stagioneRichiesta(parametri(req).stagione)
  });

  // 404 e non 403 quando l'atleta esiste ma è di un'altra squadra: dire
  // "non puoi vedere questo" confermerebbe comunque che esiste.
  if (!atleta) return errore(res, 404, "Atleta non trovato.");

  res.setHeader("Cache-Control", "no-store");
  return json(res, { atleta });
}

async function modifica(req, res) {
  if (!puo(req.utente, "quote.gestisci")) {
    throw new ErroreHttp(403, "Da qui non si modifica nulla: i dati li scrive l'atleta.");
  }

  const id = idRichiesto(req);

  // Esiste davvero, ed è qualcuno che questa persona può vedere?
  const ammesse = await squadreConAtletiVisibili(req.utente);
  const esistente = await trovaAtleta(id, { squadreAmmesse: ammesse });
  if (!esistente) return errore(res, 404, "Atleta non trovato.");

  // Gli altri campi non danno errore: lo schema li scarta, e si dice sotto
  const { tipoQuotaId } = valida(schemaQuota, await leggiCorpo(req));
  if (tipoQuotaId === undefined) {
    throw new ErroreHttp(400, "Da qui si cambia solo la quota. Il resto, certificato compreso, lo scrive l'atleta dalla sua area.");
  }

  /*
   * Dalla tariffa scelta all'importo scritto sulla scheda.
   *
   * L'importo si copia e non si ricava al volo: una tariffa ritoccata a
   * stagione in corso non deve cambiare gli accordi già presi con le
   * famiglie. Questa riga è il momento in cui la cifra viene fissata.
   */
  let quotaCentesimi = null;
  if (tipoQuotaId !== null) {
    const tariffa = await trovaTipoQuota(tipoQuotaId);
    if (!tariffa) throw new ErroreHttp(400, "La tariffa scelta non esiste.");
    if (!tariffa.attiva) throw new ErroreHttp(400, `La tariffa "${tariffa.nome}" è spenta.`);
    quotaCentesimi = tariffa.importoCentesimi;
  }

  await salvaQuotaStagione(id, { quotaCentesimi, tipoQuotaId }, req.utente.id);

  await annota(req.utente, {
    azione: "atleti.quota",
    tipo: "atleta",
    id,
    descrizione: `Ha impostato la quota di ${esistente.nomeCompleto}`
  });

  const aggiornato = await trovaAtleta(id, {
    squadreAmmesse: ammesse,
    conQuote: true
  });
  return json(res, { atleta: aggiornato });
}

export default conGestioneErrori(
  richiedeCapacita("atleti.leggi", async (req, res) => {
    if (req.method === "GET") return leggi(req, res);
    if (req.method === "PATCH" || req.method === "PUT") return modifica(req, res);

    res.setHeader("Allow", "GET, PATCH, PUT");
    return errore(res, 405, `Metodo ${req.method} non consentito.`);
  })
);
