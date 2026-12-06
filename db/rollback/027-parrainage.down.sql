-- Retour arrière de 027-parrainage.sql (supprime uniquement les tables créées par 027).
begin;
drop table if exists public.parrainage_invitations;
drop table if exists public.parrainages;
drop table if exists public.parrainage_codes;
delete from public.schema_migrations where version = '027';
commit;
