/**
 * /api/admin/allenatori — gli allenatori, oppure i soci, e la loro quota.
 *
 *   GET            tutti gli allenatori, e solo loro: squadre allenate, quota
 *                  della stagione in corso, versato
 *   GET ?chi=soci  lo stesso per chi è iscritto e non gioca
 *
 * Serve "quote.gestisci": è l'elenco di chi tiene la cassa, non una
 * rubrica. Chi allena si trova già nelle sue squadre.
 *
 * APRIRE L'ELENCO ASSEGNA LA QUOTA A CHI NON CE L'HA: è fissa, e così vale
 * anche per chi nel sito non è mai entrato. Solo a chi non ha nessuna quota per
 * la stagione in corso: una già scritta — anche zero, una persona esentata —
 * non si tocca.
 */

import { assicuraQuotaFissa } from "../../quote.js";
import { elencaConQuotaFissa } from "../../allenatori.js";
import { stagioneRichiesta, elencaStagioni } from "../../stagioni.js";
import { parametri } from "../../richiesta.js";
import { richiedeCapacita } from "../../autenticazione.js";
import { json, conGestioneErrori, soloMetodi } from "../../risposte.js";

export default conGestioneErrori(
  richiedeCapacita("quote.gestisci", async (req, res) => {
    if (!soloMetodi(req, res, ["GET"])) return;

    const ruolo = parametri(req).chi === "soci" ? "socio" : "coach";
    const stagione = await stagioneRichiesta(parametri(req).stagione);
    const descritta = (await elencaStagioni()).find((s) => s.id === stagione.id);

    let persone = await elencaConQuotaFissa(ruolo, stagione);

    // Solo nella stagione in corso: il passato non si riscrive
    const senzaQuota = descritta.inCorso ? persone.filter((p) => p.quotaCentesimi == null) : [];
    if (senzaQuota.length) {
      for (const p of senzaQuota) await assicuraQuotaFissa({ id: p.utenteId, ruoli: [ruolo] });
      persone = await elencaConQuotaFissa(ruolo, stagione);
    }

    res.setHeader("Cache-Control", "no-store");
    return json(res, { stagione: descritta, persone });
  })
);
