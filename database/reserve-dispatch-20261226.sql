-- 2026-12-26 (applied in Supabase SQL editor; record of current definitions)
-- 1) dispatch_reserves: the per-minute reserve check read the whole learning document for
--    every profile all day (9,177 runs, avg 0.6 s). Now: every minute only within 20 minutes
--    of a learning save, otherwise every 15 minutes. (Measured 330 ms -> 56 ms idle.)
-- 2) ensure_reserves: an ayoung/inseong reserve stuck after 8 failed attempts was never retried
--    (inseong since 12-17 storage timeout, ayoung since 12-19 review_window_invalid). It now
--    resets after 6 hours. Both were reset 2026-12-26 00:55 KST and became ready on attempt 1.

CREATE OR REPLACE FUNCTION vocab_private.dispatch_reserves()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare j record; u record; n integer:=0;
begin
 -- 2026-12-26: the reserve check reads the whole learning document (~7 MB). Run it every minute only
 -- within 20 minutes of a learning save; otherwise every 15 minutes (due reviews are date based).
 if extract(minute from now())::integer%15=0 or exists(select 1 from public.app_state where updated_at>now()-interval '20 minutes') then
  for u in select user_id,profile from vocab_private.preparations loop perform vocab_private.ensure_reserves(u.user_id,u.profile);end loop;
 end if;
 for j in select r.id,r.capability from vocab_private.lesson_reserves r where r.status in ('pending','working') and r.attempts<8 and r.next_attempt<=now()
  and not exists(select 1 from vocab_private.lesson_reserves other where other.user_id=r.user_id and other.profile=r.profile and other.id<>r.id and other.status='working' and other.updated_at>now()-interval '5 minutes')
  order by r.slot,r.next_attempt limit 3 for update of r skip locked loop
  perform net.http_post(url:='https://vocab-adventure-neon.vercel.app/api/prepare-worker',headers:=jsonb_build_object('Content-Type','application/json','x-preparation-key',j.capability::text),body:=jsonb_build_object('id',j.id),timeout_milliseconds:=10000);
  update vocab_private.lesson_reserves set next_attempt=now()+interval '6 minutes' where id=j.id;n:=n+1;
 end loop;
 return n;
end $function$;

CREATE OR REPLACE FUNCTION vocab_private.ensure_reserves(p_user uuid, p_profile text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare l jsonb; s jsonb; i integer;
begin
 select state into s from public.app_state where user_id=p_user;l:=s#>array['users',p_profile];
 if l is null or not (exists(
  select 1 from jsonb_each(coalesce(l->'words','{}')) w
  left join public.curriculum_words c on c.word=w.key
  where (coalesce((w.value->>'seen')::integer,0)>0 or w.value->>'introducedAt' is not null)
   and coalesce(c.quality_status,'reviewed')<>'rejected' and w.key<>'민사 재판'
   and coalesce(c.band,(s#>>array['catalog',w.key,'band'])::integer,0)
    between greatest(1,ceil(coalesce((l->>'difficulty')::numeric,2)-1)) and least(9,floor(coalesce((l->>'difficulty')::numeric,2)+1))
 ) or exists(select 1 from jsonb_each(coalesce(l->'words','{}')) w join public.curriculum_words c on c.word=w.key
  where c.quality_status<>'rejected' and c.band>=2 and c.band<floor(coalesce((l->>'difficulty')::numeric,2))
   and (coalesce((w.value->>'seen')::integer,0)>0 or w.value->>'introducedAt' is not null)
   and (not vocab_private.coverage_usage_confirmed(l,w.key) or vocab_private.retention_word_due(l,w.key)))) then return;end if;
 for i in 1..1 loop
  insert into vocab_private.lesson_reserves(user_id,profile,slot) values(p_user,p_profile,i) on conflict(user_id,profile,slot) do nothing;
  update vocab_private.lesson_reserves set id=gen_random_uuid(),capability=gen_random_uuid(),lease=null,status='pending',payload=null,attempts=0,next_attempt=now(),updated_at=now()
   where user_id=p_user and profile=p_profile and slot=i and (status='consumed' or (p_profile in ('ayoung','inseong') and status in ('pending','working') and attempts>=8 and updated_at<now()-interval '6 hours') or (status='waiting' and (payload->>'retentionPolicy' is distinct from 'learned-word-retention-12.16.22' or payload->>'coveragePolicy' is distinct from 'lower-stage-usage-12.16.19' or payload->>'reviewPolicy' is distinct from 'due-review-5-10-12.16.6' or (payload->>'difficulty')::numeric is distinct from (l->>'difficulty')::numeric or coalesce((payload#>>'{budget,waitingStudiedTotal}')::integer,-1)<>(select count(*) from jsonb_each(coalesce(l->'words','{}')) w where coalesce((w.value->>'seen')::integer,0)>0 or w.value->>'introducedAt' is not null))) or (status='ready' and (not vocab_private.reserve_usable(payload,l) or payload->>'retentionPolicy' is distinct from 'learned-word-retention-12.16.22' or payload->>'coveragePolicy' is distinct from 'lower-stage-usage-12.16.19' or payload->>'reviewPolicy' is distinct from 'due-review-5-10-12.16.6' or payload->>'questionPolicy' is distinct from 'vocabulary-level-fit-12.13' or payload->>'selectionPolicy' is distinct from 'target-band-12.9' or abs(coalesce((payload->>'difficulty')::numeric,0)-coalesce((l->>'difficulty')::numeric,2))>.35)));
 end loop;
 perform vocab_private.kick_reserve((select id from vocab_private.lesson_reserves where user_id=p_user and profile=p_profile and slot=1));
end $function$;
