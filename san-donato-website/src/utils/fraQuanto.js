/**
 * Fra quanto, detto come lo direbbe una persona: "Oggi", "Domani", "Fra 5
 * giorni". Si contano le mezzanotti e non le ore: una partita di domattina è
 * domani anche alle undici di sera.
 *
 * Null se è passato, o se manca più di un mese: lì la data dice di più.
 */
export function fraQuanto(quando, adesso) {
  const mezzanotte = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const giorni = Math.round((mezzanotte(new Date(quando)) - mezzanotte(adesso)) / 86400000);

  if (giorni < 0 || giorni > 30) return null;
  if (giorni === 0) return "Oggi";
  if (giorni === 1) return "Domani";
  return `Fra ${giorni} giorni`;
}

/** Il contrario: "oggi", "ieri", "5 giorni fa"; oltre il mese, la data. */
export function quantoFa(quando, adesso = new Date()) {
  const mezzanotte = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const giorni = Math.round((mezzanotte(adesso) - mezzanotte(new Date(quando))) / 86400000);
  if (giorni <= 0) return "oggi";
  if (giorni === 1) return "ieri";
  if (giorni <= 30) return `${giorni} giorni fa`;
  return `il ${new Date(quando).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })}`;
}
