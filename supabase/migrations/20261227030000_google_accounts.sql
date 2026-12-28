-- Keeps strangers out of accounts that Google is added to.
--
-- "Confirm email" is off, so anyone can make an account with someone else's
-- email and a password. When the real owner later continues with Google, Supabase
-- joins the two, and the stranger's password would still open the account. We saw
-- this happen on a real project on 27 Dec 2026.
--
-- Google has proved whose email it is, and the password never did. So when
-- Google is added to an account that already has an email:
--   1. its password stops working,
--   2. every login it had is ended,
--   3. it shares nothing in the spaces it's in, because the stranger may have
--      joined them to watch. The person can turn sharing on again.
--
-- It runs inside Supabase's own transaction, so no app can skip it. New Google
-- accounts have none of these yet. A guest who adds Google has no email yet, and
-- keeps everything.
--
-- Run this before turning Google on.

create function protect_joined_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.provider = 'google' and exists (select 1 from auth.users where id = new.user_id and coalesce(email, '') <> '') then
    update auth.users set encrypted_password = null where id = new.user_id and encrypted_password is not null;
    delete from auth.sessions where user_id = new.user_id;
    update public.space_members set shared_from = null where user_id = new.user_id;
  end if;
  return new;
end $$;

revoke execute on function protect_joined_account() from public, anon, authenticated;

create trigger protect_joined_account after insert on auth.identities
for each row execute function protect_joined_account();
