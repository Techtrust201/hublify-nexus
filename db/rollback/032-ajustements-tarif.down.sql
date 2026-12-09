-- Rollback de 032-ajustements-tarif.sql. À jouer à la main, dans une transaction,
-- APRÈS une sauvegarde Neon et après retour à un code qui n'écrit pas cette table.
-- Perte de données : les ajustements ponctuels saisis sont supprimés.
begin;
drop table if exists public.ajustements_tarif;
delete from public.schema_migrations where version = '032';
commit;
