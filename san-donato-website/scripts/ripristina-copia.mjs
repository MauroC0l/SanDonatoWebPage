/**
 * Rilegge una copia del database, e la rimette in uno vuoto.
 *
 *   node --env-file=.env scripts/ripristina-copia.mjs file.cifrata --prova
 *   node --env-file=.env scripts/ripristina-copia.mjs file.cifrata
 *
 * Con --prova la apre soltanto e dice cosa c'è dentro. Senza, la scrive nel
 * database di DATABASE_URL, che dev'essere nuovo e con le stesse migrazioni
 * (npm run db:applica): in uno con delle persone dentro si ferma.
 *
 * Il file si scarica dal pannello di Cloudflare, bucket riservato, cartella
 * "copie". Vuole BACKUP_CHIAVE, la stessa con cui è stata fatta.
 */

import { readFile } from "node:fs/promises";
import { chiudiDb } from "../db/client.js";
import { decifra, rimettiTutto } from "../server/copie.js";

const file = process.argv[2];
if (!file || !process.env.BACKUP_CHIAVE) {
  console.error("Serve il file della copia, e BACKUP_CHIAVE fra le variabili.");
  process.exit(1);
}

try {
  const testo = decifra(await readFile(file), process.env.BACKUP_CHIAVE);

  if (process.argv.includes("--prova")) {
    const { fattaIl, tabelle } = JSON.parse(testo);
    console.log(`Copia del ${new Date(fattaIl).toLocaleString("it-IT")}`);
    console.table(Object.fromEntries(Object.entries(tabelle).filter(([, r]) => r.length).map(([t, r]) => [t, r.length])));
  } else {
    const { righe, fattaIl } = await rimettiTutto(testo);
    console.log(`Rimesse ${righe} righe dalla copia del ${new Date(fattaIl).toLocaleString("it-IT")}.`);
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
await chiudiDb();
