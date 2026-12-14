import { useEffect, useState } from "react";
import { FaCheckCircle, FaExclamationCircle, FaLifeRing } from "react-icons/fa";
import { faiCopiaAdesso, getCopie } from "../../api/adminApi";
import { useDialoghi } from "../../context/dialoghi";
import { useNovita } from "../../context/novita";
import { byteLeggibili } from "../../utils/byte";
import { quantoFa } from "../../utils/fraQuanto";

/**
 * Le copie di sicurezza del database, nella scheda Spese sito: quando è stata
 * fatta l'ultima, e cosa manca se non partono. Si fanno da sole ogni settimana;
 * il pulsante serve prima di un'operazione delicata.
 */
export default function CopieDatabase() {
  const { avvisa } = useDialoghi();
  const { versione } = useNovita();
  const [stato, setStato] = useState(null);
  const [occupato, setOccupato] = useState(false);

  useEffect(() => {
    let attivo = true;
    getCopie().then((s) => { if (attivo) setStato(s); }).catch(() => {});
    return () => { attivo = false; };
  }, [versione]);

  if (!stato) return null;

  const fai = async () => {
    setOccupato(true);
    try {
      setStato(await faiCopiaAdesso());
      avvisa("Copia fatta.");
    } catch (err) {
      avvisa(err.message, "errore");
      setStato(await getCopie().catch(() => stato));
    } finally {
      setOccupato(false);
    }
  };

  const aPosto = !stato.manca && !stato.inRitardo && !stato.errore;

  return (
    <section className="adm-sezione" aria-labelledby="spe-copie">
      <div className="adm-sezione-testa">
        <div>
          <h2 className="adm-sezione-titolo" id="spe-copie"><FaLifeRing aria-hidden="true" /> Copie di sicurezza</h2>
          <p className="adm-sezione-sotto">
            Una volta alla settimana il sito copia tutto il database, lo cifra e lo mette nell&apos;archivio riservato.
            Tiene le ultime {stato.tenute}.
          </p>
        </div>
      </div>
      <div className="adm-panel spe-copie">
        <span className={`spe-stato is-${aPosto ? "ok" : "manca"}`}>
          {aPosto ? <FaCheckCircle aria-hidden="true" /> : <FaExclamationCircle aria-hidden="true" />}
          {stato.manca ? "Non attive"
            : stato.errore ? "L'ultima non è riuscita"
              : !stato.ultima ? "Ancora nessuna"
                : stato.inRitardo ? "In ritardo" : "A posto"}
        </span>
        <p>
          {stato.manca && <>Manca {stato.manca}. Finché non c&apos;è, meglio non inserire dati veri. </>}
          {stato.errore && <>Motivo: {stato.errore.errore}. </>}
          {stato.ultima
            ? <>L&apos;ultima è di {quantoFa(stato.ultima.quando)}: {stato.ultima.righe.toLocaleString("it-IT")} righe, {byteLeggibili(stato.ultima.byte)}.</>
            : !stato.manca && <>Non ce n&apos;è ancora nessuna: la prima parte stanotte, o adesso se vuoi.</>}
        </p>
        {!stato.manca && (
          <button type="button" className="adm-btn adm-btn-ghost" onClick={fai} disabled={occupato}>
            {occupato ? "Un momento…" : "Fai una copia adesso"}
          </button>
        )}
      </div>
    </section>
  );
}
