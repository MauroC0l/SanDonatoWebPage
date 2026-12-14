/**
 * I dati nuovi dentro a un modulo aperto, senza toccare quello che si scrive.
 *
 * Le pagine si aggiornano da sole quando qualcosa cambia (NovitaProvider). In
 * un elenco basta rileggere; in un modulo, sostituire i campi cancellerebbe il
 * testo sotto alle dita. Quindi campo per campo: chi non è stato toccato
 * prende il valore nuovo, chi è stato toccato resta com'è.
 *
 * @param scritto  i campi adesso
 * @param prima    i campi come erano arrivati l'ultima volta dal server
 * @param dopo     i campi come arrivano adesso
 */
export function fondiModulo(scritto, prima, dopo) {
  return Object.fromEntries(Object.keys(dopo).map((campo) => [
    campo, scritto[campo] === prima[campo] ? dopo[campo] : scritto[campo]
  ]));
}
