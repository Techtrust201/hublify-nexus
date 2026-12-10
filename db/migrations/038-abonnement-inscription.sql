-- Inscription : l'offre, la période et le code de parrainage choisis sur le formulaire sont
-- enregistrés pour l'organisation créée (jusqu'ici ils n'étaient conservés nulle part).
--
-- Table à part plutôt que des colonnes dans `org_compte` (identité de la société : SIRET, RIB…)
-- ou `org_facturation` (refacturation des missions : TVA, date d'effet) : l'abonnement Hublify
-- du client est un autre sujet, et c'est ici que viendront plus tard les références du
-- prestataire de paiement. Une ligne par organisation, facultative : sans ligne, « rien choisi ».
--
-- - `offre` : identifiant d'offre de `src/design/offres.ts` (freemium, solo, standard,
--   professionnel…). La base vérifie seulement la forme : la liste des offres vit dans le code,
--   une offre ajoutée n'exige pas de migration.
-- - `periode` : mensuel ou annuel. NULL quand aucune offre n'est choisie.
-- - `devis_demande` : l'inscription vient du bouton « sur devis ».
-- - `code_parrainage_saisi` : code reçu avec le lien, gardé même s'il ne correspond à aucun
--   compte (le rattachement réel est dans `parrainages`, migration 027).
--
-- Strictement additive et idempotente : une table neuve, vide ; aucune table existante
-- modifiée, aucune donnée écrite. Le code ne lit ni n'écrit cette table tant qu'elle n'existe
-- pas : il peut être déployé avant ou après cette migration (même principe que la 037).
-- Le script `npm run db:migrate` la joue dans une transaction avec son inscription dans
-- `schema_migrations`.
-- Rollback : db/rollback/038-abonnement-inscription.down.sql.

create table if not exists public.org_abonnement (
  org_id uuid primary key references public.orgs (id) on delete cascade,
  offre text null,
  periode text null,
  devis_demande boolean not null default false,
  code_parrainage_saisi text null,
  choisi_le timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint org_abonnement_offre check (offre is null or offre ~ '^[a-z0-9-]{2,40}$'),
  constraint org_abonnement_periode check (periode is null or periode in ('mensuel', 'annuel')),
  constraint org_abonnement_code check (
    code_parrainage_saisi is null or code_parrainage_saisi ~ '^[a-z0-9-]{4,40}$'
  )
);
