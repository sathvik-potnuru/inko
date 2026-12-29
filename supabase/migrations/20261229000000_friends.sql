-- Friends: people who agreed to know each other on Inko, so they can be put in a
-- space with one tap instead of a code.
--
-- Being friends shares nothing but a name. Workouts are still only seen in spaces,
-- and nobody is put in a space without saying yes.
--
-- As with spaces, the app can't reach these tables. It only calls the functions.

create table friend_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code    text not null unique
);

create table friendships (
  from_id     uuid not null references auth.users(id) on delete cascade,
  to_id       uuid not null references auth.users(id) on delete cascade,
  asked_at    timestamptz not null default now(),
  -- Null while it's still a request.
  accepted_at timestamptz,
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
-- Two people have at most one row, whoever asked.
create unique index on friendships (least(from_id, to_id), greatest(from_id, to_id));
create index on friendships (to_id);

create table space_invites (
  space_id   uuid not null references spaces(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  invited_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (space_id, user_id)
);
create index on space_invites (user_id);
create index on space_invites (invited_by);

alter table friend_codes  enable row level security;
alter table friendships   enable row level security;
alter table space_invites enable row level security;

-- An invite is used up by joining. Leaving, or being removed, ends the ones that person sent,
-- so someone who was removed can't be brought back by an old invite.
create function tidy_space_invites() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    delete from space_invites where space_id = new.space_id and user_id = new.user_id;
  else
    delete from space_invites where space_id = old.space_id and old.user_id in (user_id, invited_by);
  end if;
  return null;
end $$;
create trigger tidy_space_invites after insert or delete on space_members for each row execute function tidy_space_invites();

create function are_friends(p_one uuid, p_two uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from friendships where accepted_at is not null and (from_id, to_id) in ((p_one, p_two), (p_two, p_one)))
$$;

-- Everything the Friends page shows. The first call makes this person's code.
create function my_friends() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into friend_codes values (auth.uid(), new_invite_code()) on conflict (user_id) do nothing;
  return (
    with people as (
      select case when f.from_id = auth.uid() then f.to_id else f.from_id end as id, f.from_id = auth.uid() as by_me, f.accepted_at, f.asked_at
      from friendships f where auth.uid() in (f.from_id, f.to_id)
    ), named as (
      select x.*, coalesce(p.display_name, '') as name from people x left join profiles p on p.id = x.id
    )
    select jsonb_build_object(
      'code', (select code from friend_codes where user_id = auth.uid()),
      'friends', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name,
          -- Spaces this person was already asked to join, so the button can say so. Only the caller's own spaces.
          'invited', (select coalesce(jsonb_agg(i.space_id), '[]') from space_invites i
            join space_members me on me.space_id = i.space_id and me.user_id = auth.uid() where i.user_id = named.id)
        ) order by lower(name), id), '[]') from named where accepted_at is not null),
      'incoming', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by asked_at, id), '[]') from named where accepted_at is null and not by_me),
      'outgoing', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by asked_at, id), '[]') from named where accepted_at is null and by_me),
      'invites', (select coalesce(jsonb_agg(jsonb_build_object('space_id', s.id, 'space', s.name, 'kind', s.kind, 'from', coalesce(p.display_name, '')) order by i.created_at, s.id), '[]')
        from space_invites i join spaces s on s.id = i.space_id left join profiles p on p.id = i.invited_by where i.user_id = auth.uid())
    )
  );
end $$;

-- Asks the person with this code. If they had already asked the caller, that's a yes from both.
-- Returns 'friends' or 'asked'.
create function ask_friend(p_code text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare other uuid; one uuid;
begin
  select user_id into other from friend_codes where code = upper(regexp_replace(p_code, '[^0-9A-Za-z]', '', 'g'));
  if other is null then raise exception 'wrong_friend_code'; end if;
  if other = auth.uid() then raise exception 'own_code'; end if;
  -- Always in the same order, so two people asking each other at once can't block each other.
  for one in select unnest(array[least(other, auth.uid()), greatest(other, auth.uid())]) loop
    perform pg_advisory_xact_lock(hashtextextended('friends' || one::text, 0));
  end loop;
  update friendships set accepted_at = now() where from_id = other and to_id = auth.uid() and accepted_at is null;
  if are_friends(other, auth.uid()) then return 'friends'; end if;
  if exists (select 1 from friendships where from_id = auth.uid() and to_id = other) then return 'asked'; end if;
  if (select count(*) from friendships where auth.uid() in (from_id, to_id)) >= 100 then raise exception 'too_many_friends'; end if;
  if (select count(*) from friendships where other in (from_id, to_id)) >= 100 then raise exception 'they_are_full'; end if;
  insert into friendships (from_id, to_id) values (auth.uid(), other);
  return 'asked';
end $$;

-- Saying no deletes the request and tells nobody.
create function answer_friend(p_user uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_accept then
    update friendships set accepted_at = now() where from_id = p_user and to_id = auth.uid() and accepted_at is null;
    if not found and not are_friends(p_user, auth.uid()) then raise exception 'request_gone'; end if;
  else
    delete from friendships where from_id = p_user and to_id = auth.uid() and accepted_at is null;
  end if;
end $$;

-- Ends a friendship, or takes back a request. Spaces they already share stay as they are.
create function remove_friend(p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from friendships where (from_id, to_id) in ((auth.uid(), p_user), (p_user, auth.uid()));
  delete from space_invites where (user_id, invited_by) in ((auth.uid(), p_user), (p_user, auth.uid()));
end $$;

-- Any member can invite, just as any member can pass on the code.
create function invite_friend(p_space uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform require_member(p_space);
  if not are_friends(p_user, auth.uid()) then raise exception 'not_friends'; end if;
  if exists (select 1 from space_members where space_id = p_space and user_id = p_user) then return; end if;
  insert into space_invites (space_id, user_id, invited_by) values (p_space, p_user, auth.uid()) on conflict do nothing;
end $$;

create function answer_space_invite(p_space uuid, p_accept boolean, p_share boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Locks the space first, like removing a member does, so an invite can't be used while its sender is being removed.
  perform 1 from spaces where id = p_space for update;
  if exists (select 1 from space_members where space_id = p_space and user_id = auth.uid()) then return; end if;
  if not p_accept then
    delete from space_invites where space_id = p_space and user_id = auth.uid();
    return;
  end if;
  if not exists (select 1 from space_invites where space_id = p_space and user_id = auth.uid()) then raise exception 'invite_gone'; end if;
  perform add_me(p_space, p_share);
end $$;

-- For a guest who signs in to an account: nobody can get back into the guest.
create function leave_all_friends() returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from friendships where auth.uid() in (from_id, to_id);
  delete from space_invites where auth.uid() in (user_id, invited_by);
  delete from friend_codes where user_id = auth.uid();
$$;

revoke execute on function tidy_space_invites(), are_friends(uuid, uuid) from public, anon, authenticated;
revoke execute on function my_friends(), ask_friend(text), answer_friend(uuid, boolean), remove_friend(uuid), invite_friend(uuid, uuid),
  answer_space_invite(uuid, boolean, boolean), leave_all_friends() from public, anon;
grant execute on function my_friends(), ask_friend(text), answer_friend(uuid, boolean), remove_friend(uuid), invite_friend(uuid, uuid),
  answer_space_invite(uuid, boolean, boolean), leave_all_friends() to authenticated;
