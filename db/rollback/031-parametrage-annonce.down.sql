-- Rollback de 031-parametrage-annonce.sql. À jouer à la main, dans une transaction,
-- APRÈS une sauvegarde Neon et après retour à un code qui n'écrit pas ces colonnes.
-- Perte de données : les séjours minimums et majorations par jour saisis sont supprimés.
-- Le tarif standard (base_nuit) n'est pas touché.
begin;
alter table public.biens
  drop constraint if exists biens_majorations_jour_objet;
alter table public.biens
  drop constraint if exists biens_sejour_minimum_borne;
alter table public.biens
  drop column if exists majorations_jour;
alter table public.biens
  drop column if exists sejour_minimum;
delete from public.schema_migrations where version = '031';
commit;
