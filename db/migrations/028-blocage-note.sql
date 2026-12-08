-- Planning P2a : note facultative du blocage de dates avec motif (maquette Yannick, vidéo 1, 04:20–04:50).
--
-- Le motif affiché dans le planning existe déjà : public.dates_bloquees.motif (migration 002),
-- une ligne par logement et par nuit bloquée. Il reste un texte libre ; la liste fermée de la
-- maquette (Usage du propriétaire, Travaux, Fermeture temporaire, Logement indisponible) est
-- contrôlée par la fonction serveur, pas par une contrainte, pour ne pas rejeter les motifs
-- historiques (« Bloqué », « Maintenance », « Ouverture », « Ouverture BAIL »).
--
-- Strictement additive et idempotente : une colonne texte nullable, aucune donnée écrite,
-- aucune ligne existante modifiée. NULL = « pas de note ».
-- Le code ne lit ni n'écrit cette colonne tant qu'elle n'existe pas : il peut être
-- déployé avant ou après cette migration (même principe que la 025 et la 026).
-- Rollback : db/rollback/028-blocage-note.down.sql.

alter table public.dates_bloquees
  add column if not exists note text null;
