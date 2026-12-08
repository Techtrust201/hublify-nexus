-- Rollback de 030-evenements-speciaux.sql. À jouer à la main, dans une transaction,
-- APRÈS une sauvegarde Neon. Le code tolère l'absence de la table (tous les événements
-- redeviennent actifs) : aucun retour de code n'est nécessaire avant ce rollback.
begin;
drop table if exists public.evenements_speciaux_choix;
delete from public.schema_migrations where version = '030';
commit;
