import { describe, it, expect } from "vitest";
import { contoStagione, stagioneDi } from "../server/stagioni.js";
import { importiPossibili } from "../server/ricevute.js";
import { spettanza } from "../server/quote.js";
import { daChiedere, vociPer, VERSIONE_CONSENSI } from "../server/consensi.js";
import { ordinaRuoli } from "../server/ruoli.js";
import { fondiModulo } from "../src/utils/modulo.js";
import { cambiaRuolo } from "../src/utils/ruoli.js";
import { quantoFa } from "../src/utils/fraQuanto.js";

const stagione = stagioneDi("2026-12-14");
const conto = (quota, versato, altro = {}) => contoStagione({ quotaCentesimi: quota, stato: "attiva", ...altro }, versato, stagione);
const cifre = (c) => importiPossibili(c).map((i) => [i.quale, i.importoCentesimi]);

describe("a cosa può corrispondere una ricevuta", () => {
  it("niente versato: l'acconto o tutta la quota", () => {
    expect(cifre(conto(30000, 0))).toEqual([["acconto", 5000], ["saldo", 30000]]);
  });
  it("versato l'acconto, resta solo il saldo", () => {
    expect(cifre(conto(30000, 5000))).toEqual([["saldo", 25000]]);
  });
  it("allenatori e soci pagano in una volta: una cifra sola", () => {
    expect(cifre(conto(1000, 0))).toEqual([["saldo", 1000]]);
  });
  it("chi ha smesso prima di gennaio deve metà", () => {
    expect(cifre(conto(30000, 5000, { stato: "ritirata", ritiratoIl: "2026-11-10" }))).toEqual([["saldo", 10000]]);
  });
  it("saldata, o senza quota: niente da confermare", () => {
    expect(cifre(conto(30000, 30000))).toEqual([]);
    expect(cifre(conto(null, 0))).toEqual([]);
  });
});

describe("quale tariffa dà il sito", () => {
  it("chi rinnova con un fratello ha la sua, più bassa", () => {
    expect(spettanza({ rinnova: true, conFamiglia: true })).toBe("famiglia_rinnovo");
    expect(spettanza({ rinnova: false, conFamiglia: true })).toBe("famiglia");
    expect(spettanza({ rinnova: true, conFamiglia: false })).toBe("rinnovo");
    expect(spettanza({ rinnova: false, conFamiglia: false })).toBe("prima_iscrizione");
  });
});

describe("quali consensi vanno chiesti", () => {
  const atleta = vociPer({ ruoli: ["atleta"] });
  const risposte = (accettato, altro = {}) => Object.fromEntries(atleta.map((v) => [v.tipo, {
    versione: VERSIONE_CONSENSI, accettato: v.obbligatorio || accettato, genitoreNome: null, ...altro
  }]));

  it("dipende da cosa si fa in società", () => {
    const tipi = (ruoli) => vociPer({ ruoli }).map((v) => v.tipo);
    expect(tipi(["admin"])).toEqual(["informativa"]);
    expect(tipi(["coach"])).not.toContain("salute");
    expect(tipi(["socio"])).toContain("foto_sito");
    expect(tipi(["atleta"])).toContain("salute");
  });
  it("un no è una risposta, un testo cambiato no", () => {
    expect(daChiedere(atleta, risposte(false), false)).toEqual([]);
    expect(daChiedere(atleta, risposte(true, { versione: "vecchia" }), false)).toHaveLength(atleta.length);
  });
  it("per un minorenne vale solo quella di un genitore", () => {
    expect(daChiedere(atleta, risposte(true), true)).toHaveLength(atleta.length);
    expect(daChiedere(atleta, risposte(true, { genitoreNome: "Anna" }), true)).toEqual([]);
  });
});

describe("atleta e socio non stanno insieme", () => {
  it("sul server resta atleta, nelle caselle uno spegne l'altro", () => {
    expect(ordinaRuoli(["socio", "atleta", "admin"])).toEqual(["admin", "atleta"]);
    expect(cambiaRuolo(["coach", "atleta"], "socio")).toEqual(["coach", "socio"]);
    expect(cambiaRuolo(["socio"], "atleta")).toEqual(["atleta"]);
    expect(cambiaRuolo(["coach", "atleta"], "atleta")).toEqual(["coach"]);
  });
});

describe("i dati nuovi in un modulo aperto", () => {
  it("cambiano solo i campi che nessuno ha toccato", () => {
    const prima = { nome: "Luca", telefono: "111" };
    expect(fondiModulo({ nome: "Luca M", telefono: "111" }, prima, { nome: "Luca", telefono: "222" })).toEqual({ nome: "Luca M", telefono: "222" });
    expect(fondiModulo({ nome: "", telefono: "" }, { nome: "", telefono: "" }, prima)).toEqual(prima);
  });
});

describe("quanto tempo fa", () => {
  const adesso = new Date("2026-12-14T09:00:00");
  it("si contano le mezzanotti", () => {
    expect(quantoFa("2026-12-14T00:10:00", adesso)).toBe("oggi");
    expect(quantoFa("2026-12-13T23:50:00", adesso)).toBe("ieri");
    expect(quantoFa("2026-12-04T09:00:00", adesso)).toBe("10 giorni fa");
    expect(quantoFa("2026-09-01T09:00:00", adesso)).toBe("il 1 settembre 2026");
  });
});
