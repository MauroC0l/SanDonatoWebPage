import { describe, it, expect } from "vitest";
import { puo, visteDi } from "../server/autorizzazioni.js";
import { RUOLI, haRuolo, ordinaRuoli, ruoliDi, statoPer, vistaPer } from "../server/ruoli.js";
import { RUOLI as RUOLI_SITO, elencoRuoli, vistoDa } from "../src/utils/ruoli.js";
import { areaDi, ruoloDi } from "../src/utils/percorsi.js";

/**
 * Una persona con più ruoli ne usa uno per volta. Qui si prova la regola che
 * conta: nessuno ottiene un ruolo che non ha, comunque lo chieda.
 */
describe("più ruoli, una vista per volta", () => {
  it("la vista chiesta vale solo se quel ruolo ce l'ha", () => {
    expect(vistaPer(["coach", "atleta"], "atleta")).toBe("atleta");
    expect(vistaPer(["coach", "atleta"], "admin")).toBe("coach");
    expect(vistaPer(["atleta"], "admin")).toBe("atleta");
    expect(vistaPer(["atleta"], undefined)).toBe("atleta");
    expect(vistaPer(["atleta"], "")).toBe("atleta");
  });

  it("senza una vista vale il ruolo che vede di più", () => {
    expect(ordinaRuoli(["atleta", "editor", "admin"])).toEqual(["admin", "editor", "atleta"]);
    expect(ruoliDi({ ruolo: "coach", altriRuoli: ["atleta", "coach"] })).toEqual(["coach", "atleta"]);
    expect(ruoliDi({ ruolo: "coach" })).toEqual(["coach"]);
    expect(ruoliDi(null)).toEqual([]);
  });

  it("i permessi sono quelli della vista, non la somma", () => {
    const utente = { ruolo: "coach", ruoli: ["segreteria", "coach"] };
    expect(puo(utente, "iscrizioni.decidi_proprie")).toBe(true);
    expect(puo(utente, "quote.gestisci")).toBe(false);
    // Chi è la persona invece non cambia con la vista
    expect(haRuolo(utente, "segreteria")).toBe(true);
  });

  it("chi aspetta una squadra aspetta da atleta, non da allenatore", () => {
    expect(statoPer("atleta", "in_attesa")).toBe("in_attesa");
    expect(statoPer("coach", "in_attesa")).toBe("attivo");
    expect(statoPer("coach", "sospeso")).toBe("sospeso");

    const viste = visteDi({ ruoli: ["coach", "atleta"], stato: "attivo", statoAccount: "in_attesa" });
    expect(viste.coach.stato).toBe("attivo");
    expect(viste.atleta.stato).toBe("in_attesa");
  });
});

describe("il ruolo nel browser", () => {
  const account = {
    name: "Anna", role: "coach", ruoli: ["coach", "atleta"],
    viste: visteDi({ ruoli: ["coach", "atleta"], stato: "in_attesa" })
  };

  it("lo dice l'indirizzo, se è uno dei suoi", () => {
    expect(vistoDa(account, ruoloDi("/area-riservata/quota"))).toMatchObject({ role: "atleta", stato: "in_attesa" });
    expect(vistoDa(account, ruoloDi("/coach/partite/3"))).toMatchObject({ role: "coach", stato: "attivo" });
    expect(vistoDa(account, ruoloDi("/admin/utenti")).role).toBe("coach");
    expect(vistoDa(account, ruoloDi("/")).role).toBe("coach");
    expect(vistoDa(null, "coach")).toBeNull();
  });

  it("ogni ruolo del server ha un nome e un indirizzo", () => {
    expect(RUOLI_SITO.map((r) => r.valore)).toEqual(RUOLI);
    for (const r of RUOLI) expect(ruoloDi(`${areaDi(r)}/qualcosa`)).toBe(r);
    expect(ruoloDi("/administrator")).toBeNull();
  });

  it("i ruoli si elencano in italiano", () => {
    expect(elencoRuoli(["atleta"])).toBe("Atleta");
    expect(elencoRuoli(["atleta", "coach"])).toBe("Allenatore e Atleta");
    expect(elencoRuoli(["atleta", "segreteria", "coach"])).toBe("Segreteria, Allenatore e Atleta");
  });
});
