/**
 * Lettore del calendario della pallavolo mista US ACLI (ivl.usacli.it).
 *
 * Riceve le righe di UN girone, come le restituisce /PartiteData (vedi
 * ../usacli.js), e le porta nella forma comune a tutti i formati.
 *
 * Campi usati:
 *   id                      numero della gara (stabile da una lettura all'altra)
 *   DataGioco               "AAAA-MM-GG hh:mm:ss", ora di Torino, già spostata
 *                           se la partita è rinviata
 *   squadra_casa_name, squadra_ospite_name
 *   Palestra, Palestra_indirizzo, palestrarinvio_*   dove si gioca
 *   Info, note_partita      note ("Rinviata", …)
 *   ris_set_*, ris_punti{1..5}set_*                  risultato e parziali
 *
 * Tutto il resto della riga (arbitri, referti, provvedimenti) non passa di
 * qui.
 */

import { istanteRoma } from "../orario.js";

const DATA_ORA = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/;

const pulito = (v) => String(v ?? "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "")
  // \s comprende anche lo spazio unificatore che arriva dall'HTML
  .replace(/\s+/g, " ").trim();

const intero = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : null;
};

function quando(r) {
  const testo = r.DataGioco || r.data_orario_rinvio || r.data_orario;
  const m = DATA_ORA.exec(String(testo ?? ""));
  if (!m) return null;

  const giorno = { anno: Number(m[1]), mese: Number(m[2]), giorno: Number(m[3]) };
  // Un'ora a mezzanotte è una partita senza orario, non una partita a mezzanotte
  const ora = m[4] && !(m[4] === "00" && m[5] === "00") ? { ore: Number(m[4]), minuti: Number(m[5]) } : null;
  return { inizio: istanteRoma(giorno, ora ?? {}), tuttoIlGiorno: !ora };
}

function dove(r) {
  const [nome, indirizzo] = r.palestrarinvio_name
    ? [r.palestrarinvio_name, r.palestrarinvio_indirizzo]
    : [r.Palestra ?? r.palestra1_name, r.Palestra_indirizzo ?? r.palestra1_indirizzo];
  const parti = [pulito(nome), pulito(indirizzo)].filter(Boolean);
  return parti.length ? parti.join(", ") : null;
}

function esito(r) {
  const parziali = [];
  for (let set = 1; set <= 5; set++) {
    const casa = intero(r[`ris_punti${set}set_casa`]);
    const ospite = intero(r[`ris_punti${set}set_ospite`]);
    if (casa === null || ospite === null || (casa === 0 && ospite === 0)) continue;
    parziali.push(`${casa}-${ospite}`);
  }

  const setCasa = intero(r.ris_set_casa);
  const setOspite = intero(r.ris_set_ospite);
  const giocata = setCasa !== null && setOspite !== null && (setCasa > 0 || setOspite > 0);

  return {
    risultato: giocata ? `${setCasa} - ${setOspite}` : null,
    parziali: parziali.length ? parziali.join(", ") : null
  };
}

/**
 * Tutte le partite di un girone, di tutte le squadre.
 *
 * @param righe le righe di /PartiteData di quel girone
 * @returns {{ titolo: string|null, partite: Array<object> }}
 */
export function leggiUsacliPallavolo(righe) {
  if (!Array.isArray(righe)) throw new Error("Il girone USACLI non è arrivato come elenco di partite.");

  const prima = righe[0];
  const titolo = prima ? [pulito(prima.Campionato), pulito(prima.GironeName)].filter(Boolean).join(" · ") || null : null;
  const partite = [];

  for (const r of righe) {
    const casa = pulito(r.squadra_casa_name);
    const ospite = pulito(r.squadra_ospite_name);
    const momento = quando(r);
    if (r.id == null || !casa || !ospite || !momento) continue;

    const note = [pulito(r.Info), pulito(r.note_partita)].filter(Boolean).join(" · ");

    partite.push({
      numero: String(r.id),
      inizio: momento.inizio,
      tuttoIlGiorno: momento.tuttoIlGiorno,
      casa,
      ospite,
      luogo: dove(r),
      note: note || null,
      ...esito(r)
    });
  }

  return { titolo, partite };
}
