-- Reject premature completion from an open older client while leaving its
-- unfinished lesson and previously saved answers available for resumption.
create or replace function vocab_private.protect_guided_round_completion()
returns trigger language plpgsql security invoker set search_path='' as $fn$
declare
 profile text;
 previous jsonb;
 proposed jsonb;
 active jsonb;
 lesson_id text;
 history jsonb;
 elapsed numeric;
begin
 foreach profile in array array['ayoung','inseong','guest','test'] loop
  previous:=old.state#>array['users',profile];
  proposed:=new.state#>array['users',profile];
  active:=previous->'activeLesson';
  lesson_id:=active->>'id';
  if active->>'guidedPolicy' is distinct from 'teach-recall-transfer-20261129'
   or lesson_id is null or proposed#>>'{activeLesson,id}'=lesson_id then continue;end if;
  history:=proposed#>array['studyHistory','entries',lesson_id];
  -- Pausing, switching days and archiving are separate from completion.
  if history->>'status' is distinct from 'completed' then continue;end if;
  select coalesce(sum(case when d.value->>'activeMs' ~ '^[0-9]{1,12}$'
   then (d.value->>'activeMs')::numeric else 0 end),0)
   into elapsed from jsonb_each(coalesce(history->'days','{}')) d;
  if elapsed<1200000 or history->>'roundEndReason'='grading_pending' or exists(
   select 1 from jsonb_array_elements(coalesce(proposed->'ungradedSubmissions','[]')) j
   where j->>'lessonId'=lesson_id
  ) then raise exception using errcode='22023',message='LEARNING_ROUND_NOT_READY';end if;
 end loop;
 return new;
end $fn$;
drop trigger if exists d_protect_guided_round_completion on public.app_state;
create trigger d_protect_guided_round_completion before update of state on public.app_state
 for each row execute function vocab_private.protect_guided_round_completion();
revoke all on function vocab_private.protect_guided_round_completion() from public,anon,authenticated;
