-- Planning P5 : « Événements spéciaux » activables dans Outils (maquette Yannick, vidéo 1,
-- 02:37 → 03:10 : « tu vas dans outils, tu vas dans événements spéciaux, tu réactives »).
--
-- Une ligne par compte (organisation) et par événement dont le choix a été enregistré :
-- actif = affiché sur le planning avec le filtre « Événements locaux », inactif = masqué.
-- L'identifiant vise soit un événement du catalogue Hublify (« spe-… », défini dans le code),
-- soit un événement du compte (public.evenements.id) : pas de clé étrangère, un choix orphelin
-- est simplement ignoré.
--
-- Strictement additive et idempotente : une table nouvelle, aucune table existante modifiée,
-- aucune donnée écrite. Sans ligne, un événement est actif. Le code ne lit ni n'écrit cette
-- table tant qu'elle n'existe pas (tout reste actif) : il peut être déployé avant ou après
-- cette migration (même principe que la 027 et la 029).
-- Rollback : db/rollback/030-evenements-speciaux.down.sql.

create table if not exists public.evenements_speciaux_choix (
  org_id uuid not null references public.orgs (id) on delete cascade,
  evenement_id text not null check (char_length(evenement_id) between 1 and 120),
  actif boolean not null,
  updated_at timestamptz not null default now(),
  primary key (org_id, evenement_id)
);
