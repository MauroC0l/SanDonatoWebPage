/**
 * GET /api/novita — cosa è arrivato, per chi ha la pagina aperta.
 *
 * Ognuno riceve solo quello che può già vedere: come il cruscotto, la
 * risposta si compone sulle capacità di chi chiede. Serve solo una sessione.
 */

import { componiNovita } from "../novita.js";
import { richiedeAccesso } from "../autenticazione.js";
import { json, conGestioneErrori, soloMetodi } from "../risposte.js";

export default conGestioneErrori(
  richiedeAccesso(async (req, res) => {
    if (!soloMetodi(req, res, ["GET"])) return;
    res.setHeader("Cache-Control", "no-store");
    return json(res, await componiNovita(req.utente));
  })
);
