/**
 * I ruoli, come si chiamano e cosa fanno.
 *
 * Nell'ordine del server (server/ruoli.js, che decide cosa può fare ciascuno):
 * un ruolo che compare qui ma non lì viene accettato dal modulo e poi
 * rifiutato al salvataggio.
 */
export const RUOLI = [
  {
    valore: "admin",
    etichetta: "Amministratore",
    spiegazione: "Gestisce tutto: notizie, eventi, persone e ruoli."
  },
  {
    valore: "segreteria",
    etichetta: "Segreteria",
    spiegazione: "Iscritti, quote e certificati. Non tocca notizie ed eventi."
  },
  {
    valore: "coach",
    etichetta: "Allenatore",
    spiegazione: "Eventi e materiale delle proprie squadre, e decide chi ci entra."
  },
  {
    valore: "editor",
    etichetta: "Redattore",
    spiegazione: "Notizie, più gli eventi delle squadre a cui è associato."
  },
  {
    valore: "atleta",
    etichetta: "Atleta",
    spiegazione: "I propri dati e il calendario della squadra."
  },
  {
    valore: "socio",
    etichetta: "Socio",
    spiegazione: "Iscritto che non gioca: i propri dati e la propria quota."
  }
];

/** I ruoli che può dare chi non è amministratore: quelli di chi si iscrive. */
export const RUOLI_ISCRITTI = ["atleta", "coach", "socio"];

/**
 * Accende o spegne un ruolo fra quelli scelti.
 *
 * Atleta e socio si escludono: chi gioca è già socio, e la sua quota comprende
 * quella associativa.
 */
export function cambiaRuolo(scelti, valore) {
  if (scelti.includes(valore)) return scelti.filter((r) => r !== valore);
  const altro = { atleta: "socio", socio: "atleta" }[valore];
  return [...scelti.filter((r) => r !== altro), valore];
}

const NOME = Object.fromEntries(RUOLI.map((r) => [r.valore, r.etichetta]));

export const nomeRuolo = (ruolo) => NOME[ruolo] ?? ruolo;

/** "Allenatore e Atleta", "Segreteria, Allenatore e Atleta". */
export function elencoRuoli(ruoli) {
  const nomi = RUOLI.filter((r) => ruoli.includes(r.valore)).map((r) => r.etichetta);
  return nomi.length < 2 ? (nomi[0] ?? "") : `${nomi.slice(0, -1).join(", ")} e ${nomi.at(-1)}`;
}

/**
 * Un account visto da uno dei suoi ruoli: permessi e stato di quella vista.
 *
 * @param account  come lo rimanda adminApi, con "ruoli" e "viste"
 * @param ruolo    quello dell'indirizzo aperto; se non è suo (o se la pagina
 *                 non appartiene a nessun ruolo) vale quello detto dal server
 */
export function vistoDa(account, ruolo) {
  if (!account) return null;
  const role = account.ruoli.includes(ruolo) ? ruolo : account.role;
  const { capacita = [], stato } = account.viste[role] ?? {};
  return {
    ...account,
    role,
    stato,
    capabilities: capacita,
    canPublish: capacita.includes("notizie.pubblica")
  };
}
