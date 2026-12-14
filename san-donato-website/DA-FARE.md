# Cose da fare

Quello che resta aperto, con il perché e da dove ripartire. Non è una lista
di desideri: ogni voce è qualcosa che è già stato incontrato lavorando, e
che è stato lasciato lì per una ragione scritta qui sotto.

---

## Da dove si riparte

Fermi al 14 dicembre 2026. La demo è pronta per i tester: migrazioni fino alla
0036, amministratore vero al posto di quello di prova, nessun dato finto.

**Gli account se li fanno i tester**, dalla pagina Iscriviti come farebbe
chiunque, e tutto il resto si gestisce dal sito:

1. ognuno si registra e sceglie uno sport: entra subito, e la sua home gli dice
   che aspetta una squadra;
2. a chi allena o sta in segreteria l'amministratore dà il ruolo da
   **Utenti**, anche più di uno. A chi non gioca va tolto "Atleta", o resta in
   coda ad aspettare una squadra. All'allenatore affida anche le squadre: la Volley Mista e la
   Volley Mista Light;
3. l'allenatore o la segreteria mettono gli altri in squadra da **Richieste**.

I tester usano **dati inventati** finché non ci sono consensi e backup. Non
funzionano ancora, e va detto prima: caricare file (certificati compresi),
caricare la ricevuta di un pagamento, recuperare la password, ricevere email,
iscriversi alla newsletter.

**La scadenza: il sito completo al 100% entro giugno 2027.** Il 1° luglio
comincia la stagione nuova e i rinnovi partono da soli, quindi è anche l'ultimo
momento utile per i dati del portale attuale.

**Il prossimo lavoro** sono due cose che hanno bisogno della stessa migrazione:
le ricevute dei pagamenti (vedi "Ricevute dei pagamenti") e i soci che non
giocano (vedi "Soci che non giocano"). Per provare online le ricevute serve
l'archivio dei file, cioè l'account Cloudflare.

---

## Domande per il coach

Prima tornata di risposte il 14 dicembre 2026:

- quote, acconto, scadenza e assicurazione: **si fa come dice il vademecum
  2026-2027** (vedi "Le quote del vademecum");
- **si paga per conto proprio** e si carica la ricevuta sul sito; segreteria e
  amministrazione la controllano (vedi "Ricevute dei pagamenti");
- **Cloudflare e Resend** li apre chi sviluppa;
- **gli altri account** si possono già spostare sulla società.

Seconda tornata, lo stesso giorno:

- **si paga online per conto proprio** seguendo le indicazioni del sito, poi si
  carica la ricevuta (6). Sui contanti ha chiesto: dove e a chi;
- **dirigenti e soci si iscrivono dal sito come atleti**, poi l'amministratore o
  la segreteria sistemano l'account; oppure l'account lo creano loro e passano
  le credenziali (7). Vedi "Soci che non giocano";
- **il certificato lo carica sempre l'atleta** (11). Fatto: la segreteria lo
  accetta o lo respinge, non lo carica più;
- **i dati del portale li può esportare solo il suo amministratore** (13);
- **il sito va completato entro giugno 2027** (23);
- squadre, gironi, calendari e progetto educativo (4, 5, 17, 18, 19, 20): se ne
  parla più avanti.

Terza tornata, la sera dello stesso giorno:

- **i soci che non giocano vanno fatti** (7): confermato, vedi "Soci che non
  giocano";
- **il pop up si apre ogni volta che si entra nel sito**, per tutto il periodo
  scelto (21). È già così;
- **agli accessi ci pensa chi sviluppa** (22): vedi "Gli accessi che servono".

Quelle che restano. Finché non risponde, qui non si decide niente da soli.
Quelle che non sa lui le gira a chi le sa: la segreteria, il direttivo, chi
segue la privacy, chi gestisce il portale attuale.

### Quote e squadre

1. **Stagione iniziata.** Il vademecum dice 190 € "da metà anno" e 150 € "gli
   ultimi 3 mesi". Da che giorno valgono? Valgono uguali anche per scuola
   calcio, minivolley, rinnovi e fratelli?
2. **Chi si iscrive dopo novembre** entro quando deve saldare?
3. **Chi smette prima di gennaio** deve solo metà quota, come deciso a
   settembre? Con il saldo entro novembre qualcuno avrà già pagato tutto: gli si
   rimborsa l'altra metà?
4. **Squadre che mancano sul sito.** Nella pagina Sport ci sono Scuola Calcio,
   Pulcini e Primi Calci, Esordienti e Pulcini; nel vademecum c'è il Minivolley.
   Fra le squadre, sotto l'Under 13, c'è solo Calcio U12. Quali vanno create?
   E quale è giusto, il volantino di settembre o la pagina Sport? Under 21:
   volantino alle 21, sito alle 20. Scuola Calcio: volantino annate 2019-2020,
   sito 2018-2019.
5. **Gironi senza squadra**: Under 14 femminile e torneo adulti femminile
   (girone B). A quale nostra squadra corrispondono?
24. **Chi allena e gioca** paga la quota da atleta, quella da allenatore (10 €) o
    tutte e due? Adesso si può avere tutti e due i ruoli. Finché non si decide,
    una quota già assegnata resta, e a chi non ne ha si dà quella da allenatore.
25. **Chi lavora in segreteria e gioca** può accettare il proprio certificato, o
    deve farlo un'altra persona? Oggi il sito glielo lascia fare.

### Iscrizioni e soldi

6. **Contanti**: si può pagare anche così? Dove e a chi? **Chiesto, si aspetta.**
7. *(risposto)*
8. **Assicurazione integrativa** da 30 €: con la FIGC non c'è. Quali squadre
   giocano in FIGC?
9. **Numero di tessera**: il portale ne mostra due, uno lungo e uno della
   stagione. Cosa sono, chi li assegna, serve una tessera da mostrare?
