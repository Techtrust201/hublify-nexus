-- Rollback de 034-promotions-auto.sql. À jouer à la main, dans une transaction,
-- APRÈS une sauvegarde Neon et après retour à un code qui n'utilise pas cette table.
-- Perte de données : toutes les règles de promotion automatique saisies.
begin;
drop table if exists public.promotions_auto;
delete from public.schema_migrations where version = '034';
commit;
