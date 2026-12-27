-- Spaces: close friends or family who see each other's workouts.
--
-- Nothing is copied. A space shows the workouts its members already saved, so
-- editing or deleting one changes it everywhere. Members see its name, times,
-- exercises, sets and best weights, and never the notes, goals or anything else.
--
-- The app can't reach these tables directly: row-level security is on without
-- any policy. Everything goes through the functions below, which check who asks.

create table spaces (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('friends', 'family')),
  name        text not null check (char_length(name) between 1 and 30),
  -- 48 random bits, so it can't be guessed.
  invite_code text not null unique,
  owner_id    uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table space_members (
  space_id    uuid not null references spaces(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  joined_at   timestamptz not null default now(),
  -- Workouts finished from this moment are shown. Null means this person shares nothing.
  shared_from timestamptz,
  primary key (space_id, user_id)
);
create index on space_members (user_id);

alter table spaces        enable row level security;
alter table space_members enable row level security;

-- The first 12 hex digits of a version 4 uuid are all random.
create function new_invite_code() returns text
language sql volatile set search_path = public, pg_temp as
$$ select upper(left(replace(gen_random_uuid()::text, '-', ''), 12)) $$;

-- Stops with a code the app knows, unless the caller is in the space.
create function require_member(p_space uuid) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from space_members where space_id = p_space and user_id = auth.uid()) then
    raise exception 'not_a_member';
  end if;
end $$;

create function add_me(p_space uuid, p_share boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- One at a time for this person and this space, so the limits can't be passed by two requests at once.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  perform 1 from spaces where id = p_space for update;
  if (select count(*) from space_members where user_id = auth.uid()) >= 10 then raise exception 'too_many_spaces'; end if;
  if (select count(*) from space_members where space_id = p_space) >= 30 then raise exception 'space_full'; end if;
  insert into space_members (space_id, user_id, shared_from)
  values (p_space, auth.uid(), case when p_share then now() end);
end $$;

create function create_space(p_kind text, p_name text, p_share boolean) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare new_id uuid;
begin
  insert into spaces (kind, name, invite_code, owner_id)
  values (p_kind, trim(p_name), new_invite_code(), auth.uid()) returning id into new_id;
  perform add_me(new_id, p_share);
  return new_id;
end $$;

-- Joining a space you're already in changes nothing.
create function join_space(p_code text, p_share boolean) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare found_id uuid;
begin
  select id into found_id from spaces where invite_code = upper(regexp_replace(p_code, '[^0-9A-Za-z]', '', 'g'));
  if found_id is null then raise exception 'wrong_code'; end if;
  if not exists (select 1 from space_members where space_id = found_id and user_id = auth.uid()) then
    perform add_me(found_id, p_share);
  end if;
  return found_id;
end $$;

-- The caller's spaces with their members, oldest first.
create function my_spaces() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'kind', s.kind, 'name', s.name, 'invite_code', s.invite_code,
    'mine', s.owner_id is not distinct from auth.uid(),
    'sharing', me.shared_from is not null,
    'members', (
      select jsonb_agg(jsonb_build_object(
        'id', m.user_id, 'name', coalesce(p.display_name, ''), 'me', m.user_id = auth.uid(),
        'owner', m.user_id is not distinct from s.owner_id, 'sharing', m.shared_from is not null) order by m.joined_at, m.user_id)
      from space_members m left join profiles p on p.id = m.user_id where m.space_id = s.id)
  ) order by me.joined_at, s.id), '[]')
  from space_members me join spaces s on s.id = me.space_id
  where me.user_id = auth.uid()
$$;

