-- Suivi de l'exécution des missions reçues acceptées.
alter table public.missions_recues
  add column if not exists commencee_le timestamptz,
  add column if not exists terminee_le timestamptz,
  add column if not exists annulee_le timestamptz;
