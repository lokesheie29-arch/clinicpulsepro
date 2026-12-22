-- Drug schedule (H / H1 / X) for the pharmacy prescription register.
alter table public.medicines
  add column if not exists schedule text not null default 'none'
  check (schedule in ('none', 'H', 'H1', 'X'));
