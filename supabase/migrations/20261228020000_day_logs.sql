-- Body and food: one row for each day a person wrote something down.
--
-- Private. Only its owner can reach a row, and no space function reads this table.
-- It's deleted with the account.

create table day_logs (
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- The training day, which ends at 4 AM. The app decides which one.
  day            date not null,
  weight_kg      numeric(5, 2) check (weight_kg between 20 and 400),
  waist_cm       numeric(5, 1) check (waist_cm between 30 and 300),
  fat_percent    numeric(4, 1) check (fat_percent between 1 and 80),
  muscle_percent numeric(4, 1) check (muscle_percent between 1 and 90),
  energy_kcal    integer check (energy_kcal between 0 and 20000),
  protein_g      integer check (protein_g between 0 and 1000),
  water_ml       integer check (water_ml between 0 and 20000),
  updated_at     timestamptz not null default now(),
  primary key (user_id, day)
);
alter table day_logs enable row level security;
create policy own_rows on day_logs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