10. **Modulo di ammissione firmato** e **documento d'identità**: servono ancora?
11. *(risposto)*
12. **I documenti che oggi escono dal portale: deve farli il sito?** Il portale
    attuale produce tre documenti. Quando lo si spegnerà, qualcuno dovrà
    continuare a farli: o il sito, o la segreteria a mano.
    - **La ricevuta dei pagamenti.** Lo sport dei figli dai 5 ai 18 anni si
      detrae al 19%, su una spesa massima di 210 € l'anno a figlio: sono circa 40
      € che tornano alla famiglia, ma ci vuole una ricevuta. Il sito saprà già
      chi ha pagato, quanto e quando.
    - **La richiesta per la visita medica.** In Piemonte la visita agonistica è
      gratuita per i minorenni, ma la deve chiedere la società con un suo modulo.
      I dati del ragazzo sul sito ci sono già: si compilerebbe da solo.
    - **L'elenco degli incassi per il commercialista**, diviso fra attività
      istituzionale e commerciale.

    Per ciascuno: chi lo fa oggi? Si può avere un esempio di quello attuale? Lo
    si vuole nel sito, o va bene farlo a mano?

### Dati e privacy

13. **Dati del portale attuale**: li può esportare solo il suo amministratore.
    Resta **quando**. Servono la struttura, una copia del database e i file dei
    documenti.
14. **Testi dei consensi e informativa aggiornata**: chi li scrive? Le due
    informative in uso sono del 2021/22 e del 2023/24.
15. **Dopo quanti anni** si cancellano i dati di chi non torna?
16. **Tutela minori**: dopo l'assemblea del 27 novembre è cambiata la
    responsabile? La notizia dell'11 dicembre dà il nuovo direttivo e l'ufficio di
    presidenza, ma di questo non parla. Modello organizzativo e codice di
    condotta, del 2024, valgono ancora?

### Contenuti e calendari

17. **Cartelle UISP nuove**: i tornei d'autunno delle giovanili sono finiti il 7
    novembre. Dove sono i campionati che seguono?
18. **Calcio e basket**: da quali pagine o file si leggono le partite?
19. **Il calendario Google "collettore"**: chi lo riempie? Va avvisato prima di
    spegnerlo.
20. **Progetto educativo** 2023-2026: c'è quello nuovo?
21. *(risposto: a ogni ingresso)*

### Pubblicazione

22. *(risposto: se ne occupa chi sviluppa)*
23. *(risposto: entro giugno 2027)*

---

## Chiesto dalla società il 16 settembre 2026, e già fatto a metà

Le due richieste sono scritte, provate e pronte; quello che resta qui sotto
è la parte che **non si può chiudere da soli**, perché serve una risposta
della società o un pezzo di sito che ancora non c'è.

### Quota degli allenatori: chi la vede in segreteria?

Fatto: gli allenatori hanno la sezione **Iscrizione** come gli atleti, con i
loro dati e la loro quota, e la tariffa se la prendono da soli — è la riga di
`tipi_quota` contrassegnata "allenatori", una sola alla volta. Il certificato
medico a loro non si chiede.

Resta aperto:

- **la segreteria li vede — FATTO.** C'è la sezione **Allenatori**
  (`/admin/allenatori`, capacità `quote.gestisci`): tutti gli allenatori e
  solo loro, con le squadre che allenano, quella in cui giocano, la quota
  della stagione e il versato;
- **chi non entra mai nel sito — FATTO.** Aprire la sezione Allenatori
  assegna la tariffa degli allenatori a chi non ha ancora una quota per la
  stagione in corso. Una quota già scritta, anche zero, non si tocca;
- **chi altro paga?** Oggi la capacità `iscrizione.propria` ce l'hanno
  atleta e allenatore. Se anche dirigenti e segreteria versano qualcosa, è
  una riga in `server/autorizzazioni.js` — e un test che va aggiornato
  apposta, perché oggi dice il contrario;
- **un allenatore che gioca anche**: dal 14 dicembre 2026 ha un account solo con
  tutti e due i ruoli. La quota invece segue ancora la regola di prima: tiene
  quella da atleta se ce l'ha già, e prende quella degli allenatori solo se non
  ne ha nessuna. Chiesto alla società quale sia giusta (domanda 24).

### Tariffa per fratelli: cosa succede quando il primo si ritira

Fatto: il giro completo — l'atleta dichiara il codice fiscale del fratello
dalla propria iscrizione, il sito cerca quella persona e confronta cognome e
indirizzo, la segreteria conferma o respinge dalla scheda. La conferma **non**
tocca la quota: la tariffa si sceglie a parte, come sempre.

Resta aperto:

- **se il primo iscritto si ritira a novembre — FATTO.** Ogni
  dichiarazione è di una stagione e si rifà la stagione dopo. Sulla scheda
  la segreteria legge "nella stagione X non risulta iscritto" quando il
  fratello trovato non ha un'iscrizione attiva a quella stagione. Nessun
  rifiuto automatico: decide lei;
- **il proprio codice fiscale — FATTO (28/09/2026).** Si verifica anche il
  carattere di controllo, ma solo quando cambia: chi ne ha salvato uno
  storto mesi fa non resta bloccato mentre corregge altro;
- **nessuno avvisa chi ha dichiarato.** Conferma e rifiuto si vedono solo
  entrando nel sito, come tutto il resto: è la stessa mancanza delle email,
  più in basso in questa pagina;
- **la segreteria non ha un elenco** delle dichiarazioni da controllare: le
  vede aprendo la scheda di quella persona. Con due o tre all'anno va bene
  così; se diventassero trenta, servirebbe una voce nel cruscotto.

### Stagioni, e chi smette

Fatto (migrazione 0024): la tabella `stagioni`, dal 1° luglio al 30 giugno,
che si crea da sola la prima volta che serve; `iscrizioni_stagione` con
quota, tariffa, squadre di quell'anno e ritiro; `pagamenti` e
`legami_familiari` con la loro stagione. La quota è in due metà (il
centesimo dispari va alla prima) e chi si ritira prima del 1° gennaio non
deve la seconda. La scheda mostra le due metà, il ritiro (si segna e si
annulla) e le stagioni passate. Le regole stanno in `server/stagioni.js` e
si provano in `test/stagioni.test.js`.

La migrazione ha messo **tutti** i versamenti già registrati sulla stagione
in corso, non in base alla data: finora ogni versamento contava contro "la
quota in corso".

Fatto il 28 settembre 2026 (migrazione 0025):

