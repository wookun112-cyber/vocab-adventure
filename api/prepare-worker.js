import {DAILY_POLICY} from '../lib/daily-practice.js';
import {GUIDED_LEARNING_POLICY,SENTENCE_MASTERY_POLICY,LEARNING_MODEL,QUESTION_POLICY,isLearningTarget,SELECTION_POLICY,inTargetBand,isCoveragePlan,COVERAGE_POLICY,REVIEW_POLICY,reviewFloor,calibratedWord,vocabularyBand} from '../lib/learning-model.js';
import {waitUntil} from '@vercel/functions';
import {BANK_COST_POLICY,templateOnlyQuestions,preflightNewTargets,supplyRequest,deduplicateSupplyRequests} from '../lib/server/bank-only-policy.js';
import {makePreparedPlan,learnerSnapshot,generationItems,browserQuestion,passageKeys} from '../lib/prepared-plan.js';
import {hydrateFromBank,withReservedHistory,bankCompatible} from '../lib/question-bank.js';
import {authoredCurriculum,authoredQuestion,authoredAvailability,pausedNewWord} from './authored-bank.js';
import {offlineAuthoredEntry as authoredEntry} from '../lib/server/offline-bank-runtime.js';
import {chooseGuidedReading} from '../lib/reading-exposure.js';
import {levelWordOptions} from '../lib/distractor-variety.js';
import {AUTHORED_REVISION} from '../lib/authored-policy.js';
import {sentenceUseQuestion,sentenceUseQuestionValid} from '../lib/sentence-use-template.js';
import {bundlePractice,bundleSupplementalChoices,bundleSpareChoices} from './practice-pool.js';
import {buildStudyTopups,buildRealtimePool} from './study-topups.js';
const URL='https://qhqumfgbbsurgmlpyira.supabase.co';
const KEY='sb_publishable_c7R0cHF0-lY7D7MA9xJoog_x6BLpUMN';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export async function rpc(name,args){
 const r=await fetch(URL+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(20000)});
 if(!r.ok){
  const body=await r.json().catch(()=>({}));
  const reasons={'Invalid review window':'review_window_invalid','Invalid practice pool':'practice_pool_invalid','Invalid saved bank or template question':'question_validation_failed','Preparation owner mismatch':'owner_mismatch','Preparation too large':'packet_too_large'};
  const reason=reasons[body.message]||'storage_request_failed';
  const code=/^[A-Z0-9_]{1,40}$/.test(body.code||'')?body.code:'HTTP_'+r.status;
  throw Object.assign(Error('Preparation storage '+r.status+' ('+reason+')'),{preparationFailure:{code,reason,stage:name}});
 }
 return r.json();
}
const generatePrepared=templateOnlyQuestions;
export function reviewSupply(job,curriculum){
 const supply=authoredAvailability(job.learner,job.account,job.reserved||[]);
 for(const row of curriculum){
  const w=calibratedWord({w:row.word,d:row.definition,band:row.band,cat:row.domain}),st=job.learner.words?.[row.word];
  if(!st?.seen&&!st?.introducedAt)continue;
  const used=new Set([...(st.usedPassageKeys||[]),...(st.problemHistory||[]).flatMap(h=>passageKeys(h.context,h.options||[])),...(job.reserved||[]).filter(q=>q.w?.w===w.w).flatMap(q=>passageKeys(q.ctx,(q.opts||[]).map(o=>o.t)))]);
  const taskDemand=w.band<reviewFloor(job.learner.difficulty)?'foundation-review':job.learner.difficulty>4.5?'advanced':'standard';
  if(['mc_usage','subjective_recall','subjective_use'].every(type=>(job.bank||[]).some(e=>bankCompatible(e,{w,type,taskDemand,supportLevel:st.supportLevel||0,needsCard:false},job.learner,job.account)&&!passageKeys(e.question.ctx,(e.question.opts||[]).map(o=>o.t)).some(k=>used.has(k)))))supply.review.add(w.w);
 }
 return supply;
}
let readingWords=null;
function readingCatalog(account){
 if(!readingWords||readingWords.account!==account)readingWords={account,words:authoredCurriculum(account).map(r=>calibratedWord({w:r.word,d:r.definition,band:r.band,cat:r.domain,source:'fixed'}))};
 return readingWords.words;
}
function matchedReading(payload,learner,account){
 const seen=Object.fromEntries([...(learner.readingSeen||[]),...(learner.sessions||[]).map(s=>s.readingPassage).filter(Boolean)].map(id=>[id,true]));
 const words=payload.baseWords||[],standalone=chooseGuidedReading(words,seen,payload.snapshot);
 if(standalone)return standalone;
 const used=new Set((payload.ready||[]).flatMap(([,q])=>[q.signature,...passageKeys(q.ctx),...passageKeys(q.learningCard?.example)]));
 for(const w of words){
  const st=learner.words?.[w.w]||{};
  for(let variant=0;variant<3;variant++){
   const q=authoredQuestion({id:'reading:'+w.w+':'+variant,word:w.w,type:'mc_context',review:true,readerLevel:learner.difficulty,
    usedPassageKeys:st.usedPassageKeys||[],previousContexts:st.problemHistory||[]},account);
   if(!q||used.has(q.signature)||seen[q.signature])continue;
   const passage=q.context.replace(/(?:\s*(?:이|위) (?:장면|상황|글|문장)[^.!?。！？]*[?？.。])\s*$/,'').trim();
   const keys=passageKeys(passage);
   const id='reading:'+keys[0];
   if(passage.length<20||passage.length>540||passage.includes(w.w)||!keys.length||seen[id]||keys.some(key=>used.has(key)))continue;
   if(q.options.filter(o=>o.correct).length!==1||q.options.find(o=>o.correct)?.text!==w.w)continue;
   const options=levelWordOptions(w,q.options.filter(o=>!o.correct).map(o=>o.text),readingCatalog(account),{context:passage,seed:keys[0]});
   const correct=(Number.parseInt(keys[0].slice(0,6),16)+variant)%(options.length+1);
   options.splice(correct,0,w.w);
   return {id,topic:'교과 어휘 · 문맥에서 뜻 찾기',words:[],passage,
    tasks:[{word:w.w,prompt:passage.includes('＿＿')?'글을 읽고 빈칸에 어울리는 말을 골라 보세요.':'글 속 상황을 가장 잘 나타내는 어휘는 무엇인가요?',options,correct,explanation:q.feedbackCorrect||w.d}]};
  }
 }
 return null;
}
export async function prepare(job,key,generate=generatePrepared,call=rpc,options={}){
 const recovering=job.payload?.resumeId&&job.payload.resumeId===job.learner.activeLesson?.id&&job.payload.account===job.account&&job.payload.profile===job.profile;
 const curriculum=[...(job.curriculum||[]),...authoredCurriculum(job.account)];
 const canReuse=['round-25-errors-5-12.16.39','round-adaptive-breadth-25-5-20261019'].includes(job.payload?.roundPolicy)
  &&(!options.guided||job.payload.guidedPolicy===GUIDED_LEARNING_POLICY)
  &&(!options.mastery||job.payload.masteryPolicy===SENTENCE_MASTERY_POLICY)
  &&job.payload.coveragePolicy===COVERAGE_POLICY&&job.payload.reviewPolicy===REVIEW_POLICY&&job.payload.engine===LEARNING_MODEL
  &&job.payload.questionPolicy===QUESTION_POLICY&&job.payload.selectionPolicy===SELECTION_POLICY&&job.payload.budget?.policy===DAILY_POLICY
  &&job.payload.snapshot===learnerSnapshot(job.learner)&&job.payload.plans?.length>0
  &&job.payload.plans.every(p=>isLearningTarget(p.w?.w,p.w?.cat,p.w?.band)&&p.w.band===vocabularyBand(p.w)&&(p.review||isCoveragePlan(p)||inTargetBand(p.w,job.learner.difficulty)))
  &&job.payload.plans.every(p=>p.review||!pausedNewWord(p.w?.w)||job.learner.words?.[p.w.w]?.seen||job.learner.words?.[p.w.w]?.introducedAt);
 const payload=recovering||canReuse?job.payload:makePreparedPlan(job.learner,job.catalog,curriculum,job.account,job.profile,{guided:options.guided,mastery:options.mastery,supplyPreference:reviewSupply(job,curriculum),pausedNew:pausedNewWord});
 if(!recovering&&options.mastery)payload.masteryPolicy=SENTENCE_MASTERY_POLICY;
 const guided=payload.guidedPolicy===GUIDED_LEARNING_POLICY;
 const generationLearner=withReservedHistory(job.learner,job.reserved||[]);
 if(job.kind==='reserve'){payload.reserve=true;payload.reserveSlot=job.slot;}
 payload.bankRevision=AUTHORED_REVISION;
 if(!recovering)payload.reviewPolicy=REVIEW_POLICY;
 payload.supplySelection='due-first-bank-ties-12.16.4';
 if(generate===generatePrepared){
  const preflight=preflightNewTargets(payload,job,curriculum);
  payload.bankCostPolicy=BANK_COST_POLICY;
  payload.bankSupplyRequests=preflight.requests;
  payload.bankPreflightReplacements=preflight.replacements;
 }
 if(payload.budget?.waitingForReviews)payload.budget.waitingStudiedTotal=Object.values(job.learner.words||{}).filter(s=>s.seen||s.introducedAt).length;
 const authored=[];
 for(const [i,plan] of payload.plans.entries()){
  if((payload.ready||[]).some(([at])=>at===i))continue;
  const reserved=[...(job.reserved||[]),...authored.map(e=>e.question)];
  const cached=trial=>hydrateFromBank({account:job.account,plans:[trial],ready:[]},job.learner,job.bank||[],reserved)>0;
  const originalBand=recovering&&plan.w.band!==vocabularyBand(plan.w);
  let e=authoredEntry(originalBand?{...plan,review:true,firstLearning:false}:plan,job.learner,job.account,reserved);
  if(!e&&!recovering&&!payload.sentenceCyclePolicy&&plan.review&&plan.type!=='subjective_recall'&&!cached(plan)){
   for(const type of ['subjective_recall','subjective_use','mc_usage','mc_reading','mc_relation','mc_context'].filter(t=>t!==plan.type)){
    const trial={...plan,type,stage:type==='subjective_recall'?'check':type==='subjective_use'?'use':'bridge'};
    const alternative=authoredEntry(trial,job.learner,job.account,reserved);
    if(alternative||cached(trial)){Object.assign(plan,trial);e=alternative;break}
   }
   if(!e&&!cached(plan))Object.assign(plan,{type:'subjective_use',stage:'use',needsCard:false});
  }
  if(e)authored.push(e);
 }
 hydrateFromBank(payload,job.learner,[...authored,...(job.bank||[])],job.reserved||[],!!recovering);
 const supplied=new Map(payload.ready||[]);
 for(const [i,plan] of payload.plans.entries()){
  if(supplied.has(i))continue;
  const raw=sentenceUseQuestion({...generationItems([plan],generationLearner)[0],review:!!plan.review});
  if(!raw)continue;
  const q=browserQuestion(raw,plan);
  q.bankReaderLevel=Number(job.learner.difficulty)||2;q.bankSupportLevel=plan.supportLevel||0;q.bankPassageKeys=[];
  if(!sentenceUseQuestionValid(q,plan))throw Error('Invalid sentence-use template');
  supplied.set(i,q);
 }
 payload.ready=[...supplied].sort(([a],[b])=>a-b);
 bundlePractice(payload,job.learner,job.account,job.bank||[],job.reserved||[]);
 if(!recovering&&options.mastery){
  payload.supplementalChoices=bundleSupplementalChoices(payload,job.learner,job.account,curriculum,job.bank||[],job.reserved||[]);
  payload.spareChoices=bundleSpareChoices(payload,job.learner,job.account,curriculum,job.bank||[],job.reserved||[]);
 }
 if(guided&&!recovering)payload.guidedReading=matchedReading(payload,job.learner,job.account);
 if(!guided&&!payload.studyTopups?.targets?.length){
  const excluded=[...payload.baseWords.map(w=>w.w),...(job.reserved||[]).map(q=>q.w?.w).filter(Boolean)];
  payload.studyTopups=buildStudyTopups(job.learner,job.account,excluded,job.profile+'|'+payload.created,5,{coverage:true});
 }
 if(!guided&&!recovering&&!payload.adaptivePool?.targets?.length)
  payload.adaptivePool=buildRealtimePool(job.learner,job.account,[...payload.baseWords.map(w=>w.w),...(job.reserved||[]).map(q=>q.w?.w).filter(Boolean)],job.profile+'|'+payload.created);
 if(recovering)payload.snapshot=learnerSnapshot(job.learner);
 const failureFeedback=f=>[...f.issues,...(f.context?['이전 실패 지문: '+f.context]:[]),...(f.prompt?['이전 실패 질문: '+f.prompt]:[])];
 const feedback=Object.fromEntries((payload.preparationIssues||[]).map(f=>[f.id,failureFeedback(f)]));
 delete payload.preparationError;delete payload.preparationIssues;delete payload.preparationBlocked;delete payload.preparationFailure;
 let checkpoint=Promise.resolve(),obsolete=false;
 const save=failed=>{
  const copy=JSON.parse(JSON.stringify(payload));
  checkpoint=checkpoint.then(async()=>{
   if(obsolete)return;
   const ok=await call(job.kind==='reserve'?'save_reserve_preparation':'save_preparation',{p_id:job.id,p_key:key,p_lease:job.lease,p_payload:copy,p_failed:failed});
   if(!ok){obsolete=true;throw Error('Preparation superseded')}
  });
  return checkpoint;
 };
 try{
  const ready=new Map(payload.ready||[]),remaining=payload.plans.map((p,i)=>[i,p]).filter(([i])=>!ready.has(i));
  if(!payload.plans.length){await save(false);return payload}
  if(generate===generatePrepared&&remaining.length){
   payload.preparationBlocked='bank_supply_required';
   payload.preparationError='BANK_SUPPLY_REQUIRED: approved offline content required';
   payload.bankSupplyRequests=deduplicateSupplyRequests([...(payload.bankSupplyRequests||[]),...remaining.map(([,p])=>supplyRequest(p,recovering?'preserve_original_interrupted_task':'no_compatible_reviewed_question'))]);
   await save(true);
   console.info(JSON.stringify({event:'vocab_bank_only_preparation',ready:ready.size,missing:remaining.length,paidGenerationCalls:0}));
   return payload;
  }
  await save(false);
  // Injectable generation is retained for isolated engine tests. The deployed
  // handler supplies no generator and cannot reach a paid provider here.
  const groupSize=remaining.some(([,p])=>p.taskDemand==='advanced')?2:4;
  const groups=[];for(let i=0;i<remaining.length;i+=groupSize)groups.push(remaining.slice(i,i+groupSize));
  let cursor=0,duplicates=false;
  const work=async()=>{
   while(cursor<groups.length&&!obsolete){
    const group=groups[cursor++];let missing=group;
    for(let attempt=0;attempt<(remaining.length<=4?3:2)&&missing.length;attempt++){
     const known=[...ready];
     const items=generationItems(missing.map(([,p])=>p),generationLearner,known);
     const questions=await generate(items,[...(job.learner.recentProblems||[]),...known.map(([,q])=>q.signature)].slice(-40),feedback);
     if(questions.failed?.length){
      payload.preparationIssues=[...(payload.preparationIssues||[]),...questions.failed];
      for(const f of questions.failed){
       feedback[f.id]=failureFeedback(f);
       const plan=payload.plans.find(p=>p.id===f.id);
       if(!recovering&&plan?.taskDemand==='advanced'&&['subjective_context','subjective_dialogue','subjective_recall'].includes(plan.type)&&f.issues.includes('review_failed:levelDemandFit')){
        plan.type='subjective_use';plan.stage='use';
        feedback[f.id].push('이 문항은 이제 subjective_use입니다. 빈칸을 만들지 말고 목표어를 보여준 뒤, 예문이나 상황 설명 없이 그 단어로 자신의 문장 하나를 쓰게 하세요.');
       }else if(!recovering&&plan?.taskDemand==='advanced'&&plan.type==='mc_relation'&&f.issues.includes('review_failed:levelDemandFit')){
        plan.type=Number(plan.id)%4===0?'mc_usage':'mc_reading';plan.stage=plan.type==='mc_reading'?'transfer':'bridge';
        feedback[f.id].push('새 유형은 '+plan.type+'입니다. 목표 어휘는 유지하고 가까운 뜻을 구별하는 보기 다섯 개를 만드세요.');
       }
      }
     }
     if(obsolete)return;
     const retry=[];
     for(const [i,p] of missing){
      const raw=questions.find(q=>String(q.id)===p.id);if(!raw){retry.push([i,p]);continue}
      const q=browserQuestion(raw,p);q.bankReaderLevel=Number(job.learner.difficulty)||2;q.bankSupportLevel=p.supportLevel||0;q.bankPassageKeys=passageKeys(q.ctx,q.opts.map(o=>o.t));
      if(!sentenceUseQuestionValid(q,p)&&(!raw?.validation?.aiVerified||!raw.validation.deterministic||!raw.validation.checks?.coherentSituation||!raw.validation.checks?.levelDemandFit))throw Error('Unverified prepared question');
      const used=new Set([...(generationLearner.words?.[p.w.w]?.usedPassageKeys||[]),...(generationLearner.words?.[p.w.w]?.problemHistory||[]).flatMap(h=>passageKeys(h.context,h.options||[])),...[...ready.values()].filter(v=>v.w.w===p.w.w).flatMap(v=>passageKeys(v.ctx,v.opts.map(o=>o.t)))]);
      if(passageKeys(q.ctx,q.opts.map(o=>o.t)).some(k=>used.has(k))){duplicates=true;feedback[p.id]=['이미 사용한 문장이 중복되었습니다.','이전 실패 지문: '+q.ctx];retry.push([i,p]);continue}
      ready.set(i,q);
     }
     payload.ready=[...ready].sort(([a],[b])=>a-b);
     bundlePractice(payload,job.learner,job.account,job.bank||[],job.reserved||[]);
     await save(false);missing=retry;
    }
   }
  };
  const results=await Promise.allSettled(Array.from({length:Math.min(3,groups.length)},work));
  const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason;
  if(payload.ready.length<payload.plans.length)throw Error(duplicates?'Repeated sentence withheld':'Incomplete validated preparation');
 }catch(error){
  if(!obsolete){payload.preparationError=String(error?.message||error).slice(0,1000);if(/credit_balance_exhausted|insufficient_quota/.test(payload.preparationError))payload.preparationBlocked='ai_credit_exhausted';checkpoint=checkpoint.catch(()=>{});await save(true)}
  throw error;
 }
 return payload;
}
// A failed save cannot report its own failure through the same rejecting save.
// This lease-scoped transition preserves any previously validated packet.
export async function runPreparation(job,key,call=rpc,work=prepare){
 try{return await work(job,key,undefined,call)}
 catch(error){
  const failure=error.preparationFailure||{code:'PREPARATION_FAILED',reason:'worker_failed',stage:'prepare'};
  try{await call('report_preparation_failure',{p_id:job.id,p_key:key,p_lease:job.lease,p_failure:failure})}
  catch{
   try{await call('fail_preparation',{p_id:job.id,p_key:key,p_lease:job.lease})}
   catch{console.error(JSON.stringify({event:'preparation_failure_state_unavailable'}))}
  }
  throw error;
 }
}
export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const id=req.body?.id,key=req.headers['x-preparation-key'];
 if(!uuid(id)||!uuid(key))return res.status(401).json({error:'Unauthorized'});
 try{
  const job=await rpc('claim_preparation',{p_id:id,p_key:key});
  if(!job)return res.status(202).json({accepted:false});
  waitUntil(runPreparation(job,key,rpc,(job,key,generate,call)=>prepare(job,key,generate,call,{guided:true,mastery:true})).catch(error=>{console.error(JSON.stringify({event:'preparation_retry',reason:String(error?.message||error).slice(0,200)}))}));
  return res.status(202).json({accepted:true});
 }catch{return res.status(503).json({error:'Preparation unavailable'})}
}
