import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { cifra, decifra, leggiTutto, rimettiTutto } from "../server/copie.js";

const pg = createRequire(import.meta.url)("pg");

const FRASE = "una frase di prova lunga abbastanza";

describe("la cifratura delle copie", () => {
  it("si rilegge con la stessa frase, accenti compresi", () => {
    const testo = JSON.stringify({ nome: "Nicolò È", numero: 12345678901234 });
    const file = cifra(testo, FRASE);
    expect(file.includes("Nicol")).toBe(false);
    expect(decifra(file, FRASE)).toBe(testo);
  });

  it("con la frase sbagliata, o il file toccato, non si apre", () => {
    const file = cifra("segreto", FRASE);
    expect(() => decifra(file, `${FRASE}!`)).toThrow(/chiave/);
    const rovinato = Buffer.from(file);
    rovinato[rovinato.length - 1] ^= 1;
    expect(() => decifra(rovinato, FRASE)).toThrow(/rovinato/);
    expect(() => decifra(Buffer.from("un file qualunque, non una copia"), FRASE)).toThrow(/non è una copia/);
  });
});

/*
 * Il giro vero: si copia il database di prova, la si rimette in uno nuovo, e i
 * due devono dire la stessa cosa. Solo con un Postgres di questo computer:
 * crea e cancella un database, e su uno vero non si fa.
 */
try { process.loadEnvFile(".env"); } catch { /* nessun .env: si salta */ }
const url = process.env.DATABASE_URL ?? "";
const inCasa = /@(localhost|127\.0\.0\.1)/.test(url);

describe.runIf(inCasa)("una copia rimessa in un database nuovo", () => {
  it("ha le stesse righe, e accetta le prossime", async () => {
    const capo = new pg.Client({ connectionString: url });
    const raggiunto = await capo.connect().then(() => true, () => false);
    if (!raggiunto) return; // database spento: come le prove dell'API
    const vero = new pg.Pool({ connectionString: url });
    let nuovo;
    try {
      await capo.query("drop database if exists prova_copie");
      await capo.query("create database prova_copie");
      nuovo = new pg.Pool({ connectionString: url.replace(/\/[^/?]+(\?|$)/, "/prova_copie$1") });
      await migrate(drizzle(nuovo), { migrationsFolder: "db/migrazioni" });

      const prima = await leggiTutto(drizzle(vero));
      const { righe } = await rimettiTutto(decifra(cifra(prima.testo, FRASE), FRASE), drizzle(nuovo));
      expect(righe).toBe(prima.righe);
      expect(righe).toBeGreaterThan(50);

      const ordinate = (t) => {
        const { tabelle } = JSON.parse(t);
        return Object.fromEntries(Object.entries(tabelle).map(([n, r]) => [n, r.map((x) => JSON.stringify(x)).sort()]));
      };
      expect(ordinate((await leggiTutto(drizzle(nuovo))).testo)).toEqual(ordinate(prima.testo));

      // I contatori sono ripartiti, e i controlli fra tabelle sono di nuovo accesi
      await nuovo.query("insert into stagioni (nome, inizio, fine) values ('1999/00', '1999-07-01', '2000-06-30')");
      await expect(nuovo.query("insert into sessioni (id, utente_id, scade_il) values ('x', -1, now())")).rejects.toThrow(/foreign key/);

      // In un database con delle persone dentro non si rimette niente
      await expect(rimettiTutto(prima.testo, drizzle(nuovo))).rejects.toThrow(/non è vuoto/);
    } finally {
      await nuovo?.end();
      await vero.end();
      await capo.query("drop database if exists prova_copie");
      await capo.end();
    }
  }, 60_000);
});
