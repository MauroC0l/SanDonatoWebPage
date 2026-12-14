import { describe, it, expect } from "vitest";
import { avvisiAtleta } from "../src/components/HomeInterna/avvisiAtleta.js";
import { avvisiStaff } from "../src/components/HomeInterna/avvisiStaff.js";

/**
 * La home non deve mai essere vuota: è il motivo per cui questi avvisi
 * stanno in due funzioni a parte, e qui si prova ogni situazione in cui può
 * trovarsi chi entra.
 */

const OGGI = new Date("2026-12-14T10:00:00");
const inSquadra = { stato: "approvata", sportChiesto: "Pallavolo", squadra: "Volley Mista" };
const inRegola = {
  manca: [],
  certificatoRichiesto: true,
  quotaStagionaleCentesimi: 25000,
  versatoCentesimi: 25000,
  conto: { dovuto: 25000, acconto: 5000, secondaDovuta: true },
  stagione: { nome: "2026/27", scadenzaSaldo: "2026-11-30" }
};
const certificatoBuono = { certificatoScadenza: "2027-09-01", certificatoCaricato: true, certificatoStato: "valido" };
const chiavi = (v) => v.avvisi.map((a) => a.chiave);

describe("avvisi dell'atleta", () => {
  it("senza nessuna richiesta gli si fa scegliere lo sport", () => {
    const esito = avvisiAtleta({ appartenenza: null }, null, OGGI);
    expect(chiavi(esito)).toEqual(["scegli_sport", "visita"]);
    expect(esito.avvisi[0].sceltaSport).toBe("aperta");
  });

  it("appena iscritto sa che sta aspettando, e può correggere lo sport", () => {
    const dati = { appartenenza: { stato: "in_attesa", sportChiesto: "Basket", richiestaIl: "2026-12-13T10:00:00" } };
    const [attesa] = avvisiAtleta(dati, null, OGGI).avvisi;
    expect(attesa.tono).toBe("attesa");
    expect(attesa.testo).toContain("Basket");
    expect(attesa.sceltaSport).toBe("chiusa");
    expect(attesa.azione).toBeUndefined();
  });

  it("dopo una settimana d'attesa gli si dice di farsi sentire", () => {
    const dati = { appartenenza: { stato: "in_attesa", sportChiesto: "Basket", richiestaIl: "2026-12-04T10:00:00" } };
    const [attesa] = avvisiAtleta(dati, null, OGGI).avvisi;
    expect(attesa.tono).toBe("attenzione");
    expect(attesa.titolo).toContain("10 giorni");
    expect(attesa.href).toMatch(/^tel:/);
  });

  it("respinto legge il motivo e chi chiamare", () => {
    const dati = { appartenenza: { stato: "rifiutata", sportChiesto: "Calcio", motivoRifiuto: "Squadra al completo." } };
    const [a] = avvisiAtleta(dati, null, OGGI).avvisi;
    expect(a.tono).toBe("allarme");
    expect(a.testo).toContain("Motivo: Squadra al completo. Per rifarla");
  });

  it("in regola non ha avvisi, ma legge cosa è a posto", () => {
    const { avvisi, aPosto } = avvisiAtleta({ appartenenza: inSquadra, ...certificatoBuono }, inRegola, OGGI);
    expect(avvisi).toEqual([]);
    expect(aPosto).toHaveLength(4);
  });

  it("ogni cosa che manca ha il pulsante che porta dove si sistema", () => {
    const iscrizione = {
      ...inRegola,
      versatoCentesimi: 0,
      manca: ["il codice fiscale", "un numero di telefono", "la copia del certificato medico"]
    };
    const { avvisi } = avvisiAtleta({ appartenenza: inSquadra, certificatoScadenza: null }, iscrizione, OGGI);
    expect(avvisi.map((a) => a.chiave)).toEqual(["certificato", "dati", "contatti", "quota"]);
    for (const a of avvisi) {
      expect(a.azione).toBeTruthy();
      expect(a.a).toMatch(/^\/area-riservata\//);
    }
    expect(avvisi[1].testo).toBe("Manca il codice fiscale.");
  });

  it("versato l'acconto non è in ritardo fino a fine novembre", () => {
    const dati = { appartenenza: inSquadra, ...certificatoBuono };
    const conAcconto = { ...inRegola, versatoCentesimi: 5000 };
    const il = (giorno) => avvisiAtleta(dati, conAcconto, new Date(`${giorno}T10:00:00`)).avvisi[0];
    expect(il("2026-11-30")).toMatchObject({ chiave: "quota", tono: "info" });
    expect(il("2026-11-30").testo).toContain("30 novembre 2026");
    expect(il("2026-12-01").tono).toBe("attenzione");
  });

  it("quello che tocca alla segreteria non ha niente da premere", () => {
    const dati = { appartenenza: inSquadra, ...certificatoBuono, certificatoStato: "da_validare" };
    const [a] = avvisiAtleta(dati, inRegola, OGGI).avvisi;
    expect(a).toMatchObject({ chiave: "certificato", tono: "attesa", a: undefined });
    expect(a.azione).toBeUndefined();
  });

  it("senza /api/iscrizione la home si mostra lo stesso, senza la quota", () => {
    const { avvisi, aPosto } = avvisiAtleta({ appartenenza: inSquadra, ...certificatoBuono, manca: [] }, null, OGGI);
    expect(avvisi).toEqual([]);
    expect(aPosto).toHaveLength(3);
  });
});

describe("avvisi dello staff", () => {
  const opzioni = { area: "/admin", puoValidare: true };

  it("senza numeri sopra lo zero non c'è nessun avviso", () => {
    const dati = { richieste: 0, certificati: { scaduti: 0, inScadenza: 0, daValidare: 0 }, quote: { quanti: 0, senzaQuota: 0 } };
    expect(avvisiStaff(dati, opzioni)).toEqual([]);
    expect(avvisiStaff({}, opzioni)).toEqual([]);
  });

  it("i certificati scaduti sono l'unica urgenza, e vengono prima", () => {
    const voci = avvisiStaff({ richieste: 3, certificati: { scaduti: 2, inScadenza: 1, daValidare: 1 } }, opzioni);
    expect(voci.map((v) => v.chiave)).toEqual(["scaduti", "richieste", "da_validare", "in_scadenza"]);
    expect(voci.filter((v) => v.tono === "allarme").map((v) => v.chiave)).toEqual(["scaduti"]);
  });

  it("i collegamenti restano nell'area di chi guarda", () => {
    const voci = avvisiStaff({ richieste: 1, certificati: { scaduti: 1 } }, { area: "/coach", soloProprie: true });
    for (const v of voci) expect(v.a).toMatch(/^\/coach\//);
  });

  it("chi non valida i certificati non legge quanti ce ne sono da controllare", () => {
    const voci = avvisiStaff({ certificati: { daValidare: 4 } }, { area: "/coach", puoValidare: false });
    expect(voci).toEqual([]);
  });

  it("un allenatore senza squadre lo scopre dalla home", () => {
    const [prima] = avvisiStaff({ squadreAffidate: [] }, { area: "/coach" });
    expect(prima.chiave).toBe("nessuna_squadra");
    expect(avvisiStaff({ squadreAffidate: [{ id: 1 }] }, { area: "/coach" })).toEqual([]);
  });

  it("chi allena legge anche della propria iscrizione", () => {
    const voci = avvisiStaff({ propria: { manca: ["la data di nascita", "il codice fiscale"], residuoCentesimi: 1000 } }, { area: "/coach" });
    expect(voci.map((v) => v.chiave)).toEqual(["propria_dati", "propria_quota"]);
    expect(voci[0].testo).toBe("Manca la data di nascita e il codice fiscale.");
  });
});
