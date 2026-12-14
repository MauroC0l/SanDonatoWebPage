/**
 * Una persona, più ruoli (chiesto il 14 dicembre 2026).
 *
 * Chi allena e gioca, o sta in segreteria e allena, ha un account solo con
 * tutti i suoi ruoli. Ne usa UNO PER VOLTA: la "vista". La sceglie dalla
 * pillola nella barra in alto, e la dice l'indirizzo della pagina — /coach,
 * /segreteria, /area-riservata. Il browser la manda a ogni richiesta con
 * l'intestazione X-Vista, qui si controlla che quel ruolo ce l'abbia davvero,
 * e da lì in poi req.utente.ruolo è quello: permessi, home e novità sono
 * quelli della vista, senza che nessun endpoint debba saperne niente.
 *
 * Perché una vista e non la somma dei permessi: chi guarda da allenatore deve
 * vedere quello che vede un allenatore, altrimenti la pagina direbbe una cosa
 * e il ruolo scritto sopra un'altra. Non è un confine di sicurezza: si cambia
 * vista quando si vuole. Il confine è l'elenco dei ruoli, e lo scrive solo
 * chi ha "utenti.gestisci".
 *
 * In tabella: utenti.ruolo è il primo dell'ordine qui sotto, gli altri stanno
 * in utenti.altri_ruoli. Chi ne ha uno solo ha la stessa riga di prima.
 */

import { sql } from "drizzle-orm";
import { utenti } from "../db/schema.js";

/*
 * Da chi vede di più a chi vede di meno. Il primo che una persona ha è quello
 * con cui entra se non ha mai scelto, e quello usato quando la richiesta non
 * dice la vista: un certificato aperto in una scheda nuova (/api/file/:id) è
 * un collegamento, e i collegamenti non portano intestazioni.
 */
export const RUOLI = ["admin", "segreteria", "coach", "editor", "atleta", "socio"];

/**
 * Nell'ordine qui sopra e senza doppioni.
 *
 * Atleta e socio insieme non hanno senso: chi gioca è già socio, e la sua
 * quota comprende quella associativa. Resta atleta.
 */
export const ordinaRuoli = (ruoli) => RUOLI.filter((r) => ruoli.includes(r) && !(r === "socio" && ruoli.includes("atleta")));

/** Tutti i ruoli di un account: vale per req.utente e per una riga di utenti. */
export function ruoliDi(account) {
  if (!account) return [];
  return ordinaRuoli(account.ruoli ?? [account.ruolo, ...(account.altriRuoli ?? [])]);
}

/**
 * Ha questo ruolo, qualunque sia la vista?
 *
 * Per le domande sulla PERSONA — chi deve la quota degli allenatori, chi può
 * iscriversi a uno sport — e non su cosa sta guardando adesso.
 */
export const haRuolo = (account, ruolo) => ruoliDi(account).includes(ruolo);

/** La stessa domanda, dentro a un'interrogazione. */
export const conRuolo = (ruolo) =>
  sql`(${utenti.ruolo} = ${ruolo} or ${ruolo} = any(${utenti.altriRuoli}))`;

/** Il ruolo con cui guardare: quello chiesto, se ce l'ha, altrimenti il primo. */
export function vistaPer(ruoli, chiesta) {
  return ruoli.includes(chiesta) ? chiesta : ruoli[0];
}

/**
 * Lo stato dell'account, visto da quel ruolo.
 *
 * "In attesa" vuol dire in attesa di una squadra in cui giocare: riguarda
 * l'atleta. Un allenatore che si è iscritto anche a pallavolo non può
 * restare fuori dal suo pannello finché qualcuno non gli trova posto.
 */
export function statoPer(ruolo, stato) {
  return stato === "in_attesa" && ruolo !== "atleta" ? "attivo" : stato;
}
