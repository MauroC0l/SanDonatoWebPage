/**
 * Crea o aggiorna un utente.
 *
 * Serve per il primo amministratore: senza di lui nessuno può entrare nel
 * pannello, e non esiste una registrazione aperta (né deve esistere: gli
 * account li crea la società, non chi passa di lì).
 *
 * Uso:
 *   node --env-file=.env scripts/crea-utente.mjs --email x@y.it --ruolo admin
 *   node --env-file=.env scripts/crea-utente.mjs --email x@y.it --ruolo coach \
 *        --nome Anna --cognome Rossi --squadra "Volley Mista"
 *
 * --squadra collega un allenatore o un redattore alla sua squadra. Chi non è
 * amministratore sceglie una password sua al primo accesso.
 *
 * La password si può passare con --password, ma è meglio non farlo: resta
 * nella cronologia del terminale. Senza, viene generata e mostrata una volta.
 */

import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, chiudiDb } from "../db/client.js";
import { associazioniSquadra, squadre, utenti } from "../db/schema.js";
import { creaHashPassword } from "../server/password.js";

const RUOLI = ["admin", "segreteria", "editor", "coach", "atleta"];

function argomento(nome) {
  const i = process.argv.indexOf(`--${nome}`);
  return i === -1 ? null : process.argv[i + 1] ?? null;
}

/** Password leggibile ma robusta: 24 caratteri da un alfabeto senza ambiguità. */
function generaPassword() {
  const alfabeto = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(randomBytes(24))
    .map((b) => alfabeto[b % alfabeto.length])
    .join("");
}

async function main() {
  const email = (argomento("email") || "").trim().toLowerCase();
  const ruolo = argomento("ruolo") || "admin";
  const nome = argomento("nome");
  const cognome = argomento("cognome");
  const passwordIndicata = argomento("password");

  if (!email || !email.includes("@")) {
    throw new Error("Indica un'email valida con --email");
  }
  if (!RUOLI.includes(ruolo)) {
    throw new Error(`Ruolo non valido. Ammessi: ${RUOLI.join(", ")}`);
  }

  const password = passwordIndicata || generaPassword();
  const passwordHash = await creaHashPassword(password);

  const db = getDb();

  // Prima di creare l'account: un nome di squadra sbagliato non lo lascia a metà
  const nomeSquadra = argomento("squadra");
  const [squadra] = nomeSquadra
    ? await db.select({ id: squadre.id, nome: squadre.nome }).from(squadre).where(eq(squadre.nome, nomeSquadra)).limit(1)
    : [];
  if (nomeSquadra && !squadra) throw new Error(`Non c'è nessuna squadra che si chiama "${nomeSquadra}".`);
  if (squadra && !["coach", "editor"].includes(ruolo)) throw new Error("--squadra vale solo per coach ed editor.");

  const deveCambiarePassword = ruolo !== "admin";

  const [utente] = await db
    .insert(utenti)
    // Creato da riga di comando: attivo subito. È la via con cui nasce il
    // primo amministratore, che non ha nessuno che possa approvarlo.
    .values({ email, passwordHash, ruolo, nome, cognome, stato: "attivo", deveCambiarePassword })
    .onConflictDoUpdate({
      target: utenti.email,
      set: { passwordHash, ruolo, stato: "attivo", deveCambiarePassword, aggiornatoIl: new Date() }
    })
    .returning({ id: utenti.id, email: utenti.email, ruolo: utenti.ruolo });

  if (squadra) {
    await db.insert(associazioniSquadra).values({ utenteId: utente.id, squadraId: squadra.id }).onConflictDoNothing();
  }

  console.log(`\n✅ Utente #${utente.id} — ${utente.email} — ruolo ${utente.ruolo}${squadra ? ` — ${squadra.nome}` : ""}`);

  if (!passwordIndicata) {
    console.log(`\n   Password: ${password}`);
    console.log("   Compare solo adesso: copiala prima di chiudere.\n");
  }
}

main()
  .catch((e) => {
    console.error("\n❌", e.message);
    process.exitCode = 1;
  })
  .finally(() => chiudiDb());
