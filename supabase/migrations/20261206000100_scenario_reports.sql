-- Reporting public "What if" questions (App Store Guideline 1.2, Dec 6, 2026). Additive apart from the read policy,
-- which now leaves out hidden rows. A question is hidden for everyone once REPORTS_TO_HIDE signed-in people report it,
-- or when an admin hides it; an admin can unhide it. Anyone can also hide one just on their own device (client only).

alter table public.world_scenarios add column hidden boolean not null default false;

drop policy "public read" on public.world_scenarios;
create policy "public read" on public.world_scenarios for select using (not hidden or public.is_admin());
create policy "admin hide" on public.world_scenarios for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant update (hidden) on public.world_scenarios to authenticated;

create table public.scenario_reports (
  scenario_id uuid not null references public.world_scenarios (id) on delete cascade,
  reporter uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text check (length(reason) <= 300),
  created_at timestamptz not null default now(),
  primary key (scenario_id, reporter)
);
alter table public.scenario_reports enable row level security;
create policy "report" on public.scenario_reports for insert to authenticated with check (reporter = (select auth.uid()));
create policy "admin reports" on public.scenario_reports for select to authenticated using (public.is_admin());
grant insert on public.scenario_reports to authenticated;
grant select on public.scenario_reports to authenticated;

-- Three reports from different people hide a user-asked question for everyone (daily scenarios are ours: admins decide).
create function public.hide_reported_scenario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.world_scenarios s set hidden = true
  where s.id = new.scenario_id and s.origin in ('prompt', 'versus')
    and (select count(*) from public.scenario_reports r where r.scenario_id = new.scenario_id) >= 3;
  return new;
end $$;
revoke execute on function public.hide_reported_scenario() from public, anon, authenticated;
create trigger hide_reported_scenario after insert on public.scenario_reports
  for each row execute function public.hide_reported_scenario();
