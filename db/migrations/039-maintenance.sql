-- Tiroir « Maintenance » (maquette Hücasa, bouton clé à molette dans le bandeau).
--
-- Deux tables strictement additives et idempotentes, cloisonnées par organisation (org_id) :
-- 1. public.maintenance_signalements : signalements de maintenance (application résident
--    « J'ai un problème », ou tickets créés côté gestionnaire/prestataire/EDL).
-- 2. public.maintenance_resolutions : état résolu / rouvert pour n'importe quel élément
--    du tiroir Maintenance (signalement, point d'état des lieux à réparer, ou rapport
--    d'intervention prestataire).
--
-- Aucune table existante modifiée. Le code tolère l'absence de ces tables avant déploiement
-- de la migration (même principe que 027, 029 et 030).
-- Rollback : db/rollback/039-maintenance.down.sql.

create table if not exists public.maintenance_signalements (
  org_id uuid not null references public.orgs (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 120),
  source text not null default 'app' check (source in ('edl', 'presta', 'app')),
  bien_id text not null default '',
  bien_nom text not null default '',
  reservation_id text,
  mission_id text,
  piece text not null default '',
  categorie text not null default '',
  urgence text not null default 'Normale' check (urgence in ('Faible', 'Normale', 'Urgente')),
  libelle_source text not null default 'Application résident · J’ai un problème',
  auteur text not null default 'Résident',
  description text not null check (char_length(trim(description)) between 1 and 2000),
  nb_photos integer not null default 0 check (nb_photos >= 0),
  date_signalement text not null check (date_signalement ~ '^\d{4}-\d{2}-\d{2}$'),
  heure_signalement text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (org_id, id)
);

create index if not exists maintenance_signalements_org_date_idx
  on public.maintenance_signalements (org_id, date_signalement desc);

create table if not exists public.maintenance_resolutions (
  org_id uuid not null references public.orgs (id) on delete cascade,
  item_id text not null check (char_length(item_id) between 1 and 180),
  resolu_le text not null check (resolu_le ~ '^\d{4}-\d{2}-\d{2}$'),
  resolu_par text not null default 'par vous',
  updated_at timestamptz not null default now(),
  primary key (org_id, item_id)
);
