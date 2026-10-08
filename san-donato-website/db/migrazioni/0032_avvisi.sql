CREATE TABLE "avvisi" (
	"id" serial PRIMARY KEY NOT NULL,
	"titolo" text,
	"testo" text,
	"immagine_id" integer,
	"notizia_id" integer,
	"inizio" date NOT NULL,
	"fine" date NOT NULL,
	"cestinato_il" timestamp with time zone,
	"creato_da" integer,
	"creato_il" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornato_il" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "avvisi" ADD CONSTRAINT "avvisi_immagine_id_media_id_fk" FOREIGN KEY ("immagine_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "avvisi" ADD CONSTRAINT "avvisi_notizia_id_notizie_id_fk" FOREIGN KEY ("notizia_id") REFERENCES "public"."notizie"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "avvisi" ADD CONSTRAINT "avvisi_creato_da_utenti_id_fk" FOREIGN KEY ("creato_da") REFERENCES "public"."utenti"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_avvisi_periodo" ON "avvisi" USING btree ("inizio","fine");