/**
 * /api/admin/avvisi — i pop up della home.
 *
 *   GET   quello in corso, quelli in programma e (a chi può) il cestino
 *   POST  { tipo, titolo, testo, immagineId, notiziaId, ancheNotizia, inizio, fine }
 *
 * Serve "avvisi.gestisci": amministratore e chi scrive le notizie.
 */

import { elencaAvvisi, creaAvviso, schemaAvviso } from "../../../avvisi.js";
import { puo } from "../../../autorizzazioni.js";
import { richiedeCapacita } from "../../../autenticazione.js";
import { annota } from "../../../registro.js";
import { json, errore, conGestioneErrori, ErroreHttp } from "../../../risposte.js";
import { leggiCorpo } from "../../../richiesta.js";
import { valida } from "../../../validazione.js";

export default conGestioneErrori(
  richiedeCapacita("avvisi.gestisci", async (req, res) => {
    if (req.method === "GET") {
      let elenco;
      try {
        elenco = await elencaAvvisi({ conCestino: puo(req.utente, "avvisi.cestino") });
      } catch (e) {
        // 42P01: manca la tabella, cioè la migrazione 0032
        if ((e.code ?? e.cause?.code) === "42P01") {
          throw new ErroreHttp(503, "I pop up non si possono ancora usare: al database manca un aggiornamento (migrazione 0032). Va applicato da chi gestisce il sito.");
        }
        throw e;
      }
      res.setHeader("Cache-Control", "no-store");
      return json(res, elenco);
    }

    if (req.method === "POST") {
      const dati = valida(schemaAvviso, await leggiCorpo(req));
      const { avviso, notiziaCreata } = await creaAvviso(dati, req.utente, {
        puoPubblicare: puo(req.utente, "notizie.pubblica")
      });
      await annota(req.utente, {
        azione: "avvisi.crea",
        tipo: "avviso",
        id: avviso.id,
        descrizione: `Ha creato il pop up "${avviso.titolo}" (dal ${avviso.inizio} al ${avviso.fine})`,
        dettaglio: { notiziaCreata: notiziaCreata?.id ?? null }
      });
      return json(res, { avviso, notiziaCreata }, 201);
    }

    res.setHeader("Allow", "GET, POST");
    return errore(res, 405, `Metodo ${req.method} non consentito.`);
  })
);
