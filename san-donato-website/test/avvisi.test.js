import { describe, it, expect } from "vitest";
import {
  oggiRoma, piuGiorni, statoAvviso, sparisceIl, controllaPeriodo, siSovrappongono, GIORNI_CESTINO_AVVISI
} from "../server/avvisi.js";

describe("pop up della home: le date", () => {
  it("oggi è il giorno di Roma, non quello di Greenwich", () => {
    // 23:30 UTC del 16 ottobre è già il 17 a Roma (ora legale)
    expect(oggiRoma(new Date("2026-10-16T23:30:00Z"))).toBe("2026-10-17");
    expect(oggiRoma(new Date("2026-10-16T21:30:00Z"))).toBe("2026-10-16");
  });

  it("aggiunge giorni anche a cavallo del mese", () => {
    expect(piuGiorni("2026-10-30", 3)).toBe("2026-11-02");
    expect(piuGiorni("2026-10-01", -1)).toBe("2026-09-30");
  });

  it("dice se un avviso è in corso, in programma o finito", () => {
    const oggi = "2026-10-10";
    expect(statoAvviso({ inizio: "2026-10-08", fine: "2026-10-17" }, oggi)).toBe("in_corso");
    expect(statoAvviso({ inizio: "2026-10-10", fine: "2026-10-10" }, oggi)).toBe("in_corso");
    expect(statoAvviso({ inizio: "2026-10-12", fine: "2026-10-17" }, oggi)).toBe("in_programma");
    expect(statoAvviso({ inizio: "2026-10-01", fine: "2026-10-09" }, oggi)).toBe("cestino");
    expect(statoAvviso({ inizio: "2026-10-12", fine: "2026-10-17", cestinatoIl: "2026-10-10T08:00:00Z" }, oggi)).toBe("cestino");
  });

  it("nel cestino resta 14 giorni da quando ci entra", () => {
    expect(GIORNI_CESTINO_AVVISI).toBe(14);
    // Finito il 17: entra nel cestino il 18, sparisce il 1° novembre
    expect(sparisceIl({ fine: "2026-10-17" })).toBe("2026-11-01");
    // Tolto a mano il 10 (ora di Roma)
    expect(sparisceIl({ fine: "2026-10-30", cestinatoIl: "2026-10-10T08:00:00Z" })).toBe("2026-10-24");
  });

  it("rifiuta le date passate e i periodi al contrario", () => {
    const oggi = "2026-10-10";
    expect(() => controllaPeriodo({ inizio: "2026-10-09", fine: "2026-10-12" }, oggi)).toThrow(/primo giorno/);
    expect(() => controllaPeriodo({ inizio: "2026-10-05", fine: "2026-10-09" }, oggi)).toThrow(/ultimo giorno/);
    expect(() => controllaPeriodo({ inizio: "2026-10-12", fine: "2026-10-11" }, oggi)).toThrow(/prima del primo/);
    expect(() => controllaPeriodo({ inizio: "2026-10-10", fine: "2026-10-10" }, oggi)).not.toThrow();
  });

  it("un avviso già in corso si corregge senza cambiare il primo giorno", () => {
    const oggi = "2026-10-10";
    expect(() => controllaPeriodo({ inizio: "2026-10-08", fine: "2026-10-20" }, oggi, { inizioDiPrima: "2026-10-08" })).not.toThrow();
    expect(() => controllaPeriodo({ inizio: "2026-10-07", fine: "2026-10-20" }, oggi, { inizioDiPrima: "2026-10-08" })).toThrow();
  });

  it("due periodi si sovrappongono se hanno anche un solo giorno in comune", () => {
    const a = { inizio: "2026-10-10", fine: "2026-10-17" };
    expect(siSovrappongono(a, { inizio: "2026-10-17", fine: "2026-10-20" })).toBe(true);
    expect(siSovrappongono(a, { inizio: "2026-10-18", fine: "2026-10-20" })).toBe(false);
    expect(siSovrappongono(a, { inizio: "2026-10-01", fine: "2026-10-09" })).toBe(false);
  });
});
