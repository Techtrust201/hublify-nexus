-- Rollback de 040-missions-recues.sql. À jouer à la main, dans une transaction,
-- APRÈS une sauvegarde Neon. Le code tolère l'absence des tables.
begin;
drop table if exists public.missions_recues;
drop table if exists public.equipes_externes;
delete from public.schema_migrations where version = '040';
commit;
