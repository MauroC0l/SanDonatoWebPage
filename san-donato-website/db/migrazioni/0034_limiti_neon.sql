-- I limiti del piano gratuito di Neon, controllati l'8 dicembre 2026: lo
-- spazio è passato da 0,5 a 1 GB, e mancavano i due limiti che, superati,
-- fermano il database. Ogni campo si aggiorna solo se è ancora com'era nella
-- 0030: quello che l'amministratore ha corretto a mano non si tocca.
UPDATE "servizi_esterni" SET "limiti" = 'Piano gratuito, per ogni progetto: 1 GB di spazio (oltre, non si può più scrivere); 100 ore di calcolo al mese, cioè circa 400 ore di database acceso alla potenza minima (si spegne da solo dopo 5 minuti senza visite); 5 GB al mese di dati in uscita. Finite le ore o i dati in uscita, il database si ferma fino al mese dopo, e con lui il sito: le due cifre si guardano nel pannello di Neon. Non si paga mai niente in automatico e i dati non si perdono. Si può tornare indietro di 6 ore: una copia di sicurezza vera va fatta a parte.'
WHERE "nome" = 'Neon' AND "limiti" = 'Il piano gratuito ha 0,5 GB di spazio e un tempo di calcolo mensile limitato; oltre serve un piano a pagamento. Conserva una storia breve per il ripristino: una copia di sicurezza vera va fatta a parte.';--> statement-breakpoint
UPDATE "servizi_esterni" SET "soglia_byte" = 1073741824
WHERE "nome" = 'Neon' AND "misura" = 'database' AND "soglia_byte" = 536870912;
