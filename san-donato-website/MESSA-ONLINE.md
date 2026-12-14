# Mettere online la dimostrazione

Come pubblicare questo ramo a un indirizzo che si possa aprire da un
telefono, per farlo vedere alla società.

**Quello che si pubblica è una dimostrazione con dati inventati.** Non è il
sito della società: `polisportivasandonato.it` resta su WordPress e non viene
toccato. I dati veri — anagrafiche, certificati, pagamenti — non entrano qui
finché i testi dei consensi non sono quelli della società e le copie del database
non partono (sezione 3-septies).

---

## 1. Il database

Il Postgres di sviluppo gira in Docker sul portatile: online serve un
servizio raggiungibile. Su [neon.tech](https://neon.tech) si crea un progetto
gratuito con Postgres 17 — la stessa versione di `docker-compose.yml`, così
non ci sono sorprese fra quello che funziona qui e quello che funziona lì.

Dal pannello si copia la stringa di connessione, che ha questa forma:

```
postgresql://utente:password@ep-qualcosa.eu-central-1.aws.neon.tech/psd?sslmode=require
```

Il driver stampa un avviso su `sslmode=require`: è solo un avviso, la
connessione funziona ed è cifrata.

**I limiti del piano gratuito**, controllati l'8 dicembre 2026 su
[neon.com](https://neon.com/docs/introduction/plans). Valgono per ogni progetto:

| Limite | Quanto | Se lo si supera |
|---|---|---|
| Spazio | 1 GB | non si può più scrivere |
| Calcolo | 100 ore al mese, circa 400 di database acceso | il database si ferma fino al mese dopo |
| Dati in uscita | 5 GB al mese | il database si ferma fino al mese dopo |
| Ritorno indietro | 6 ore | |

Non si paga mai in automatico e i dati non si perdono, ma a database fermo il
sito non funziona. Lo spazio lo misura la scheda Spese sito; le altre due cifre
si guardano nel pannello di Neon. Copie programmate Neon le fa solo a pagamento:
quella settimanale la fa il sito (sezione 3-septies).

## 2. Tabelle e dati finti

**Fatto il 15 settembre 2026.** Questa sezione resta per rifarlo — su un
altro database, o dopo aver buttato via questo.

Niente si crea a mano: le tabelle le fanno le migrazioni, che sono gli
stessi file SQL che girano in locale e stanno in `db/migrazioni/`. Non c'è
nessun file da caricare sul pannello di Neon, e infatti l'importazione che
Neon offre serve ad altro: copia da un database già esistente e
raggiungibile da internet, mentre il nostro sta in Docker sul portatile.

Serve solo un file con la stringa di connessione. Si crea a mano nella
cartella `san-donato-website`, si chiama `.env.demo`, e dentro ha una riga:

```
DATABASE_URL=postgresql://utente:password@ep-qualcosa.eu-central-1.aws.neon.tech/nome?sslmode=require
```

È ignorato da git — come ogni `.env*` — perché la password del database è
scritta lì dentro in chiaro.

Poi quattro comandi, in quest'ordine, perché ognuno ha bisogno del
precedente:

```bash
# 1. crea le tabelle
node --env-file=.env.demo node_modules/drizzle-kit/bin.cjs migrate

# 2. le venti squadre, vere: sono l'ossatura di tutto il resto
node --env-file=.env.demo scripts/semina-squadre.mjs

# 3. le cartelle della libreria
node --env-file=.env.demo scripts/cartelle-iniziali.mjs --applica

# 4. persone, richieste, schede, quote, certificati, partite
node --env-file=.env.demo scripts/semina-dati-prova.mjs --anche-remoto

# 5. notizie e immagini dal vecchio sito: LEGGE da WordPress, non scrive
node --env-file=.env.demo scripts/migra-da-wordpress.mjs --prova   # per guardare
node --env-file=.env.demo scripts/migra-da-wordpress.mjs           # per scrivere

# 6. i file importati finiscono in "Dal vecchio sito", le notizie
#    prendono una categoria in base a titolo e contenuto
node --env-file=.env.demo scripts/cartelle-iniziali.mjs --applica
node --env-file=.env.demo scripts/classifica-notizie.mjs --applica
```

`--anche-remoto` serve perché l'ultimo script per difetto rifiuta qualunque
database che non sia locale: crea account con la stessa password, e non deve
poterlo fare su un database vero per una variabile sbagliata. Prima di
scrivere stampa il nome dell'ospite, così un errore si vede.

Alla fine il database contiene 20 squadre, 146 account, 118 richieste in
tutti gli stati, una cinquantina di schede con certificati e quote, 5
tariffe e 262 fra partite e allenamenti — tutti inventati — più **97
notizie e 399 file** che invece sono quelli veri del vecchio sito.

Le persone sono finte, i contenuti pubblici no: è la combinazione giusta
per una dimostrazione, perché la società riconosce i propri articoli e
nessun dato personale vero gira su un sito di prova.

I file NON vengono copiati: le immagini restano su
`wp.polisportivasandonato.org` e il nostro database le indica. Finché quel
sito è in piedi si vedono; il giorno che lo si spegne vanno trasferite
sull'archivio (Cloudflare R2), ed è un passo già previsto.

## 3. Il deploy

Il ramo `backend-proprio` va spinto su GitHub: Vercel pubblica quello che
trova lì, non quello che c'è sul portatile. **`main` non si tocca** — è il
ramo del sito attuale.

Su Vercel: progetto nuovo dal repository. Le impostazioni che contano sono
tre, e sbagliarne una costa un pomeriggio:

| Impostazione | Valore | Perché |
|---|---|---|
| Root Directory | `san-donato-website` | il repository ha il sito dentro una cartella, non alla radice: lasciandolo vuoto Vercel non trova nemmeno il `package.json` |
| Production Branch | `backend-proprio` | `main` è il ramo del sito attuale e non va pubblicato qui |
| Framework Preset | Vite | comando `npm run build`, cartella d'uscita `dist`: li riconosce da solo |

Il `vercel.json` c'è già e fa due cose: manda tutto quello che comincia per
`/api/` all'unica funzione (`api/smista.js`, che poi smista internamente) e
tutto il resto a `index.html`, che è il modo in cui un sito a pagina singola
risponde a un indirizzo qualunque.

Variabili d'ambiente da impostare sul progetto:

| Variabile | Valore | Perché |
|---|---|---|
| `DATABASE_URL` | la stringa di Neon | senza, il sito parte e ogni pagina che legge dati risponde 500 |
| `VITE_SITO_DIMOSTRATIVO` | `1` | accende la targhetta "versione di prova" e il `noindex` |

E due che **non** vanno messe:

- `ARCHIVIO_LOCALE` — scriverebbe i file dentro alla cartella del sito, che
  su Vercel è di sola lettura;
- le `R2_*` — non ci sono ancora. Senza, il caricamento di file è spento e
  lo dice (vedi sotto).

## 3-bis. Due progetti sullo stesso repository

Serve perché i siti sono due e il repository è uno: la dimostrazione, che
sta sul ramo `backend-proprio`, e il sito della società, che un giorno starà
su `main`. Vercel lo permette anche sul piano gratuito — fino a 25 progetti
collegati allo stesso repository.

### Il primo progetto: la dimostrazione

1. **Add New → Project**, importa `MauroC0l/SanDonatoWebPage`.
2. Chiamalo **`psd-demo`**. Il nome diventa l'indirizzo
   (`psd-demo.vercel.app`), quindi sceglilo pensando a chi lo leggerà.
3. **Root Directory**: premi *Edit* e scegli `san-donato-website`. È il
   passo che si dimentica: senza, Vercel non trova nemmeno il
   `package.json`.
4. **Framework Preset**: Vite. Comando di build e cartella d'uscita li
   riconosce da sé.
5. **Environment Variables**, prima di premere Deploy:
   - `DATABASE_URL` = la stringa di Neon
   - `VITE_SITO_DIMOSTRATIVO` = `1`
6. **Deploy**. Il primo giro pubblica il ramo predefinito (`main`): è
   normale, si aggiusta al passo dopo.

Poi, a progetto creato:

7. **Settings → Git → Production Branch**: scrivi `backend-proprio` e salva.
8. **Settings → Environment Variables**: accendi *Automatically expose
   System Environment Variables*. Senza, la variabile che dice a Vercel su
   quale ramo sta lavorando non esiste, e il filtro del passo 9 non
   funziona.
9. **Settings → Git → Ignored Build Step**, comando personalizzato:

   ```bash
   [ "$VERCEL_GIT_COMMIT_REF" = "backend-proprio" ] && exit 1 || exit 0
   ```

   **Attenzione al verso, che è contro-intuitivo**: uscita `0` vuol dire
   *salta la build*, uscita `1` vuol dire *costruisci*. Scritto al
   contrario, questo progetto salterebbe proprio i propri deploy e
   costruirebbe quelli dell'altro ramo. È l'errore più comune con questo
   campo.

10. **Deployments → il deploy più recente → Redeploy**, scegliendo il ramo
    `backend-proprio`. Da qui in poi ci pensa il push.

### Il secondo progetto: il sito della società

Quando servirà, stessa procedura con tre differenze:

- nome **`psd`** (o il nome che porterà il dominio);
- **Production Branch**: `main`;
- **niente** `VITE_SITO_DIMOSTRATIVO` — quella accende la targhetta "versione
  di prova" e il `noindex`, che sul sito vero sarebbero un disastro — e una
  `DATABASE_URL` sua, che punta a un altro database. **Mai lo stesso di
  quello della dimostrazione**: là dentro ci sono account e dati di prova.

E l'Ignored Build Step speculare:

```bash
[ "$VERCEL_GIT_COMMIT_REF" = "main" ] && exit 1 || exit 0
```

### Come si verifica che il filtro funzioni

Fai un push su `backend-proprio` e guarda i due progetti:

- `psd-demo` costruisce;
- l'altro mostra il deploy come **Skipped**, senza consumare una build.

Senza questo filtro entrambi i progetti reagiscono a ogni push — il piano
gratuito costruisce **una build alla volta**, quindi il secondo resta in
coda — e nascono indirizzi di anteprima che fanno vedere il ramo sbagliato
a chi li apre.

### Il piano, detto una volta sola

Il gratuito è riservato all'uso **personale e non commerciale**, e Vercel
considera commerciale anche "ricevere un pagamento per creare, aggiornare o
ospitare il sito" e "qualunque metodo per elaborare pagamenti dai
visitatori". La dimostrazione fatta da volontari ci sta; il sito della
società che incassa le quote no, e andrà su Pro.

## 3-ter. L'archivio dei file (Cloudflare R2)

Serve per caricare file dal sito: immagini delle notizie, documenti,
certificati medici. Senza, ogni caricamento risponde "non ancora attivo".

**Due bucket, non uno.** Nel bucket pubblico vanno immagini e documenti,
che il sito mostra a tutti. Nel bucket riservato vanno i certificati medici,
che sono dati sulla salute: quel bucket non ha nessun indirizzo pubblico, e
il sito lo legge solo con link firmati che durano due minuti, dopo aver
controllato chi li chiede (`/api/file/:id`).

### Cloudflare o il deposito di Neon?

Anche Neon offre un deposito di file compatibile. Il confronto, fatto l'8
dicembre 2026 sulla documentazione e non con una prova:

| | Neon gratuito | Cloudflare R2 gratuito |
|---|---|---|
| Spazio | 5 GB | 10 GB, poi 0,015 $ per GB al mese |
| File scaricati dai visitatori | 5 GB al mese, **gli stessi del database** | senza limite |
| Finito il traffico | si ferma il database, quindi il sito | non succede |
| Carta | no | sì |

Con 2 MB di foto a visita, 5 GB sono circa 2.500 visite al mese. Quindi:

- **sito ufficiale: Cloudflare R2.** La carta serve solo da qui in poi;
- **demo: può bastare Neon**, in un progetto SEPARATO da quello del database,
  così finire il traffico fermerebbe solo i file. Il codice oggi parla solo
  con R2: va prima adattato `server/archivio.js` (indirizzo, regione,
  `forcePathStyle`).

### Cosa fare su Cloudflare

1. Crea l'account su [dash.cloudflare.com](https://dash.cloudflare.com)
   (meglio con un'email della società, non personale) e apri **R2 Object
   Storage**. Per attivarlo chiede una carta: il piano gratuito comprende 10
   GB, che bastano per anni di notizie e certificati.
2. **Create bucket**, due volte, entrambi con **Location → Specify
   jurisdiction → European Union (EU)**. Nomi, per esempio:
   - `psd-file` (pubblico)
   - `psd-riservato` (riservato)

   La giurisdizione UE si sceglie solo alla creazione: se sbagliata, il
   bucket va rifatto.
3. Nel bucket **pubblico**: Settings → **Public access** → accendi il
   dominio `r2.dev` (per la demo va bene) oppure collega un dominio proprio
   (es. `file.polisportivasandonato.it`, possibile se il dominio è gestito da
   Cloudflare). L'indirizzo che ottieni è `URL_PUBBLICO_FILE`.
   Nel bucket **riservato** non accendere niente.
4. In **tutti e due** i bucket: Settings → **CORS Policy** → Add, e incolla
   (con l'indirizzo vero della demo, e poi quello del sito):

   ```json
   [
     {
       "AllowedOrigins": ["https://INDIRIZZO-DELLA-DEMO.vercel.app", "http://localhost:5173"],
       "AllowedMethods": ["PUT", "GET", "HEAD"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

   Senza, il browser non può caricare direttamente su R2, e l'errore che si
   vede non dice perché.
5. R2 → **Manage API tokens** → **Create API token**: permesso **Object
   Read & Write**, applicato ai due bucket soltanto. Alla fine Cloudflare
   mostra *una volta sola* Access Key ID e Secret Access Key: copiali
   subito. L'**Account ID** è nella pagina principale di R2.

### Le variabili

Su Vercel (progetto della demo → Settings → Environment Variables), e nel
proprio `.env.demo` per lanciare gli script:

| Variabile | Valore |
|---|---|
| `R2_ACCOUNT_ID` | l'Account ID |
| `R2_BUCKET` | il nome del bucket pubblico |
| `R2_BUCKET_PRIVATO` | il nome del bucket riservato |
| `R2_ACCESS_KEY_ID` | l'Access Key ID del token |
| `R2_SECRET_ACCESS_KEY` | la Secret Access Key del token |
| `URL_PUBBLICO_FILE` | l'indirizzo pubblico del bucket pubblico, senza `/` in fondo |

Poi **Redeploy**: le variabili nuove valgono solo dal deploy successivo.

### Il controllo

```bash
node --env-file=.env.demo scripts/prova-r2.mjs --origine=https://INDIRIZZO-DELLA-DEMO.vercel.app
```

Scrive, rilegge e cancella un file di prova in tutti e due i bucket, e
controlla le tre cose che, sbagliate, non danno un errore leggibile: il
CORS, l'indirizzo pubblico, e che il bucket riservato NON si legga senza
firma. Deve finire con "Tutto a posto".

### Le immagini del vecchio sito

Finché WordPress è acceso le immagini importate si leggono da lì. Prima di
spegnerlo vanno copiate su R2:

```bash
node --env-file=.env.demo scripts/trasferisci-file-wordpress.mjs --prova   # guarda soltanto
node --env-file=.env.demo scripts/trasferisci-file-wordpress.mjs           # copia
```

Copia i file (circa 400), aggiorna i media e gli indirizzi scritti dentro al
testo delle notizie. Si può rilanciare: salta quello che ha già copiato.

## 3-quater. Le email di servizio (Resend)

Servono per "Password dimenticata". Senza, la pagina lo dice e rimanda alla
segreteria; tutto il resto funziona.

1. Crea l'account su [resend.com](https://resend.com) con l'email della
   società. Il piano gratuito basta: 100 email al giorno e 3.000 al mese. Il
   sito le conta e si ferma da solo prima di superarle (scheda Spese sito).
2. **Domains → Add domain**: `polisportivasandonato.org`, regione Irlanda (UE).
   Resend mostra alcuni record DNS: vanno aggiunti, senza toccare quelli che
   ci sono, dove è gestito il dominio. Da lì passa anche la posta della società.
3. **API Keys → Create**: permesso *Sending access*, solo per quel dominio.
4. Su Vercel, e poi **Redeploy**:

| Variabile | Valore |
|---|---|
| `RESEND_API_KEY` | la chiave del punto 3 |
| `EMAIL_MITTENTE` | `Polisportiva San Donato <noreply@polisportivasandonato.org>` |
| `URL_SITO` | l'indirizzo del sito, per esempio `https://psd-demo.vercel.app` |

## 3-quinquies. L'amministratore

Nel file `.env.demo` scrivi `DATABASE_URL`, `ADMIN_EMAIL` e `ADMIN_PASSWORD`
(almeno 12 caratteri), poi:

```bash
node --env-file=.env.demo scripts/nuovo-admin.mjs --prova   # guarda soltanto
node --env-file=.env.demo scripts/nuovo-admin.mjs           # scrive
```

Crea quell'account e toglie quello di prova. Lo stesso comando serve a
rientrare se l'amministratore dimentica la password.

## 3-sexies. Notifiche dal vivo

Una richiesta d'iscrizione compare in segreteria da sola, e chi aspetta una
squadra vede quando gliela danno. Non serve nessun servizio in più: la pagina
aperta chiede ogni 15 secondi se c'è qualcosa di nuovo.

**Costa zero**, dentro ai piani gratuiti. I conti, con i limiti controllati il 14
dicembre 2026 e tre persone che tengono la pagina aperta due ore al giorno:

| Cosa si consuma | In un mese | Compreso nel gratuito |
|---|---|---|
| Richieste a Vercel | 43.000 | 1.000.000 |
| Dati in uscita da Neon | 0,12 GB (2,7 KB l'una) | 5 GB |
| Ore di database acceso | quelle in cui qualcuno usa il sito | circa 400 |

La terza è quella da guardare: finché arrivano domande il database non si
spegne. Per questo la pagina **smette dopo mezz'ora** senza un tocco e riparte al
primo movimento, e una scheda nascosta chiede solo una volta al minuto. I tempi
sono in cima a `src/context/NovitaProvider.jsx`.

Se un giorno le 400 ore non bastassero, un'ora di database in più costa circa 3
centesimi (Neon Launch, 0,106 $ per unità di calcolo: qui se ne usa un quarto).

**Le pagine che si rileggono da sole** (14 dicembre 2026) usano la stessa domanda:
porta anche un segno che cambia quando sul sito è cambiato qualcosa, e solo allora
la pagina rilegge i suoi dati. Con cento modifiche al giorno e tre pagine aperte
sono circa 20.000 richieste in più al mese, quindi **sempre zero euro**. Il sito
pubblico non lo fa: con i visitatori il conto crescerebbe con loro.

## 3-septies. Copie di sicurezza

Il giro notturno fa una copia alla settimana di tutto il database, la cifra e la
mette nel bucket riservato, cartella `copie`. Tiene le ultime otto. Servono:

- Cloudflare R2 collegato (sezione 3-ter);
- `CRON_SECRET`, che sulla demo c'è già;
- **`BACKUP_CHIAVE`** su Vercel: una frase inventata di almeno 20 caratteri.
  **Scrivila anche in un posto sicuro della società**, non solo su Vercel: senza,
  le copie non si aprono più e non c'è modo di recuperarla.

La scheda Spese sito dice quando è stata fatta l'ultima, e ne fa una subito. Prima
che Cloudflare sia collegato, o prima di un'operazione delicata, si fa da questo
computer (il file finisce in `copie/`, che non va su GitHub):

```bash
node --env-file=.env.demo scripts/copia-database.mjs
```

**Rimetterne una.** Si scarica il file da Cloudflare, si crea un database nuovo e
vuoto, gli si applicano le stesse migrazioni e:

```bash
node --env-file=.env scripts/ripristina-copia.mjs file.cifrata --prova   # cosa c'è dentro
node --env-file=.env scripts/ripristina-copia.mjs file.cifrata           # la rimette
```

In un database con delle persone dentro si ferma da solo: non sovrascrive mai. Poi
si cambia `DATABASE_URL` su Vercel con quello nuovo.

## 4. Controlli dopo il primo deploy

Nell'ordine, perché ognuno dipende dal precedente:

1. la home pubblica si apre e mostra le notizie, con le immagini;
2. `/login` con l'amministratore entra davvero — se entra e poi
   rimbalza fuori, il problema è il cookie di sessione, che in produzione è
   `Secure` e vuole `https`;
3. una pagina che legge il database, per esempio `/admin/atleti`;
4. in basso a sinistra c'è la targhetta arancione "Versione di prova";
5. nel sorgente della pagina c'è `<meta name="robots" content="noindex, nofollow">`.

## 5. Cosa NON funziona nella dimostrazione, e perché

Vanno sapute prima di mostrarle, per non scoprirle davanti al cliente.

- **Caricare file nuovi**, finché R2 non è collegato (sezione 3-ter): certificati,
  ricevute dei pagamenti, foto. Il messaggio lo spiega. Tutto il resto della libreria si mostra davvero — i 399 file del
  vecchio sito, le cartelle, le etichette, il cestino, il cassetto dei
  dettagli.
- **Pagare la quota dal sito.** Non succederà: la società ha scelto che ognuno paghi
  dalla sua banca e carichi la ricevuta.
- **Il recupero della password**, finché Resend non è collegato (sezione
  3-quater): la pagina rimanda alla segreteria. Altri avvisi per email non ce
  ne sono ancora.

## 6. Un percorso da seguire mostrandolo

Le password sono quelle scritte nel file `.env.demo` di chi ha riempito il
database: `PASSWORD_PROVA` per tutti, `ADMIN_PASSWORD` per l'amministratore.

1. **Il sito pubblico** — home, notizie, calendario. È quello che vede una
   famiglia, ed è la parte che somiglia di più a quella di oggi.
2. **Un atleta** (`p034@prova.psd`) — la sua home dice se può giocare e cosa
   manca; poi Iscrizione, Contatti, Quota: ha 200 € di quota e 80 versati.
   Gli atleti sono gli account dal `p032` in su.
3. **La segreteria** (`p001@prova.psd`) — l'elenco atleti con i filtri
   "certificato scaduto" e "quota mancante", e la scheda di una persona: si
   legge tutto, si scrive solo la quota e il certificato.
4. **Un allenatore** (`p010@prova.psd`) — vede solo le proprie squadre, non
   vede nessuna quota, e la sua libreria contiene solo i suoi file più quelli
   condivisi.

   I ruoli seguono la numerazione: `p001`-`p003` segreteria, `p004`-`p009`
   redattori, `p010`-`p031` allenatori, dal `p032` gli atleti. Cambiano se
   si riempie di nuovo il database, perché il seminatore pesca a caso.
5. **L'amministratore** — le tariffe in Quote, gli utenti, il registro di chi
   ha fatto cosa.

Il filo da tenere è sempre lo stesso: **chi vede i dati di una persona non li
può modificare**, e ogni ruolo vede solo quello che gli serve.
