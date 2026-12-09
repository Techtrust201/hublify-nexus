-- Tarifs T5 : promotions automatiques (maquette Yannick, vidéo 2, 02:57 à 04:34 : « la règle
-- automatique de promotion [...] créneau vacant, nuit isolée [...] réservation anticipée, très
-- anticipée, dernière minute, chaque truc est totalement indépendant »).
--
-- Une ligne par règle de promotion du compte. Le calcul est celui du moteur
-- (src/lib/moteur-tarifs.ts, étape 5) : les promotions ne se cumulent pas, la plus forte l'emporte.
-- - type : condition de déclenchement ;
-- - pourcentage : remise, entier de −99 à −1 ;
-- - biens : logements visés ; NULL = tous les logements du compte ;
-- - parametre : nuits maximum du créneau vacant (1 à 3), délai en jours (dernière minute,
--   réservations anticipées) ou nuits minimum (durée du séjour) ; NULL pour les autres types ;
-- - actif : faux = règle conservée mais désactivée.
--
-- Strictement additive et idempotente : une table neuve, aucune ligne existante modifiée.
-- Le code ne lit ni n'écrit cette table tant qu'elle n'existe pas : il peut être déployé
-- avant ou après cette migration (même principe que la 029 à la 033).
-- Rollback : db/rollback/034-promotions-auto.down.sql.

create table if not exists public.promotions_auto (
  org_id uuid not null references public.orgs (id) on delete cascade,
  id text not null,
  type text not null,
  pourcentage smallint not null,
  biens text[] null,
  parametre smallint null,
  actif boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (org_id, id),
  constraint promotions_auto_id check (char_length(id) between 1 and 80),
  constraint promotions_auto_type check (
    type in ('creneau_vacant', 'nuit_isolee', 'anticipee', 'tres_anticipee',
             'derniere_minute', 'moins_48h', 'duree_sejour')
  ),
  constraint promotions_auto_pourcentage check (pourcentage between -99 and -1),
  constraint promotions_auto_parametre check (parametre is null or parametre between 0 and 730)
);