- **quote automatiche.** Tre tariffe ci sono sempre, si rinominano e se ne
  cambia l'importo ma non si cancellano: *Prima iscrizione* (chi la stagione
  prima non c'era), *Rinnovo* (chi c'era) e *Famiglia* (fratello o sorella
  confermati dalla segreteria). Il sito le assegna da solo a chi gioca e non
  ha ancora una quota; una quota scelta a mano resta. Quelle create dalla
  migrazione nascono **spente e a zero**: vanno accese dopo averne deciso
  l'importo, altrimenti non si assegna niente;
- **quota famiglia**: l'atleta la chiede dalla pagina della quota scrivendo
  il codice fiscale; confermata dalla segreteria, la tariffa Famiglia si
  applica da sola (solo al posto di un'automatica o di una quota vuota);
- **selettore della stagione** in alto nel pannello: atleti, schede e
  allenatori di una stagione passata, in sola lettura;
- **pannello Stagioni**: iscritti, prime iscrizioni, rinnovi, ritirati, per
  sport, incassato e da incassare, stagione per stagione.

Resta aperto:

- **i dati di chi non torna** restano nella stagione in cui c'era, e la
  stagione nuova non li ha (la società, 28/09/2026). Resta da stabilire con
  chi segue la privacy DOPO QUANTI ANNI le stagioni vecchie si cancellano:
  il GDPR vuole un periodo scritto. Nota: anagrafica e account sono della
  persona, non della stagione, e oggi restano finché qualcuno non li toglie;
- **il rinnovo del 1° luglio — FATTO (deciso il 28 settembre 2026).** Tutti
  gli iscritti passano da soli alla stagione nuova con la quota Rinnovo, da
  saldare; chi aveva la quota famiglia o un'altra passa a Rinnovo e rifà la
  richiesta. Chi si era ritirato o aveva abbandonato arriva come
  "abbandonato" (server/manutenzione-stagioni.js, cron /api/cron/stagioni);
- **abbandono automatico — SPENTO finché non ci sono i pagamenti.** Chi a
  fine gennaio non ha rinnovato (non ha versato la prima metà) passa ad
  "abbandonato"; se poi la versa, torna attivo da solo. Deciso dalla
  società il 28/09/2026 (`scadenzaPrimaMeta` in server/stagioni.js, il
  31 gennaio). Agli atleti non si mostra: per loro "il prima possibile".
  Si accende con `ABBANDONI_AUTOMATICI=1` su Vercel: oggi i versamenti non si
  registrano, e acceso segnerebbe come abbandonati tutti;
- **ritirati e abbandonati seguono la stessa regola** (la società,
  28/09/2026): prima di gennaio non devono la seconda metà, la prima sì;
  conta la data in cui si esce. L'account resta aperto;
- **quando si paga** non segue più le due metà ma il vademecum (14 dicembre
  2026): acconto e saldo entro novembre. Le metà restano per chi smette;
- **certificato e taglia sono della persona**, non della stagione: una
  scheda sola, come prima. Se servono per stagione, va spostato;
- **le colonne della quota su `schede_atleta` — TOLTE** (migrazione 0028,
  che su un database nuovo gira dopo la copia della 0024).

---

## Segnalati dalla società il 28 settembre 2026

### Velocità dell'area riservata

Sulla demo ogni cambio di pagina costava 2-3 secondi: le funzioni di Vercel
giravano negli Stati Uniti (la regione predefinita) e il database Neon sta a
Francoforte, quindi ogni interrogazione attraversava l'oceano. Da qui
`"regions": ["fra1"]` in vercel.json, e le letture ricordate per un minuto
nel browser (src/api/adminApi.js). Resta la prima richiesta dopo un po' di
inattività: la funzione si riavvia e Neon si risveglia (qualche secondo, una
volta). Si toglie solo con piani a pagamento (Neon senza sospensione).

### Notizie: etichette e cestino (fatto il 28 settembre 2026)

Le quattro categorie fisse sono diventate **etichette** (migrazione 0027,
tabelle `etichette` e `notizie_etichette`): la redazione le crea, le
rinomina e le cancella da "Gestisci etichette" nell'editor, e una notizia ne
può avere più d'una. Le notizie cestinate si vedono nel filtro **Cestino**,
da dove si ripristinano o si cancellano per sempre ("Svuota il cestino").

Resta da fare:

- FATTO: tolte la colonna `notizie.categoria` (migrazione 0028) e
  `scripts/classifica-notizie.mjs`;
- FATTO: il cestino si svuota da solo dopo 30 giorni (cron notturno
  /api/cron/stagioni, e ogni volta che si apre il cestino).

### Recupero della password via email: FATTO (8 dicembre 2026)

Il codice è pronto (migrazione **0033**): link per email che vale un'ora e una
volta sola, risposta identica per un indirizzo registrato e per uno inventato.
Le email partono da Resend, il sito le conta e si ferma da solo a 100 al
giorno e 3.000 al mese; i numeri sono nella scheda Spese sito.

Resta da collegare Resend: MESSA-ONLINE.md, sezione 3-quater. Serve chi
gestisce i DNS di polisportivasandonato.org. Fino ad allora la pagina rimanda
alla segreteria.

### Caricamento dei file (es. certificato medico)

Il codice è pronto (29 settembre 2026, vedi "Archivio dei file" sotto):
manca solo che la società colleghi R2. Da verificare, una volta collegato,
il percorso completo del certificato sulla demo: caricamento, anteprima,
controllo della segreteria.

### Telefono: FATTO (28 settembre 2026)

Solo cifre, al massimo 10, controllato anche dal server: spazi, trattini e
il prefisso +39 si tolgono prima di salvare.

---

## Bug da risolvere

### La barra in alto si stacca dal bordo (Mac): corretto, da provare

Segnalato l'8 dicembre 2026. Da computer, arrivati in cima e continuando a
scorrere verso l'alto, la barra scende di qualche pixel e lascia una striscia
bianca sopra; nel pannello finisce anche dietro al menu laterale.

Con ogni probabilità è il rimbalzo di macOS a fine pagina, non una nostra
animazione: con la rotella simulata la barra resta a zero. La barra era
`sticky` e rimbalzava con la pagina, il menu laterale era `fixed` e restava
fermo: per questo si sovrapponevano.

Scelto di tenere il rimbalzo, ma di tutta la pagina: il menu laterale è
appeso alla barra e scende con lei (`src/css/Admin.css`), e lo spazio che si
scopre è blu invece che bianco (`src/index.css`). Resta da provare su un Mac
vero, con Safari e con Chrome: un browser automatico non riproduce il
rimbalzo. Se non convince, si spegne con `overscroll-behavior-y: none` su
`html`.

### L'editor cancellava foto, tabelle e video: FATTO (8 dicembre 2026)

Bastava aprire una notizia con una foto nel testo e premere "Aggiorna" per
perderla. L'editor butta i tag che non conosce; ora conosce tutto quello che
le notizie contengono (`src/components/Admin/estensioniEditor.js`), e se
nessuno modifica il testo il testo non si risalva. Provato su tutte le 103
notizie del vecchio sito: nessuna perde foto, tabelle, video o titoli.

C'è anche il pulsante "Inserisci immagine", che prende le foto dalla
libreria, e una foto usata dentro a un articolo non si può più cancellare
dalla libreria per sbaglio.

Resta aperto: **su `main` il difetto c'è ancora.** Lì non vanno modificate dal
pannello le notizie con foto o tabelle nel testo.

---

## Gli accessi che servono

Li procura chi sviluppa (14 dicembre 2026). In ordine di quanto sbloccano. **Le
chiavi non si mandano in chat e non si scrivono in questo repository, che è
pubblico**: vanno nelle variabili di Vercel, e in `.env.demo` per gli script.

| Cosa serve | Da dove | A cosa serve | Senza |
|---|---|---|---|
| Account Cloudflare con R2: due bucket e la chiave (MESSA-ONLINE.md, 3-ter) | si apre con psdsandonato@gmail.com; chiede una carta | certificati, ricevute, foto, documenti; poi i backup | nessuno carica niente |
| Account Resend e la chiave (3-quater) | si apre con la stessa email | password dimenticata, avvisi a sito chiuso | chi perde la password chiama la segreteria |
| Area clienti di Serverplan | chi gestisce il dominio | aggiungere le righe che Resend indica nei DNS. Non si toccano quelle di Google, da cui passa la posta | le email non partono |
| Chiave di MailerLite | account già esistente | iscrizione alla newsletter | il modulo risponde che non è attivo |
| Copia del database del portale e dei suoi file | chi amministra uffwebsm.it | portare iscritti, pagamenti e certificati | a luglio tutti risultano nuovi |
| Progetto Vercel del sito ufficiale | chi sviluppa | il giorno del passaggio: variabili e ramo | non si pubblica |

---

## In attesa della società

Non sono lavori di programmazione: senza una decisione o una credenziale non
si può cominciare.

### Account dei servizi esterni sotto PSD San Donato

Chiesto il 29 settembre 2026: tutti gli account dei servizi esterni vanno
spostati sull'account della società, **PSD San Donato
(psdsandonato@gmail.com)**, invece che su quelli personali di chi li ha
aperti. Oggi sono: Vercel, Neon, GitHub (il repository), Cloudflare R2 (da
creare direttamente lì), MailerLite, Google Cloud (chiave di Drive, se
usata), il dominio e l'hosting del vecchio WordPress.

Via libera dal coach il 14 dicembre 2026. Uno alla volta, controllando che la
demo si apra prima di passare al successivo, e senza togliere l'account vecchio
finché quello nuovo non funziona. Come si fa, dalle guide ufficiali lette il 14
dicembre 2026:

1. **GitHub**: Settings del repository → Danger Zone → Transfer ownership. Il
   nuovo proprietario conferma dall'email entro un giorno; chi l'ha ceduto resta
   collaboratore e i vecchi indirizzi portano al nuovo. Dopo, controllare che
   Vercel pubblichi ancora al push.
2. **Neon**: impostazioni del progetto → Transfer, con un link da aprire
   dall'altro account entro 24 ore. La stringa di connessione non cambia, quindi
   le variabili su Vercel restano. Prima vanno tolte eventuali integrazioni.
3. **Vercel**: impostazioni del progetto → Transfer. Serve far parte del gruppo
   di destinazione; fra due account separati si fa con una richiesta di
   trasferimento che dura 24 ore. Passano dominio, variabili e lavori
   programmati. I progetti sono due: la demo e il sito ufficiale.
4. **MailerLite**: non c'è un vero passaggio di proprietà. Account settings →
   Users: si aggiunge psdsandonato@gmail.com come amministratore, si entra con
   quello e si toglie il vecchio.
5. **Google Cloud** (chiave di Drive) e **dominio**: da vedere con chi li ha.

Man mano, aggiornare la riga "Account" nella scheda Spese sito.

### Archivio dei file su Cloudflare R2

**Il codice è pronto (29 settembre 2026); manca l'account della società.**

- Due bucket: pubblico (immagini, documenti) e riservato (certificati). I
  certificati non hanno indirizzo pubblico: si aprono da `/api/file/:id`,
  che controlla chi chiede e dà un link firmato di due minuti.
- Un atleta non può più collegare alla sua scheda un file caricato da altri.
- `scripts/prova-r2.mjs` controlla il collegamento; `scripts/
  trasferisci-file-wordpress.mjs` copia su R2 le immagini del vecchio sito.

Cosa deve fare la società, passo per passo: MESSA-ONLINE.md, sezione 3-ter.
In locale si lavora con `ARCHIVIO_LOCALE=1` (pubblici in
`public/caricamenti/`, riservati in `archivio-privato/`).

**E il deposito file di Neon?** Verificato l'8 dicembre 2026 sulla loro
documentazione. Ha 5 GB gratuiti, senza carta, anche a Francoforte, con bucket
privati, link firmati e caricamento dal browser: tecnicamente basta cambiare
indirizzo, regione e `forcePathStyle` in `server/archivio.js`.

Ma il traffico dei file conta negli stessi 5 GB al mese del database, e
superarli **ferma il database**, quindi il sito. Con le foto pubbliche è
questione di qualche migliaio di visite. Su R2 il traffico non si paga e non
ha un tetto. Quindi:

- per il **sito ufficiale** resta R2;
- per la **demo** si può usare Neon, in un **progetto separato** da quello del
  database: i limiti sono per progetto, e finirli fermerebbe solo i file.

Da sapere: lì non ci sono versioni dei file, e tornare indietro con il database
non riporta indietro i file.

### Hosting del database e del sito

Oggi il Postgres gira in Docker sul portatile di chi sviluppa. Serve un
servizio gestito e la relativa stringa di connessione; il codice non cambia.

### Ricevute dei pagamenti

Deciso dal coach il 14 dicembre 2026: niente fornitore di pagamenti. Ognuno paga
per conto suo e carica la ricevuta; segreteria e amministrazione la controllano.

**Fatto:** la finestra "Paga quota" non finge più un pagamento con carta. Mostra
quanto resta, entro quando, IBAN e causale da copiare, Satispay, la segreteria.

**Da fare**, e fino ad allora **nessuno può scrivere un versamento**:

1. una tabella per le ricevute (chi, stagione, importo, data, file, stato: da
   controllare / confermata / respinta con il motivo, chi ha deciso e quando). Il
   file va nell'archivio riservato, come i certificati: stesso giro, stesse
   regole di chi può aprirlo;
2. nella pagina Quota il pulsante "Carica la ricevuta", con importo e data, e lo
   stato di quelle già mandate. Si può rimandare quella respinta;
3. per chi tiene i conti, l'elenco di quelle da controllare, con l'avviso nella
   home come per i certificati. **Confermare scrive la riga in `pagamenti`**,
   respingere chiede il motivo;
4. "versato" e "da confermare" sono due cifre diverse, e si vedono tutte e due;
5. solo dopo si può accendere `ABBANDONI_AUTOMATICI`.

Serve una migrazione, e online serve l'archivio dei file (Cloudflare R2). I
contanti aspettano una risposta, ma non fermano il resto: se si potranno usare,
chi li incassa registrerà lui il versamento.

### Chi decide su sé stesso

Con più ruoli per persona (14 dicembre 2026) può succedere: chi è in segreteria e
gioca può accettare il proprio certificato, confermare il proprio fratello e
scegliersi la tariffa. Il registro lo scrive, ma nessuno lo impedisce. Da chiedere
alla società (domanda 25) se va bene o se deve farlo un'altra persona; in quel caso è un
controllo in `server/rotte/admin/atleti/[id]/`.

### Soci che non giocano

Deciso dal coach il 14 dicembre 2026: dirigenti e soci si registrano come atleti,
poi l'amministratore o la segreteria sistemano l'account. Oppure l'account lo
creano loro e consegnano le credenziali.

**Oggi non si può fare fino in fondo:**

- chi si registra resta fra le Richieste finché qualcuno non gli dà una squadra,
  e un socio non ne avrà mai una. Serve, accanto a "Metti in squadra", la voce
  **"Non gioca"**: attiva l'account, toglie la richiesta e assegna la tariffa
  "Socio non atleta" (10 €);
- l'account ha bisogno di un modo per dire "è un socio", o la sua home gli
  chiederebbe di scegliere uno sport. Meglio un ruolo nuovo (serve una
  migrazione) che dedurlo dalla tariffa;
- **gli account li crea solo l'amministratore** (Utenti). Alla segreteria va
  aperta la sola creazione, e solo di atleti, allenatori e soci: non deve poter
  creare un amministratore né cambiare i ruoli altrui.

### Dati da uffwebsm: estrarli, poi CONVERTIRLI

Il vecchio gestionale va spento e i suoi dati — anagrafiche, pagamenti,
certificati — devono passare di qui. Due lavori distinti:

1. **Estrarli.** Manca di sapere come: esportazione, accesso al database, o
   copiatura a mano.
2. **Convertirli nel nostro formato** (chiesto dalla società il 29
   settembre 2026). Non basta copiare le colonne: nel passaggio dalla
   vecchia forma alla nuova non devono restare buchi vuoti. Serve:
   - una tabella di corrispondenza campo per campo (vecchio → nuovo), con
     cosa fare dove il vecchio non ha il dato o lo ha in un'altra forma
     (nome e cognome in un campo solo, indirizzo scritto tutto insieme,
     date come testo, importi con la virgola, telefoni con spazi);
   - le stesse regole che il sito applica a chi compila: codice fiscale con
     il carattere di controllo giusto, telefono di sole cifre, CAP di cinque
     cifre, comune dall'elenco ISTAT;
   - le stagioni, le quote e i versamenti ricondotti a `iscrizioni_stagione`
     e `pagamenti`, e i certificati nel bucket riservato;
   - uno script ripetibile con una prova a secco che, prima di scrivere,
     elenca per ogni persona i campi che resterebbero vuoti o non validi,
     così si completano prima invece di scoprirli dopo;
   - un confronto finale dei conteggi (persone, versamenti, somme) fra il
     vecchio e il nuovo.

### Calendari ufficiali delle federazioni

Fatto per la **pallavolo UISP**: le partite si leggono ogni notte dalle
cartelle Drive della federazione e il calendario del sito le segue (vedi
"Calendari ufficiali" nel Readme). Resta:

- **`CRON_SECRET` su Vercel.** Senza, la lettura notturna non parte e il
  pannello lo dice. È una stringa casuale, da mettere nelle variabili del
  progetto;
- **le altre federazioni** (FIGC per il calcio, e le altre): ognuna vuole
  il suo lettore in `server/calendari/formati/`, scritto sui suoi file veri.
  Servono i collegamenti alle cartelle o alle pagine da cui si scaricano;
- **l'orario della lettura notturna** è in UTC, perché così vuole Vercel:
  alle 23, cioè mezzanotte d'inverno e l'una d'estate. Sul piano gratuito
  Vercel la fa partire in un momento qualsiasi di quell'ora;
- **il calendario Google "collettore"** che qualcuno riempie con i titoli
  "sport categoria - casa / ospite" non serve più: da dove arrivi non si
  è capito, e va avvisato chi lo aggiorna prima di spegnerlo;
- **i venti calendari Google di squadra sono vuoti** (verificato con la
  società il 27 settembre 2026) e **non servono più**: al loro posto ogni
  squadra ha un calendario da abbonare, `/api/calendario/:id.ics`, che
  Google e Apple rileggono da soli (deciso lo stesso giorno). Tolti il
  28/09/2026 lo script di importazione e la colonna
  `squadre.calendario_google_id` (migrazione 0028); le variabili
  `VITE_*_CALENDAR_ID` si possono togliere da .env e da Vercel;
- **Google Calendar rilegge quando vuole**: di solito ogni 8-24 ore, e non
  si può forzare. Una partita spostata il giorno stesso sul sito si vede
  subito, sul telefono di chi usa Google no. Apple rispetta le sei ore
  indicate nel file.

---

## Da fare quando serve

### Avviso nel pannello per quello che scade ogni stagione

Chiesto l'8 dicembre 2026. Nella home dell'amministratore serve un avviso
per i file e i testi da cambiare a mano a ogni stagione, o quando serve: oggi
se ne accorge solo chi ci capita sopra.

Cosa deve fare:

- per ogni documento, dire a quale stagione si riferisce o fino a quando
  vale. Una scadenza facoltativa: lo statuto non scade;
- segnalare nella home e nella scheda Documenti quelli scaduti, quelli in
  scadenza e quelli il cui file non si apre;
- tenere nello stesso elenco anche i testi scritti nel codice, finché non si
  potranno cambiare dal pannello.

Cosa va controllato, oggi:

| Cosa | Dove | Stato all'8 dicembre 2026 |
|---|---|---|
| Vademecum | scheda Documenti | 2026-2027, messo l'8 dicembre 2026 (migrazione 0035). Da cambiare a luglio 2027 |
| Informativa privacy (GDPR) | scheda Documenti | porta gli anni 2023/2024 |
| Modello organizzativo safeguarding | scheda Documenti | versione 1.0 del 1° agosto 2024, messo l'8 dicembre 2026. Chiedere se vale ancora |
| Codice di condotta safeguarding | scheda Documenti | versione 1.0 del 1° agosto 2024, messo l'8 dicembre 2026. Chiedere se vale ancora |
| Verbale di nomina safeguarding | scheda Documenti | assemblea del 9 maggio 2025, messo l'8 dicembre 2026. Da rivedere se dopo l'assemblea del 27 novembre è cambiata la responsabile |
| Rendiconto 5x1000 | scheda Documenti | uno nuovo ogni anno |
| Tariffe | scheda Quote | quelle del vademecum 2026-2027 dal 14 dicembre 2026. L'acconto e il mese del saldo sono in `server/stagioni.js` |
| Calendari delle federazioni | scheda Calendari ufficiali | cartelle nuove a ogni stagione |
| Anno della stagione | `src/data/Data.json` | 2026/2027 |
| Orari, gruppi e contatti degli sport | `src/data/SportPage.json` | 2026/27 |
| Progetto educativo | `src/data/ChiSiamo.json` | 2023 - 2026, in scadenza |

I tre documenti safeguarding vengono dall'archivio del vecchio WordPress, il
vademecum dal portale delle iscrizioni.

### Le quote del vademecum

**Nella demo dal 14 dicembre 2026**, con gli importi del vademecum 2026-2027:

| | Nuovi | Rinnovi | Nuovi, fratelli | Rinnovi, fratelli |
|---|---|---|---|---|
| Scuola calcio e minivolley | 220 € | 160 € | 170 € | 140 € |
| Tutte le altre attività | 300 € | 250 € | 210 € | 160 € |

In più: 190 € da metà anno, 150 € gli ultimi tre mesi, 10 € allenatori e soci
non atleti. Acconto di 50 € all'iscrizione, saldo entro novembre: lo dicono la
home, la pagina Quota, il profilo e la scheda dell'atleta.

Il sito ne assegna da solo quattro: prima iscrizione, rinnovo, famiglia (210 €) e
allenatori. **Le altre si scelgono dalla scheda dell'atleta.** Resta da fare:

- **fratello che rinnova**: il sito gli dà 210 € invece di 160 €. Oggi non può
  succedere, perché per il sito tutti sono nuovi; va sistemato prima di importare
  i dati del portale, e comunque prima di luglio 2027;
- **scuola calcio e minivolley da soli**: serve un segno sulla squadra ("un
  allenamento a settimana"). Le due squadre sul sito ancora non ci sono;
- **metà anno e ultimi tre mesi da soli**: manca la data da cui valgono;
- **assicurazione integrativa** (facoltativa, 30 €: UISP, CSI e US ACLI sì, FIGC
  no): si chiede all'iscrizione e si somma alla quota, o si paga a parte in
  segreteria. Il sito non ha ancora la scelta;
- **abbigliamento** a listino (borsone 25 €, tuta 40 €, zainetto 12 €, maglia
  10 €, felpa 40 €): sul sito non c'è.

### Cosa fa il portale attuale che qui manca

Dal 14 dicembre 2026 la pagina Iscrizione non lo mostra più: il pulsante
Iscriviti porta alla registrazione di questo sito, nella demo e poi al rilascio.
Sul sito ufficiale (`main`) il portale resta quello.

Confronto fatto l'8 dicembre 2026 con uffwebsm.it/PSD, entrando come socio e
solo guardando. La parte di chi amministra non si è vista: va chiesta a chi lo
gestisce.

Manca del tutto:

- **Numero di tessera.** Il portale ne mostra due: uno lungo, "socio con numero
  tessera", e uno corto, "stagione in corso: tessera n.". Da capire con la
  società: cosa sono i due numeri, chi li assegna e con quale regola, se sono
  della PSD o dell'ente (UISP, CSI, US ACLI, FIGC), se serve una tessera da
  mostrare sul telefono o da stampare. Da lì dipende dove salvarli: sulla
  persona o su `iscrizioni_stagione`;
- **Assicurazione integrativa.** Si sceglie fra Base e Integrativa: vedi "Le
  quote del vademecum";
- **Modulo di ammissione firmato**, caricato dal socio, con la sua scadenza;
- **Documento d'identità**, con numero, comune e scadenza. Da chiedere se serve
  davvero: è un dato in più da proteggere;
- **Ricevuta del bonifico** caricata dal socio e confermata dalla segreteria:
  vedi "Ricevute dei pagamenti";
- **Ricevute dei pagamenti** da scaricare, divise per anno;
- **I tre consensi** (riprese, pubblicazione delle immagini, comunicazioni e
  marketing), ciascuno sì o no. I testi ci sono già: vedi "Consensi";
- **Le email ricevute dalla società**, rileggibili: conferma della richiesta,
  conferma dell'iscrizione;
- **Socio non atleta** (dirigente, staff) che si iscrive e versa 10 €: qui ci
  si registra solo come atleti;
- **Secondo numero di telefono** del socio maggiorenne;
- le **date entro cui si rinnova**, e la **dichiarazione per la visita medica
  convenzionata**, già firmata, in fondo al vademecum del portale.

Dalla descrizione che ne fa chi lo gestisce (12 ottobre 2026), in segreteria
fa anche:

- i **solleciti** a chi non ha pagato;
- i **pagamenti che non sono quote**: soggiorni, raccolte fondi;
- la **richiesta per la visita all'ASL** dei minorenni, già compilata;
- l'**elenco per il commercialista**, diviso fra attività istituzionale e
  commerciale.

C'è già, uguale o meglio: anagrafica, residenza, taglia, certificato con
scadenza e controllo, fratelli con il codice fiscale, quota calcolata, stagioni,
cambio della password.

### I contenuti del vecchio sito (WordPress)

Confronto fatto il 14 dicembre 2026. Le pagine pubbliche ci sono tutte e quattordici,
e i vecchi collegamenti alle notizie funzionano ancora. Prima del rilascio:

- **mancano le notizie uscite da settembre**: 107 su WordPress, 96 qui. La
  redazione continua a pubblicare là, quindi la copia va rifatta il giorno del
  passaggio con `scripts/migra-da-wordpress.mjs`, che si può rilanciare senza
  doppioni. Lo stesso per i file: 433 contro 399;
- **le immagini stanno ancora su WordPress.** Spegnerlo prima di averle copiate su
  R2 (`scripts/trasferisci-file-wordpress.mjs`) le farebbe sparire tutte;
- dal giorno del passaggio la redazione deve smettere di scrivere su WordPress.

### Popup della home gestiti dalla redazione

Chiesto l'8 ottobre 2026 per il Viking Row (sabato 17 ottobre). Sul sito in
produzione (`main`) il popup è **scritto nel codice**:
`src/components/Home/AvvisoHome.jsx`, con l'immagine in `public/avvisi/`.
Compare a ogni ingresso nella home e smette da solo dopo la data scritta
in `fino`. Per cambiarlo, oggi, serve un commit.

**FATTO su `backend-proprio` (8 ottobre 2026)**: scheda **Pop up**
(`/admin/avvisi`, capacità `avvisi.gestisci` per admin e redattori; il
cestino degli avvisi, 14 giorni, con `avvisi.cestino` solo per l'admin).
Avviso scritto a mano, anche pubblicato come notizia, oppure una notizia
già uscita; periodi a giorni interi che non si accavallano, mai nel
passato. La home lo chiede a `/api/avviso`. Serve la migrazione **0032**.
Ricompare a ogni ingresso, per tutto il periodo: confermato il 14 dicembre
2026. Al passaggio a questo backend, `AvvisoHome.jsx`
scritto a mano su `main` va tolto.

### Consensi alla registrazione

**I testi in uso** (letti l'8 dicembre 2026) sono nel portale attuale, alla voce
Dati personali: riprese durante le attività, pubblicazione delle immagini su
sito, periodico e bacheche, comunicazioni e marketing anche di partner. Sono il
punto di partenza per la bozza. Due cose da far correggere: l'informativa del
portale è del 2021/22 e quella del sito del 2023/24, e tutte e due dicono che
non c'è profilazione, mentre il terzo consenso la chiede.


Oggi chi si registra non accetta niente: né l'informativa, né il consenso
per il certificato medico, né quello per le foto. Registriamo minorenni e
teniamo il numero di telefono dei loro genitori, quindi non è una formalità
rimandabile a piacere.

**Prima di scrivere codice, guardare cosa c'è già.** Il sito pubblica
documenti che qualcuno ha già preparato, e il testo delle spunte deve dire
le stesse cose:

- `public/documenti/PSD_GDPR_2023_2024.pdf` — l'informativa della società.
  Porta gli anni 2023/2024 nel nome: va verificato se è ancora quella buona;
- `public/documenti/PSD_STATUTO.pdf` e `PSD_VADEMECUM_2026-2027.pdf`;
- `public/documenti/FIGC_Policy-per-la-tutela-dei-minori.pdf`,
  `Fascicolo-Policy-CSI_w.pdf`, `policy-uisp.pdf` — le policy federali sui
  minori, che riguardano proprio i dati che raccogliamo;
- `src/data/Privacy.json` — l'elenco che la pagina pubblica mostra.

Cosa chiedere, secondo la distinzione che conta (obbligatorio per
iscriversi / facoltativo e rifiutabile senza conseguenze):

1. **presa visione dell'informativa** — non è un consenso, è una spunta
   "ho letto" con il link al documento;
2. **chi accetta per un minorenne** — la dichiarazione di esercitare la
   responsabilità genitoriale: senza, non si sa chi ha acconsentito;
3. **dati sanitari** (il certificato medico è categoria particolare, art. 9
   GDPR) — consenso esplicito e separato;
4. **foto e video** in cui l'atleta è riconoscibile — spunte distinte per
   sito e per social, revocabili, e mai condizione per iscriversi;
5. **comunicazioni non organizzative** (newsletter, iniziative, 5x1000) —
   separate. Le convocazioni e le scadenze non sono marketing.

Come vanno fatti, che è la parte che si sbaglia:

- spunte **separate**, mai una sola "accetto tutto";
- **mai pre-spuntate**;
- il consenso **si registra**: una tabella `consensi` con utente, tipo,
  **versione del documento**, data di accettazione e data di revoca. Senza
  la versione, il giorno che l'informativa cambia non si sa più chi ha
  accettato cosa;
- una schermata dove ognuno **vede e revoca** i propri, perché un consenso
  che non si può ritirare non è un consenso.

Il testo dei documenti non lo scrive chi programma: lo dà chi segue la
privacy della società. Qui serve solo il posto dove firmarli e la memoria
di chi ha firmato cosa.

### Backup del database, una volta alla settimana

Chiesto l'8 dicembre 2026. Finché i dati sono inventati non serve; **prima di
far entrare dati veri sì**: iscrizioni, quote e certificati non stanno da
nessun'altra parte.

Neon fa copie programmate solo nei piani a pagamento; in quello gratuito si
torna indietro di 6 ore. La strada che resta gratuita: una copia settimanale
fatta da noi, cifrata, nel bucket riservato di Cloudflare R2, tenendo le ultime
otto. Quindi viene dopo il collegamento di R2.

- la copia va **cifrata** e mai negli allegati di GitHub Actions: il
  repository è pubblico;
- nel piano gratuito di Vercel i lavori programmati sono due e già usati: si
  aggancia a uno dei due, il lunedì;
- una copia va **riletta** una volta, su un database vuoto. Un backup mai
  ripristinato è un file che si spera sia buono;
- la scheda Spese sito deve dire quando è stata fatta l'ultima.

### Spazio di archiviazione per persona

Oggi chi carica file non ha nessun tetto. Con gli allenatori che caricano
video delle partite dalla propria libreria, il conto di Cloudflare cresce
senza che nessuno se ne accorga finché non arriva la fattura.

Cosa servirebbe, in ordine di utilità:

- **contare**: quanti byte ha caricato ciascuno. `media.byte` c'è già e
  `media.caricato_da` pure, quindi è una somma raggruppata — il numero si può
  mostrare subito in fondo alla libreria di ciascuno, prima ancora di
  imporre qualunque limite;
- **avvisare**: una soglia oltre la quale la libreria dice "stai occupando
  tanto spazio", senza impedire niente;
- **limitare**: un tetto per ruolo (un allenatore non è un amministratore),
  controllato in `chiediPermesso` dentro `api/admin/media/index.js` — è già
  il punto in cui si decide se un caricamento può partire, e restituisce già
  un 413 quando il file è troppo grande;
- **fare spazio**: i file che nessuno usa più. `usoDiMedia()` in
  `server/media.js` sa già dire dove un file è usato, quindi l'elenco degli
  orfani è una query.

Prima di metterci mano conviene però guardare quanto spazio si occupa
davvero: con qualche centinaio di foto il problema potrebbe non esistere, e
un limite messo per prudenza è solo un ostacolo in più per chi lavora.

### Cambiare sport: FATTO finché si aspetta (14 dicembre 2026)

Chi aspetta una squadra può correggere lo sport dalla sua home ("Ho sbagliato
sport"), e chi non ha nessuna richiesta lo sceglie da lì
(`/api/iscrizione/sport`).

Dopo un rifiuto no: a riaprire la richiesta è la segreteria, e torna in coda
**con lo stesso sport**. Riaperta, l'atleta la può correggere.

### L'aspetto dell'area riservata (14 dicembre 2026)

Le home di tutti i ruoli hanno la stessa forma (`components/HomeInterna`): gli
avvisi a sinistra divisi per urgenza, a destra quello che si legge e basta. Un
avviso nuovo si aggiunge in `avvisiStaff.js` o `avvisiAtleta.js`, e si prova in
`test/home.test.js`.

Tutte le pagine hanno la stessa testata (`components/Interna/TestaPagina`): icona
della sezione e, dietro, le linee vere di un campo; per un atleta quello del suo
sport. Ogni sport ha un'icona e un colore suoi (`utils/sport.js`, `ChipSport`),
da usare ovunque lo si nomini. Rifatte anche Squadra, Quota e Richieste.

Nella colonna dell'amministratore i gruppi si aprono e si chiudono cliccando il
nome (`MenuGruppi`). In Squadre, a griglia, la modifica sta dentro alla scheda
(`ModificaSquadraScheda`); una squadra disattivata ha il solo "Riattiva".

Resta: login e registrazione, gli editor di notizie e partite, e gli elenchi con
una scheda per riga (Documenti, Allenatori, Quote), che si leggerebbero meglio
come righe dentro a un riquadro.

### Notifiche anche a sito chiuso

Quelle a sito aperto ci sono dal 14 dicembre 2026 (MESSA-ONLINE.md, "Notifiche
dal vivo"). A sito chiuso restano due strade: un'email, quando Resend sarà
collegato, oppure le notifiche del browser, gratuite, che ognuno deve accettare e
che su iPhone funzionano solo se il sito è stato aggiunto alla schermata Home.

---

## Fatto, con il conto da sapere

### Elenco completo dei comuni

`src/data/luoghi.js` contiene ora tutte le 107 province e tutti i 7.904
comuni, generati da `scripts/genera-luoghi.mjs` a partire dalle tabelle
ISTAT. Per aggiornarlo dopo una fusione di comuni si rilancia lo script e
si commette il risultato.

Costa 114 KB, che diventano una cinquantina compressi, e pesano solo sulla
schermata dell'iscrizione — l'unica che li carica. Se un giorno quel peso
desse fastidio, la via è chiedere i comuni al server invece di spedirli
tutti: la funzione `comuniDi()` in `src/utils/luoghi.js` è già il punto
unico da cui passano.

---

## Idee scartate, e perché

Perché non vengano riproposte fra sei mesi.

- **Preferenze dell'interfaccia sul server.** Provate e tolte: lista o
  griglia è una minuzia, e farne una colonna in tabella vuol dire una
  richiesta di rete a ogni clic. Stanno in `localStorage`.
- **Parziali obbligatori su tutte le partite.** Nel calcio quasi nessuno li
  scrive: pretenderli avrebbe lasciato ogni partita di calcio segnata come
  "da completare" per sempre, e un avviso che non si spegne mai è un avviso
  che si smette di leggere. Si chiedono solo a pallavolo e basket.
- **Versamenti scritti a mano dalla segreteria.** C'erano, e sono stati
  tolti: un importo battuto a mano non ha un riscontro da nessuna parte —
  né ricevuta né estratto conto — e la cassa tornava solo perché qualcuno
  aveva scritto il numero giusto. I versamenti li scriverà il fornitore del
  pagamento online, che è l'unico a sapere se i soldi sono arrivati.
- **Elenco di avvisi nella home del pannello.** C'era una riga per ogni cosa
  in sospeso sopra alle tessere che dicevano gli stessi numeri: due volte la
  stessa informazione, di cui una scritta in modo da sembrare urgente.
