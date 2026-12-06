-- Refonte étape 11 : parrainage réel (code personnel, parrain unique, invitations).
--
-- Strictement additive et idempotente : trois tables nouvelles, aucune table existante modifiée,
-- aucune donnée écrite. Le code ne lit ni n'écrit ces tables tant qu'elles n'existent pas :
-- la page Parrainage affiche alors le lien générique et désactive la saisie du parrain.
-- Rollback : db/rollback/027-parrainage.down.sql.

create table if not exists public.parrainage_codes (
  org_id uuid primary key references public.orgs (id) on delete cascade,
  code text not null unique check (code ~ '^[a-z0-9-]{4,40}$'),
  cree_le timestamptz not null default now()
);

-- Un compte (organisation) ne peut être parrainé qu'une seule fois, et jamais par lui-même.
create table if not exists public.parrainages (
  filleul_org_id uuid primary key references public.orgs (id) on delete cascade,
  parrain_org_id uuid not null references public.orgs (id) on delete cascade,
  code text not null,
  cree_le timestamptz not null default now(),
  constraint parrainages_pas_auto check (filleul_org_id <> parrain_org_id)
);
create index if not exists parrainages_parrain_idx on public.parrainages (parrain_org_id);

create table if not exists public.parrainage_invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  nom text not null check (char_length(nom) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254),
  cree_le timestamptz not null default now()
);
create unique index if not exists parrainage_invitations_org_email_uniq
  on public.parrainage_invitations (org_id, lower(email));
