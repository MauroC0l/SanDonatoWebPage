/**
 * /api/iscrizione — la propria iscrizione, compilata da chi si iscrive.
 *
 *   GET    la propria scheda e cosa manca ancora
 *   PATCH  scrive i propri dati e il proprio certificato
 *
 * Non solo gli atleti: anche gli allenatori sono iscritti alla società e
 * versano la loro quota, e compilano questa stessa scheda. Per questo la
 * porta resta aperta a chiunque abbia una sessione invece di chiedere una
 * capacità: qui non si tocca nient'altro che la propria riga, e chi
 * amministra il sito può benissimo giocare in prima squadra.
 *
 * Perché non riusare /api/admin/atleti/:id: quello richiede "atleti.leggi",
 * che un atleta non ha e non deve avere — con quella capacità vedrebbe anche
 * le schede degli altri. Qui invece l'identità arriva dalla sessione e non
 * esiste un parametro con cui indicare qualcun altro.
 *
 * COSA NON SI PUÒ SCRIVERE DA QUI: la quota dovuta e i versamenti. Sono i
 * conti della società, li tiene la segreteria, e un modulo in cui uno dichiara
 * da sé quanto deve non sarebbe un'iscrizione ma un desiderio. Lo schema più
 * sotto elenca i campi ammessi uno per uno, invece di escludere quelli
 * vietati: così un campo aggiunto domani allo schema delle schede non diventa
 * scrivibile per sbaglio.
 */

import { and, desc, eq, isNull, like, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../../db/client.js";
import { squadre, richiesteIscrizione, schedeAtleta, media, pagamenti } from "../../db/schema.js";
import { salvaScheda, cosaManca } from "../atleti.js";
import { minorenne } from "../eta.js";
import { haAccettato } from "../consensi.js";
import { ricevuteDi } from "../ricevute.js";
import { assicuraQuotaFissa, assegnaQuoteAutomatiche } from "../quote.js";
import { passaggioDiStagione } from "../manutenzione-stagioni.js";
import { quotaDi, versamentiDi } from "../stagioni.js";
import { legamiDichiaratiDa } from "../legami.js";
import { urlLettura } from "../file.js";
import { richiedeAccesso } from "../autenticazione.js";
import { annota } from "../registro.js";
import { json, errore, conGestioneErrori, ErroreHttp } from "../risposte.js";
import { leggiCorpo } from "../richiesta.js";
import { valida } from "../validazione.js";
import { codiceFiscaleValido, normalizzaCodiceFiscale } from "../codice-fiscale.js";

const vuotoENull = (max) => z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().trim().max(max).nullable()
);

/**
 * Un numero di telefono: solo cifre, al massimo dieci.
 *
 * Lo stesso limite del modulo, che però è solo una cortesia: qui è la
 * regola. Prima di contare si tolgono spazi, trattini, punti, parentesi e
 * il prefisso internazionale italiano (+39 o 0039): "345 123 4567" e
 * "+39 3451234567" sono lo stesso numero, e salvati tutti allo stesso modo
 * si confrontano e si cercano senza sorprese.
 */
const telefonoONull = z.preprocess(
  (v) => {
    if (typeof v !== "string") return v;
    const cifre = v.replace(/[\s\-.()/]/g, "").replace(/^(\+39|0039)/, "");
    return cifre === "" ? null : cifre;
  },
  z.string()
    .regex(/^\d+$/, "Il numero di telefono si scrive solo con le cifre.")
    .min(6, "Il numero di telefono è troppo corto.")
    .max(10, "Il numero di telefono ha al massimo 10 cifre.")
    .nullable()
);

const dataONull = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  // Resta una stringa "2026-05-14": la colonna è un date senza ora, e
  // convertirla in Date la sposterebbe di un fuso.
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La data va scritta come 2026-05-14.").nullable()
);

