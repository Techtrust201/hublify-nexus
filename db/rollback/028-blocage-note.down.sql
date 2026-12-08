-- Rollback de 028-blocage-note.sql. À jouer à la main, dans une transaction,
-- APRÈS une sauvegarde Neon et après retour à un code qui n'écrit pas cette colonne.
begin;
alter table public.dates_bloquees
  drop column if exists note;
delete from public.schema_migrations where version = '028';
commit;
