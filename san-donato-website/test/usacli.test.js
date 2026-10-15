import { describe, it, expect } from "vitest";
import { idUsacli, indirizzoUsacli } from "../server/calendari/usacli.js";
import { leggiUsacliPallavolo } from "../server/calendari/formati/usacli-pallavolo.js";
import { nostrePartite } from "../server/calendari/partite.js";

/* Righe nella forma di /PartiteData, ridotte ai campi che il lettore usa.
   Nomi e palestre come quelli veri del girone Misto Classic A2 (ottobre
   2026); niente arbitri né referti, che il lettore non deve toccare. */
const base = {
  girone_id: 816,
  Campionato: "Misto Classic 26/27",
  GironeName: "Classic-Qual.A2",
  Info: "",
  note_partita: null,
  palestrarinvio_name: null,
  palestrarinvio_indirizzo: null,
  ris_set_casa: null,
  ris_set_ospite: null
};

const RIGHE = [
  {
    ...base, id: 36080, DataGioco: "2026-10-27 21:15:00",
    squadra_casa_name: "P.S.D. Hakalunu", squadra_ospite_name: "FRANCO (TVM21)",
    Palestra: "Pal. Cartiera", Palestra_indirizzo: "Via Fossano, 8 Torino"
  },
  {
    ...base, id: 36084, DataGioco: "2026-11-06 21:00:00",
    squadra_casa_name: "SANBE", squadra_ospite_name: "P.S.D. Hakalunu",
    Palestra: "Pal San Benedetto", Palestra_indirizzo: "Via Sestriere 32 Torino",
    ris_set_casa: 1, ris_set_ospite: 3,
    ris_punti1set_casa: 25, ris_punti1set_ospite: 20,
    ris_punti2set_casa: 18, ris_punti2set_ospite: 25,
    ris_punti3set_casa: 22, ris_punti3set_ospite: 25,
    ris_punti4set_casa: 19, ris_punti4set_ospite: 25,
    ris_punti5set_casa: 0, ris_punti5set_ospite: 0
  },
  {
    // Rinviata in un'altra palestra: vale quella del rinvio
    ...base, id: 36089, DataGioco: "2026-11-20 20:30:00", Info: "Rinviata",
    squadra_casa_name: "P.S.D. Hakalunu", squadra_ospite_name: "Casalborgone ASD",
    Palestra: "Pal. Cartiera", Palestra_indirizzo: "Via Fossano, 8 Torino",
    palestrarinvio_name: "Casalborgone sm", palestrarinvio_indirizzo: "Via Roma 1 Casalborgone"
  },
  {
    // Partita fra altre due squadre: il lettore la restituisce, il filtro no
    ...base, id: 36079, DataGioco: "2026-10-29 21:30:00",
    squadra_casa_name: "THE GOAT", squadra_ospite_name: "SANBE",
    Palestra: "Solare", Palestra_indirizzo: "Piazza Innovazione, SN Cambiano"
  }
];

describe("calendario US ACLI: il collegamento", () => {
  it("tiene il territorio e i filtri impostati, scarta quelli a null", () => {
    expect(idUsacli("https://ivl.usacli.it/CalendarioView?pubblicato=1&CalendarioPubblico=1&territorio_id=1&girone_id=null"))
      .toBe("territorio_id=1");
    expect(idUsacli("https://ivl.usacli.it/CalendarioView/?girone_id=816&territorio_id=1&campionato_id=null&societa_id=40"))
      .toBe("territorio_id=1&girone_id=816&societa_id=40");
    expect(idUsacli("territorio_id=3")).toBe("territorio_id=3");
  });

  it("rifiuta collegamenti di altri siti o senza territorio", () => {
    expect(idUsacli("https://drive.google.com/drive/folders/1tcFC84gw3exaGoJ5AGydBMOp4KN6h1Hm")).toBeNull();
    expect(idUsacli("https://ivl.usacli.it/CalendarioView?pubblicato=1&girone_id=816")).toBeNull();
    expect(idUsacli("https://usacli.it.esempio.com/CalendarioView?territorio_id=1")).toBeNull();
    expect(idUsacli("")).toBeNull();
  });

  it("ricostruisce la pagina da aprire", () => {
    expect(indirizzoUsacli("territorio_id=1"))
      .toBe("https://ivl.usacli.it/CalendarioView?pubblicato=1&CalendarioPubblico=1&territorio_id=1");
  });
});

describe("calendario US ACLI: le partite", () => {
  const { titolo, partite } = leggiUsacliPallavolo(RIGHE);

  it("dà al girone il nome di campionato e girone", () => {
    expect(titolo).toBe("Misto Classic 26/27 · Classic-Qual.A2");
    expect(partite).toHaveLength(4);
  });

  it("legge data e ora come ora di Torino", () => {
    const prima = partite.find((p) => p.numero === "36080");
    // 21:15 del 27 ottobre a Torino (ora solare) = 20:15 UTC
    expect(prima.inizio.toISOString()).toBe("2026-10-27T20:15:00.000Z");
    expect(prima.tuttoIlGiorno).toBe(false);
    expect(prima.luogo).toBe("Pal. Cartiera, Via Fossano, 8 Torino");
  });

  it("scrive risultato e parziali come il resto del sito", () => {
    const giocata = partite.find((p) => p.numero === "36084");
    expect(giocata.risultato).toBe("1 - 3");
    expect(giocata.parziali).toBe("25-20, 18-25, 22-25, 19-25");
    expect(partite.find((p) => p.numero === "36080").risultato).toBeNull();
  });

  it("una partita rinviata si gioca nella palestra del rinvio, con la nota", () => {
    const rinviata = partite.find((p) => p.numero === "36089");
    expect(rinviata.luogo).toBe("Casalborgone sm, Via Roma 1 Casalborgone");
    expect(rinviata.note).toBe("Rinviata");
  });

  it("con il nome della società trova solo le nostre, e capisce dove si gioca in casa", () => {
    const gruppi = nostrePartite(partite, { nomiNostri: ["P.S.D."], palestreCasa: ["Cartiera"] });
    expect([...gruppi.keys()]).toEqual(["P.S.D. Hakalunu"]);

    const nostre = gruppi.get("P.S.D. Hakalunu");
    expect(nostre.map((p) => p.numero)).toEqual(["36080", "36084", "36089"]);
    expect(nostre.find((p) => p.numero === "36080").inCasa).toBe(true);
    expect(nostre.find((p) => p.numero === "36084").inCasa).toBe(false);
    // Rinviata fuori dalla Cartiera: non è più in casa
    expect(nostre.find((p) => p.numero === "36089").inCasa).toBe(false);
  });

  it("si ferma se non riceve un elenco", () => {
    expect(() => leggiUsacliPallavolo({ rows: [] })).toThrow();
  });
});
