/**
 * /api/admin/avvisi/:id — un pop up.
 *
 *   GET                  l'avviso
 *   PATCH                lo corregge; su uno nel cestino lo rimette con date
 *                        nuove (solo chi vede il cestino)
 *   DELETE               lo toglie: va nel cestino degli avvisi
 *   DELETE ?perSempre=1  lo cancella dal cestino (solo chi vede il cestino)
 */

import {
  trovaAvviso, modificaAvviso, cestinaAvviso, eliminaAvviso, schemaAvviso
} from "../../../avvisi.js";
import { puo } from "../../../autorizzazioni.js";
import { richiedeCapacita } from "../../../autenticazione.js";
import { annota } from "../../../registro.js";
import { json, errore, conGestioneErrori, ErroreHttp } from "../../../risposte.js";
import { leggiCorpo, parametri } from "../../../richiesta.js";
import { valida } from "../../../validazione.js";

export default conGestioneErrori(
  richiedeCapacita("avvisi.gestisci", async (req, res) => {
    const { id: grezzo, perSempre } = parametri(req);
    const id = Number(grezzo);
    if (!Number.isInteger(id) || id <= 0) throw new ErroreHttp(400, "Identificativo non valido.");
    const vedeCestino = puo(req.utente, "avvisi.cestino");

    if (req.method === "GET") {
      const avviso = await trovaAvviso(id);
      // Per chi non vede il cestino, un avviso finito non esiste più
      if (avviso.stato === "cestino" && !vedeCestino) throw new ErroreHttp(404, "Avviso non trovato.");
      res.setHeader("Cache-Control", "no-store");
      return json(res, { avviso });
    }

    if (req.method === "PATCH" || req.method === "PUT") {
      const dati = valida(schemaAvviso, await leggiCorpo(req));
      const { avviso, ripristinato } = await modificaAvviso(id, dati, req.utente, {
        puoPubblicare: puo(req.utente, "notizie.pubblica"),
        puoRipristinare: vedeCestino
      });
      await annota(req.utente, {
        azione: ripristinato ? "avvisi.ripristina" : "avvisi.modifica",
        tipo: "avviso",
        id,
        descrizione: `${ripristinato ? "Ha rimesso" : "Ha modificato"} il pop up "${avviso.titolo}" (dal ${avviso.inizio} al ${avviso.fine})`
      });
      return json(res, { avviso });
    }

    if (req.method === "DELETE") {
      if (perSempre) {
        if (!vedeCestino) throw new ErroreHttp(403, "Non hai i permessi per questa operazione.");
        const tolto = await eliminaAvviso(id);
        await annota(req.utente, {
          azione: "avvisi.elimina",
          tipo: "avviso",
          id,
          descrizione: `Ha cancellato per sempre il pop up "${tolto.titolo}"`
        });
        return json(res, { eliminato: tolto });
      }
      const tolto = await cestinaAvviso(id);
      await annota(req.utente, {
        azione: "avvisi.cestina",
        tipo: "avviso",
        id,
        descrizione: `Ha tolto il pop up "${tolto.titolo}"`
      });
      return json(res, { avviso: tolto });
    }

    res.setHeader("Allow", "GET, PATCH, PUT, DELETE");
    return errore(res, 405, `Metodo ${req.method} non consentito.`);
  })
);
