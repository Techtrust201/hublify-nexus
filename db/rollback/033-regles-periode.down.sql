-- Rollback de 033-regles-periode.sql. À jouer à la main, dans une transaction,
-- APRÈS une sauvegarde Neon et après retour à un code qui n'écrit pas ces colonnes.
-- Perte de données : prix fixes, séjours minimums de période et couleurs des règles.
-- Les règles elles-mêmes (dates, logements, pourcentage) ne sont pas touchées.
begin;
alter table public.regles drop constraint if exists regles_couleur_format;
alter table public.regles drop constraint if exists regles_sejour_minimum_borne;
alter table public.regles drop constraint if exists regles_prix_fixe_borne;
alter table public.regles drop constraint if exists regles_modif_valeur;
alter table public.regles drop column if exists couleur;
alter table public.regles drop column if exists sejour_minimum;
alter table public.regles drop column if exists prix_fixe;
alter table public.regles drop column if exists modif;
delete from public.schema_migrations where version = '033';
commit;
