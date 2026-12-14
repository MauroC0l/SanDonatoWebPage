/**
 * GET /api/admin/ricevute?stato=da_controllare|confermata|respinta
 *
 * Le ricevute mandate da chi ha pagato, e quante ce ne sono per stato.
 */

import { richiedeCapacita } from "../../../autenticazione.js";
import { contaRicevute, elencaRicevute } from "../../../ricevute.js";
import { json, conGestioneErrori, soloMetodi } from "../../../risposte.js";
import { parametri } from "../../../richiesta.js";

const STATI = ["da_controllare", "confermata", "respinta"];

export default conGestioneErrori(
  richiedeCapacita("quote.gestisci", async (req, res) => {
    if (!soloMetodi(req, res, ["GET"])) return;
    const chiesto = parametri(req).stato;
    const stato = STATI.includes(chiesto) ? chiesto : "da_controllare";
    const [ricevute, conti] = await Promise.all([elencaRicevute({ stato }), contaRicevute()]);
    res.setHeader("Cache-Control", "no-store");
    return json(res, { ricevute, conti });
  })
);
