create extension if not exists pg_cron;
create table public.dsa_snapshots(
 user_id uuid references auth.users on delete cascade not null,
 saved_on date not null,
 saved_at timestamptz not null default now(),
 problems jsonb not null,
 total integer not null,
 primary key(user_id,saved_on)
);
alter table public.dsa_snapshots enable row level security;
revoke all on public.dsa_snapshots from anon,authenticated,public;
grant select on public.dsa_snapshots to authenticated;
create policy read_own_snapshots on public.dsa_snapshots for select to authenticated
using (user_id=(select auth.uid()));

create function dsa_private.daily_snapshot() returns void
language plpgsql security invoker set search_path='' as $$
declare today date:=(now() at time zone 'UTC')::date;
begin
 insert into public.dsa_snapshots(user_id,saved_on,problems,total)
 select user_id,today,jsonb_agg(to_jsonb(p)-'user_id'-'created_at'-'id' order by lc_number),count(*)
 from public.problems p group by user_id
 on conflict (user_id,saved_on) do nothing;
 delete from public.dsa_snapshots where saved_on < today-13;
end $$;
revoke all on function dsa_private.daily_snapshot() from public,anon,authenticated;
select cron.schedule('dsa-daily-snapshot','15 0 * * *','select dsa_private.daily_snapshot()');
select dsa_private.daily_snapshot();
