-- Écarts maquette, lot 1 : promotions automatiques en majoration (maquette Yannick, vidéo 2,
-- 03:10 : le champ « Ajustement » de la règle automatique porte « − réduction · + majoration »).
--
-- La 034 n'acceptait que des remises (pourcentage de −99 à −1). Cette migration élargit la
-- contrainte : remise de −99 à −1 OU majoration de +1 à +100 (jamais 0). Le calcul reste celui du
-- moteur (src/lib/moteur-tarifs.ts, étape 5) : une seule promotion s'applique, les remises
-- d'abord (la plus forte), sinon la plus forte majoration.
--
-- La colonne `actif` (mise en pause d'une règle sans la supprimer) existe depuis la 034 ; elle est
-- rappelée ici en `add column if not exists` (aucun effet si elle est déjà là).
--
-- Strictement additive et idempotente : aucune ligne modifiée, les remises existantes restent
-- valides. Le code n'enregistre une majoration que lorsque la contrainte
-- `promotions_auto_pourcentage_signe` existe : il peut être déployé avant ou après cette migration.
-- Rollback : db/rollback/035-promotions-majoration.down.sql.

alter table public.promotions_auto
  add column if not exists actif boolean not null default true;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'promotions_auto_pourcentage_signe'
       and conrelid = 'public.promotions_auto'::regclass
  ) then
    alter table public.promotions_auto
      add constraint promotions_auto_pourcentage_signe
      check (pourcentage between -99 and 100 and pourcentage <> 0);
  end if;
end $$;

alter table public.promotions_auto drop constraint if exists promotions_auto_pourcentage;