const schemaMiei = z.object({
  dataNascita: dataONull.optional(),
  luogoNascita: vuotoENull(120).optional(),
  provinciaNascita: vuotoENull(60).optional(),
  // Il carattere di controllo si verifica più sotto, in salva(): serve
  // sapere qual è quello già salvato (vedi la nota lì)
  codiceFiscale: z.preprocess(
    (v) => (typeof v === "string" ? normalizzaCodiceFiscale(v) : v),
    z.string().length(16, "Il codice fiscale ha 16 caratteri.").nullable()
  ).optional(),
  tagliaMaglietta: vuotoENull(20).optional(),

  telefono: telefonoONull.optional(),

  indirizzo: vuotoENull(200).optional(),
  civico: vuotoENull(20).optional(),
  citta: vuotoENull(120).optional(),
  provincia: vuotoENull(60).optional(),
  // Cinque cifre, niente di più: un CAP scritto male manda la posta altrove.
  cap: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().regex(/^[0-9]{5}$/, "Il CAP ha cinque cifre.").nullable()
  ).optional(),
  tutoreNome: vuotoENull(120).optional(),
  tutoreParentela: vuotoENull(40).optional(),
  tutoreTelefono: telefonoONull.optional(),
  tutoreEmail: vuotoENull(255).optional(),

  tutore2Nome: vuotoENull(120).optional(),
  tutore2Parentela: vuotoENull(40).optional(),
  tutore2Telefono: telefonoONull.optional(),
  tutore2Email: vuotoENull(255).optional(),
  tipoCertificato: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.enum(["agonistico", "non_agonistico"]).nullable()
  ).optional(),
  certificatoScadenza: dataONull.optional(),
  certificatoMediaId: z.number().int().positive().nullable().optional(),
  note: vuotoENull(2000).optional()
});

/**
 * Da quanti giorni prima della scadenza si può rifare il certificato.
 *
 * Tre mesi: è il tempo in cui uno prende appuntamento dal medico sportivo
 * senza correre. Prima di allora il certificato in corso vale, e non c'è
 * niente da sostituire.
 */
const GIORNI_RINNOVO = 90;

/**
 * Se l'atleta può toccare il proprio certificato, e perché no.
 *
 * Un certificato già controllato dalla segreteria e ancora buono per mesi
 * non si cambia: sostituirlo vorrebbe dire far rifare il controllo per
 * niente, e soprattutto è il modo in cui un foglio approvato viene
 * scambiato con uno che nessuno ha guardato. Si sblocca da solo quando la
 * scadenza si avvicina, che è quando serve davvero.
 */
function modificabile(scheda) {
  if (!scheda) return { si: true, motivo: null, dal: null };
  if (scheda.certificatoStato !== "valido") return { si: true, motivo: null, dal: null };
  if (!scheda.certificatoScadenza) return { si: true, motivo: null, dal: null };

  const scadenza = new Date(`${scheda.certificatoScadenza}T00:00:00`);
  const apertura = new Date(scadenza.getTime() - GIORNI_RINNOVO * 86400000);

  if (Date.now() >= apertura.getTime()) return { si: true, motivo: null, dal: null };

  return {
    si: false,
    motivo: "Il tuo certificato è stato controllato ed è ancora valido: "
      + "si potrà sostituire quando mancheranno tre mesi alla scadenza.",
    // Il giorno in cui si riapre, in forma "2026-05-14" come le altre date
    dal: apertura.toISOString().slice(0, 10)
  };
}

