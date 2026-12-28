-- The week in a space: who kept to their own goal. It rewards showing up, not
-- strength, so it returns days only, never a weight.
--
-- Only people who share here are listed, and only the workouts they share count.
-- Weeks start on Monday and a day ends at 4 AM in India, like in the app.

create function space_board(p_space uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare this_week date := date_trunc('week', (now() at time zone 'Asia/Kolkata') - interval '4 hours')::date;
begin
  perform require_member(p_space);
  return (
    with people as (
      select m.user_id, m.joined_at, m.shared_from, coalesce(p.display_name, '') as name, coalesce(p.weekly_goal, 4)::int as goal
      from space_members m left join profiles p on p.id = m.user_id
      where m.space_id = p_space and m.shared_from is not null
    ), weeks as (
      select x.user_id, date_trunc('week', x.day)::date as week, count(distinct x.day)::int as days
      from (
        select p.user_id, ((w.started_at at time zone 'Asia/Kolkata') - interval '4 hours')::date as day
        from people p join workouts w on w.user_id = p.user_id and w.ended_at >= p.shared_from
      ) x group by 1, 2
    ), met as (
      -- Weeks that reached the goal, newest first. This week counts once it's met, and until then breaks nothing.
      select w.user_id, w.week, row_number() over (partition by w.user_id order by w.week desc) as n,
        exists (select 1 from weeks t where t.user_id = w.user_id and t.week = this_week and t.days >= p.goal) as now_met
      from weeks w join people p using (user_id) where w.days >= p.goal and w.week <= this_week
    ), scored as (
      select p.user_id, p.name, p.goal, p.joined_at,
        coalesce((select days from weeks w where w.user_id = p.user_id and w.week = this_week), 0) as days,
        (select count(*)::int from met where met.user_id = p.user_id
          and met.week = this_week - 7 * (met.n - case when met.now_met then 1 else 0 end)::int) as streak
      from people p
    ), placed as (
      select *, rank() over (order by least(1.0, days::numeric / goal) desc, days desc, streak desc) as place from scored
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', user_id, 'place', place, 'name', name, 'me', user_id = auth.uid(), 'days', days, 'goal', goal, 'streak', streak
    ) order by place, joined_at, user_id), '[]') from placed
  );
end $$;

revoke execute on function space_board(uuid) from public, anon;
grant execute on function space_board(uuid) to authenticated;
