-- Refonte Outils (étape 8) : champ « Fournisseur » des produits d'inventaire (demande de Hugo).
--
-- Strictement additive et idempotente : une colonne texte nullable, aucune donnée écrite,
-- aucune ligne existante modifiée. NULL = « non renseigné » (affiché « — »).
-- Le code ne lit ni n'écrit la colonne tant qu'elle n'existe pas : il peut être
-- déployé avant ou après cette migration.
-- Rollback : db/rollback/025-inventaire-fournisseur.down.sql.

alter table public.inventaire_items
  add column if not exists fournisseur text null;

alter table public.inventaire_items
  drop constraint if exists inventaire_fournisseur_longueur;
alter table public.inventaire_items
  add constraint inventaire_fournisseur_longueur
  check (fournisseur is null or char_length(fournisseur) <= 120);
