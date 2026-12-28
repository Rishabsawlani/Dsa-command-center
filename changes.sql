-- Only change a row if the signed-in owner still sees the exact saved version.
create or replace function public.dsa_change(expected jsonb, replacement jsonb)
returns setof public.problems language plpgsql security invoker set search_path='' as $$
declare previous public.problems; desired public.problems;
begin
 previous := jsonb_populate_record(null::public.problems,expected);
 if replacement is null then
   return query delete from public.problems p
   where p.id=previous.id and p.user_id=auth.uid() and p is not distinct from previous
   returning p.*;
 else
   desired := jsonb_populate_record(previous,replacement);
   return query update public.problems p set
   lc_number=desired.lc_number,title=desired.title,difficulty=desired.difficulty,
   first_attempt=desired.first_attempt,solved_independently=desired.solved_independently,
   category=desired.category,legacy=desired.legacy,revisions=desired.revisions,due_date=desired.due_date
   where p.id=previous.id and p.user_id=auth.uid() and p is not distinct from previous
   returning p.*;
 end if;
end $$;
revoke all on function public.dsa_change(jsonb,jsonb) from public,anon;
grant execute on function public.dsa_change(jsonb,jsonb) to authenticated;
