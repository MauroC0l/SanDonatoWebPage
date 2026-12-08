CREATE TABLE "email_inviate" (
	"id" serial PRIMARY KEY NOT NULL,
	"tipo" text NOT NULL,
	"utente_id" integer,
	"esito" text DEFAULT 'in_invio' NOT NULL,
	"errore" text,
	"quando" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gettoni_password" (
	"id" text PRIMARY KEY NOT NULL,
	"utente_id" integer NOT NULL,
	"creato_il" timestamp with time zone DEFAULT now() NOT NULL,
	"scade_il" timestamp with time zone NOT NULL,
	"usato_il" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "email_inviate" ADD CONSTRAINT "email_inviate_utente_id_utenti_id_fk" FOREIGN KEY ("utente_id") REFERENCES "public"."utenti"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gettoni_password" ADD CONSTRAINT "gettoni_password_utente_id_utenti_id_fk" FOREIGN KEY ("utente_id") REFERENCES "public"."utenti"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_email_quando" ON "email_inviate" USING btree ("quando");--> statement-breakpoint
CREATE INDEX "idx_gettoni_utente" ON "gettoni_password" USING btree ("utente_id");--> statement-breakpoint
-- ---------- Dati: il servizio nella scheda Spese sito ----------
INSERT INTO "servizi_esterni" ("nome", "categoria", "serve_a", "account", "piano", "importo_centesimi", "periodicita", "limiti", "url_pannello", "note", "ordine") VALUES
('Resend', 'email', 'Le email che il sito manda da solo: oggi il link per scegliere una nuova password.', 'Da compilare', 'Free', 0, 'gratis', 'Gratis fino a 100 email al giorno e 3.000 al mese. Il sito le conta e si ferma da solo prima di superarle.', 'https://resend.com/emails', 'La newsletter è un''altra cosa e passa da MailerLite.', 9);
