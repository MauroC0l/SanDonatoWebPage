import { FaNewspaper } from "react-icons/fa";
import LineeCampo from "./LineeCampo";

/** Al posto della copertina, per una notizia che non ce l'ha. */
export default function SenzaFoto() {
  return (
    <span className="int-senza-foto" aria-hidden="true">
      <LineeCampo sport="Calcio" />
      <FaNewspaper />
    </span>
  );
}
