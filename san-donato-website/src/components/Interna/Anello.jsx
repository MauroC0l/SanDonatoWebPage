const RAGGIO = 42;
const GIRO = 2 * Math.PI * RAGGIO;

/** Una percentuale come anello che si chiude: verde quando è arrivato in fondo. */
export default function Anello({ percento, etichetta }) {
  return (
    <span className={`int-anello ${percento >= 100 ? "is-piena" : ""}`} role="img" aria-label={etichetta}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="int-anello-fondo" cx="50" cy="50" r={RAGGIO} />
        {percento > 0 && (
          <circle
            className="int-anello-pieno"
            cx="50" cy="50" r={RAGGIO}
            strokeDasharray={GIRO}
            strokeDashoffset={GIRO * (1 - percento / 100)}
          />
        )}
      </svg>
      <strong aria-hidden="true">{percento}%</strong>
    </span>
  );
}
