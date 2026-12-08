/**
 * Mette l'amministratore vero al posto di quello di prova.
 *
 * Legge ADMIN_EMAIL e ADMIN_PASSWORD dal file .env, crea quell'account (o gli
 * rimette la password) e toglie "admin@admin.it", la cui password è rimasta
 * scritta per mesi in un repository pubblico. Le due cose insieme o nessuna:
 * a metà, il sito resterebbe senza nessuno che possa entrare.
 *
 * Si può rilanciare: serve anche a rientrare se l'admin dimentica la password.
 *
 * Uso:
 *   node --env-file=.env.demo scripts/nuovo-admin.mjs --prova    guarda soltanto
 *   node --env-file=.env.demo scripts/nuovo-admin.mjs            scrive
 */

import { eq } from "drizzle-orm";
import { getDb, chiudiDb } from "../db/client.js";
import { sessioni, utenti } from "../db/schema.js";
import { ospiteDatabase, salvaAdmin, variabile } from "./comuni.mjs";

const DI_PROVA = "admin@admin.it";
const prova = process.argv.includes("--prova");

async function main() {
  console.log(`Database: ${ospiteDatabase()}`);
  const email = variabile("ADMIN_EMAIL").toLowerCase();
  variabile("ADMIN_PASSWORD");
  if (email === DI_PROVA) throw new Error(`ADMIN_EMAIL non può essere ${DI_PROVA}: è proprio l'account da togliere.`);

  const db = getDb();
  const [vecchio] = await db.select({ id: utenti.id }).from(utenti).where(eq(utenti.email, DI_PROVA)).limit(1);
  console.log(`Nuovo amministratore: ${email}`);
  console.log(`Account di prova: ${vecchio ? "c'è, verrà tolto" : "non c'è"}`);
  if (prova) return console.log("\nProva: non è stato scritto niente.");

  await db.transaction(async (tx) => {
    const admin = await salvaAdmin(tx);
    // Con una password nuova le sessioni aperte con la vecchia non valgono più
    await tx.delete(sessioni).where(eq(sessioni.utenteId, admin.id));
    if (vecchio) await tx.delete(utenti).where(eq(utenti.id, vecchio.id));
  });

  console.log("\n✅ Fatto. Adesso si entra con ADMIN_EMAIL e ADMIN_PASSWORD.");
}

main()
  .catch((e) => {
    console.error("\n❌", e.cause?.message ?? e.message);
    process.exitCode = 1;
  })
  .finally(() => chiudiDb());
