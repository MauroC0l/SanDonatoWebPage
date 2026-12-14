/**
 * /api/consensi — i propri consensi.
 *
 *   GET   cosa ho risposto, e cosa manca
 *   POST  le risposte   { risposte: { tipo: true|false }, genitore?: { nome, parentela } }
 *
 * Solo i propri: nessuno li dà o li ritira al posto di un altro, nemmeno
 * l'amministratore.
 *
 * Ritirare quello sul certificato medico lo fa sparire davvero: file e dati.
 * Tenerlo dopo un "no" sarebbe proprio quello che il consenso deve impedire.
 */

import { eq } from "drizzle-orm";
import { getDb } from "../../db/client.js";
import { schedeAtleta } from "../../db/schema.js";
import { richiedeAccesso } from "../autenticazione.js";
import { annota } from "../registro.js";
import { leggiConsensi, registraConsensi } from "../consensi.js";
import { salvaScheda } from "../atleti.js";
import { buttaFile } from "../ricevute.js";
import { eliminaFile } from "../archivio.js";
import { json, errore, conGestioneErrori } from "../risposte.js";
import { leggiCorpo } from "../richiesta.js";

async function togliCertificato(utenteId) {
  const [scheda] = await getDb()
    .select({ mediaId: schedeAtleta.certificatoMediaId })
    .from(schedeAtleta)
    .where(eq(schedeAtleta.utenteId, utenteId))
    .limit(1);
  if (!scheda) return;
  await salvaScheda(utenteId, { tipoCertificato: null, certificatoScadenza: null, certificatoMediaId: null }, utenteId);
  await buttaFile(scheda.mediaId, eliminaFile);
}

export default conGestioneErrori(
  richiedeAccesso(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "GET") return json(res, await leggiConsensi(req.utente));

    if (req.method === "POST") {
      const cambiati = await registraConsensi(req.utente, await leggiCorpo(req));
      if (cambiati.some((c) => c.tipo === "salute" && !c.accettato && c.prima)) await togliCertificato(req.utente.id);

      if (cambiati.length) {
        await annota(req.utente, {
          azione: "consensi.risponde", tipo: "atleta", id: req.utente.id,
          descrizione: `Privacy: ${cambiati.map((c) => `${c.titolo.toLowerCase()}, ${c.accettato ? "sì" : "no"}`).join("; ")}`
        });
      }
      return json(res, await leggiConsensi(req.utente));
    }

    res.setHeader("Allow", "GET, POST");
    return errore(res, 405, `Metodo ${req.method} non consentito.`);
  })
);
