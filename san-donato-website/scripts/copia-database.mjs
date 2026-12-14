/**
 * Fa una copia cifrata del database in un file di questo computer.
 *
 *   node --env-file=.env.demo scripts/copia-database.mjs [cartella]
 *
 * È la stessa che il sito fa da solo ogni settimana (server/copie.js), per
 * quando Cloudflare non è ancora collegato o prima di un'operazione delicata.
 * Vuole DATABASE_URL e BACKUP_CHIAVE. Legge soltanto.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chiudiDb } from "../db/client.js";
import { cifra, leggiTutto } from "../server/copie.js";

const chiave = process.env.BACKUP_CHIAVE ?? "";
if (chiave.length < 20) {
  console.error("Manca BACKUP_CHIAVE: una frase di almeno 20 caratteri, da tenere anche in un posto sicuro.");
  process.exit(1);
}

const cartella = process.argv[2] ?? "copie";
const { testo, righe } = await leggiTutto();
const file = join(cartella, `copia-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.cifrata`);
await mkdir(cartella, { recursive: true });
await writeFile(file, cifra(testo, chiave));
console.log(`${righe} righe in ${file}`);
await chiudiDb();
