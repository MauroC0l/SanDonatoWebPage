/**
 * /api/recupero-password — per chi non riesce più a entrare.
 *
 *   POST  { email }             manda il link, se l'indirizzo è registrato
 *   PUT   { gettone, nuova }    cambia la password con il link ricevuto
 *
 * Vedi server/recupero-password.js per le regole.
 */

import { json, errore, conGestioneErrori } from "../risposte.js";
import { leggiCorpo, indirizzoChiamante } from "../richiesta.js";
import { schemaRecupero, schemaNuovaPassword, valida } from "../validazione.js";
import { verificaFreno, registraFallimento } from "../freno.js";
import { controllaPossibile } from "../email.js";
import { mandaLink, usaGettone } from "../recupero-password.js";

/* Spedire un'email richiede qualche centinaio di millisecondi; non trovare
   nessuno, pochi. Senza una durata minima uguale per tutti, il tempo di
   risposta direbbe quello che il testo tace. */
const DURATA_MINIMA_MS = 1500;

export default conGestioneErrori(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const chiave = [`recupero:${indirizzoChiamante(req)}`];

  if (req.method === "POST") {
    const { email } = valida(schemaRecupero, await leggiCorpo(req));
    await verificaFreno(chiave);
    await controllaPossibile();
    // Ogni richiesta conta, anche quelle buone: è un modulo, non un accesso
    await registraFallimento(chiave);

    await Promise.all([
      mandaLink(email),
      new Promise((fatto) => setTimeout(fatto, DURATA_MINIMA_MS))
    ]);
    return json(res, { ricevuta: true });
  }

  if (req.method === "PUT") {
    const { gettone, nuova } = valida(schemaNuovaPassword, await leggiCorpo(req));
    await verificaFreno(chiave);
    try {
      await usaGettone(gettone, nuova);
    } catch (e) {
      if (e.stato === 400) await registraFallimento(chiave);
      throw e;
    }
    return json(res, { cambiata: true });
  }

  res.setHeader("Allow", "POST, PUT");
  return errore(res, 405, `Metodo ${req.method} non consentito.`);
});
