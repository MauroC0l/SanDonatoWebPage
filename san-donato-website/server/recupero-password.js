/**
 * "Password dimenticata": il link per email e la scelta di quella nuova.
 *
 * Le regole, che sono anche nei test:
 *   - la risposta è la stessa per un indirizzo registrato e per uno inventato,
 *     o il modulo direbbe a chiunque chi è iscritto;
 *   - il link vale un'ora e una volta sola, e chiederne un altro spegne quello
 *     di prima;
 *   - cambiata la password cadono tutte le sessioni aperte: chi la recupera
 *     perché teme che qualcuno sia entrato vuole proprio questo.
 */

import { randomBytes, createHash } from "node:crypto";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { gettoniPassword, sessioni, utenti } from "../db/schema.js";
import { creaHashPassword } from "./password.js";
import { indirizzoSito, inviaEmail, inviateDiRecente } from "./email.js";
import { azzeraFallimenti } from "./freno.js";
import { annota } from "./registro.js";
import { ErroreHttp } from "./risposte.js";

const DURATA_MS = 60 * 60 * 1000;
const TIPO_EMAIL = "recupero_password";
/* Oltre, non si manda più niente per un'ora: senza, chiunque potrebbe
   riempire la casella di un altro e consumare le email della giornata. */
const MASSIMO_ALL_ORA = 3;

const impronta = (gettone) => createHash("sha256").update(gettone).digest("hex");

const senzaTag = (testo) => String(testo)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function componiEmail({ nome, link }) {
  const saluto = nome ? `Ciao ${nome},` : "Ciao,";
  const testo = [
    saluto, "",
    "qualcuno ha chiesto una nuova password per il tuo account sul sito della Polisportiva San Donato.",
    "Per sceglierla apri questo collegamento. Vale un'ora e funziona una volta sola:", "",
    link, "",
    "Se non sei stato tu, ignora questa email: la tua password resta quella di prima."
  ].join("\n");

  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0b1526;max-width:520px">
<p>${senzaTag(saluto)}</p>
<p>qualcuno ha chiesto una nuova password per il tuo account sul sito della Polisportiva San Donato.</p>
<p><a href="${senzaTag(link)}" style="display:inline-block;padding:12px 20px;background:#002b5c;color:#ffffff;text-decoration:none;border-radius:6px">Scegli la nuova password</a></p>
<p>Il collegamento vale un'ora e funziona una volta sola.</p>
<p>Se non sei stato tu, ignora questa email: la tua password resta quella di prima.</p>
</div>`;

  return { oggetto: "Scegli una nuova password", testo, html };
}

/** Manda il link, se l'indirizzo è di qualcuno che può entrare. Non dice se l'ha fatto. */
export async function mandaLink(email) {
  const db = getDb();
  const [utente] = await db
    .select({ id: utenti.id, email: utenti.email, nome: utenti.nome, stato: utenti.stato })
    .from(utenti)
    .where(eq(utenti.email, email))
    .limit(1);

  if (!utente || utente.stato === "sospeso") return;
  if (await inviateDiRecente(TIPO_EMAIL, utente.id) >= MASSIMO_ALL_ORA) return;

  const gettone = randomBytes(32).toString("base64url");
  await db.transaction(async (tx) => {
    await tx.delete(gettoniPassword).where(eq(gettoniPassword.utenteId, utente.id));
    await tx.insert(gettoniPassword).values({
      id: impronta(gettone), utenteId: utente.id, scadeIl: new Date(Date.now() + DURATA_MS)
    });
  });

  /* Dopo il cancelletto e non come parametro: quella parte dell'indirizzo il
     browser non la manda a nessun server, quindi non finisce nei registri. */
  const link = `${indirizzoSito()}/nuova-password#${gettone}`;
  await inviaEmail({ tipo: TIPO_EMAIL, utenteId: utente.id, a: utente.email, ...componiEmail({ nome: utente.nome, link }) });
}

/** Cambia la password con il gettone ricevuto per email. */
export async function usaGettone(gettone, nuova) {
  // Prima del database: è lenta apposta, e non deve tenere aperta la transazione
  const passwordHash = await creaHashPassword(nuova);

  const utente = await getDb().transaction(async (tx) => {
    /* Segnarlo usato e controllare che sia buono sono la stessa istruzione:
       due richieste insieme con lo stesso link, e ne passa una sola. */
    const [preso] = await tx.update(gettoniPassword)
      .set({ usatoIl: new Date() })
      .where(and(
        eq(gettoniPassword.id, impronta(gettone)),
        isNull(gettoniPassword.usatoIl),
        gt(gettoniPassword.scadeIl, new Date())
      ))
      .returning({ utenteId: gettoniPassword.utenteId });

    const [riga] = preso
      ? await tx.select().from(utenti).where(eq(utenti.id, preso.utenteId)).limit(1)
      : [];

    if (!riga || riga.stato === "sospeso") {
      throw new ErroreHttp(400, "Questo collegamento è scaduto o è già stato usato.");
    }

    await tx.update(utenti)
      .set({ passwordHash, deveCambiarePassword: false, aggiornatoIl: new Date() })
      .where(eq(utenti.id, riga.id));
    await tx.delete(sessioni).where(eq(sessioni.utenteId, riga.id));
    return riga;
  });

  // Chi è arrivato qui dopo otto tentativi sbagliati deve poter entrare subito
  await azzeraFallimenti([`email:${utente.email}`]);
  await annota(utente, {
    azione: "password.recupera",
    tipo: "utente",
    id: utente.id,
    descrizione: "Ha scelto una nuova password dal link ricevuto per email"
  });
}

export async function pulisciGettoni() {
  await getDb().delete(gettoniPassword).where(lt(gettoniPassword.scadeIl, new Date()));
}
