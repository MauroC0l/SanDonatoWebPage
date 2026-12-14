/**
 * POST /api/iscrizione/sport — { sport } — lo sport per cui ci si iscrive.
 *
 * Si sceglie già registrandosi. Questa rotta serve a chi:
 *
 *   - non ha nessuna richiesta, per esempio perché l'account gliel'ha
 *     creato l'amministratore: senza, non comparirebbe in nessuna coda e
 *     nessuno saprebbe che aspetta una squadra;
 *   - ha sbagliato sport, finché la richiesta non è stata decisa.
 *
 * Dopo un rifiuto no: a riaprire una richiesta respinta è la segreteria
 * (vedi riapri() in rotte/admin/iscrizioni.js).
 */

import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../db/client.js";
import { richiesteIscrizione, utenti } from "../../../db/schema.js";
import { richiedeAccesso } from "../../autenticazione.js";
import { haRuolo } from "../../ruoli.js";
import { annota } from "../../registro.js";
import { json, conGestioneErrori, soloMetodi, ErroreHttp } from "../../risposte.js";
import { leggiCorpo } from "../../richiesta.js";
import { schemaSport, valida } from "../../validazione.js";

export default conGestioneErrori(
  richiedeAccesso(async (req, res) => {
    if (!soloMetodi(req, res, ["POST"])) return;
    if (!haRuolo(req.utente, "atleta")) {
      throw new ErroreHttp(403, "Lo sport lo sceglie chi si iscrive come atleta.");
    }

    const { sport } = valida(schemaSport, await leggiCorpo(req));

    await getDb().transaction(async (tx) => {
      // La riga dell'account fa da lucchetto: due clic insieme, una richiesta
      await tx.select({ id: utenti.id }).from(utenti).where(eq(utenti.id, req.utente.id)).for("update");

      const [ultima] = await tx
        .select({ id: richiesteIscrizione.id, stato: richiesteIscrizione.stato })
        .from(richiesteIscrizione)
        .where(eq(richiesteIscrizione.utenteId, req.utente.id))
        .orderBy(desc(richiesteIscrizione.richiestaIl), desc(richiesteIscrizione.id))
        .limit(1);

      if (ultima?.stato === "approvata") {
        throw new ErroreHttp(409, "Sei già in una squadra: per cambiarla parla con la segreteria.");
      }
      if (ultima?.stato === "rifiutata") {
        throw new ErroreHttp(409, "La tua richiesta è stata respinta: per rifarla parla con la segreteria.");
      }

      if (ultima) {
        // Cambia lo sport e non il posto in coda: si aspetta da quel giorno
        await tx.update(richiesteIscrizione).set({ sport }).where(eq(richiesteIscrizione.id, ultima.id));
        return;
      }

      await tx.insert(richiesteIscrizione).values({ utenteId: req.utente.id, sport, squadraId: null });
      await tx.update(utenti)
        .set({ stato: "in_attesa", aggiornatoIl: new Date() })
        .where(eq(utenti.id, req.utente.id));
    });

    await annota(req.utente, {
      azione: "iscrizione.sport",
      tipo: "atleta",
      id: req.utente.id,
      descrizione: `Ha chiesto di iscriversi a ${sport}`
    });

    return json(res, { sport });
  })
);