-- Off hides everything this person shared here. On again starts from now, so
-- workouts done while it was off stay private.
create function set_sharing(p_space uuid, p_share boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform require_member(p_space);
  update space_members set shared_from = case when p_share then coalesce(shared_from, now()) end
  where space_id = p_space and user_id = auth.uid();
end $$;

-- Takes one person out. The next oldest member becomes the owner, and an empty space is deleted.
create function drop_member(p_space uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform 1 from spaces where id = p_space for update;
  delete from space_members where space_id = p_space and user_id = p_user;
  update spaces set owner_id = (select user_id from space_members where space_id = p_space order by joined_at, user_id limit 1)
  where id = p_space and owner_id is not distinct from p_user;
  delete from spaces s where s.id = p_space and not exists (select 1 from space_members where space_id = p_space);
end $$;

create function leave_space(p_space uuid) returns void
language sql security definer set search_path = public, pg_temp as
$$ select drop_member(p_space, auth.uid()) $$;

create function leave_all_spaces() returns void
language sql security definer set search_path = public, pg_temp as
$$ select drop_member(space_id, auth.uid()) from (select space_id from space_members where user_id = auth.uid() order by space_id) mine $$;

create function require_owner(p_space uuid) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from spaces where id = p_space and owner_id = auth.uid()) then raise exception 'not_the_owner'; end if;
end $$;

-- Only the owner. The code changes too, or the person could come straight back.
create function remove_member(p_space uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform require_owner(p_space);
  if p_user = auth.uid() then raise exception 'not_the_owner'; end if;
  perform drop_member(p_space, p_user);
  update spaces set invite_code = new_invite_code() where id = p_space;
end $$;

-- Makes the old code useless, for example after it was sent to the wrong person.
create function renew_invite(p_space uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform require_owner(p_space);
  update spaces set invite_code = new_invite_code() where id = p_space;
end $$;

-- Up to 30 workouts from one of the caller's spaces, or from all of them, newest first, each only once.
-- Pass the last one's ended_at to get older ones.
create function spaces_feed(p_space uuid default null, p_before timestamptz default null) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with seen as (
    select w.id, array_agg(m.space_id) as spaces
    from space_members me
    join space_members m on m.space_id = me.space_id and m.shared_from is not null
    join workouts w on w.user_id = m.user_id and w.ended_at >= m.shared_from
    where me.user_id = auth.uid() and (p_space is null or me.space_id = p_space) and (p_before is null or w.ended_at < p_before)
    group by w.id, w.ended_at
    order by w.ended_at desc, w.id
    limit 30
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'workout_id', w.id, 'space_ids', to_jsonb(seen.spaces),
    'user_id', w.user_id, 'person', coalesce(p.display_name, ''), 'me', w.user_id = auth.uid(),
    'name', w.name, 'started_at', w.started_at, 'ended_at', w.ended_at,
    'exercises', (
      select coalesce(jsonb_agg(x.j order by x.position), '[]') from (
        select e.position, jsonb_build_object(
          'exercise_id', e.exercise_id,
          -- Other people's phones don't know the exercises someone made.
          'custom_name', (select c->>'name' from jsonb_array_elements(p.custom_exercises) c where c->>'id' = e.exercise_id limit 1),
          'sets', count(s.id),
          'volume_kg', coalesce(sum(s.weight_kg * s.reps), 0),
          'best', (array_agg(jsonb_build_object('weight_kg', s.weight_kg, 'reps', s.reps, 'seconds', s.seconds)
                   order by s.set_type = 'warmup', s.weight_kg desc nulls last, s.reps desc nulls last, s.seconds desc nulls last))[1]
        ) as j
        from workout_exercises e join workout_sets s on s.workout_exercise_id = e.id and s.done
        where e.workout_id = w.id group by e.id
      ) x)
  ) order by w.ended_at desc, w.id), '[]')
  from seen join workouts w on w.id = seen.id left join profiles p on p.id = w.user_id
$$;

-- The helpers aren't for the app: add_me would let anyone in without a code.
revoke execute on function new_invite_code(), require_member(uuid), require_owner(uuid), add_me(uuid, boolean), drop_member(uuid, uuid)
  from public, anon, authenticated;
revoke execute on function create_space(text, text, boolean), join_space(text, boolean), my_spaces(), set_sharing(uuid, boolean),
  leave_space(uuid), leave_all_spaces(), remove_member(uuid, uuid), renew_invite(uuid), spaces_feed(uuid, timestamptz) from public, anon;
grant execute on function create_space(text, text, boolean), join_space(text, boolean), my_spaces(), set_sharing(uuid, boolean),
  leave_space(uuid), leave_all_spaces(), remove_member(uuid, uuid), renew_invite(uuid), spaces_feed(uuid, timestamptz) to authenticated;
