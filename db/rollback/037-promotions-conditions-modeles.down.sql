-- Retour arrière de la 037. À jouer à la main, APRÈS une sauvegarde Neon et après retour à un
-- code qui n'utilise plus ces objets.
-- Perte de données :
-- - les modèles de règles tarifaires et les réglages de promotion du compte ;
-- - les conditions libres des promotions. Avant de supprimer la colonne, chaque condition qui a
--   un équivalent dans l'ancien paramètre unique est recopiée dans `parametre` (délai en jours,
--   créneau de 1 à N nuits avec N ≤ 3, durée minimale) ; les autres (délais en heures, créneaux
--   qui ne partent pas de 1 nuit ou de plus de 3 nuits, durée maximale) reprennent la valeur par
--   défaut de leur type.
begin;
do $$
begin
  -- Rejouable : sans la colonne (déjà retirée), il n'y a rien à recopier.
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'promotions_auto' and column_name = 'condition'
  ) then
    execute $sql$
update public.promotions_auto
   set parametre = case
         when condition ->> 'genre' = 'delai' and condition ->> 'unite' = 'jours'
              and type in ('anticipee', 'tres_anticipee', 'derniere_minute')
           then least(730, (condition ->> 'valeur')::int)
         when condition ->> 'genre' = 'creneau' and type = 'creneau_vacant'
              and (condition ->> 'min')::int = 1 and (condition ->> 'max')::int <= 3
           then (condition ->> 'max')::int
         when condition ->> 'genre' = 'duree' and type = 'duree_sejour'
           then greatest(2, (condition ->> 'min')::int)
         else parametre
       end
 where condition is not null
    $sql$;
  end if;
end $$;
alter table public.promotions_auto drop constraint if exists promotions_auto_condition_forme;
alter table public.promotions_auto drop column if exists condition;
drop table if exists public.promotions_reglages;
drop table if exists public.modeles_regles;
delete from public.schema_migrations where version = '037';
commit;
