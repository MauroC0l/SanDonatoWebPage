import { describe, it, expect } from "vitest";
import { creaConfronto, raccontaNovita } from "../src/utils/novita.js";
import { fraQuanto } from "../src/utils/fraQuanto.js";

const richiesta = (id, minuto, altro = {}) => ({
  chiave: `richiesta:${id}`, tipo: "richiesta", id, nome: `Persona ${id}`, dettaglio: "Calcio",
  quando: `2026-12-14T10:${String(minuto).padStart(2, "0")}:00.000Z`, ...altro
});
const chiavi = (voci) => voci.map((v) => v.chiave);

describe("cosa è appena arrivato", () => {
  it("all'apertura non annuncia niente, poi solo quello che si aggiunge", () => {
    const nuoveFra = creaConfronto();
    expect(nuoveFra([richiesta(2, 20), richiesta(1, 10)])).toEqual([]);
    expect(nuoveFra([richiesta(2, 20), richiesta(1, 10)])).toEqual([]);
    expect(chiavi(nuoveFra([richiesta(3, 30), richiesta(2, 20), richiesta(1, 10)]))).toEqual(["richiesta:3"]);
  });

  it("decisa una, la vecchia che entra in fondo all'elenco non è una novità", () => {
    // Il server manda solo le ultime due: tolta la 3, ricompare la 1
    const nuoveFra = creaConfronto();
    nuoveFra([richiesta(3, 30), richiesta(2, 20)]);
    expect(nuoveFra([richiesta(2, 20), richiesta(1, 10)])).toEqual([]);
  });

  it("la prima di un tipo mai visto è una novità", () => {
    const nuoveFra = creaConfronto();
    nuoveFra([richiesta(1, 10)]);
    const certificato = { chiave: "certificato:9", tipo: "certificato", quando: "2026-12-14T09:00:00.000Z", id: 4, nome: "Anna" };
    expect(chiavi(nuoveFra([richiesta(1, 10), certificato]))).toEqual(["certificato:9"]);
  });
});

describe("come lo si racconta", () => {
  it("una sola per nome, tante con il numero", () => {
    expect(raccontaNovita([richiesta(1, 10)], "/segreteria")).toEqual([
      { testo: "Persona 1 vuole iscriversi a Calcio.", tono: "novita", a: "/segreteria/richieste" }
    ]);
    const [tante] = raccontaNovita([richiesta(1, 10), richiesta(2, 20)], "/coach");
    expect(tante).toMatchObject({ testo: "2 nuove richieste di iscrizione.", a: "/coach/richieste" });
  });

  it("un certificato porta alla scheda, tanti all'elenco già filtrato", () => {
    const cert = (id) => ({ chiave: `certificato:${id}`, tipo: "certificato", id, nome: "Anna Rossi" });
    expect(raccontaNovita([cert(7)], "/admin")[0].a).toBe("/admin/atleti/7");
    expect(raccontaNovita([cert(7), cert(8)], "/admin")[0].a).toBe("/admin/atleti?certificato=da_validare");
  });

  it("all'atleta dice della squadra, e un rifiuto non lo spaccia per buona notizia", () => {
    const voci = [{ chiave: "squadra:3", tipo: "squadra", nome: "Volley U14" }, { chiave: "certificato:1:rifiutato", tipo: "certificato_rifiutato" }];
    const [squadra, certificato] = raccontaNovita(voci, "/area-riservata");
    expect(squadra.testo).toContain("Volley U14");
    expect(certificato.tono).toBe("errore");
  });
});

describe("fra quanto", () => {
  const sera = new Date("2026-12-14T23:00:00");
  it("conta le mezzanotti, non le ore", () => {
    expect(fraQuanto("2026-12-15T09:00:00", sera)).toBe("Domani");
    expect(fraQuanto("2026-12-14T23:30:00", sera)).toBe("Oggi");
    expect(fraQuanto("2026-12-19T09:00:00", sera)).toBe("Fra 5 giorni");
  });
  it("passato o troppo lontano non si dice", () => {
    expect(fraQuanto("2026-12-13T09:00:00", sera)).toBe(null);
    expect(fraQuanto("2027-02-01T09:00:00", sera)).toBe(null);
  });
});
