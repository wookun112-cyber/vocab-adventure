-- Introduce the teach/recall/transfer packet without rewriting any learner state.
do $migration$
declare
 definition text;
 old_fragment text;
 new_fragment text;
begin
 definition:=pg_get_functiondef('vocab_private.ensure_prepared_lesson(text,text,boolean)'::regprocedure);
 old_fragment:=$old$(p_snapshot like '%sentence-first-7-30-20261021%' and j.payload->>'sentenceCyclePolicy' is distinct from 'sentence-first-7-30-20261021') or$old$;
 new_fragment:=$new$(case when p_snapshot like '%teach-recall-transfer-20261129%'
    then j.payload->>'guidedPolicy' is distinct from 'teach-recall-transfer-20261129'
    else p_snapshot like '%sentence-first-7-30-20261021%' and j.payload->>'sentenceCyclePolicy' is distinct from 'sentence-first-7-30-20261021' end) or$new$;
 if position(old_fragment in definition)=0 then raise exception 'Preparation revision anchor missing';end if;
 execute replace(definition,old_fragment,new_fragment);

 definition:=pg_get_functiondef('vocab_private.correct_word_blocked(jsonb,text,text)'::regprocedure);
 old_fragment:=$old$if st->>'sentenceReviewStage'='learning' then return false;end if;$old$;
 new_fragment:=$new$if st->>'guidedRecall'='true' or st->>'sentenceReviewStage'='learning' then return false;end if;$new$;
 if position(old_fragment in definition)=0 then raise exception 'Sentence cooldown anchor missing';end if;
 execute replace(definition,old_fragment,new_fragment);

 definition:=pg_get_functiondef('vocab_private.review_packet_valid(jsonb,jsonb)'::regprocedure);
 old_fragment:=$old$or x->>'type' is distinct from 'subjective_use' or x->>'practiceOnly' is distinct from 'true' or coalesce(x->>'needsCard','false')='true' then return false;end if;$old$;
 new_fragment:=$new$or (case when p->>'guidedPolicy'='teach-recall-transfer-20261129'
      then x->>'type' is distinct from 'subjective_recall'
      else x->>'type' is distinct from 'subjective_use' or x->>'practiceOnly' is distinct from 'true' end)
     or coalesce(x->>'needsCard','false')='true' then return false;end if;$new$;
 if position(old_fragment in definition)=0 then raise exception 'Coverage review anchor missing';end if;
 execute replace(definition,old_fragment,new_fragment);

 -- A prepared round is built from a specific daily budget and seen-passage list.
 -- Carry the snapshot through promotion so changed learner state forces a rebuild.
 definition:=pg_get_functiondef('vocab_private.promote_reserve(uuid,text)'::regprocedure);
 old_fragment:=$old$data:=data||jsonb_build_object('snapshot',null,'fromReserve',true,$old$;
 new_fragment:=$new$data:=data||jsonb_build_object('snapshot',case when data->>'guidedPolicy'='teach-recall-transfer-20261129' then data->'snapshot' else null end,'fromReserve',true,$new$;
 if position(old_fragment in definition)=0 then raise exception 'Reserve promotion anchor missing';end if;
 execute replace(definition,old_fragment,new_fragment);

 definition:=pg_get_functiondef('vocab_private.refresh_reserve(uuid,text)'::regprocedure);
 old_fragment:=$old$if not found or j.payload->>'fromReserve' is distinct from 'true' then return;end if;$old$;
 new_fragment:=$new$if not found or j.payload->>'fromReserve' is distinct from 'true' or j.payload->>'guidedPolicy'='teach-recall-transfer-20261129' then return;end if;$new$;
 if position(old_fragment in definition)=0 then raise exception 'Reserve refresh anchor missing';end if;
 execute replace(definition,old_fragment,new_fragment);
end $migration$;
