-- Inko core app: profiles, routines and workout sessions.
--
-- The phone is the source of truth (see CONTEXT.md). These tables hold a copy,
-- so the voice server and the buddy call can read a person's training later.
-- The app writes here directly as a signed-in guest. Row-level security makes
-- sure each person only ever reaches their own rows.
--
-- Exercise ids are the built-in ones from packages/shared/src/exercises.ts.
-- There is no exercises table yet: custom exercises come later.

create table profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  display_name         text not null default '' check (char_length(display_name) <= 40),
  weekly_goal          smallint not null default 4 check (weekly_goal between 1 and 7),
  unit                 text not null default 'kg' check (unit in ('kg', 'lb')),
  default_rest_seconds integer not null default 90 check (default_rest_seconds between 0 and 600),
  updated_at           timestamptz not null default now()
);

create table routines (
  id         uuid primary key,                 -- made by the app
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  notes      text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table routine_exercises (
  id           uuid primary key,
  routine_id   uuid not null references routines(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  position     smallint not null,
  exercise_id  text not null,
  rest_seconds integer not null check (rest_seconds between 0 and 600),
  notes        text not null default '',
  -- The planned sets: [{ "type": "normal", "weight_kg": 60, "reps": 8, "seconds": null }]
  sets         jsonb not null default '[]'
);
create index on routine_exercises (routine_id, position);

create table workouts (
  id         uuid primary key,                 -- made by the app
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- No foreign key: a workout may reach Supabase before its routine does, and
  -- deleting a routine must not touch past workouts.
  routine_id uuid,
  name       text not null check (char_length(name) between 1 and 60),
  notes      text not null default '',
  started_at timestamptz not null,
  ended_at   timestamptz not null,
  updated_at timestamptz not null default now(),
  check (ended_at >= started_at)
);
create index on workouts (user_id, started_at desc);

create table workout_exercises (
  id           uuid primary key,
  workout_id   uuid not null references workouts(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  position     smallint not null,
  exercise_id  text not null,
  rest_seconds integer not null check (rest_seconds between 0 and 600),
  notes        text not null default ''
);
create index on workout_exercises (workout_id, position);
create index on workout_exercises (user_id, exercise_id);

create table workout_sets (
  id                  uuid primary key,
  workout_exercise_id uuid not null references workout_exercises(id) on delete cascade,
  user_id             uuid not null default auth.uid() references auth.users(id) on delete cascade,
  position            smallint not null,
  set_type            text not null check (set_type in ('normal', 'warmup', 'failure', 'drop')),
  weight_kg           numeric(6, 2) check (weight_kg between 0 and 600),
  reps                smallint check (reps between 0 and 500),
  seconds             integer check (seconds between 0 and 36000),
  done                boolean not null default false
);
create index on workout_sets (workout_exercise_id, position);

-- Each person reaches only their own rows. Guests count as "authenticated".
alter table profiles          enable row level security;
alter table routines          enable row level security;
alter table routine_exercises enable row level security;
alter table workouts          enable row level security;
alter table workout_exercises enable row level security;
alter table workout_sets      enable row level security;

create policy own_rows on profiles          for all to authenticated using (id = auth.uid())      with check (id = auth.uid());
create policy own_rows on routines          for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_rows on routine_exercises for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_rows on workouts          for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_rows on workout_exercises for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_rows on workout_sets      for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Saves a whole finished workout in one go, so Supabase never holds half of
-- one. Sending the same workout again replaces it, which makes retries safe.
-- Runs as the caller, so the rules above still apply.
create function save_workout(p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare
  ex  jsonb;
  pos bigint;
begin
  insert into workouts (id, routine_id, name, notes, started_at, ended_at)
  values ((p->>'id')::uuid, (p->>'routine_id')::uuid, p->>'name', coalesce(p->>'notes', ''),
          (p->>'started_at')::timestamptz, (p->>'ended_at')::timestamptz)
  on conflict (id) do update
    set routine_id = excluded.routine_id, name = excluded.name, notes = excluded.notes,
        started_at = excluded.started_at, ended_at = excluded.ended_at, updated_at = now();

  delete from workout_exercises where workout_id = (p->>'id')::uuid;

  for ex, pos in select value, ordinality from jsonb_array_elements(p->'exercises') with ordinality loop
    insert into workout_exercises (id, workout_id, position, exercise_id, rest_seconds, notes)
    values ((ex->>'id')::uuid, (p->>'id')::uuid, pos - 1, ex->>'exercise_id',
            (ex->>'rest_seconds')::integer, coalesce(ex->>'notes', ''));

    insert into workout_sets (id, workout_exercise_id, position, set_type, weight_kg, reps, seconds, done)
    select (s->>'id')::uuid, (ex->>'id')::uuid, i - 1, s->>'type', (s->>'weight_kg')::numeric,
           (s->>'reps')::smallint, (s->>'seconds')::integer, coalesce((s->>'done')::boolean, false)
    from jsonb_array_elements(ex->'sets') with ordinality as t(s, i);
  end loop;
end $$;

-- Same idea for a routine and its exercises.
create function save_routine(p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  insert into routines (id, name, notes, created_at)
  values ((p->>'id')::uuid, p->>'name', coalesce(p->>'notes', ''), (p->>'created_at')::timestamptz)
  on conflict (id) do update
    set name = excluded.name, notes = excluded.notes, updated_at = now();

  delete from routine_exercises where routine_id = (p->>'id')::uuid;

  insert into routine_exercises (id, routine_id, position, exercise_id, rest_seconds, notes, sets)
  select (ex->>'id')::uuid, (p->>'id')::uuid, i - 1, ex->>'exercise_id',
         (ex->>'rest_seconds')::integer, coalesce(ex->>'notes', ''), coalesce(ex->'sets', '[]')
  from jsonb_array_elements(p->'exercises') with ordinality as t(ex, i);
end $$;

revoke execute on function save_workout(jsonb), save_routine(jsonb) from public, anon;
grant  execute on function save_workout(jsonb), save_routine(jsonb) to authenticated;
