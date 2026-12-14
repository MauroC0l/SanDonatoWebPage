# Sito A.S.D. Polisportiva San Donato

Sito pubblico e area riservata della Polisportiva San Donato di Torino.

React + Vite per il front-end, una funzione serverless che smista tutte le
chiamate al back-end, Postgres per i dati. **WordPress non è più il motore del sito**:
resta in piedi solo come archivio dei file delle notizie vecchie, finché
non saranno trasferiti.

---

## Avvio in locale

Servono tre cose accese: il database, le API, il front-end.

```bash
docker compose up -d     # Postgres sulla 5432
npm install
cp .env.esempio .env     # e adattare DATABASE_URL se serve
npm run db:applica       # crea/aggiorna le tabelle

npm run dev:api          # API su http://localhost:3001
npm run dev              # sito su http://localhost:5173
```

Il sito parla con le API attraverso il proxy di Vite: per il browser stanno
sulla stessa origine, come in produzione. Senza questo il cookie di
sessione (`SameSite=Strict`) non partirebbe mai.

> **`npm run dev:api` va riavviato a ogni modifica dentro `server/`.** Il server di sviluppo carica i moduli una volta sola all'avvio:
> senza riavvio si continua a provare il codice di prima, e si finisce per
> cercare un difetto che è già stato corretto.

> Su Windows, se PowerShell blocca `npm` con "L'esecuzione di script è
> disabilitata": `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.

### Dati finti per provare

```bash
node --env-file=.env scripts/semina-squadre.mjs
node --env-file=.env scripts/semina-dati-prova.mjs
```

Crea squadre, una sessantina di atleti con schede, certificati in vari
stati e versamenti. Le password le decidi tu nel file `.env`: `ADMIN_EMAIL` e
`ADMIN_PASSWORD` per l'amministratore, `PASSWORD_PROVA` per tutti gli altri.

> Sono credenziali da tavolo di lavoro. Un database con dentro questi
> account non va esposto su internet.

---

## Comandi

