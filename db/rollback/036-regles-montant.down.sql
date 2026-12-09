-- Retour arrière de la 036 : revient aux règles en % ou prix fixe (contrainte de la 033).
-- APRÈS une sauvegarde Neon et après retour à un code qui n'écrit plus « montant ».
-- Perte de données : les règles en montant (€) redeviennent des règles à 0 % (modif effacée,
-- variation 0), le montant saisi est perdu ; la colonne `montant` est supprimée.
begin;
update public.regles set modif = null, variation = 0 where modif = 'montant';
alter table public.regles drop constraint if exists regles_modif_valeur_v2;
alter table public.regles drop constraint if exists regles_montant_borne;
alter table public.regles drop constraint if exists regles_modif_valeur;
alter table public.regles
  add constraint regles_modif_valeur
  check (modif is null or modif in ('majoration', 'reduction', 'fixe'));
alter table public.regles drop column if exists montant;
delete from public.schema_migrations where version = '036';
commit;
