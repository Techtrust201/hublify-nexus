-- Tarifs T4 : règle tarifaire de période (maquette Yannick, vidéo 2, 04:45 à 05:23 : « tu
-- sélectionnes ta période, par exemple le festival de Cannes, [...] ajuster en pourcentage le
-- prix de base ou mettre un prix fixe [...] configurer le séjour minimum »).
--
-- public.regles n'a pas de payload jsonb depuis la 002 : quatre colonnes s'ajoutent.
-- - modif : 'majoration' | 'reduction' | 'fixe' ; NULL = règle antérieure (pourcentage = variation) ;
-- - prix_fixe : euros entiers par nuit (1 à 100 000), utilisé seulement quand modif = 'fixe' ;
-- - sejour_minimum : nuits (1 à 365) imposées sur la période ; NULL = séjour minimum du logement ;
-- - couleur : couleur d'affichage choisie dans le panneau (#rrggbb) ; NULL = couleur par défaut.
--
-- Strictement additive et idempotente : quatre colonnes nullables, aucune ligne existante modifiée.
-- Le code ne lit ni n'écrit ces colonnes tant qu'elles n'existent pas : il peut être déployé
-- avant ou après cette migration (même principe que la 029 à la 032).
-- Rollback : db/rollback/033-regles-periode.down.sql.

alter table public.regles
  add column if not exists modif text null,
  add column if not exists prix_fixe integer null,
  add column if not exists sejour_minimum smallint null,
  add column if not exists couleur text null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'regles_modif_valeur' and conrelid = 'public.regles'::regclass
  ) then
    alter table public.regles
      add constraint regles_modif_valeur
      check (modif is null or modif in ('majoration', 'reduction', 'fixe'));
  end if;
  if not exists (
    select 1 from pg_constraint
     where conname = 'regles_prix_fixe_borne' and conrelid = 'public.regles'::regclass
  ) then
    alter table public.regles
      add constraint regles_prix_fixe_borne
      check (prix_fixe is null or (prix_fixe between 1 and 100000));
  end if;
  if not exists (
    select 1 from pg_constraint
     where conname = 'regles_sejour_minimum_borne' and conrelid = 'public.regles'::regclass
  ) then
    alter table public.regles
      add constraint regles_sejour_minimum_borne
      check (sejour_minimum is null or (sejour_minimum between 1 and 365));
  end if;
  if not exists (
    select 1 from pg_constraint
     where conname = 'regles_couleur_format' and conrelid = 'public.regles'::regclass
  ) then
    alter table public.regles
      add constraint regles_couleur_format
      check (couleur is null or couleur ~ '^#[0-9a-f]{6}$');
  end if;
end $$;
