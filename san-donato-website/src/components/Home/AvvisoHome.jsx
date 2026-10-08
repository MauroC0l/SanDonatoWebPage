import { useCallback, useEffect, useState } from "react";
import { getAvvisoHome } from "../../api/API.mjs";
import AvvisoPopup from "../AvvisoPopup";

/**
 * Il pop up che si apre a ogni ingresso nella home, se ce n'è uno.
 *
 * Lo decide il pannello (scheda "Pop up"): qui si chiede soltanto quale
 * è in corso oggi. Se la richiesta non va a buon fine la home resta
 * com'è, senza pop up e senza messaggi: un avviso mancato non è un
 * guasto da segnalare a chi visita.
 */
export default function AvvisoHome() {
  const [avviso, setAvviso] = useState(null);

  useEffect(() => {
    let vivo = true;
    getAvvisoHome()
      .then((a) => { if (vivo) setAvviso(a); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);

  const chiudi = useCallback(() => setAvviso(null), []);

  if (!avviso) return null;
  return <AvvisoPopup avviso={avviso} onChiudi={chiudi} />;
}
