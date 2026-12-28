-- Posts: the photos and words someone adds to a finished workout.
--
-- A post is seen by exactly the people who see its workout in a space. Turning
-- sharing off, leaving or deleting the workout hides it at once, because every
-- look asks workout_shared_with_me again. Photos are in a private bucket, so
-- their address alone opens nothing.

create table posts (
  workout_id uuid primary key references workouts(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  caption    text not null default '' check (char_length(caption) <= 280),
  -- Names in the bucket: "<user>/<workout>/<file>.jpg".
  photos     text[] not null default '{}' check (cardinality(photos) <= 4),
  created_at timestamptz not null default now()
);
create index on posts (user_id);
create index on posts using gin (photos);
alter table posts enable row level security;

-- Someone can post only about their own workout, with photos from its own folder.
-- Without that check, a post could name another person's photo and open it.
create function my_photos(p_workout uuid, p_photos text[]) returns boolean
language sql stable set search_path = public, pg_temp as
$$ select coalesce(bool_and(starts_with(f, auth.uid()::text || '/' || p_workout::text || '/')), true) from unnest(p_photos) f $$;

create policy own_rows on posts for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from workouts w where w.id = workout_id and w.user_id = auth.uid())
    and my_photos(workout_id, photos)
  );

-- The same rule as spaces_feed: we share a space, and it was finished after its owner began sharing there.
create function workout_shared_with_me(p_workout uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from workouts w
    join space_members m on m.user_id = w.user_id and w.ended_at >= m.shared_from
    join space_members me on me.space_id = m.space_id and me.user_id = auth.uid()
    where w.id = p_workout
  )
$$;

create function photo_shared_with_me(p_name text) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select exists (select 1 from posts where photos @> array[p_name] and workout_shared_with_me(workout_id)) $$;

-- The posts of these workouts, as far as the caller may see them.
create function space_posts(p_workouts uuid[]) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('workout_id', workout_id, 'caption', caption, 'photos', to_jsonb(photos))), '[]')
  from posts where workout_id = any (p_workouts[1:60]) and workout_shared_with_me(workout_id)
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posts', 'posts', false, 3000000, array['image/jpeg']);

create policy own_post_photos on storage.objects for all to authenticated
  using (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy shared_post_photos on storage.objects for select to authenticated
  using (bucket_id = 'posts' and public.photo_shared_with_me(name));

revoke execute on function my_photos(uuid, text[]), workout_shared_with_me(uuid), photo_shared_with_me(text), space_posts(uuid[]) from public, anon;
grant execute on function my_photos(uuid, text[]), photo_shared_with_me(text), space_posts(uuid[]) to authenticated;
revoke execute on function workout_shared_with_me(uuid) from authenticated;
