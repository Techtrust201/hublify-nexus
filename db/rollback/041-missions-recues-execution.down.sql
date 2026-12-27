alter table public.missions_recues
  drop column if exists commencee_le,
  drop column if exists terminee_le,
  drop column if exists annulee_le;
