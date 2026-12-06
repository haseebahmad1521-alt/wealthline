-- Free release (owner, Dec 6, 2026): the app is fully free. Everyone signed in on a verified device gets a few AI chat
-- messages in total (the number lives in the chat function); admin-granted plans keep their own daily allowance.
-- Additive only: entitlements and the plan functions stay. A counter, not a count of chat_messages, because users can
-- delete their threads.

create table public.chat_free (
  user_id uuid primary key references auth.users (id) on delete cascade,
  used int not null default 0 check (used >= 0)
);
alter table public.chat_free enable row level security;
create policy "own free uses" on public.chat_free for select to authenticated
  using (user_id = (select auth.uid()) and public.session_verified());
grant select on public.chat_free to authenticated;

-- Takes one free message: the new count while fewer than p_limit were used, else null.
-- Atomic, so parallel sends can't both slip under.
create function public.take_free_message(p_user uuid, p_limit int) returns int
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  insert into public.chat_free (user_id, used) values (p_user, 1)
  on conflict (user_id) do update set used = public.chat_free.used + 1
    where public.chat_free.used < p_limit
  returning used into n;
  return n;
end $$;
revoke execute on function public.take_free_message(uuid, int) from public, anon, authenticated;

-- Gives one back when the message got no reply (an error, a cap further on).
create function public.give_back_free_message(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update public.chat_free set used = greatest(0, used - 1) where user_id = p_user;
$$;
revoke execute on function public.give_back_free_message(uuid) from public, anon, authenticated;
