/* Date dei pop up, in parole: le usano la scheda Pop up e la home del pannello. */

export const giornoLeggibile = (g, conAnno = true) => new Date(`${g}T12:00:00`).toLocaleDateString("it-IT", {
  day: "numeric", month: "long", ...(conAnno ? { year: "numeric" } : {})
});

/** "Dal 12 al 17 ottobre 2026", "Solo il 17 ottobre 2026". */
export function periodoLeggibile(inizio, fine) {
  if (inizio === fine) return `Solo il ${giornoLeggibile(inizio)}`;
  const stessoAnno = inizio.slice(0, 4) === fine.slice(0, 4);
  return `Dal ${giornoLeggibile(inizio, !stessoAnno)} al ${giornoLeggibile(fine)}`;
}

/** Fra quanti giorni, da oggi: "oggi", "domani", "fra 5 giorni". */
export function fraQuanto(oggi, giorno) {
  const giorni = Math.round((new Date(`${giorno}T12:00:00Z`) - new Date(`${oggi}T12:00:00Z`)) / 86400000);
  if (giorni <= 0) return "oggi";
  if (giorni === 1) return "domani";
  return `fra ${giorni} giorni`;
}

/** Il giorno di oggi a Roma, "AAAA-MM-GG": lo stesso conto che fa il server. */
export function oggiRoma(adesso = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(adesso);
}