async function leggi(req, res) {
  const db = getDb();

  /* Prima di leggere, non dopo: la quota degli allenatori si assegna da
     sé, e assegnandola dopo la lettura la pagina si aprirebbe la prima
     volta dicendo "quota da definire" per poi mostrarla al secondo giro.
     Chi la vede una volta sola resterebbe con l'informazione sbagliata. */
  await assicuraQuotaFissa(req.utente);

  // Chi gioca prende la sua automatica: prima iscrizione, rinnovo o famiglia
  const [inSquadra] = await db
    .select({ id: richiesteIscrizione.id })
    .from(richiesteIscrizione)
    .where(and(eq(richiesteIscrizione.utenteId, req.utente.id), eq(richiesteIscrizione.stato, "approvata")))
    .limit(1);
  if (inSquadra) {
    // Il 1° luglio la stagione nuova c'è già, anche se nessuno ha aperto l'elenco
    await passaggioDiStagione();
    await assegnaQuoteAutomatiche([req.utente.id]);
  }

  const [scheda] = await db
    .select({
      dataNascita: schedeAtleta.dataNascita,
      luogoNascita: schedeAtleta.luogoNascita,
      provinciaNascita: schedeAtleta.provinciaNascita,
      codiceFiscale: schedeAtleta.codiceFiscale,
      tagliaMaglietta: schedeAtleta.tagliaMaglietta,
      telefono: schedeAtleta.telefono,
      indirizzo: schedeAtleta.indirizzo,
      civico: schedeAtleta.civico,
      citta: schedeAtleta.citta,
      provincia: schedeAtleta.provincia,
      cap: schedeAtleta.cap,
      tutoreNome: schedeAtleta.tutoreNome,
      tutoreParentela: schedeAtleta.tutoreParentela,
      tutoreTelefono: schedeAtleta.tutoreTelefono,
      tutoreEmail: schedeAtleta.tutoreEmail,
      tutore2Nome: schedeAtleta.tutore2Nome,
      tutore2Parentela: schedeAtleta.tutore2Parentela,
      tutore2Telefono: schedeAtleta.tutore2Telefono,
      tutore2Email: schedeAtleta.tutore2Email,
      tipoCertificato: schedeAtleta.tipoCertificato,
      certificatoScadenza: schedeAtleta.certificatoScadenza,
      certificatoMediaId: schedeAtleta.certificatoMediaId,
      certificatoStato: schedeAtleta.certificatoStato,
      certificatoMotivo: schedeAtleta.certificatoMotivo,
      certificatoValidatoIl: schedeAtleta.certificatoValidatoIl,
      note: schedeAtleta.note,
      aggiornataIl: schedeAtleta.aggiornataIl,
      certificatoChiave: media.chiave,
      certificatoUrlWp: media.urlOriginaleWp
    })
    .from(schedeAtleta)
    .leftJoin(media, eq(media.id, schedeAtleta.certificatoMediaId))
    .where(eq(schedeAtleta.utenteId, req.utente.id))
    .limit(1);

  // La squadra in cui si è stati messi, se la richiesta è stata accolta
  // Tutte, non solo l'ultima: chi gioca a calcio e a pallavolo ha due
  // squadre, e con una sola in risposta la seconda per il sito non esiste.
  const appartenenze = await db
    .select({
      squadraId: squadre.id,
      squadra: squadre.nome,
      sport: squadre.sport,
      colore: squadre.colore,
      stato: richiesteIscrizione.stato,
      dal: richiesteIscrizione.decisaIl
    })
    .from(richiesteIscrizione)
    .innerJoin(squadre, eq(squadre.id, richiesteIscrizione.squadraId))
    .where(and(
      eq(richiesteIscrizione.utenteId, req.utente.id),
      eq(richiesteIscrizione.stato, "approvata")
    ))
    .orderBy(desc(richiesteIscrizione.decisaIl));

  const [appartenenza] = appartenenze;

  /**
   * Gioca, o sta in società senza scendere in campo?
   *
   * La risposta è già scritta nelle appartenenze e non nel ruolo
   * dell'account, che qui mentirebbe in tutti e due i versi: un allenatore
   * può giocare in prima squadra, e un account "atleta" la cui richiesta è
   * stata respinta non gioca da nessuna parte.
   *
   * Da qui dipendono due cose: se chiedergli il certificato medico, e se
   * mostrargli la propria quota dentro a questa pagina — chi gioca ha la
   * sezione "Quota" tutta sua, chi allena no.
   */
  const gioca = appartenenze.length > 0;

  /**
   * I propri versamenti.
   *
   * Li vede, non li scrive: sono i conti della società, e li registra la
   * segreteria. Ma sono i SUOI soldi, e sapere quanto ha versato e quanto
   * manca è esattamente il motivo per cui uno apre questa pagina.
   */
  /* Quelli della stagione in corso, con la quota della stagione e il conto
     in due metà: il saldo dell'anno scorso non paga la quota di quest'anno. */
  const stagione = await quotaDi(req.utente.id);
  const versamenti = (await versamentiDi(req.utente.id, stagione.stagione.id)).reverse();
  const versatoCentesimi = stagione.versatoCentesimi;

  // Iscritti dal primo versamento di sempre, in qualunque stagione
  const [primo] = await db
    .select({ pagatoIl: sql`min(${pagamenti.pagatoIl})` })
    .from(pagamenti)
    .where(eq(pagamenti.utenteId, req.utente.id));

  /* Le parentele dichiarate, come le vede chi le ha dichiarate: il codice
     fiscale che ha scritto lui e a che punto è. Se quel codice fiscale
     corrisponda a un iscritto non si dice — la ragione sta in cima a
     server/legami.js, ed è che non è un dato suo. */
  const fratelli = await legamiDichiaratiDa(req.utente.id);

  // Le ricevute caricate, con a che punto sono
  const ricevute = await ricevuteDi(req.utente.id, stagione.stagione.id);

  res.setHeader("Cache-Control", "no-store");

  return json(res, {
    iscrizione: {
      ...(scheda ?? {}),
      esiste: !!scheda,
      certificatoUrl: scheda?.certificatoMediaId
        ? urlLettura({ id: scheda.certificatoMediaId, chiave: scheda.certificatoChiave, urlWp: scheda.certificatoUrlWp })
        : null,
      manca: cosaManca(scheda, { certificatoRichiesto: gioca }),

      /* Lo dice il server perché è lui a sapere chi gioca: il modulo lo usa
         per non mostrare affatto il riquadro del certificato a chi non deve
         consegnarlo. Un riquadro vuoto e disabilitato sarebbe comunque una
         cosa in più da capire. */
      certificatoRichiesto: gioca,
      fratelli,
      gioca,
      // Lo sa il server perché è lui a decidere cosa manca: il modulo lo
      // usa per accendere gli asterischi sui campi del genitore.
      minorenne: minorenne(scheda?.dataNascita),
      certificatoModificabile: modificabile(scheda),
      // Senza questo consenso il file non si può tenere (server/consensi.js)
      consensoCertificato: gioca ? await haAccettato(req.utente.id, "salute") : null,
      appartenenza: appartenenza ?? null,
      appartenenze,

      stagione: stagione.stagione,
      quotaStagionaleCentesimi: stagione.quotaCentesimi,
      tipoQuota: stagione.tipoQuota,
      versatoCentesimi,
      // Le due metà della quota: la seconda da gennaio, e non per chi smette prima
      conto: stagione.conto,
      ritirato: stagione.stato === "ritirata",
      ritiratoIl: stagione.ritiratoIl,
      // "attiva", "ritirata" o "abbandonata": il profilo lo mostra accanto alla stagione
      statoStagione: stagione.stato ?? "attiva",
      abbandonatoIl: stagione.abbandonataIl ?? null,
      pagamenti: versamenti,
      ricevute,

      /**
       * La data d'iscrizione è quella del PRIMO versamento.
       *
       * Non la data di registrazione dell'account né quella in cui è stata
       * accolta la richiesta: iscritti alla società lo si è da quando si è
       * pagato, ed è la data che compare sui tesseramenti. Finché nessuno ha
       * versato niente, l'iscrizione non ha una data — ed è giusto che sia
       * vuota invece di mostrarne una finta.
       */
      iscrittoDal: primo?.pagatoIl ?? null
    }
  });
}

