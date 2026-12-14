/**
 * Come si racconta quello che è appena arrivato.
 *
 * Il server manda voci con una chiave e un tipo (server/novita.js); qui
 * diventano una frase e il posto dove andare. Più cose dello stesso tipo
 * arrivate insieme fanno un avviso solo: cinque riquadri uno sopra l'altro
 * non li legge nessuno.
 */

const PER_TIPO = {
  richiesta: {
    una: (v) => `${v.nome} vuole iscriversi a ${v.dettaglio}.`,
    tante: (n) => `${n} nuove richieste di iscrizione.`,
    a: () => "richieste"
  },
  certificato: {
    una: (v) => `${v.nome} ha caricato il certificato medico.`,
    tante: (n) => `${n} certificati nuovi da controllare.`,
    a: (voci) => (voci.length === 1 ? `atleti/${voci[0].id}` : "atleti?certificato=da_validare")
  },
  fratello: {
    una: (v) => `${v.nome} ha dichiarato un fratello o una sorella.`,
    tante: (n) => `${n} nuove parentele da controllare.`,
    a: (voci) => (voci.length === 1 ? `atleti/${voci[0].id}` : "atleti?fratelli=da_controllare")
  },
  ricevuta: {
    una: (v) => `${v.nome} ha caricato una ricevuta.`,
    tante: (n) => `${n} ricevute nuove da controllare.`,
    a: () => "ricevute"
  },
  squadra: {
    una: (v) => `Sei in squadra: ${v.nome}! Adesso completa l'iscrizione.`,
    tante: () => "Sei in squadra! Adesso completa l'iscrizione.",
    a: () => "iscrizione"
  },
  respinta: {
    una: () => "La tua richiesta è stata respinta: il motivo è nella home.",
    a: () => "",
    tono: "errore"
  },
  certificato_valido: {
    una: () => "Il tuo certificato medico è stato accettato.",
    a: () => "iscrizione#certificato",
    tono: "ok"
  },
  certificato_rifiutato: {
    una: () => "Il tuo certificato medico è stato respinto: guarda perché.",
    a: () => "iscrizione#certificato",
    tono: "errore"
  },
  ricevuta_confermata: {
    una: () => "Il tuo pagamento è stato confermato.",
    tante: (n) => `${n} tuoi pagamenti sono stati confermati.`,
    a: () => "quota",
    tono: "ok"
  },
  ricevuta_respinta: {
    una: () => "La ricevuta che hai caricato è stata respinta: guarda perché.",
    a: () => "quota",
    tono: "errore"
  }
};

/**
 * @param voci  le voci nuove, come le manda il server
 * @param area  il prefisso di chi guarda ("/segreteria", "/area-riservata"…)
 * @returns     [{ testo, tono, a }], un avviso per tipo
 */
export function raccontaNovita(voci, area) {
  return Object.entries(PER_TIPO).flatMap(([tipo, { una, tante, a, tono = "novita" }]) => {
    const sue = voci.filter((v) => v.tipo === tipo);
    if (sue.length === 0) return [];
    const dove = a(sue);
    return [{
      testo: sue.length === 1 || !tante ? una(sue[0]) : tante(sue.length),
      tono,
      a: dove ? `${area}/${dove}` : area
    }];
  });
}

/**
 * Riconosce le voci arrivate dall'ultima volta, e si ricorda di averle viste.
 *
 * Non basta che la chiave sia nuova: il server manda solo le ultime, quindi
 * appena se ne decide una, in fondo all'elenco ne entra una vecchia che non si
 * era mai vista. È nuova solo se è anche più recente di tutte quelle del suo
 * tipo già viste.
 *
 * @returns una funzione (voci) => quelle nuove. La prima volta nessuna: si
 *          prende nota di cosa c'era già.
 */
export function creaConfronto() {
  const viste = new Set();
  const ultima = {};
  let prima = true;

  return (voci) => {
    const nuove = prima ? [] : voci.filter((v) => (
      !viste.has(v.chiave) && (!ultima[v.tipo] || !v.quando || v.quando > ultima[v.tipo])
    ));
    for (const v of voci) {
      viste.add(v.chiave);
      if (v.quando && !(ultima[v.tipo] >= v.quando)) ultima[v.tipo] = v.quando;
    }
    prima = false;
    return nuove;
  };
}
