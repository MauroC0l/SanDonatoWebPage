/** "sab 19 dic", con il giorno grande. Il colore è quello della squadra. */
export default function DataGrande({ quando, colore }) {
  const d = new Date(quando);
  return (
    <span className="int-data" style={colore ? { "--int-colore": colore } : undefined}>
      <span>{d.toLocaleDateString("it-IT", { weekday: "short" })}</span>
      <strong>{d.getDate()}</strong>
      <span>{d.toLocaleDateString("it-IT", { month: "short" })}</span>
    </span>
  );
}
