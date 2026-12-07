-- Rollback de 026-compte-societe.sql. À jouer à la main, dans une transaction,
-- APRÈS une sauvegarde Neon. Le code tolère l'absence des colonnes.
begin;
alter table public.org_compte drop constraint if exists org_compte_societe_longueurs;
alter table public.org_compte
  drop column if exists est_societe,
  drop column if exists forme_juridique,
  drop column if exists rcs,
  drop column if exists tva_intra,
  drop column if exists garantie_financiere,
  drop column if exists assurance_rcp,
  drop column if exists representant_legal,
  drop column if exists telephone_societe,
  drop column if exists email_societe;
delete from public.schema_migrations where version = '026';
commit;
