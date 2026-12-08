-- Rollback de 029-temps-preparation.sql. À jouer à la main, dans une transaction,
-- APRÈS une sauvegarde Neon et après retour à un code qui n'écrit pas cette colonne.
-- Les nuits « Ouverture SAISON » et « Préparation » de public.dates_bloquees ne sont pas
-- touchées : elles ne dépendent pas de cette colonne.
begin;
alter table public.biens
  drop constraint if exists biens_jours_preparation_borne;
alter table public.biens
  drop column if exists jours_preparation;
delete from public.schema_migrations where version = '029';
commit;
