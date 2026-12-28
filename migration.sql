create table public.dsa_push (
 user_id uuid default auth.uid() references auth.users on delete cascade,
 endpoint text primary key check(length(endpoint)<1500),
 keys jsonb not null, zone text not null,
 unique(user_id,endpoint));
alter table public.dsa_push enable row level security;
grant select,insert,update,delete on public.dsa_push to authenticated;
create policy own_device on public.dsa_push for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create function public.dsa_due(secret text) returns table(endpoint text,keys jsonb,total bigint)
language sql security definer set search_path='' as $$
select d.endpoint,d.keys,count(*) from public.dsa_push d
join pg_catalog.pg_timezone_names z on z.name=d.zone
join public.problems p on p.user_id=d.user_id
where encode(sha256(convert_to(secret,'UTF8')),'hex')='e1022f49aea530c453820a5aeceacea049fee8f02c830149018ac00c06770417'
and p.due_date <= (now() at time zone z.name)::date group by d.endpoint,d.keys
$$;
revoke all on function public.dsa_due(text) from public;
grant execute on function public.dsa_due(text) to anon;
