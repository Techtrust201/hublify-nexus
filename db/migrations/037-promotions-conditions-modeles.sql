-- Écarts maquette, lot 4 : promotions à conditions libres, règle de résolution choisie par le
-- compte, et modèles de règles tarifaires réutilisables (maquette Yannick : « Règle automatique
-- de promotion », « Partir d'une règle enregistrée », « Reporter en 2027 »).
--
-- 1. `promotions_auto.condition` (jsonb, NULL pour les règles antérieures) : condition générique
--    du moteur (src/lib/moteur-tarifs.ts, `ConditionPromotion`) :
--      {"genre":"delai","sens":"au_moins"|"au_plus","valeur":N,"unite":"heures"|"jours"}
--      {"genre":"creneau","min":N,"max":M}
--      {"genre":"duree","min":N[,"max":M]}
--    Les bornes fines sont vérifiées par le code (`erreursCondition`) ; la base garantit la forme.
--    Une nouvelle famille de condition s'ajoutera sans changer de colonne.
-- 2. `promotions_reglages` : une ligne par compte, facultative. `resolution` = règle appliquée
--    quand plusieurs promotions se déclenchent (docs/PROMOTIONS-REGLES.md) ;
--    `pourcentage_defaut` = pourcentage proposé à la création d'une règle (NULL : celui du code).
-- 3. `modeles_regles` : règles tarifaires enregistrées comme modèles, sans dates ni logements
--    (`contenu` : mode, prix fixe, %, montant, séjour minimum, couleur, type, nombre de nuits).
--
-- Strictement additive et idempotente : une colonne nullable, deux tables neuves, aucune ligne
-- existante modifiée. Le code ne lit ni n'écrit ces objets tant qu'ils n'existent pas : il peut
-- être déployé avant ou après cette migration (même principe que la 034 à la 036).
-- Rollback : db/rollback/037-promotions-conditions-modeles.down.sql.

alter table public.promotions_auto
  add column if not exists condition jsonb null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'promotions_auto_condition_forme'
       and conrelid = 'public.promotions_auto'::regclass
  ) then
    alter table public.promotions_auto
      add constraint promotions_auto_condition_forme
      check (
        condition is null
        or (jsonb_typeof(condition) = 'object'
            and condition ->> 'genre' in ('delai', 'creneau', 'duree'))
      );
  end if;
end $$;

create table if not exists public.promotions_reglages (
  org_id uuid primary key references public.orgs (id) on delete cascade,
  resolution text not null default 'reduction_prioritaire',
  pourcentage_defaut smallint null,
  updated_at timestamptz not null default now(),
  constraint promotions_reglages_resolution
    check (resolution in ('reduction_prioritaire', 'compensation')),
  constraint promotions_reglages_pourcentage
    check (pourcentage_defaut is null
           or (pourcentage_defaut between -99 and 100 and pourcentage_defaut <> 0))
);

create table if not exists public.modeles_regles (
  org_id uuid not null references public.orgs (id) on delete cascade,
  id text not null,
  nom text not null,
  contenu jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (org_id, id),
  constraint modeles_regles_id check (char_length(id) between 1 and 80),
  constraint modeles_regles_nom check (char_length(nom) between 1 and 80),
  constraint modeles_regles_contenu check (jsonb_typeof(contenu) = 'object')
);
