-- Tarifs T2 : paramétrage de l'annonce (maquette Yannick, vidéo 2, 01:41 à 02:57 : « séjour
-- minimum de deux nuits comme sur Airbnb », « tarif standard », « tous les samedis dimanche
-- [...] tu mets une règle automatique pour cette location »).
--
-- Le tarif standard reste dans public.biens.base_nuit (euros entiers, 0 = non tarifé).
-- Deux colonnes s'ajoutent, par logement :
-- - sejour_minimum : nuits, de 1 à 365 ; NULL = jamais défini (le moteur prend alors 1 nuit) ;
-- - majorations_jour : pourcentage par jour de la semaine, ex. {"samedi": 20, "dimanche": 20} ;
--   NULL ou {} = aucune majoration. Les clés et les valeurs sont vérifiées par le code
--   (src/lib/parametrage-annonce.ts) ; la base garantit seulement un objet JSON.
--
-- Strictement additive et idempotente : deux colonnes nullables, aucune ligne existante modifiée.
-- Le code ne lit ni n'écrit ces colonnes tant qu'elles n'existent pas : il peut être déployé
-- avant ou après cette migration (même principe que la 029 et la 030).
-- Rollback : db/rollback/031-parametrage-annonce.down.sql.

alter table public.biens
  add column if not exists sejour_minimum smallint null,
  add column if not exists majorations_jour jsonb null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'biens_sejour_minimum_borne'
       and conrelid = 'public.biens'::regclass
  ) then
    alter table public.biens
      add constraint biens_sejour_minimum_borne
      check (sejour_minimum is null or (sejour_minimum between 1 and 365));
  end if;
  if not exists (
    select 1 from pg_constraint
     where conname = 'biens_majorations_jour_objet'
       and conrelid = 'public.biens'::regclass
  ) then
    alter table public.biens
      add constraint biens_majorations_jour_objet
      check (majorations_jour is null or jsonb_typeof(majorations_jour) = 'object');
  end if;
end $$;
