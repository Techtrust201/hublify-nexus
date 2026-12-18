-- Rollback de 039-maintenance.sql. À jouer à la main, dans une transaction,
-- APRÈS une sauvegarde Neon. Le code tolère l'absence des tables : aucun retour
-- de code n'est nécessaire avant ce rollback.
begin;
drop table if exists public.maintenance_resolutions;
drop table if exists public.maintenance_signalements;
delete from public.schema_migrations where version = '039';
commit;
