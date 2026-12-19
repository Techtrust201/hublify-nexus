-- Page « Missions reçues » (maquette Hücasa, entrée Team mate > Missions reçues).
--
-- Deux tables strictement additives et idempotentes, cloisonnées par organisation (org_id) :
-- 1. public.equipes_externes : comptes gestionnaires dont le compte courant est team mate.
-- 2. public.missions_recues : demandes de missions reçues de ces comptes (créneau, statut,
--    archivage).
--
-- Aucune table existante modifiée. Le code tolère l'absence de ces tables avant déploiement.
-- Rollback : db/rollback/040-missions-recues.down.sql.

create table if not exists public.equipes_externes (
  org_id uuid not null references public.orgs (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 120),
  nom_org text not null,
  gestionnaire text not null,
  role_libelle text not null default 'Agent terrain',
  visibilite text not null default 'Lecture seule',
  membre_depuis text not null check (membre_depuis ~ '^\d{4}-\d{2}-\d{2}$'),
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (org_id, id)
);

create table if not exists public.missions_recues (
  org_id uuid not null references public.orgs (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 120),
  equipe_id text not null,
  org_emetteur text not null,
  gestionnaire text not null,
  type_mission text not null,
  logement text not null,
  adresse text not null default '',
  date_mission text not null check (date_mission ~ '^\d{4}-\d{2}-\d{2}$'),
  plage_debut text not null check (plage_debut ~ '^\d{2}:\d{2}$'),
  plage_fin text not null check (plage_fin ~ '^\d{2}:\d{2}$'),
  duree_min integer not null default 60 check (duree_min > 0),
  note text not null default '',
  statut text not null default 'new' check (statut in ('new', 'acc', 'ref', 'quit')),
  heure_choisie text,
  archivee boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (org_id, id)
);

create index if not exists missions_recues_org_date_idx
  on public.missions_recues (org_id, archivee, date_mission);
