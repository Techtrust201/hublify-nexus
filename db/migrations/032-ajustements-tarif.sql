-- Tarifs T3 : ajustement ponctuel des prix (maquette Yannick, vidéo 2, 01:08 à 01:41 : « tu
-- sélectionnes deux jours, tu veux y mettre une promotion, plus, moins [...] moins 10 % »).
--
-- Une ligne par logement et par nuit : le pourcentage (−10, +15...) appliqué au prix de cette
-- nuit, après le tarif standard, la majoration du jour et la règle de période (ordre du moteur
-- src/lib/moteur-tarifs.ts). Un nouvel ajustement sur la même nuit remplace l'ancien ; le
-- retirer supprime la ligne. Supprimer le logement supprime ses ajustements.
--
-- Strictement additive et idempotente : une table neuve, aucune ligne existante modifiée.
-- Le code ne lit ni n'écrit cette table tant qu'elle n'existe pas : il peut être déployé
-- avant ou après cette migration (même principe que la 029, la 030 et la 031).
-- Rollback : db/rollback/032-ajustements-tarif.down.sql.

create table if not exists public.ajustements_tarif (
  org_id uuid not null,
  bien_id text not null,
  jour date not null,
  pourcentage numeric(6, 2) not null,
  updated_at timestamptz not null default now(),
  primary key (org_id, bien_id, jour),
  constraint ajustements_tarif_bien_fk
    foreign key (org_id, bien_id) references public.biens (org_id, id) on delete cascade,
  constraint ajustements_tarif_pourcentage
    check (pourcentage > -100 and pourcentage <= 1000 and pourcentage <> 0)
);
