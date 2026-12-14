import { SPORT } from "../../utils/sport";

/**
 * Lo sport con la sua icona e il suo colore. Quello che sport non è ("Altro",
 * fra le notizie) resta un'etichetta grigia.
 *
 * @param conta  quanti sono, davanti al nome
 * @param testo  al posto del nome dello sport: quello di una squadra
 */
export default function ChipSport({ sport, conta, testo }) {
  if (!SPORT[sport]) return <span className="adm-sport-tag">{testo ?? sport}</span>;
  const { nome, Icona, colore, fondo } = SPORT[sport];
  return (
    <span className="int-sport" style={{ color: colore, backgroundColor: fondo }}>
      <Icona aria-hidden="true" /> {conta != null && <strong>{conta}</strong>} {testo ?? nome}
    </span>
  );
}
