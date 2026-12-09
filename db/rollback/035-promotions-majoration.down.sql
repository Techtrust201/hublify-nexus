-- Retour arrière de la 035 : revient aux remises seules (contrainte de la 034).
-- APRÈS une sauvegarde Neon et après retour à un code qui n'enregistre plus de majoration.
-- Perte de données : les règles de promotion en majoration (pourcentage > 0) sont supprimées,
-- sinon la contrainte de la 034 ne pourrait pas être rétablie. La colonne `actif` est conservée
-- (elle appartient à la 034).
begin;
delete from public.promotions_auto where pourcentage > 0;
alter table public.promotions_auto drop constraint if exists promotions_auto_pourcentage_signe;
alter table public.promotions_auto drop constraint if exists promotions_auto_pourcentage;
alter table public.promotions_auto
  add constraint promotions_auto_pourcentage check (pourcentage between -99 and -1);
delete from public.schema_migrations where version = '035';
commit;
