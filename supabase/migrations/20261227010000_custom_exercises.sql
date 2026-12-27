-- Exercises people make themselves. A short list that is always read and saved
-- whole, so it sits on the profile. Workouts and routines point to its ids.

alter table profiles
  add column custom_exercises jsonb not null default '[]'
    check (jsonb_typeof(custom_exercises) = 'array' and pg_column_size(custom_exercises) < 200000);
