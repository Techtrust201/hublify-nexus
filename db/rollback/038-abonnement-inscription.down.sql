-- Retour arrière de la 038. À jouer à la main, APRÈS une sauvegarde Neon et après retour à un
-- code qui n'utilise plus cette table (le code actuel la contourne si elle est absente).
-- Perte de données : l'offre, la période et le code de parrainage saisis à l'inscription.
-- Les parrainages déjà rattachés (`parrainages`, migration 027) ne sont pas touchés.
begin;
drop table if exists public.org_abonnement;
delete from public.schema_migrations where version = '038';
commit;
