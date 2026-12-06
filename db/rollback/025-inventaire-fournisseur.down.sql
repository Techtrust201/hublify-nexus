-- Rollback de 025-inventaire-fournisseur.sql. À jouer à la main, dans une transaction,
-- APRÈS une sauvegarde Neon et après retour à un code qui n'écrit pas cette colonne.
begin;
alter table public.inventaire_items
  drop constraint if exists inventaire_fournisseur_longueur;
alter table public.inventaire_items
  drop column if exists fournisseur;
delete from public.schema_migrations where version = '025';
commit;
