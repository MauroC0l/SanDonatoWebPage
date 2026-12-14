/**
 * Dove abita ciascun ruolo dentro al sito.
 *
 * L'indirizzo dice chi sei: /segreteria/atleti, /coach/eventi,
 * /editor/notizie, /admin/utenti. Un atleta sta sotto /area-riservata, che si
 * chiama con parole sue — "atleta" nell'indirizzo suonerebbe come
 * un'etichetta appiccicata addosso, e la sua area non amministra nulla. Chi è
 * socio senza giocare sta sotto /socio: il pannello, con le sole voci sue.
 *
 * Per chi ha più ruoli è anche il modo in cui si sceglie con quale guardare:
 * la pillola nella barra porta da /coach a /area-riservata, e tutto il resto
 * — permessi, menu, richieste al server — segue l'indirizzo.
 *
 * Le aree condividono sessione, API e schermate: cambia il prefisso e cambia
 * cosa si vede, perché le sezioni restano quelle che il ruolo può usare. Non
 * è una misura di sicurezza — il prefisso lo può scrivere chiunque — ma il
 * motivo per cui un allenatore non si ritrova "admin" nella barra degli
 * indirizzi di una pagina che è sua.
 *
 * Il calcolo sta qui e non sparso nei componenti perché lo fanno in tanti: il
 * login per sapere dove mandare chi entra, ogni collegamento interno del
 * pannello, e le radici per rimbalzare chi si presenta nell'area sbagliata.
 */

export const AREA_ATLETA = "/area-riservata";

const AREE = {
  admin: "/admin",
  segreteria: "/segreteria",
  editor: "/editor",
  coach: "/coach",
  atleta: AREA_ATLETA,
  socio: "/socio"
};

/** I prefissi che portano al pannello, atleti esclusi. */
export const PREFISSI_STAFF = ["/admin", "/segreteria", "/editor", "/coach", "/socio"];

/** L'area di questo ruolo. */
export function areaDi(ruolo) {
  return AREE[ruolo] ?? AREE.admin;
}

/** Il ruolo a cui appartiene un indirizzo, o null fuori dall'area riservata. */
export function ruoloDi(pathname) {
  const prefisso = `/${String(pathname).split("/")[1] ?? ""}`;
  return Object.keys(AREE).find((r) => AREE[r] === prefisso) ?? null;
}

/*
 * L'ultimo ruolo usato su questo dispositivo: chi ne ha più d'uno, rientrando,
 * riparte da lì. È una comodità, e se si perde non succede niente.
 */
const CHIAVE = "psd:ruolo";

export function ricordaRuolo(ruolo) {
  try { localStorage.setItem(CHIAVE, ruolo); } catch { /* navigazione privata */ }
}

export function ruoloRicordato() {
  try { return localStorage.getItem(CHIAVE); } catch { return null; }
}

/** La pagina dei propri dati, che ha un indirizzo diverso in ogni area. */
export function percorsoProfilo(ruolo) {
  return ruolo === "atleta" ? AREA_ATLETA : `${areaDi(ruolo)}/profilo`;
}