| Comando | Cosa fa |
|---|---|
| `npm run dev` | sito in locale |
| `npm run dev:api` | API in locale (replica l'instradamento di Vercel) |
| `npm run lint` | controllo del codice |
| `npm run build` | compilazione per la pubblicazione |
| `npm test` | suite di test |
| `npm run test:guarda` | test che si rieseguono a ogni salvataggio |
| `npm run db:genera` | crea una migrazione dalle differenze di `db/schema.js` |
| `npm run db:applica` | applica le migrazioni non ancora applicate |
| `npm run db:studio` | sfoglia il database dal browser |

---

## Test

```bash
npm test
```

Provano le regole, non l'aspetto: chi può fare cosa, quali forme accettano
le API, come si fanno i conti sui soldi e sulle scadenze dei certificati.
Sono le cose che si rompono in silenzio — un pulsante spostato lo si vede
aprendo la pagina, un permesso allentato no.

`test/api.test.js` fa richieste vere all'API locale e controlla il JSON che
torna: per esempio che un allenatore **non riceva** gli importi delle quote,
non che la schermata non li mostri. Se l'API non è accesa quei test si
saltano da soli, così `npm test` gira comunque.

Per eseguirli tutti: `docker compose up -d && npm run dev:api`, poi `npm test`.

Su Windows, se **tutti** i file falliscono con `Cannot read properties of
undefined (reading 'config')`, il terminale è aperto su `c:\` minuscolo: basta
rientrare nella cartella scrivendo `C:\` maiuscolo.

---

## Ruoli e permessi

I permessi sono **capacità**, non controlli di ruolo sparsi negli endpoint:
stanno tutti in `server/autorizzazioni.js`, e un endpoint si protegge con
`richiedeCapacita("notizie.pubblica", ...)`.

| Ruolo | Indirizzo | Cosa fa |
|---|---|---|
| `admin` | `/admin` | tutto |
| `segreteria` | `/segreteria` | iscrizioni, quote, controllo dei certificati |
| `editor` | `/editor` | notizie e libreria dei file |
| `coach` | `/coach` | partite e atleti delle proprie squadre, libreria propria, la propria iscrizione |
| `atleta` | `/area-riservata` | la propria iscrizione e le proprie quote |
| `socio` | `/socio` | iscritto che non gioca: i propri dati e la propria quota |

**Una persona può avere più ruoli**, con un account solo: si spuntano in
*Utenti*. Ne usa uno per volta, e lo sceglie dalla pillola nella barra in alto,
che compare solo a chi ne ha almeno due. Il ruolo in uso è quello
dell'indirizzo: `/coach` e `/area-riservata` possono stare aperti insieme in due
schede. Il browser lo manda a ogni richiesta (`X-Vista`), il server controlla
che sia suo, e da lì `req.utente.ruolo` è quello. I permessi sono della vista e
non la somma. Per le domande sulla persona e non su cosa sta guardando — chi deve
la quota degli allenatori, chi può iscriversi a uno sport — si usa `haRuolo()`
(`server/ruoli.js`), mai `utente.ruolo`. Atleta e socio non stanno insieme: chi
gioca è già socio.

Anche allenatori e soci sono iscritti: versano una quota fissa, e hanno le
pagine **Iscrizione**, **Contatti** e **Quota** come un atleta. La tariffa gliela
assegna il sito da solo, perché ce n'è una sola per ciascuno. Il certificato
medico a loro non si chiede: non scendono in campo.

La **segreteria** può creare account, ma solo di chi si iscrive: atleti,
allenatori e soci (`utenti.crea`). I ruoli di chi c'è già li cambia solo
l'amministratore.

Altre cinque regole che valgono la pena di essere sapute prima di leggere
il codice:

- **Partite ed eventi sono due sezioni, un calendario solo.** Per chi
  amministra la divisione è la provenienza: in *Partite* solo quelle
  ufficiali, che arrivano dalle federazioni; in *Eventi* tutto quello che si
  inserisce a mano — amichevoli, allenamenti, assemblee, feste. Un allenatore
  ha solo *Partite*, dove trova e inserisce partite, tornei e allenamenti
  delle sue squadre, ufficiali o no. Il calendario del sito, e quello da
  abbonare, mostrano tutto insieme.
- **Il certificato medico lo controlla la segreteria.** Caricare un file e
  consegnare un certificato valido non sono la stessa cosa: finché qualcuno
  non l'ha guardato, quell'atleta non è a posto. Toccarlo lo riporta da
  controllare, e finché è valido l'atleta non lo può sostituire — si sblocca
  tre mesi prima della scadenza.
- **Le API sono settanta rotte e una funzione sola.** Su Vercel, senza
  un framework che le impacchetti, ogni file dentro `api/` diventerebbe una
  funzione a sé: il piano gratuito ne ammette dodici. Le rotte stanno in
  `server/rotte/` — un file per indirizzo, come prima — e in `api/` c'è solo
  `smista.js`, che legge l'indirizzo e chiama la rotta giusta. Non si chiama
  `[[...percorso]].js` perché quella è una convenzione di Next.js, che qui
  non c'è: Vercel non la riconosceva e non creava nessuna funzione.
  L'elenco sta in `server/rotte.js` e va aggiornato a mano quando si
  aggiunge una rotta: non si può leggere la cartella a tempo di esecuzione,
  perché chi impacchetta il codice segue le importazioni scritte. C'è un
  test che fallisce se elenco e cartella divergono.
- **La libreria dei file ha due versioni.** Chi scrive le notizie la vede
  intera; chi mette a calendario le partite vede solo quello che ha caricato
  lui, e lo sa perché c'è scritto.
- **Per un minorenne serve un adulto da chiamare.** Nome e telefono di un
  genitore sono obbligatori quanto il codice fiscale, e l'età si ricava
  dalla data di nascita. I contatti sono due perché il genitore che
  risponde sempre non è quello che è in palestra; il secondo è facoltativo
  e compare solo a chi lo aggiunge. Li vede anche l'allenatore: è lui che è
  in campo quando serve.

Due regole che valgono sopra a tutte le altre, e che sono nei test:

- **Chi vede i dati di una persona non li può modificare.** L'anagrafica la
  scrive solo l'interessato. Nessun ruolo, amministratore compreso, ha una
  capacità per riscriverla. Vale anche per il certificato medico: lo carica
  l'atleta, la segreteria lo accetta o lo respinge.
- **L'allenatore non vede le quote.** Quelle degli ALTRI, si intende: la
  sua la vede, ed è giusto — sono soldi che gli chiediamo noi. Quelle dei
  suoi atleti non gli vengono nascoste a schermo, non escono proprio dal
  server.
- **La tariffa per fratelli: dichiara l'atleta, verifica il sistema, decide
  la segreteria.** Dalla propria iscrizione si scrive il codice fiscale del
  fratello o della sorella già iscritti; il sito cerca quella persona e
  confronta cognome e indirizzo, ma non assegna niente e non dice mai se
  quel codice fiscale corrisponde a un iscritto — altrimenti chiunque
  potrebbe provare il codice fiscale di una persona qualsiasi e scoprire se
  fa sport qui. Conferma la segreteria, e la tariffa la sceglie a parte:
  "sono fratelli?" e "quanto paga?" sono due domande diverse.
- **I versamenti nessuno li scrive a mano.** Chi ha pagato carica la ricevuta, e
  solo il file; chi tiene i conti la conferma dicendo se è l'acconto o tutto
  quello che manca. Le due cifre le calcola il sito dalla quota assegnata. È
  l'unico modo in cui nasce una riga di `pagamenti` (`server/ricevute.js`): un
  importo battuto a mano non ha riscontro da nessuna parte. Nessuno conferma la
  propria.
- **Nessuno entra senza aver risposto sulla privacy.** I testi stanno in
  `src/data/consensi.js`, con una versione: cambiandola il sito li richiede a
  tutti. Ogni risposta è una riga nuova in `consensi`, e vale l'ultima. Per un
  minorenne risponde un genitore (`server/consensi.js`).
- **Le pagine si aggiornano da sole.** Quelle aperte chiedono `/api/novita` ogni
  quindici secondi, e subito dopo ogni salvataggio. La risposta porta gli avvisi,
  i numerini del menu e un segno che cambia quando sul sito è cambiato qualcosa:
  allora elenchi e schede si rileggono, senza toccare i moduli che si stanno
  compilando (`src/context/NovitaProvider.jsx`, `server/novita.js`). Il segno
  viene dal registro: un'operazione nuova deve chiamare `annota()`. Quanto costa e
  quando si ferma: MESSA-ONLINE.md, "Notifiche dal vivo".
- **Quando si paga lo dice il vademecum**: 50 € all'iscrizione, il resto entro
  novembre. Date e acconto stanno in `server/stagioni.js`, la frase che si legge
  in `src/utils/scadenzeQuota.js`.

---

## Calendari ufficiali

Le partite dei campionati **non si inseriscono a mano**: arrivano dai
calendari che le federazioni pubblicano, e il calendario del sito le segue.
Vince sempre il calendario ufficiale — anche sul risultato. Le partite
inserite a mano restano per amichevoli e incontri non ufficiali.

Come funziona, in quattro pezzi:

- **Tornei.** Una cartella Google Drive in cui la federazione pubblica un
  file per girone (oggi la pallavolo UISP). L'amministratore li aggiunge
  dalla sezione **Calendari ufficiali**, con il nome con cui la
  federazione scrive il nostro ("Pol. San Donato") e la nostra palestra
  ("Cartiera"): a ogni cambio di stagione si cambia la cartella lì, non il
  codice. Lì si vede, torneo per torneo, in quali gironi gioca una nostra
  squadra e quale, e si può dare a un girone un nome più corto.
- **Gironi.** Ogni file in cui compare una nostra squadra diventa un
  girone, a cui l'amministratore iscrive **una volta** una squadra del
  sito — dalla pagina **Squadre**, nella riga "Calendario ufficiale" di
  quella squadra, che propone solo i gironi del suo sport. Da quel momento
  le partite entrano da sole nel suo calendario. Le partite tolte dalla
  federazione si controllano nella sezione *Partite*.
- **Lettura notturna.** `/api/cron/calendari`, chiamata da Vercel alle 23
  UTC (mezzanotte d'inverno, l'una d'estate). Rilegge ogni fonte attiva:
  partite nuove, spostate, con il risultato, sparite. Tutto finisce nel
  registro attività. Il pulsante "Aggiorna ora" fa la stessa cosa subito.
- **Partite ufficiali bloccate.** Data, ora, campo, avversario e risultato
  li scrive la federazione e dal pannello non si cambiano; marcatori,
  diretta, note e foto sì. Una partita tolta dal calendario ufficiale
  sparisce dal sito, ma non si cancella: può essere un rinvio.

Il calendario di ogni squadra si può anche **abbonare** dal telefono:
`/api/calendario/:id.ics` (formato iCal, `server/ical.js`) si aggiunge a
Google Calendar o a Calendario di Apple, che lo rileggono da soli. I link
stanno nel calendario del sito, nella pagina della squadra dell'atleta e
nella gestione squadre ("Link calendario"). È una copia in sola lettura del
nostro database, non una seconda fonte: niente da tenere allineato.

Le regole di prudenza stanno in cima a `server/calendari/sincronizza.js`:
una cartella vuota o un file illeggibile **non tolgono niente**, e il
lettore di un formato si ferma con un errore se il modello del foglio
cambia, invece di leggere colonne che non vogliono più dire la stessa cosa.

Per aggiungere una federazione si scrive un lettore in
`server/calendari/formati/` e lo si registra in `formati/index.js`: il resto
è già comune. I file veri su cui provarlo vanno in `test/esempi/calendari/`,
**ripuliti** dei fogli con i contatti delle società.

---

## Struttura

```
api/          UNA funzione sola: [[...percorso]].js, che smista (vedi sotto)
server/
  rotte/      una rotta per file: il nome del file È l'indirizzo pubblico
  rotte.js    l'elenco che lega gli indirizzi alle rotte, tenuto a mano
  calendari/  lettura dei calendari ufficiali: formati, Drive, sincronizzazione
  *.js        codice condiviso fra le rotte
db/           schema Drizzle, client, migrazioni
scripts/      lavori una tantum: importazioni, dati di prova, classificazioni
test/         la suite
src/
  api/        API.mjs (sito pubblico) · adminApi.js (area riservata)
  components/
    Admin/    area riservata dello staff
    Atleta/   area riservata dell'atleta
    AllPages/ barra in alto, menu, piè di pagina
    Home/ News/ Galleria/ ...   sito pubblico
  context/    sessione e finestre di dialogo
  css/        un foglio per componente
  hooks/      paginazione, vista scelta, altezza pubblicata
  utils/      soldi, certificati, percorsi delle aree
```

Il sito pubblico non scarica una riga del codice dell'area riservata: sta in
un blocco separato, caricato solo entrando nel pannello.

---

## Variabili d'ambiente

Stanno in `.env` (non versionato) e vanno replicate nel pannello dell'hosting.
Vedi `.env.esempio` per l'elenco completo e commentato.

| Variabile | A cosa serve |
|---|---|
| `DATABASE_URL` | Postgres |
| `R2_*`, `URL_PUBBLICO_FILE` | archivio dei file su Cloudflare R2 |
| `ARCHIVIO_LOCALE` | **solo in locale**: scrive i file in `public/caricamenti` |
| `VITE_GOOGLE_API_KEY` | calendari Google, in via di dismissione (i `VITE_*_CALENDAR_ID` non si usano più: si possono togliere da .env) |
| `CRON_SECRET` | i lavori notturni: calendari ufficiali, stagioni, copie del database. Senza, sono spenti |
| `BACKUP_CHIAVE` | cifra le copie del database: almeno 20 caratteri, da tenere anche in un posto sicuro. Senza, non si fanno |
| `GOOGLE_DRIVE_API_KEY` | facoltativa: legge le cartelle Drive con l'API ufficiale invece che dalla pagina pubblica |
| `RESEND_API_KEY`, `EMAIL_MITTENTE`, `URL_SITO` | email di servizio: il recupero della password |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | solo per gli script, mai su Vercel: l'amministratore da creare |
| `MAILERLITE_API_KEY` | newsletter — **solo lato server**, mai con prefisso `VITE_` |

> Tutto ciò che inizia con `VITE_` finisce **in chiaro** nel codice scaricato
> dai visitatori.

### Dove stanno i dati e dove i file

Due servizi, perché fanno due lavori diversi:

- **Neon** è il database: tutto ciò che è scritto in tabelle (account, atleti,
  quote, testi delle notizie). Si cerca e si filtra, e pesa pochissimo: circa
  11 MB con cento notizie. Una copia cifrata alla settimana (`server/copie.js`);
- **Cloudflare R2** è il deposito dei file: foto, PDF, video. Nel database
  resta solo una riga che dice di chi è il file e dove si trova.

Perché non usare Neon anche per i file, e quali sono i limiti dei piani
gratuiti: [MESSA-ONLINE.md](MESSA-ONLINE.md), sezioni 1 e 3-ter.

### Caricamento dei file

In produzione i file vanno su Cloudflare R2: il browser chiede un permesso
di scrittura a scadenza e carica direttamente là, senza farli passare dalle
nostre funzioni.

Finché le chiavi `R2_*` non ci sono, ogni caricamento risponde 503 con un
messaggio esplicito. In locale si accende `ARCHIVIO_LOCALE=1` e i file
finiscono in `public/caricamenti/`, servita da Vite: serve per poter
lavorare su copertine, certificati e immagini del profilo senza aspettare
le credenziali di Cloudflare. Su Vercel il disco è di sola lettura, quindi
in produzione va lasciato spento.

---

## Cosa resta da fare

Sta in [DA-FARE.md](DA-FARE.md): quello che aspetta una decisione della
società, quello che si farà quando servirà, e le idee già provate e
scartate — con il perché, perché non vengano riproposte fra sei mesi.

---

## Cosa resta di WordPress

Solo i file delle notizie importate: le loro immagini puntano ancora al
sottodominio `wp.polisportivasandonato.org`. Le righe in tabella `media`
hanno la chiave vuota e l'indirizzo originale, e `urlFile()` serve l'uno o
l'altro senza che il resto del codice debba saperlo.

**Non si scrive su quel WordPress.** È il sito che la società ha usato
davvero: nessuna prova, nessun articolo di test, nessun caricamento.
