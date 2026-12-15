-- 2026-12-15: stabilize learning saves under the Supabase role timeouts.
-- Preserves all prior state-regression, study-history, pause/restore and round protections.

CREATE OR REPLACE FUNCTION vocab_private.protect_learning_core(p_old jsonb,p_new jsonb,p_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE old_users jsonb:=p_old->'users'; new_users jsonb:=p_new->'users'; profile_name text; old_child jsonb; new_child jsonb; old_words jsonb; new_words jsonb; completed boolean:=false;
trusted_maintenance boolean:=session_user='postgres' and coalesce(current_setting('role',true),'none') in ('none','postgres');
BEGIN
 FOR profile_name IN SELECT jsonb_object_keys(coalesce(old_users,'{}'::jsonb)) LOOP
  old_child:=old_users->profile_name; new_child:=new_users->profile_name;
  IF old_child IS NOT DISTINCT FROM new_child THEN CONTINUE;END IF;
  IF new_child IS NULL
   OR (NOT trusted_maintenance AND old_child#>>'{gradeBackfill,id}' IS NOT NULL AND old_child#>>'{gradeBackfill,id}' IS DISTINCT FROM new_child#>>'{gradeBackfill,id}')
   OR coalesce((new_child->>'learningDays')::numeric,0)<coalesce((old_child->>'learningDays')::numeric,0)
   OR jsonb_array_length(coalesce(new_child->'sessions','[]'::jsonb))<jsonb_array_length(coalesce(old_child->'sessions','[]'::jsonb))
   OR (coalesce((old_child->>'levelTestCompleted')::boolean,false) AND NOT coalesce((new_child->>'levelTestCompleted')::boolean,false))
  THEN RAISE EXCEPTION USING errcode='P0001',message='LEARNING_STATE_REGRESSION: reload cloud records before saving';END IF;
  old_words:=old_child->'words'; new_words:=new_child->'words';
  IF old_words IS DISTINCT FROM new_words AND EXISTS(
   SELECT 1 FROM jsonb_each(coalesce(old_words,'{}'::jsonb)) o LEFT JOIN jsonb_each(coalesce(new_words,'{}'::jsonb)) n ON n.key=o.key
   WHERE coalesce((n.value->>'seen')::numeric,0)<coalesce((o.value->>'seen')::numeric,0)
  ) THEN RAISE EXCEPTION USING errcode='P0001',message='LEARNING_STATE_REGRESSION: reload cloud records before saving';END IF;
  completed:=completed OR jsonb_array_length(coalesce(new_child->'sessions','[]'::jsonb))>jsonb_array_length(coalesce(old_child->'sessions','[]'::jsonb));
 END LOOP;
 IF completed OR NOT EXISTS(SELECT 1 FROM vocab_private.app_state_history WHERE user_id=p_user AND source IN('checkpoint','completed_checkpoint') AND captured_at>now()-interval '30 minutes') THEN
  INSERT INTO vocab_private.app_state_history(user_id,source,state) VALUES(p_user,CASE WHEN completed THEN 'completed_checkpoint' ELSE 'checkpoint' END,p_old);
  PERFORM vocab_private.prune_learning_checkpoints();
 END IF;
END $f$;

CREATE OR REPLACE FUNCTION vocab_private.merge_protected_study_history(p_old jsonb,p_new jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path TO '' AS $f$
DECLARE result jsonb:=p_new; profile_name text; previous jsonb; incoming jsonb; merged jsonb;
BEGIN
 FOR profile_name IN SELECT jsonb_object_keys(coalesce(p_new->'users','{}'::jsonb)) LOOP
  previous:=p_old#>array['users',profile_name,'studyHistory']; incoming:=p_new#>array['users',profile_name,'studyHistory'];
  IF previous IS NOT DISTINCT FROM incoming THEN CONTINUE;END IF;
  merged:=vocab_private.merge_study_history(previous,incoming);
  IF merged IS NOT NULL AND merged IS DISTINCT FROM incoming THEN result:=jsonb_set(result,array['users',profile_name,'studyHistory'],merged,true);END IF;
 END LOOP;
 RETURN result;
END $f$;

CREATE OR REPLACE FUNCTION vocab_private.protect_day_switch_fields(p_old jsonb,p_new jsonb,p_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE profile_name text; prev_seq bigint; next_seq bigint; active_id text;
BEGIN
 FOR profile_name IN SELECT jsonb_object_keys(coalesce(p_new->'users','{}'::jsonb)) LOOP
  prev_seq:=coalesce((p_old#>>array['users',profile_name,'daySwitchSequence'])::bigint,0);
  next_seq:=coalesce((p_new#>>array['users',profile_name,'daySwitchSequence'])::bigint,0);
  IF next_seq<prev_seq THEN RAISE EXCEPTION 'LEARNING_STATE_REGRESSION: newer daily lesson must be preserved';END IF;
  active_id:=p_new#>>array['users',profile_name,'activeLesson','id'];
  IF active_id IS NOT NULL AND EXISTS(SELECT 1 FROM vocab_private.paused_lessons p WHERE p.user_id=p_user AND p.profile=profile_name AND p.lesson_id=active_id AND p.status='paused') THEN
   RAISE EXCEPTION 'LEARNING_STATE_REGRESSION: use the paused lesson restore action';
  END IF;
 END LOOP;
END $f$;

CREATE OR REPLACE FUNCTION vocab_private.merge_protected_study_rounds(p_old jsonb,p_new jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE result jsonb:=p_new; profile_name text; previous jsonb; incoming jsonb; entries jsonb; item record;
BEGIN
 FOREACH profile_name IN ARRAY array['ayoung','inseong','guest','test'] LOOP
  previous:=p_old#>array['users',profile_name,'studyRounds','entries'];
  IF jsonb_typeof(previous) IS DISTINCT FROM 'object' THEN CONTINUE;END IF;
  IF (p_old#>array['users',profile_name,'studyRounds']) IS NOT DISTINCT FROM (p_new#>array['users',profile_name,'studyRounds']) THEN CONTINUE;END IF;
  incoming:=p_new#>array['users',profile_name,'studyRounds','entries'];
  IF jsonb_typeof(incoming) IS DISTINCT FROM 'object' THEN incoming:='{}'::jsonb;END IF;
  FOR item IN SELECT key,value FROM jsonb_each(previous) LOOP
   IF incoming ? item.key AND incoming#>>array[item.key,'number'] IS DISTINCT FROM item.value->>'number' THEN RAISE EXCEPTION 'LEARNING_STATE_REGRESSION: round numbering must be preserved';END IF;
  END LOOP;
  entries:=previous||incoming;
  IF EXISTS(SELECT 1 FROM jsonb_each(entries) WHERE coalesce(value->>'number','') !~ '^[1-9][0-9]*$') OR (SELECT count(*) FROM jsonb_each(entries))<>(SELECT count(distinct value->>'number') FROM jsonb_each(entries)) THEN RAISE EXCEPTION 'LEARNING_STATE_REGRESSION: round numbers must be unique';END IF;
  IF (p_new#>array['users',profile_name,'studyRounds']) IS DISTINCT FROM jsonb_build_object('version',1,'entries',entries) THEN result:=jsonb_set(result,array['users',profile_name,'studyRounds'],jsonb_build_object('version',1,'entries',entries),true);END IF;
 END LOOP;
 RETURN result;
END $f$;

CREATE OR REPLACE FUNCTION vocab_private.protect_guided_completion_fields(p_old jsonb,p_new jsonb)
RETURNS void LANGUAGE plpgsql SET search_path TO '' AS $f$
DECLARE profile_name text; lesson_id text; history jsonb; elapsed numeric;
BEGIN
 FOREACH profile_name IN ARRAY array['ayoung','inseong','guest','test'] LOOP
  lesson_id:=p_old#>>array['users',profile_name,'activeLesson','id'];
  IF p_old#>>array['users',profile_name,'activeLesson','guidedPolicy'] IS DISTINCT FROM 'teach-recall-transfer-20261129' OR lesson_id IS NULL OR p_new#>>array['users',profile_name,'activeLesson','id']=lesson_id THEN CONTINUE;END IF;
  history:=p_new#>array['users',profile_name,'studyHistory','entries',lesson_id];
  IF history->>'status' IS DISTINCT FROM 'completed' THEN CONTINUE;END IF;
  SELECT coalesce(sum(CASE WHEN d.value->>'activeMs' ~ '^[0-9]{1,12}$' THEN (d.value->>'activeMs')::numeric ELSE 0 END),0) INTO elapsed FROM jsonb_each(coalesce(history->'days','{}'::jsonb)) d;
  IF elapsed<1200000 OR history->>'roundEndReason'='grading_pending' OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(p_new#>array['users',profile_name,'ungradedSubmissions'],'[]'::jsonb)) j WHERE j->>'lessonId'=lesson_id) THEN
   RAISE EXCEPTION USING errcode='22023',message='LEARNING_ROUND_NOT_READY';
  END IF;
 END LOOP;
END $f$;

CREATE OR REPLACE FUNCTION vocab_private.protect_learning_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE old_state jsonb:=old.state; new_state jsonb:=new.state;
BEGIN
 IF old_state IS NOT DISTINCT FROM new_state THEN RETURN new;END IF;
 PERFORM vocab_private.protect_learning_core(old_state,new_state,old.user_id);
 new_state:=vocab_private.merge_protected_study_history(old_state,new_state);
 PERFORM vocab_private.protect_day_switch_fields(old_state,new_state,new.user_id);
 new_state:=vocab_private.merge_protected_study_rounds(old_state,new_state);
 PERFORM vocab_private.protect_guided_completion_fields(old_state,new_state);
 new.state:=new_state;
 RETURN new;
END $f$;

CREATE OR REPLACE FUNCTION vocab_private.learning_saved_core(p_old jsonb,p_new jsonb,p_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE profile_name text;
BEGIN
 FOREACH profile_name IN ARRAY array['ayoung','inseong','guest','test'] LOOP
  IF (p_old#>>array['users',profile_name,'preparationRevision']) IS NOT DISTINCT FROM (p_new#>>array['users',profile_name,'preparationRevision'])
   AND (p_old#>>array['users',profile_name,'levelTestCompleted']) IS NOT DISTINCT FROM (p_new#>>array['users',profile_name,'levelTestCompleted'])
   AND (p_old#>array['users',profile_name,'sessions']) IS NOT DISTINCT FROM (p_new#>array['users',profile_name,'sessions']) THEN CONTINUE;END IF;
  PERFORM vocab_private.enqueue(p_user,profile_name);
 END LOOP;
END $f$;

CREATE OR REPLACE FUNCTION vocab_private.learning_saved_v3()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE profile_name text; old_state jsonb:=old.state; new_state jsonb:=new.state;
BEGIN
 IF tg_op='UPDATE' THEN PERFORM vocab_private.learning_saved_core(old_state,new_state,new.user_id);
 ELSE FOREACH profile_name IN ARRAY array['ayoung','inseong','guest','test'] LOOP PERFORM vocab_private.enqueue(new.user_id,profile_name);END LOOP;END IF;
 RETURN new;
END $f$;

CREATE OR REPLACE FUNCTION vocab_private.apply_learning_patch_tree(p_original jsonb, p_operations jsonb, p_prefix text[] DEFAULT ARRAY[]::text[])
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path TO '' AS $f$
DECLARE op jsonb; wanted jsonb; output jsonb; kind text; count_ops integer; edit record; changed jsonb; changes jsonb:='{}'::jsonb; removed text[]:='{}'::text[];
BEGIN
 count_ops:=jsonb_array_length(p_operations);
 IF count_ops=0 THEN RETURN p_original;END IF;
 op:=p_operations->0;
 IF count_ops=1 AND jsonb_array_length(op->'path')=0 THEN
  wanted:=CASE WHEN coalesce((op->>'remove')::boolean,false) THEN NULL ELSE op->'value' END;
  IF p_original IS NOT DISTINCT FROM wanted THEN RETURN p_original;END IF;
  IF (p_original IS NOT NULL) IS DISTINCT FROM coalesce((op->>'exists')::boolean,false) OR (coalesce((op->>'exists')::boolean,false) AND p_original IS DISTINCT FROM op->'before') THEN
   RAISE EXCEPTION USING errcode='P0002',message='LEARNING_PATCH_CONFLICT',detail=to_jsonb(p_prefix)::text;
  END IF;
  RETURN wanted;
 END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_operations) x WHERE jsonb_array_length(x->'path')=0) THEN RAISE EXCEPTION 'Invalid overlapping learning patch';END IF;
 kind:=jsonb_typeof(p_original);
 IF kind='object' THEN
  FOR edit IN SELECT x->'path'->>0 AS key,jsonb_agg(jsonb_set(x,'{path}',(x->'path')-0)) AS ops FROM jsonb_array_elements(p_operations) x GROUP BY x->'path'->>0 LOOP
   changed:=vocab_private.apply_learning_patch_tree(p_original->edit.key,edit.ops,p_prefix||edit.key);
   IF changed IS NOT DISTINCT FROM p_original->edit.key THEN CONTINUE;END IF;
   IF changed IS NULL THEN removed:=array_append(removed,edit.key);ELSE changes:=changes||jsonb_build_object(edit.key,changed);END IF;
  END LOOP;
  output:=p_original;
  IF cardinality(removed)>0 THEN output:=output-removed;END IF;
  IF changes<>'{}'::jsonb THEN output:=output||changes;END IF;
  RETURN output;
 ELSIF kind='array' THEN
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_operations) x WHERE (x->'path'->>0) !~ '^(0|[1-9][0-9]{0,8})$') THEN RAISE EXCEPTION 'Invalid learning array index';END IF;
  WITH grouped AS MATERIALIZED (SELECT (x->'path'->>0)::integer AS idx,jsonb_agg(jsonb_set(x,'{path}',(x->'path')-0)) AS ops FROM jsonb_array_elements(p_operations) x GROUP BY (x->'path'->>0)::integer), edits AS MATERIALIZED (SELECT g.idx,vocab_private.apply_learning_patch_tree(p_original->g.idx,g.ops,p_prefix||g.idx::text) AS value FROM grouped g), combined AS (SELECT (old.ord-1)::integer AS idx,old.value FROM jsonb_array_elements(p_original) WITH ORDINALITY old(value,ord) WHERE NOT EXISTS(SELECT 1 FROM edits e WHERE e.idx=old.ord-1) UNION ALL SELECT e.idx,e.value FROM edits e WHERE e.value IS NOT NULL) SELECT coalesce(jsonb_agg(value ORDER BY idx),'[]'::jsonb) INTO output FROM combined;
  RETURN output;
 END IF;
 RAISE EXCEPTION USING errcode='P0002',message='LEARNING_PATCH_CONFLICT',detail=to_jsonb(p_prefix)::text;
END $f$;

DROP TRIGGER IF EXISTS a_protect_learning_state ON public.app_state;
DROP TRIGGER IF EXISTS b_protect_study_history ON public.app_state;
DROP TRIGGER IF EXISTS c_protect_day_switch ON public.app_state;
DROP TRIGGER IF EXISTS c_protect_study_rounds ON public.app_state;
DROP TRIGGER IF EXISTS d_protect_guided_round_completion ON public.app_state;
DROP TRIGGER IF EXISTS prepare_next_lesson ON public.app_state;
CREATE TRIGGER a0_protect_learning_write BEFORE UPDATE ON public.app_state FOR EACH ROW EXECUTE FUNCTION vocab_private.protect_learning_write();
CREATE TRIGGER prepare_next_lesson AFTER INSERT OR UPDATE ON public.app_state FOR EACH ROW EXECUTE FUNCTION vocab_private.learning_saved_v3();

ALTER FUNCTION public.claim_preparation(uuid,uuid) SET statement_timeout='15s';
ALTER FUNCTION public.save_learning_patch(jsonb) SET statement_timeout='12s';
