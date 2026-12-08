import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { emailConfigurate, indirizzoSito, restaSpazio, LIMITE_GIORNO, LIMITE_MESE } from "../server/email.js";
import { componiEmail } from "../server/recupero-password.js";
import { riassumi } from "../server/spese.js";

const ambiente = { ...process.env };
beforeEach(() => {
  for (const v of ["RESEND_API_KEY", "EMAIL_MITTENTE", "URL_SITO", "VERCEL_PROJECT_PRODUCTION_URL"]) delete process.env[v];
});
afterEach(() => { process.env = { ...ambiente }; });

describe("il limite del piano gratuito", () => {
  it("si ferma esattamente al limite, del giorno o del mese", () => {
    expect(restaSpazio({ giorno: LIMITE_GIORNO - 1, mese: 500 })).toBe(true);
    expect(restaSpazio({ giorno: LIMITE_GIORNO, mese: 500 })).toBe(false);
    expect(restaSpazio({ giorno: 0, mese: LIMITE_MESE })).toBe(false);
  });

  it("l'amministratore lo sa prima che si fermi, e quando si è fermato", () => {
    const con = (email) => riassumi([], { database: {}, archivio: {}, email }).avvisi.map((a) => a.testo).join(" ");
    const base = { giorno: 0, limiteGiorno: 100, mese: 0, limiteMese: 3000, bloccate: false, errori: 0, ultimoErrore: null };

    expect(con({ ...base, giorno: 10 })).toBe("");
    expect(con({ ...base, giorno: 80 })).toContain("80 su 100");
    expect(con({ ...base, giorno: 100, bloccate: true })).toContain("raggiunto il limite");
    expect(con({ ...base, errori: 2, ultimoErrore: "403 validation_error" })).toContain("403 validation_error");
    // Prima della migrazione il conteggio non c'è, e la scheda si apre lo stesso
    expect(con(null)).toBe("");
  });
});

describe("configurazione", () => {
  it("servono tutte e tre le variabili", () => {
    process.env.RESEND_API_KEY = "x";
    process.env.EMAIL_MITTENTE = "PSD <noreply@esempio.it>";
    expect(emailConfigurate()).toBe(false);
    process.env.URL_SITO = "https://esempio.it/";
    expect(emailConfigurate()).toBe(true);
    expect(indirizzoSito()).toBe("https://esempio.it");
  });
});

describe("l'email del recupero", () => {
  it("porta il link sia nel testo sia nell'HTML", () => {
    const link = "https://esempio.it/nuova-password#abc";
    const email = componiEmail({ nome: "Anna", link });
    expect(email.testo).toContain(link);
    expect(email.html).toContain(`href="${link}"`);
  });

  it("un nome scritto come codice resta testo", () => {
    const { html } = componiEmail({ nome: '<a href="https://truffa.it">clicca</a>', link: "https://esempio.it" });
    expect(html).not.toContain('<a href="https://truffa.it"');
    expect(html).toContain("&lt;a href=");
  });
});
