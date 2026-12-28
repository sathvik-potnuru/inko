-- Deletes the account of whoever calls it: the user with their email, password and
-- Google link, and with it their profile, routines and workouts.
--
-- An app may only delete rows, not users, because deleting users needs Supabase's
-- secret key. This function can, but only the caller's own: it takes nobody's id,
-- and reads who is asking from their token.

create function delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  -- First, so a space this person owns goes to its next member and an empty one is deleted.
  perform public.leave_all_spaces();
  -- Every table points to the user, so their rows are deleted with it.
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;
