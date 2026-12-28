create schema if not exists dsa_private;
revoke all on schema dsa_private from public,anon,authenticated;
create table dsa_private.imports(email_hash text primary key,payload jsonb not null);
alter table dsa_private.imports enable row level security;
create function public.claim_tracker() returns integer language plpgsql security definer set search_path='' as $$
declare batch jsonb; inserted integer;
begin
delete from dsa_private.imports where email_hash=(select encode(sha256(convert_to(lower(u.email),'UTF8')),'hex') from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null) returning payload into batch;
if batch is null then return 0; end if;
insert into public.problems(user_id,lc_number,title,category,difficulty,first_attempt,solved_independently,revisions,legacy,due_date)
select auth.uid(),p.lc_number,p.title,p.category,p.difficulty,p.first_attempt,p.solved_independently,p.revisions,p.legacy,p.due_date from jsonb_populate_recordset(null::public.problems,batch) p
on conflict(user_id,lc_number) do nothing;
get diagnostics inserted=row_count;
if inserted<>jsonb_array_length(batch) then
insert into dsa_private.imports select encode(sha256(convert_to(lower(u.email),'UTF8')),'hex'),batch from auth.users u where u.id=auth.uid();
end if;
return inserted;
end $$;
revoke all on function public.claim_tracker() from public,anon;
grant execute on function public.claim_tracker() to authenticated;
