import { useEffect, useMemo, useRef, useState } from "react";
import { getNovita, dimenticaLetture, AuthError, SALVATO } from "../api/adminApi";
import { creaConfronto, raccontaNovita } from "../utils/novita";
import { useAuth } from "./auth";
import { useArea } from "./area";
import { useDialoghi } from "./dialoghi";
import { NovitaContext } from "./novita";

/*
 * Ogni quanto si chiede. Quindici secondi è "subito" per chi guarda la
 * pagina, e sul piano gratuito ci sta con larghezza (i conti sono in
 * MESSA-ONLINE.md, "Notifiche dal vivo"). In una scheda che non si vede basta
 * una volta al minuto, per il numero nel titolo.
 *
 * Dopo mezz'ora senza toccare niente ci si ferma: una pagina dimenticata
 * aperta terrebbe acceso il database tutta la notte, e le ore gratuite al
 * mese sono contate. Al primo movimento si riparte, e si chiede subito.
 */
const IN_VISTA = 15_000;
const NASCOSTA = 60_000;
const DIMENTICATA = 30 * 60_000;

/** Gli avvisi restano il tempo di alzare gli occhi dal foglio. */
const DURATA = 12_000;

export default function NovitaProvider({ children }) {
  const { user, ricarica } = useAuth();
  const { avvisa } = useDialoghi();
  const area = useArea();

  const [stato, setStato] = useState({ conti: {}, versione: 0 });
  const [fresche, setFresche] = useState(() => new Set());

  // L'effetto qui sotto vive quanto la pagina: legge sempre l'ultima versione
  const adesso = useRef({});
  useEffect(() => { adesso.current = { user, ricarica, avvisa, area }; });

  useEffect(() => {
    let vivo = true;
    let timer = null;
    let inCorso = false;
    let ancora = false;
    let fermo = false;
    let errori = 0;
    let ultimoGesto = Date.now();
    let ultima = null;
    const nuoveFra = creaConfronto();

    const titolo = document.title;
    let nonGuardate = 0;

    const arrivata = (novita) => {
      const testo = JSON.stringify(novita);
      if (testo === ultima) return;
      const prima = ultima === null;
      ultima = testo;

      const nuove = nuoveFra(novita.voci);

      // Qualcuno ha cambiato ruoli o stato a questo account: si rilegge chi è
      const ora = adesso.current;
      const cambiato = novita.stato !== ora.user?.stato || novita.ruoli.join() !== ora.user?.ruoli.join();
      if (cambiato) ora.ricarica().catch(() => {});

      // La prima volta si prende nota e basta: non è arrivato niente
      if (prima) {
        setStato({ conti: novita.conti, versione: 0 });
        return;
      }

      // Le letture ricordate per un minuto (adminApi) adesso sono vecchie
      dimenticaLetture();
      setStato((s) => ({ conti: novita.conti, versione: s.versione + 1 }));

      if (nuove.length === 0) return;
      setFresche((f) => new Set([...f, ...nuove.map((v) => v.chiave)]));
      for (const { testo: frase, tono, a } of raccontaNovita(nuove, ora.area)) {
        ora.avvisa(frase, tono, { durata: DURATA, azione: { testo: "Apri", a } });
      }
      if (document.hidden) {
        nonGuardate += nuove.length;
        document.title = `(${nonGuardate}) ${titolo}`;
      }
    };

    const programma = () => {
      clearTimeout(timer);
      if (!vivo) return;
      fermo = Date.now() - ultimoGesto > DIMENTICATA;
      if (fermo) return;
      // Se il server non risponde si insiste sempre meno, fino a otto volte più piano
      const attesa = (document.hidden ? NASCOSTA : IN_VISTA) * Math.min(8, 2 ** errori);
      timer = setTimeout(chiedi, attesa);
    };

    const chiedi = async () => {
      // Una domanda già partita può non sapere dell'ultimo salvataggio: si rifà
      if (inCorso) { ancora = true; return; }
      inCorso = true;
      ancora = false;
      try {
        const novita = await getNovita();
        errori = 0;
        if (vivo) arrivata(novita);
      } catch (err) {
        /* Sessione scaduta: ci si ferma in silenzio. Portare al login da qui
           farebbe perdere il testo a chi sta scrivendo una notizia; se ne
           accorgerà la prossima cosa che fa. */
        if (err instanceof AuthError) vivo = false;
        errori += 1;
      } finally {
        inCorso = false;
        if (ancora && vivo) chiedi(); else programma();
      }
    };

    const gesto = () => {
      ultimoGesto = Date.now();
      if (fermo) chiedi();
    };
    const tornata = () => {
      if (document.hidden) return programma();
      nonGuardate = 0;
      document.title = titolo;
      ultimoGesto = Date.now();
      return chiedi();
    };

    // Dopo un salvataggio si chiede subito: un attimo, se ne arriva più d'uno
    const salvato = () => {
      clearTimeout(timer);
      timer = setTimeout(chiedi, 250);
    };

    const GESTI = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"];
    for (const g of GESTI) window.addEventListener(g, gesto, { passive: true });
    document.addEventListener("visibilitychange", tornata);
    window.addEventListener(SALVATO, salvato);
    chiedi();

    return () => {
      vivo = false;
      clearTimeout(timer);
      for (const g of GESTI) window.removeEventListener(g, gesto);
      document.removeEventListener("visibilitychange", tornata);
      window.removeEventListener(SALVATO, salvato);
      document.title = titolo;
    };
  }, []);

  const valore = useMemo(() => ({ ...stato, fresche }), [stato, fresche]);
  return <NovitaContext.Provider value={valore}>{children}</NovitaContext.Provider>;
}
