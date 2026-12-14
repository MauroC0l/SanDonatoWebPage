/**
 * /api/iscrizione/ricevute — le ricevute dei propri pagamenti.
 *
 *   POST    mette in coda quella appena caricata   { mediaId }
 *   DELETE  ne toglie una non ancora controllata   ?id=
 *
 * Il file si carica prima, come il certificato (/api/admin/media, cartella
 * "ricevute"), e qui si dice solo quale è. Nessun importo: vedi
 * server/ricevute.js.
 */

import { richiedeCapacita } from "../../autenticazione.js";
import { annota } from "../../registro.js";
import { caricaRicevuta, togliRicevuta } from "../../ricevute.js";
import { eliminaFile } from "../../archivio.js";
import { json, errore, conGestioneErrori } from "../../risposte.js";
import { leggiCorpo, parametri } from "../../richiesta.js";

export default conGestioneErrori(
  richiedeCapacita("iscrizione.propria", async (req, res) => {
    if (req.method === "POST") {
      const { mediaId } = await leggiCorpo(req);
      const nuova = await caricaRicevuta(req.utente, mediaId);
      await annota(req.utente, {
        azione: "ricevute.carica", tipo: "atleta", id: req.utente.id,
        descrizione: "Ha caricato la ricevuta di un pagamento"
      });
      return json(res, { ricevuta: nuova }, 201);
    }

    if (req.method === "DELETE") {
      await togliRicevuta(req.utente, parametri(req).id, { eliminaFile });
      await annota(req.utente, {
        azione: "ricevute.toglie", tipo: "atleta", id: req.utente.id,
        descrizione: "Ha tolto una ricevuta non ancora controllata"
      });
      return json(res, { tolta: true });
    }

    res.setHeader("Allow", "POST, DELETE");
    return errore(res, 405, `Metodo ${req.method} non consentito.`);
  })
);
