/**
 * /api/admin/copie — le copie di sicurezza del database.
 *
 *   GET   quando è stata fatta l'ultima, e se manca qualcosa per farle
 *   POST  ne fa una adesso
 *
 * Da qui non si scaricano: dentro c'è tutto, e un file del genere su un
 * portatile è un rischio più grande di quello che risolve. Stanno cifrate
 * nell'archivio riservato.
 */

import { richiedeCapacita } from "../../autenticazione.js";
import { annota } from "../../registro.js";
import { faiCopia, statoCopie } from "../../copie.js";
import { json, conGestioneErrori, soloMetodi } from "../../risposte.js";

export default conGestioneErrori(
  richiedeCapacita("spese.gestisci", async (req, res) => {
    if (!soloMetodi(req, res, ["GET", "POST"])) return;
    if (req.method === "POST") {
      await faiCopia();
      await annota(req.utente, { azione: "copie.fai", descrizione: "Ha fatto una copia di sicurezza del database" });
    }
    res.setHeader("Cache-Control", "no-store");
    return json(res, await statoCopie());
  })
);
