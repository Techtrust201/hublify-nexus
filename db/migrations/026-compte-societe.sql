-- Refonte étape 10 : « Mon compte », fiche de la société (maquette Claude, onglet Informations).
--
-- Strictement additive et idempotente : neuf colonnes nullable sur public.org_compte,
-- aucune donnée écrite, aucune ligne existante modifiée. NULL = « non renseigné ».
-- Le code ne lit ni n'écrit ces colonnes tant qu'elles n'existent pas : il peut être
-- déployé avant ou après cette migration (même principe que la 025).
-- Rollback : db/rollback/026-compte-societe.down.sql.

alter table public.org_compte
  add column if not exists est_societe boolean null,
  add column if not exists forme_juridique text null,
  add column if not exists rcs text null,
  add column if not exists tva_intra text null,
  add column if not exists garantie_financiere text null,
  add column if not exists assurance_rcp text null,
  add column if not exists representant_legal text null,
  add column if not exists telephone_societe text null,
  add column if not exists email_societe text null;

alter table public.org_compte
  drop constraint if exists org_compte_societe_longueurs;
alter table public.org_compte
  add constraint org_compte_societe_longueurs check (
    coalesce(char_length(forme_juridique), 0) <= 160
    and coalesce(char_length(rcs), 0) <= 160
    and coalesce(char_length(tva_intra), 0) <= 40
    and coalesce(char_length(garantie_financiere), 0) <= 200
    and coalesce(char_length(assurance_rcp), 0) <= 200
    and coalesce(char_length(representant_legal), 0) <= 160
    and coalesce(char_length(telephone_societe), 0) <= 40
    and coalesce(char_length(email_societe), 0) <= 200
  );