async function scrivi(req, res) {
  // Chi aspetta ancora una squadra non compila: la sua richiesta è sul
  // tavolo di qualcun altro, e i dati che quella persona sta leggendo non
  // devono cambiare sotto i suoi occhi.
  if (req.utente.stato === "in_attesa") {
    throw new ErroreHttp(
      403,
      "Finché la tua richiesta è in attesa non puoi compilare l'iscrizione. Appena ti assegnano una squadra si sblocca."
    );
  }

  const dati = valida(schemaMiei, await leggiCorpo(req));
  if (Object.keys(dati).length === 0) {
    throw new ErroreHttp(400, "Non c'è niente da salvare.");
  }

  /*
   * Il codice fiscale si controlla davvero, carattere di controllo compreso:
   * uno sbagliato non si trova quando un fratello lo dichiara.
   *
   * Ma solo se CAMBIA. Il modulo manda tutti i campi a ogni salvataggio, e
   * chi mesi fa ha scritto un codice fiscale storto — prima si guardava
   * solo la lunghezza — non deve trovarsi bloccato mentre corregge il
   * telefono. Il suo codice resta com'è finché non lo tocca; toccandolo,
   * deve essere giusto.
   */
  if (dati.codiceFiscale && !codiceFiscaleValido(dati.codiceFiscale)) {
    const [attuale] = await getDb()
      .select({ codiceFiscale: schedeAtleta.codiceFiscale })
      .from(schedeAtleta)
      .where(eq(schedeAtleta.utenteId, req.utente.id))
      .limit(1);

    if (normalizzaCodiceFiscale(attuale?.codiceFiscale ?? "") !== dati.codiceFiscale) {
      throw new ErroreHttp(
        400,
        "Questo codice fiscale non torna: ricontrollalo, basta una lettera diversa."
      );
    }
  }

  /*
   * Il blocco sul certificato vale anche qui e non solo a schermo: i campi
   * disabilitati nel modulo sono una cortesia verso chi compila, non una
   * difesa — una richiesta si scrive a mano in dieci secondi.
   */
  const tocca = ["tipoCertificato", "certificatoScadenza", "certificatoMediaId"]
    .some((c) => dati[c] !== undefined);

  if (tocca) {
    const [attuale] = await getDb()
      .select({
        certificatoStato: schedeAtleta.certificatoStato,
        certificatoScadenza: schedeAtleta.certificatoScadenza
      })
      .from(schedeAtleta)
      .where(eq(schedeAtleta.utenteId, req.utente.id))
      .limit(1);

    const permesso = modificabile(attuale);
    if (!permesso.si) throw new ErroreHttp(409, permesso.motivo);
  }

  /*
   * Il file indicato come certificato dev'essere un certificato caricato da
   * chi chiede. Senza questo controllo bastava scrivere il numero di un
   * altro file per farselo collegare alla scheda, e poi aprirlo da
   * /api/file/:id come se fosse il proprio: il certificato di un altro.
   */
  if (dati.certificatoMediaId) {
    // Un certificato è un dato sulla salute: senza il consenso non si tiene
    if (!await haAccettato(req.utente.id, "salute")) {
      throw new ErroreHttp(409, "Per caricare il certificato serve il consenso a conservarlo: lo dai dal tuo profilo, alla voce Privacy.");
    }

    const [suo] = await getDb()
      .select({ id: media.id })
      .from(media)
      .where(and(
        eq(media.id, dati.certificatoMediaId),
        eq(media.caricatoDa, req.utente.id),
        like(media.chiave, "certificati/%"),
        isNull(media.cestinatoIl)
      ))
      .limit(1);
    if (!suo) throw new ErroreHttp(400, "Il file indicato non è un certificato che hai caricato tu.");
  }

  await salvaScheda(req.utente.id, dati, req.utente.id);

  await annota(req.utente, {
    azione: dati.certificatoMediaId !== undefined
      ? "iscrizione.certificato"
      : "iscrizione.compila",
    tipo: "atleta",
    id: req.utente.id,
    descrizione: dati.certificatoMediaId !== undefined
      ? "Ha caricato il proprio certificato medico"
      : "Ha compilato la propria iscrizione",
    dettaglio: { campi: Object.keys(dati) }
  });

  return leggi(req, res);
}

export default conGestioneErrori(
  richiedeAccesso(async (req, res) => {
    if (req.method === "GET") return leggi(req, res);
    if (req.method === "PATCH") return scrivi(req, res);

    res.setHeader("Allow", "GET, PATCH");
    return errore(res, 405, `Metodo ${req.method} non consentito.`);
  })
);
