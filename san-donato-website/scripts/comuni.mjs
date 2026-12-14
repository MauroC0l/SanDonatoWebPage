/**
 * Pezzi usati da più script.
 *
 * Le password non stanno in nessuno script: il repository è pubblico, e una
 * password scritta qui la legge chiunque. Arrivano dal file .env di chi lancia
 * il comando, che git non vede.
 */

import { utenti } from "../db/schema.js";
import { creaHashPassword } from "../server/password.js";

const MINIMO_ADMIN = 12;

/** Una variabile obbligatoria, o un errore che dice dove scriverla. */
export function variabile(nome) {
  const valore = (process.env[nome] ?? "").trim();
  if (!valore || valore === "...") {
    throw new Error(`Manca ${nome}: scrivila nel file .env che stai usando (vedi .env.esempio).`);
  }
  return valore;
}

/** Il nome dell'ospite del database, senza utente né password: si può stampare. */
export function ospiteDatabase() {
  return new URL(variabile("DATABASE_URL")).host;
}

/**
 * Crea l'amministratore di ADMIN_EMAIL e ADMIN_PASSWORD, o gli rimette quella
 * password se c'è già. ADMIN_NOME, se c'è, è il nome con cui il sito lo saluta:
 * altrimenti se lo scrive lui dal profilo.
 */
export async function salvaAdmin(db) {
  const email = variabile("ADMIN_EMAIL").toLowerCase();
  const password = variabile("ADMIN_PASSWORD");

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("ADMIN_EMAIL non è un indirizzo email.");
  if (password.length < MINIMO_ADMIN) {
    throw new Error(`ADMIN_PASSWORD deve avere almeno ${MINIMO_ADMIN} caratteri: chi la indovina vede i dati di tutti.`);
  }

  const nome = (process.env.ADMIN_NOME ?? "").trim();

  const passwordHash = await creaHashPassword(password);
  const comuni = { passwordHash, ruolo: "admin", stato: "attivo", deveCambiarePassword: false };

  const [admin] = await db.insert(utenti)
    .values({ email, nome: nome || "Amministratore", ...comuni })
    .onConflictDoUpdate({ target: utenti.email, set: { ...comuni, ...(nome && { nome }), aggiornatoIl: new Date() } })
    .returning({ id: utenti.id, ruolo: utenti.ruolo, stato: utenti.stato, email: utenti.email });
  return admin;
}
