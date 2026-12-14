import { useEffect, useState } from "react";
import { FaUserShield } from "react-icons/fa";
import { getConsensi, rispondiConsensi } from "../../api/adminApi";
import { useDialoghi } from "../../context/dialoghi";
import { useNovita } from "../../context/novita";
import { CONSENSI } from "../../data/consensi";
import VoceConsenso from "../Interna/VoceConsenso";

const giorno = (iso) => new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });

/**
 * Le proprie risposte sulla privacy, e il modo di cambiarle. Un consenso che
 * non si può ritirare non è un consenso: basta un tocco, e vale subito.
 */
export default function RiquadroPrivacy() {
  const { avvisa, conferma } = useDialoghi();
  const { versione } = useNovita();
  const [stato, setStato] = useState(null);
  const [invio, setInvio] = useState(false);

  useEffect(() => {
    let attivo = true;
    // È un di più nel profilo: se non si legge, il riquadro non c'è
    getConsensi().then((s) => { if (attivo) setStato(s); }).catch(() => {});
    return () => { attivo = false; };
  }, [versione]);

  // Chi sta solo in segreteria ha letto l'informativa e basta: niente da cambiare
  if (!stato || stato.voci.length < 2) return null;

  const cambia = async (voce, risposta, data) => {
    if (data.accettato === risposta) return;

    if (voce.tipo === "salute" && !risposta) {
      const ok = await conferma({
        titolo: "Ritirare il consenso sul certificato?",
        testo: "Il certificato medico che hai caricato viene cancellato, e senza certificato non si può giocare. "
          + "Se cambi idea dovrai caricarlo di nuovo.",
        conferma: "Ritira e cancella",
        pericolo: true
      });
      if (!ok) return;
    }

    setInvio(true);
    try {
      setStato(await rispondiConsensi({ risposte: { [voce.tipo]: risposta }, genitore: data.genitore }));
      avvisa(risposta ? "Consenso dato." : "Consenso ritirato.", risposta ? "ok" : "info");
    } catch (err) {
      avvisa(err.message || "Salvataggio non riuscito.", "errore");
    } finally {
      setInvio(false);
    }
  };

  const daGenitore = stato.voci.find((v) => v.genitore)?.genitore;

  return (
    <section className="adm-panel" id="privacy">
      <h2 className="adm-panel-title"><FaUserShield aria-hidden="true" /> Privacy</h2>
      {daGenitore && (
        <p className="adm-hint">Ha risposto {daGenitore.nome} ({daGenitore.parentela.toLowerCase()}).</p>
      )}
      <div className="cns-elenco">
        {CONSENSI.voci.filter((v) => !v.obbligatorio).map((voce) => {
          const data = stato.voci.find((s) => s.tipo === voce.tipo);
          if (!data) return null;
          return (
            <VoceConsenso
              key={voce.tipo}
              voce={voce}
              valore={data.accettato ?? undefined}
              onRisposta={(r) => cambia(voce, r, data)}
              disabilitato={invio}
              nota={data.quando ? `Risposta del ${giorno(data.quando)}` : null}
            />
          );
        })}
      </div>
    </section>
  );
}
