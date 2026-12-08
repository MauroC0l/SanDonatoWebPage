-- Il vademecum della stagione in corso al posto di quello 2025-2026. Solo se
-- la riga è ancora quella messa dalla 0029: se l'amministratore l'ha già
-- cambiata dalla scheda Documenti, resta la sua.
UPDATE "documenti" SET "titolo" = 'Vademecum 2026-2027', "url" = '/documenti/PSD_VADEMECUM_2026-2027.pdf', "aggiornato_il" = now()
WHERE "sezione" = 'menu' AND "url" = '/documenti/PSD_VADEMECUM_2025-2026.pdf';
