/**
 * POST /api/admin/ricevute/:id — la decisione su una ricevuta.
 *
 *   { azione: "conferma", quale: "acconto" | "saldo", pagatoIl, metodo }
 *   { azione: "respingi", motivo }
 *   { azione: "riapri" }   annulla una conferma sbagliata
 *
 * L'importo non si manda: lo calcola il sito dalla quota assegnata. Vedi
 * server/ricevute.js.
 */

import { z } from "zod";
import { richiedeCapacita } from "../../../autenticazione.js";
import { annota } from "../../../registro.js";
import { confermaRicevuta, respingiRicevuta, riapriRicevuta } from "../../../ricevute.js";
import { oggiRoma } from "../../../stagioni.js";
import { json, conGestioneErrori, soloMetodi } from "../../../risposte.js";
import { leggiCorpo, parametri } from "../../../richiesta.js";
import { valida } from "../../../validazione.js";

const schema = z.discriminatedUnion("azione", [
  z.object({
    azione: z.literal("conferma"),
    quale: z.enum(["acconto", "saldo"]),
    pagatoIl: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La data va scritta come 2026-05-14.")
      .refine((d) => d <= oggiRoma(), "La data del pagamento non può essere nel futuro.")
      .refine((d) => d >= "2020-01-01", "La data del pagamento è troppo vecchia."),
    metodo: z.enum(["bonifico", "satispay", "pos", "contanti", "altro"])
  }),
  z.object({
    azione: z.literal("respingi"),
    motivo: z.string().trim().min(3, "Per respingere una ricevuta bisogna dire perché.").max(500)
  }),
  z.object({ azione: z.literal("riapri") })
]);

const inEuro = (centesimi) => `${(centesimi / 100).toFixed(2).replace(".", ",")} €`;

export default conGestioneErrori(
  richiedeCapacita("quote.gestisci", async (req, res) => {
    if (!soloMetodi(req, res, ["POST"])) return;

    const { id } = parametri(req);
    const dati = valida(schema, await leggiCorpo(req));

    if (dati.azione === "conferma") {
      const r = await confermaRicevuta(id, dati, req.utente);
      await annota(req.utente, {
        azione: "ricevute.conferma", tipo: "atleta", id: r.utenteId,
        descrizione: `Ha confermato la ricevuta di ${r.nomeCompleto}: ${r.importo.nome.toLowerCase()}, ${inEuro(r.importo.importoCentesimi)}`,
        dettaglio: { importoCentesimi: r.importo.importoCentesimi, pagatoIl: dati.pagatoIl, metodo: dati.metodo }
      });
    } else if (dati.azione === "respingi") {
      const r = await respingiRicevuta(id, dati.motivo, req.utente);
      await annota(req.utente, {
        azione: "ricevute.respinge", tipo: "atleta", id: r.utenteId,
        descrizione: `Ha respinto la ricevuta di ${r.nomeCompleto}`,
        dettaglio: { motivo: dati.motivo }
      });
    } else {
      const r = await riapriRicevuta(id, req.utente);
      await annota(req.utente, {
        azione: "ricevute.riapre", tipo: "atleta", id: r.utenteId,
        descrizione: `Ha annullato la conferma della ricevuta di ${r.nomeCompleto}${r.importoCentesimi ? `: tolti ${inEuro(r.importoCentesimi)}` : ""}`
      });
    }

    return json(res, { fatto: true });
  })
);
