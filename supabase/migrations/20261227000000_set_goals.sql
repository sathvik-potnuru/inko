-- Goals: what was planned for each set, kept next to what was done.
-- Injuries are not here on purpose: they stay on the person's phone.

alter table workouts add column goal_sets smallint check (goal_sets between 0 and 1000);

alter table workout_sets
  add column goal_weight_kg numeric(6, 2) check (goal_weight_kg between 0 and 600),
  add column goal_reps      smallint check (goal_reps between 0 and 500),
  add column goal_seconds   integer check (goal_seconds between 0 and 36000);

-- The same function as before, with the goal columns added.
create or replace function save_workout(p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare
  ex  jsonb;
  pos bigint;
begin
  insert into workouts (id, routine_id, name, notes, started_at, ended_at, goal_sets)
  values ((p->>'id')::uuid, (p->>'routine_id')::uuid, p->>'name', coalesce(p->>'notes', ''),
          (p->>'started_at')::timestamptz, (p->>'ended_at')::timestamptz, (p->>'goal_sets')::smallint)
  on conflict (id) do update
    set routine_id = excluded.routine_id, name = excluded.name, notes = excluded.notes,
        started_at = excluded.started_at, ended_at = excluded.ended_at,
        goal_sets = excluded.goal_sets, updated_at = now();

  delete from workout_exercises where workout_id = (p->>'id')::uuid;

  for ex, pos in select value, ordinality from jsonb_array_elements(p->'exercises') with ordinality loop
    insert into workout_exercises (id, workout_id, position, exercise_id, rest_seconds, notes)
    values ((ex->>'id')::uuid, (p->>'id')::uuid, pos - 1, ex->>'exercise_id',
            (ex->>'rest_seconds')::integer, coalesce(ex->>'notes', ''));

    insert into workout_sets (id, workout_exercise_id, position, set_type, weight_kg, reps, seconds, done,
                              goal_weight_kg, goal_reps, goal_seconds)
    select (s->>'id')::uuid, (ex->>'id')::uuid, i - 1, s->>'type', (s->>'weight_kg')::numeric,
           (s->>'reps')::smallint, (s->>'seconds')::integer, coalesce((s->>'done')::boolean, false),
           (s->>'goal_weight_kg')::numeric, (s->>'goal_reps')::smallint, (s->>'goal_seconds')::integer
    from jsonb_array_elements(ex->'sets') with ordinality as t(s, i);
  end loop;
end $$;
