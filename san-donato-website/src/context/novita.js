import { createContext, useContext } from "react";

/**
 * Quello che è arrivato mentre la pagina era aperta.
 *
 *   conti     i numeri per il menu: { richieste, certificati, fratelli, ricevute }
 *   versione  cresce ogni volta che cambia qualcosa: chi la mette fra le
 *             dipendenze di un effetto rilegge i suoi dati da solo
 *   fresche   Set delle chiavi arrivate da quando la pagina è aperta
 *
 * Fuori dal provider non cambia mai niente, e chi la usa non se ne accorge.
 */
const FERMA = { conti: {}, versione: 0, fresche: new Set() };

export const NovitaContext = createContext(FERMA);
export const useNovita = () => useContext(NovitaContext);
