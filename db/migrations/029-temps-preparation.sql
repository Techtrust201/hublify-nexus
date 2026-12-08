-- Planning P4 : temps de préparation de l'assistant « Définir période de location »
-- (maquette Yannick, vidéo 1, 01:58 : « tu mets le temps de préparation que tu veux à la fin
-- de ta date »).
--
-- Les nuits elles-mêmes restent dans public.dates_bloquees (une ligne par logement et par nuit) :
-- « Ouverture BAIL » = bail, « Ouverture SAISON » = saisonnier, « Préparation » = nuits bloquées
-- laissées après la période. Aucune contrainte sur le motif, comme pour la 028.
-- Cette colonne mémorise, par logement, le dernier temps de préparation choisi (en jours),
-- pour pré-remplir l'assistant et l'afficher dans « Périodes des logements sélectionnés ».
--
-- Strictement additive et idempotente : une colonne nullable, aucune ligne existante modifiée.
-- NULL = « jamais défini » (l'assistant propose alors 1 jour, la « marche de un jour »).
-- Le code ne lit ni n'écrit cette colonne tant qu'elle n'existe pas : il peut être déployé
-- avant ou après cette migration (même principe que la 025, la 026 et la 028).
-- Rollback : db/rollback/029-temps-preparation.down.sql.

alter table public.biens
  add column if not exists jours_preparation smallint null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'biens_jours_preparation_borne'
       and conrelid = 'public.biens'::regclass
  ) then
    alter table public.biens
      add constraint biens_jours_preparation_borne
      check (jours_preparation is null or (jours_preparation between 0 and 30));
  end if;
end $$;
