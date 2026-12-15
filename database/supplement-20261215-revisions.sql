-- 2026-12-15 supplement batches 1-3: allow the three generated revisions in
-- authored-bank validation and downstream coverage/reserve checks.
-- Existing learner records and question data are not modified here.

CREATE OR REPLACE FUNCTION vocab_private.authored_question_accepted(q jsonb, p_owner uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE b vocab_private.bank_authoring_items; expected_prompt text; actual_options jsonb; canonical_options jsonb;
BEGIN
 IF p_owner IS DISTINCT FROM '06c78577-b96e-4919-b979-58683ff5946e'::uuid
 OR q#>>'{authored,owner}' IS DISTINCT FROM p_owner::text
 OR NOT coalesce(q#>>'{authored,revision}'=any(array['vocab-bank-20261008-1-2-3-7-8-v1','vocab-bank-20261012-essential-v1','vocab-bank-20261013-level4-v1','vocab-bank-20261014-level5-6-v1','vocab-bank-20261014-level9-v1','vocab-bank-offline-20261014-v1','vocab-bank-20261215-supplement-1-v1','vocab-bank-20261215-supplement-2-v1','vocab-bank-20261215-supplement-3-v1','vocab-discrimination-20261015-v1']),false)
 OR q#>>'{validation,source}' IS DISTINCT FROM 'authored_bank'
 OR q#>>'{validation,sourceRevision}' IS DISTINCT FROM q#>>'{authored,revision}'
 OR q#>>'{validation,schemaChecked}' IS DISTINCT FROM 'true'
 OR q#>>'{validation,deterministic}' IS DISTINCT FROM 'true'
 OR q#>>'{validation,aiVerified}' IS DISTINCT FROM 'false'
 OR q#>>'{authored,word}' IS DISTINCT FROM q#>>'{w,w}'
 OR coalesce(q#>>'{authored,slot}','') !~ '^(10|[1-9])$' THEN RETURN false;END IF;
 SELECT * INTO b FROM vocab_private.bank_authoring_items
 WHERE user_id=p_owner AND batch_key=q#>>'{authored,revision}' AND word=q#>>'{w,w}'
 AND slot=(q#>>'{authored,slot}')::integer AND status='authored_draft';
 IF NOT FOUND OR q->>'type' IS DISTINCT FROM b.task_type OR q#>>'{w,d}' IS DISTINCT FROM b.word_snapshot->>'definition'
 OR q#>>'{authored,sourceBand}' IS DISTINCT FROM b.band::text
 OR q#>>'{authored,band}' IS DISTINCT FROM q#>>'{w,band}' THEN RETURN false;END IF;
 IF b.slot=10 THEN
  expected_prompt:='‘'||b.word||'’'||CASE WHEN (ascii(right(b.word,1))-44032)%28=0 THEN '를' ELSE '을' END||' 넣어 뜻이 드러나는 문장 하나를 만들어 보세요.';
  RETURN q->>'q'=expected_prompt AND q->>'ctx'='' AND q->>'semanticGraderRequired'='true'
   AND q->>'showTarget'='true' AND jsonb_array_length(coalesce(q->'opts','[]'))=0
   AND jsonb_array_length(coalesce(q->'acceptedAnswers','[]'))=0
   AND coalesce(q->'allowNaturalDerivations','[]')=coalesce(b.question#>'{grading,allowNaturalDerivations}','[]');
 END IF;
 IF q->>'q' IS DISTINCT FROM b.question->>'prompt' OR q->>'ctx' IS DISTINCT FROM b.question->>'context' THEN RETURN false;END IF;
 IF b.slot<=6 THEN
  SELECT jsonb_agg(jsonb_build_object('text',o->>'t','correct',(o->>'ok')::boolean) ORDER BY o->>'t') INTO actual_options FROM jsonb_array_elements(coalesce(q->'opts','[]')) o;
  SELECT jsonb_agg(jsonb_build_object('text',o->>'text','correct',(o->>'correct')::boolean) ORDER BY o->>'text') INTO canonical_options FROM jsonb_array_elements(b.question->'options') o;
  RETURN actual_options=canonical_options AND jsonb_array_length(q->'opts')=5;
 END IF;
 RETURN jsonb_array_length(coalesce(q->'opts','[]'))=0 AND q->>'showTarget'='false'
  AND (SELECT jsonb_agg(o->>'text' ORDER BY o->>'text') FROM jsonb_array_elements(q->'acceptedAnswers') o)
   =(SELECT jsonb_agg(o#>>'{}' ORDER BY o#>>'{}') FROM jsonb_array_elements(b.question->'acceptedAnswers') o);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END $function$;

CREATE OR REPLACE FUNCTION vocab_private.coverage_plan_valid(x jsonb, l jsonb, p_level numeric)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT coalesce(x->>'coveragePolicy'='lower-stage-usage-12.16.19',false)
  AND coalesce((x->>'coverageOriginLevel')::numeric,0)=p_level
  AND NOT vocab_private.mastery_confirmed(l#>array['words',x#>>'{w,w}'])
  AND NOT vocab_private.correct_word_blocked(l,x#>>'{w,w}',to_char(now() AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD'))
  AND EXISTS(SELECT 1 FROM public.curriculum_words c WHERE c.word=x#>>'{w,w}'
   AND c.quality_status<>'rejected' AND c.band>=2 AND c.band<floor(p_level)
   AND c.band<floor(coalesce((l->>'difficulty')::numeric,2))
   AND c.band=coalesce((x#>>'{w,band}')::numeric,0)
   AND (c.definition=x#>>'{w,d}' OR EXISTS(SELECT 1 FROM vocab_private.bank_authoring_items b
    WHERE b.user_id='06c78577-b96e-4919-b979-58683ff5946e'::uuid
     AND b.batch_key IN ('vocab-bank-20261008-1-2-3-7-8-v1','vocab-bank-20261012-essential-v1','vocab-bank-20261013-level4-v1','vocab-bank-20261014-level5-6-v1','vocab-bank-20261215-supplement-1-v1','vocab-bank-20261215-supplement-2-v1','vocab-bank-20261215-supplement-3-v1')
     AND b.word=c.word AND b.status='authored_draft' AND b.word_snapshot->>'definition'=x#>>'{w,d}')));
$function$;

CREATE OR REPLACE FUNCTION vocab_private.reserve_usable(p_payload jsonb, l jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r jsonb; q jsonb; st jsonb; h jsonb; used text[];
BEGIN
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(p_payload->'plans','[]')) x WHERE vocab_private.correct_word_blocked(l,x#>>'{w,w}',to_char(now() AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD'))) THEN RETURN false;END IF;
 IF p_payload->>'coveragePolicy' IS DISTINCT FROM 'lower-stage-usage-12.16.19' THEN RETURN false;END IF;
 IF NOT vocab_private.review_packet_valid(p_payload,l) THEN RETURN false;END IF;
 IF NOT vocab_private.practice_pool_valid(p_payload,l,(p_payload->>'account')::uuid) THEN RETURN false;END IF;
 IF p_payload->>'plannedFor' IS DISTINCT FROM to_char(now() AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD') THEN RETURN false;END IF;
 IF p_payload->>'account'='06c78577-b96e-4919-b979-58683ff5946e' AND NOT coalesce(p_payload->>'bankRevision'=any(array['vocab-bank-20261008-1-2-3-7-8-v1','vocab-bank-20261012-essential-v1','vocab-bank-20261013-level4-v1','vocab-bank-20261014-level5-6-v1','vocab-bank-20261014-level9-v1','vocab-bank-offline-20261014-v1','vocab-bank-20261215-supplement-1-v1','vocab-bank-20261215-supplement-2-v1','vocab-bank-20261215-supplement-3-v1','vocab-discrimination-20261015-v1']),false) THEN RETURN false;END IF;
 IF p_payload->>'questionPolicy' IS DISTINCT FROM 'vocabulary-level-fit-12.13' OR p_payload->>'selectionPolicy' IS DISTINCT FROM 'target-band-12.9' OR p_payload#>>'{budget,policy}' IS DISTINCT FROM 'daily-5-new-10-review-use-unlimited-12.16.4' OR NOT vocab_private.packet_complete(p_payload)
  OR abs(coalesce((p_payload->>'difficulty')::numeric,0)-coalesce((l->>'difficulty')::numeric,2))>.35 THEN RETURN false;END IF;
 IF p_payload->>'roundPolicy' IN ('round-25-errors-5-12.16.39','round-adaptive-breadth-25-5-20261019') AND EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'plans') x WHERE coalesce(x->>'review','false')='false' AND (coalesce((l#>>array['words',x#>>'{w,w}','seen'])::integer,0)>0 OR l#>>array['words',x#>>'{w,w}','introducedAt'] IS NOT NULL)) THEN RETURN false;END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'plans') x
  JOIN public.curriculum_words c ON c.word=x#>>'{w,w}'
  WHERE c.quality_status='rejected' OR c.band<>coalesce((x#>>'{w,band}')::integer,0)) THEN RETURN false;END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'plans') x WHERE coalesce((x->>'review')::boolean,false)=false AND coalesce((x#>>'{w,band}')::numeric,0) NOT BETWEEN greatest(1,ceil(coalesce((l->>'difficulty')::numeric,2)-1)) AND least(9,floor(coalesce((l->>'difficulty')::numeric,2)+1)) AND NOT vocab_private.coverage_plan_valid(x,l,(p_payload->>'difficulty')::numeric)) THEN RETURN false;END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_payload->'ready') LOOP
  q:=r->1;st:=l#>array['words',q#>>'{w,w}'];
  IF ((st IS NULL OR (coalesce((st->>'seen')::integer,0)=0 AND st->>'introducedAt' IS NULL)) AND NOT (p_payload->>'roundPolicy' IN ('round-25-errors-5-12.16.39','round-adaptive-breadth-25-5-20261019') AND coalesce(p_payload->'plans'->((r->>0)::integer)->>'review','false')='false'))
   OR NOT coalesce((CASE WHEN q#>>'{validation,source}' IN ('sentence_use_template','fixed_recall_template') THEN vocab_private.sentence_use_question_accepted(q,p_payload->'plans'->((r->>0)::integer)) WHEN q ? 'authored' OR q#>>'{validation,source}'='authored_bank' THEN vocab_private.authored_question_accepted(q,(p_payload->>'account')::uuid) ELSE
   q#>>'{validation,policy}'='vocabulary-level-fit-12.13' AND q#>>'{validation,aiVerified}'='true'
   AND q#>>'{validation,deterministic}'='true' AND q#>>'{validation,checks,coherentSituation}'='true'
   AND q#>>'{validation,checks,vocabularyFocus}'='true' AND q#>>'{validation,checks,levelDemandFit}'='true' END),false)
   OR coalesce((p_payload->'plans'->((r->>0)::integer)->>'supportLevel')::integer,0)<coalesce((st->>'supportLevel')::integer,0)
   OR EXISTS(SELECT 1 FROM public.curriculum_words WHERE word=q#>>'{w,w}' AND quality_status='rejected') THEN RETURN false;END IF;
  IF coalesce(q->'bankPassageKeys','[]') ?| array(SELECT jsonb_array_elements_text(coalesce(st->'usedPassageKeys','[]'))) THEN RETURN false;END IF;
  FOR h IN SELECT value FROM jsonb_array_elements(coalesce(st->'problemHistory','[]')) LOOP
   used:=vocab_private.question_sentences(jsonb_build_object('ctx',h->>'context','opts',coalesce((SELECT jsonb_agg(jsonb_build_object('t',o)) FROM jsonb_array_elements_text(coalesce(h->'options','[]')) o),'[]')));
   IF vocab_private.question_sentences(q)&&used THEN RETURN false;END IF;
  END LOOP;
 END LOOP;
 RETURN true;
END $function$;
