/**
 * Il testo di una notizia da mandare al server, se va mandato.
 *
 * L'editor riscrive a modo suo l'HTML che riceve, e quello che non conosce lo
 * butta. Se chi lavora ha cambiato solo il titolo o la copertina, il testo
 * non si manda affatto: nel database resta l'originale, e non c'è modo di
 * rovinare una parte dell'articolo che nessuno ha toccato.
 *
 * "partenza" è il testo come l'editor l'ha riscritto all'apertura, non quello
 * del database: è l'unico con cui il confronto ha senso.
 */
export function testoDaMandare({ nuova, testo, partenza }) {
  return nuova || testo !== partenza ? { content: testo } : {};
}
