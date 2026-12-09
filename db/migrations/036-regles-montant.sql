-- Écarts maquette, lot 2 : règle tarifaire de période en montant (€) en plus du % (maquette
-- Yannick, vidéo 2, 04:45 à 05:23 : « Ajustement + − € / % », « cliquez sur l'unité pour passer
-- de € à % »).
--
-- - `regles.montant` : ajustement en euros entiers par nuit, signé (−100 000 à +100 000, jamais 0),
--   ajouté au tarif standard du logement ; NULL pour les autres modes ;
-- - `regles.modif` accepte la valeur « montant » en plus de « majoration », « reduction » et
--   « fixe » (contrainte de la 033 remplacée par `regles_modif_valeur_v2`).
--
-- Strictement additive et idempotente : une colonne neuve, aucune ligne existante modifiée. Le
-- code n'écrit « montant » que lorsque la colonne existe : il peut être déployé avant ou après.
-- Rollback : db/rollback/036-regles-montant.down.sql.

alter table public.regles add column if not exists montant integer null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'regles_montant_borne' and conrelid = 'public.regles'::regclass
  ) then
    alter table public.regles
      add constraint regles_montant_borne
      check (montant is null or (montant between -100000 and 100000 and montant <> 0));
  end if;
  if not exists (
    select 1 from pg_constraint
     where conname = 'regles_modif_valeur_v2' and conrelid = 'public.regles'::regclass
  ) then
    alter table public.regles
      add constraint regles_modif_valeur_v2
      check (modif is null or modif in ('majoration', 'reduction', 'fixe', 'montant'));
  end if;
end $$;

alter table public.regles drop constraint if exists regles_modif_valeur;
