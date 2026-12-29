-- Who a post is for: everyone in its owner's spaces, or only the spaces and people they chose.
--
-- This is about the photos and words. The workout itself still follows the
-- "Share my workouts here" switch of each space.

-- Both null means everyone in the owner's spaces, as every post before this was.
alter table posts
  add column spaces uuid[] check (cardinality(spaces) between 1 and 10),
  add column people uuid[] check (cardinality(people) between 1 and 300);

-- The same rule as spaces_feed, and the post has to be for that space or for the caller.
-- Naming someone who shares no space with the owner shows them nothing.
create function post_shared_with_me(p_workout uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from posts p
    join workouts w on w.id = p.workout_id
    join space_members m on m.user_id = w.user_id and w.ended_at >= m.shared_from
    join space_members me on me.space_id = m.space_id and me.user_id = auth.uid()
    where p.workout_id = p_workout
      and ((p.spaces is null and p.people is null) or m.space_id = any (p.spaces) or me.user_id = any (p.people) or me.user_id = w.user_id)
  )
$$;

create or replace function photo_shared_with_me(p_name text) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select exists (select 1 from posts where photos @> array[p_name] and post_shared_with_me(workout_id)) $$;

create or replace function space_posts(p_workouts uuid[]) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('workout_id', workout_id, 'caption', caption, 'photos', to_jsonb(photos))), '[]')
  from posts where workout_id = any (p_workouts[1:60]) and post_shared_with_me(workout_id)
$$;

-- Nothing asks the old rule any more.
drop function workout_shared_with_me(uuid);
revoke execute on function post_shared_with_me(uuid) from public, anon, authenticated;

-- So the app sees the new columns at once.
notify pgrst, 'reload schema';
