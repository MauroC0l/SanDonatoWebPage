import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaExclamationCircle } from "react-icons/fa";
import { getCruscotto, AuthError } from "../../api/adminApi";
import { useAuth } from "../../context/auth";
import { useArea } from "../../context/area";
import { useNovita } from "../../context/novita";
import { Testata, Riquadro, Avvisi, Appuntamenti, Notizie, HomeInAttesa } from "../HomeInterna/HomeInterna";
import { Segreteria, DaLeggere } from "../HomeInterna/Societa";
import { avvisiPropri } from "../HomeInterna/avvisiStaff";

/**
 * La home di chi è iscritto e non gioca: la sua iscrizione, la sua quota, e
 * quello che succede in società.
 */
export default function HomeSocio() {
  const navigate = useNavigate();
  const { user, sessionExpired } = useAuth();
  const area = useArea();
  const { versione } = useNovita();

  const [dati, setDati] = useState(null);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState("");
  const [adesso] = useState(() => new Date());

  const gestisciErrore = useCallback((err) => {
    if (err instanceof AuthError) {
      sessionExpired();
      navigate("/login", { replace: true });
      return;
    }
    setErrore(err.message || "Caricamento non riuscito.");
  }, [navigate, sessionExpired]);

  useEffect(() => {
    let attivo = true;
    getCruscotto()
      .then((c) => { if (attivo) setDati(c); })
      .catch((err) => { if (attivo) gestisciErrore(err); })
      .finally(() => { if (attivo) setCaricamento(false); });
    return () => { attivo = false; };
  }, [gestisciErrore, versione]);

  if (caricamento) return <HomeInAttesa />;
  if (!dati) {
    return (
      <div className="adm-page">
        <div className="adm-alert adm-alert-error" role="alert">
          <FaExclamationCircle /> <span>{errore || "Non riesco a leggere i tuoi dati."}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="adm-page hi">
      <Testata ruolo="Socio" nome={(user?.name ?? "").split(" ")[0]} adesso={adesso}>
        Qui trovi la tua iscrizione e quello che succede in Polisportiva.
      </Testata>

      <div className="hi-colonne">
        <div className="hi-colonna">
          <Avvisi
            avvisi={avvisiPropri(dati.propria, { area, tono: "attenzione" })}
            vuoto="Iscrizione completa e quota in regola."
          />

          <Riquadro id="hi-prossimi" titolo="I prossimi appuntamenti" azione={{ a: "/calendario", testo: "Tutto il calendario" }}>
            {dati.appuntamenti.length === 0
              ? <p className="hi-nota">Niente in programma, per ora. Partite e appuntamenti sociali compaiono qui.</p>
              : <Appuntamenti eventi={dati.appuntamenti} adesso={adesso} />}
          </Riquadro>
        </div>

        <div className="hi-colonna">
          <Segreteria adesso={adesso} />
          {dati.notizie?.length > 0 && (
            <Riquadro id="hi-notizie" titolo="Dalla Polisportiva" azione={{ a: "/news", testo: "Tutte le notizie" }}>
              <Notizie notizie={dati.notizie} adesso={adesso} linkDi={(n) => `/news/${n.id}`} />
            </Riquadro>
          )}
          <DaLeggere documenti={dati.documenti} />
        </div>
      </div>
    </div>
  );
}
