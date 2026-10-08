/**
 * GET /api/avviso — il pop up da aprire entrando nella home, o null.
 *
 * Pubblica. Pochi secondi in cache: un avviso tolto dal pannello deve
 * smettere di aprirsi quasi subito.
 */

import { avvisoInVetrina } from "../avvisi.js";
import { json, conGestioneErrori, soloMetodi } from "../risposte.js";

export default conGestioneErrori(async (req, res) => {
  if (!soloMetodi(req, res, ["GET"])) return;
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=30, stale-while-revalidate=60");
  let avviso = null;
  try {
    avviso = await avvisoInVetrina();
  } catch (e) {
    // Senza la tabella (migrazione 0032 non ancora applicata) la home va avanti senza pop up
    if ((e.code ?? e.cause?.code) !== "42P01") throw e;
  }
  return json(res, { avviso });
});
