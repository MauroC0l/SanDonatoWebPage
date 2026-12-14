CREATE TYPE "public"."stato_ricevuta" AS ENUM('da_controllare', 'confermata', 'respinta');--> statement-breakpoint
ALTER TYPE "public"."metodo_pagamento" ADD VALUE 'satispay';--> statement-breakpoint
ALTER TYPE "public"."ruolo_utente" ADD VALUE 'socio';--> statement-breakpoint
CREATE TABLE "consensi" (
	"id" serial PRIMARY KEY NOT NULL,
	"utente_id" integer NOT NULL,
	"tipo" text NOT NULL,
	"versione" text NOT NULL,
	"accettato" boolean NOT NULL,
	"genitore_nome" text,
	"genitore_parentela" text,
	"quando" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "copie_database" (
	"id" serial PRIMARY KEY NOT NULL,
	"quando" timestamp with time zone DEFAULT now() NOT NULL,
	"esito" text NOT NULL,
	"chiave" text,
	"byte" integer,
	"righe" integer,
	"errore" text
);
--> statement-breakpoint
CREATE TABLE "ricevute" (
	"id" serial PRIMARY KEY NOT NULL,
	"utente_id" integer NOT NULL,
	"stagione_id" integer NOT NULL,
	"media_id" integer,
	"stato" "stato_ricevuta" DEFAULT 'da_controllare' NOT NULL,
	"motivo" text,
	"pagamento_id" integer,
	"caricata_il" timestamp with time zone DEFAULT now() NOT NULL,
	"controllata_da" integer,
	"controllata_il" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "tipi_quota" ALTER COLUMN "automatica" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "consensi" ADD CONSTRAINT "consensi_utente_id_utenti_id_fk" FOREIGN KEY ("utente_id") REFERENCES "public"."utenti"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ricevute" ADD CONSTRAINT "ricevute_utente_id_utenti_id_fk" FOREIGN KEY ("utente_id") REFERENCES "public"."utenti"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ricevute" ADD CONSTRAINT "ricevute_stagione_id_stagioni_id_fk" FOREIGN KEY ("stagione_id") REFERENCES "public"."stagioni"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ricevute" ADD CONSTRAINT "ricevute_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ricevute" ADD CONSTRAINT "ricevute_pagamento_id_pagamenti_id_fk" FOREIGN KEY ("pagamento_id") REFERENCES "public"."pagamenti"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ricevute" ADD CONSTRAINT "ricevute_controllata_da_utenti_id_fk" FOREIGN KEY ("controllata_da") REFERENCES "public"."utenti"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_consensi_utente" ON "consensi" USING btree ("utente_id","tipo","id");--> statement-breakpoint
CREATE INDEX "idx_copie_quando" ON "copie_database" USING btree ("quando");--> statement-breakpoint
CREATE INDEX "idx_ricevute_stato" ON "ricevute" USING btree ("stato","caricata_il");--> statement-breakpoint
CREATE INDEX "idx_ricevute_utente" ON "ricevute" USING btree ("utente_id","stagione_id");--> statement-breakpoint
DROP TYPE "public"."tipo_tariffa_automatica";--> statement-breakpoint
-- ---------- Dati: altre due tariffe che il sito assegna da solo ----------
-- "famiglia_rinnovo": chi ha un fratello iscritto e c'era già l'anno prima
-- (160 € nel vademecum, e il sito gliene dava 210). "socio": chi è iscritto e
-- non gioca (10 €). Se ci sono già con il nome di sempre si segnano quelle.
UPDATE "tipi_quota" SET "automatica" = 'famiglia_rinnovo'
WHERE "id" = (SELECT "id" FROM "tipi_quota" WHERE lower("nome") LIKE 'famiglia, rinnovo%' AND "automatica" IS NULL ORDER BY "id" LIMIT 1);--> statement-breakpoint
UPDATE "tipi_quota" SET "automatica" = 'socio'
WHERE "id" = (SELECT "id" FROM "tipi_quota" WHERE lower("nome") LIKE 'socio non atleta%' AND "automatica" IS NULL ORDER BY "id" LIMIT 1);--> statement-breakpoint
-- Quelle che mancano nascono spente e a zero, come le altre nella 0025.
INSERT INTO "tipi_quota" ("nome", "descrizione", "importo_centesimi", "attiva", "ordine", "automatica")
SELECT v.nome, v.descrizione, 0, false, v.ordine, v.automatica
FROM (VALUES
  ('Famiglia, rinnovo', 'Chi ha un fratello o una sorella iscritti e c''era anche la stagione scorsa', 5, 'famiglia_rinnovo'),
  ('Socio non atleta', 'Soci e dirigenti che non giocano', 12, 'socio')
) AS v(nome, descrizione, ordine, automatica)
WHERE NOT EXISTS (SELECT 1 FROM "tipi_quota" t WHERE t."automatica" = v.automatica);
