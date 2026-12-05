import {SENTENCE_CYCLE_POLICY,calibratedWord,isLearningTarget,inTargetBand,inReviewBand,isCoverageWord,COVERAGE_POLICY,UNFINISHED_USAGE_POLICY,RETENTION_POLICY,learningDay,reviewFloor,REVIEW_POLICY,selectLevelReviews,DAILY_LEARNING_POLICY,DAILY_NEW_WORDS,DAILY_REVIEW_WORDS} from './learning-model.js';

export const DAILY_POLICY=DAILY_LEARNING_POLICY;
export const MINIMUM_STUDY_POLICY='minimum-25-new-12.16.15';
export const MINIMUM_STUDY_MS=20*60*1000;
export function minimumStudyReached(active,elapsedMs){
 return ['round-25-errors-5-12.16.39','round-adaptive-breadth-25-5-20261019'].includes(active?.roundPolicy)?Number(elapsedMs)>=MINIMUM_STUDY_MS:active?.mode==='level'||active?.mode==='review'||active?.completionPolicy!==DAILY_POLICY||Number(elapsedMs)>=MINIMUM_STUDY_MS;
}
const LEGACY_DAILY_POLICY='daily-5-new-20-review-use-unlimited-12.15';
export function buildDailyPlan(newWords,reviewWords,getState=()=>({}),level=2,options={}){
 const seen=new Set(),fresh=new Set();
 const unique=(words,isNew)=>words.map(calibratedWord).filter(w=>{
  if(seen.has(w.w)||!isLearningTarget(w.w,w.cat,w.band)||(!isCoverageWord(w,level)&&w.carryoverPolicy!==UNFINISHED_USAGE_POLICY&&w.retentionPolicy!==RETENTION_POLICY&&(isNew?!inTargetBand(w,level):!inReviewBand(w,level))))return false;
  seen.add(w.w);if(isNew)fresh.add(w.w);return true;
 });
 const newly=unique(newWords.slice(0,DAILY_NEW_WORDS),true),reviews=unique(reviewWords.slice(0,DAILY_REVIEW_WORDS),false);
 const ordered=options.guided?[...reviews,...newly]:[...reviews.slice(0,4),...newly,...reviews.slice(4)];
 let slot=0;
 return ordered.map((w,i)=>{
  const st=getState(w.w)||{},isNew=fresh.has(w.w),r=reviews.findIndex(v=>v.w===w.w),coverage=isCoverageWord(w,level),retention=!isNew&&w.retentionPolicy===RETENTION_POLICY,carryover=w.carryoverPolicy===UNFINISHED_USAGE_POLICY;
  const probe=!options.breadth&&isNew&&!coverage&&w.band>=Math.floor(level)&&options.assessment!==false;
  // Existing packets keep their saved tasks. Only fresh rounds use quick
  // meaning / recall checks and selective own-sentence writing.
  const breadth=options.breadth===true;
  const difficult=!isNew&&(Number(st.wrong)>=2||Number(st.supportLevel)>=2);
  // Two of ten studied review words may require productive use when they
  // have never been demonstrated in a self-composed sentence. This does
  // not block finishing the rest of the 15-word set or confer mastery.
  const needsFirstUse=!isNew&&r>=4&&r%3===0&&!((st.useDays||[]).length>0||Number(st.useSuccess)>0);
  if(options.guided){
   const today=options.day||learningDay();
   const practice=isNew||carryover||(st.lastExposureAt||st.lastFeedbackDate||st.introducedAt)===today||!!st.nextReviewAt&&st.nextReviewAt>today;
   return {id:String(i),w,type:isNew?'mc_usage':'subjective_recall',stage:isNew?'practice':'check',needsCard:isNew,firstLearning:isNew,review:!isNew,
    taskDemand:isNew?'initial-practice':w.band<reviewFloor(level)?'foundation-review':'standard',
    practiceOnly:practice,levelEligible:!practice&&!coverage&&!retention,answerSlot:isNew?slot++%5:0,supportLevel:st.supportLevel||0,
    ...(coverage?{coveragePolicy:COVERAGE_POLICY,coverageOriginLevel:Number(level)}:{}),...(retention?{retentionPolicy:RETENTION_POLICY}:{}),...(carryover?{carryoverPolicy:UNFINISHED_USAGE_POLICY}:{})};
  }
  const type=breadth
   ?(probe||retention?'subjective_recall':isNew?'mc_usage':coverage&&!isNew?'subjective_recall':carryover?'subjective_recall':(difficult||needsFirstUse)&&r>=4&&r%3===0?'subjective_use':r<4?'subjective_recall':r%2?'mc_usage':'subjective_recall')
   :(probe||retention?'subjective_recall':isNew?'mc_usage':coverage||carryover?'subjective_use':r<4?'subjective_recall':r%2?'subjective_use':'mc_usage');
  if(options.sentenceCycle)return {id:String(i),w,type:'subjective_use',stage:'use',sentenceCyclePolicy:SENTENCE_CYCLE_POLICY,taskDemand:w.band<reviewFloor(level)?'foundation-review':'standard',review:!isNew,needsCard:false,firstLearning:isNew,practiceOnly:!isNew,levelEligible:!coverage&&!retention&&!carryover,...(coverage?{coveragePolicy:COVERAGE_POLICY,coverageOriginLevel:Number(level)}:{}),...(retention?{retentionPolicy:RETENTION_POLICY}:{}),...(carryover?{carryoverPolicy:UNFINISHED_USAGE_POLICY}:{}),supportLevel:st.supportLevel||0};
  return {id:String(i),w,type,review:!isNew,stage:probe?'check':isNew?'practice':coverage&&type==='subjective_use'?'use':r<4?'check':type==='subjective_use'?'use':'bridge',
   taskDemand:isNew&&!probe?'initial-practice':w.band<reviewFloor(level)?'foundation-review':level>4.5?'advanced':'standard',needsCard:isNew&&!probe,...(probe?{realtimeProbe:true}:{}),
   ...(coverage?{coveragePolicy:COVERAGE_POLICY,coverageOriginLevel:Number(level),levelEligible:false}:{}),
   ...(retention?{retentionPolicy:RETENTION_POLICY,levelEligible:false}:{}),
   ...(carryover?{carryoverPolicy:UNFINISHED_USAGE_POLICY,levelEligible:false}:{}),
   practiceOnly:!isNew&&(coverage||carryover||!!st.nextReviewAt&&st.nextReviewAt>learningDay()),answerSlot:type.startsWith('mc_')?slot++%5:0,
   supportLevel:st.supportLevel||0,successStreak:st.streak||0,firstLearning:isNew};
 });
}
export function usageCompleted(results=[]){
 return new Set(results.filter(r=>!r.excludedFromVocabulary&&!r.copiedExample&&r.type==='subjective_use'&&r.credit>=1&&r.contextSuccess===true&&!r.hintUsed&&!r.revealed).map(r=>r.word));
}
export function usageLessonComplete(words,results){
 const targets=[...new Set((words||[]).filter(w=>isLearningTarget(w.w,w.cat,w.band)).map(w=>w.w))];
 const completed=usageCompleted(results);
 return targets.length>0&&targets.every(w=>completed.has(w));
}
export function masteryAnswerPassed(answer){
 return answer?.credit>=1&&answer.contextSuccess===true&&!answer.hintUsed&&!answer.revealed&&!answer.copiedExample;
}
export function masteryWork(active){
 const passed=usageCompleted(active.results),latest=new Map();
 for(const answer of active.results||[]){
  if(answer.masteryKind&&!answer.excludedFromVocabulary&&Number.isFinite(answer.credit))latest.set(answer.word,answer);
 }
 for(const answer of active.readingPractice?.answers||[]){
  if(!answer.correct&&(!latest.has(answer.word)||Number(latest.get(answer.word).answeredAt)<answer.answeredAt)){
   latest.set(answer.word,{word:answer.word,type:'mc_reading',credit:0,answeredAt:answer.answeredAt});
  }
 }
 const direct=new Set((active.preparation?.plans||active.plans||[]).filter(plan=>plan.masteryDeferred).map(plan=>plan.w.w));
 const choice=new Set([...latest].filter(([word,answer])=>!passed.has(word)&&!masteryAnswerPassed(answer)).map(([word])=>word));
 const writing=[];
 for(const word of active.baseWords||[]){
  if(passed.has(word.w)||!isLearningTarget(word))continue;
  const answer=latest.get(word.w),recheck=!answer&&direct.has(word.w);
  if(recheck||masteryAnswerPassed(answer))writing.push({word,recheck});
  else choice.add(word.w);
 }
 return {choice:[...choice],writing};
}

const masteryChoicePrompt=(word)=>'뜻과 첫 글자를 보고 알맞은 어휘를 고르세요.\n'+word.d.split(word.w).join('이 말')+'\n첫 글자 · '+Array.from(word.w)[0];
const masteryChoiceSignature=(word,options)=>'definition-choice:'+word+':'+options.filter(option=>!option.ok).map(option=>option.t).sort().join('|');
export function masteryChoiceQuestion(plan,candidates,shown=[]){
 const word=plan.w,first=Array.from(word.w)[0];
 const others=[...new Set(candidates.filter(w=>isLearningTarget(w)&&Array.from(w.w)[0]!==first).map(w=>w.w))];
 if(others.length<3||!word.d?.trim())return null;
 const signatures=new Set(shown.map(q=>q.signature));
 for(let offset=0;offset<others.length;offset++){
  const start=(Number(plan.id)+offset)%others.length;
  const opts=[0,1,2].map(i=>({t:others[(start+i)%others.length],ok:false}));
  opts.splice(Number(plan.id)%4,0,{t:word.w,ok:true});
  const signature=masteryChoiceSignature(word.w,opts);
  if(signatures.has(signature))continue;
  return {w:word,type:plan.type,stage:plan.stage,taskDemand:plan.taskDemand,needsCard:false,learningCard:null,
   opts,showTarget:false,hideWord:true,open:false,q:masteryChoicePrompt(word),ctx:'',label:'뜻 맞히기',answerForm:word.w,
   signature,review:true,practiceOnly:plan.practiceOnly,remedial:plan.remedial,hints:[],
   feedbackCorrect:'‘'+word.w+'’의 뜻을 확인해 보세요.'};
 }
 return null;
}
export function masteryChoiceValid(q,plan){
 const opts=q?.opts,word=plan?.w;
 if(!plan?.masteryKind||!word?.d?.trim()||!isLearningTarget(word)||q.w?.w!==word.w||q.w.d!==word.d||q.w.band!==word.band||
  q.type!=='mc_usage'||plan.type!==q.type||q.needsCard||q.open!==false||q.showTarget!==false||q.hideWord!==true||q.ctx!==''||
  !Array.isArray(opts)||opts.length!==4||new Set(opts.map(o=>o.t)).size!==opts.length)return false;
 const first=Array.from(word.w)[0];
 return opts.some(o=>o.ok===true&&o.t===word.w)&&opts.every(o=>o.t===word.w||o.ok===false&&typeof o.t==='string'&&o.t.length&&Array.from(o.t)[0]!==first)&&
  q.q===masteryChoicePrompt(word)&&q.signature===masteryChoiceSignature(word.w,opts)&&q.answerForm===word.w;
}
export function nextUsagePlan(plan,results,index,state={}){
 if(usageCompleted(results).has(plan.w.w))return null;
 const previous=results.filter(r=>r.word===plan.w.w&&!r.excludedFromVocabulary).at(-1);
 // A failed sentence gets a different practice type; every other type returns
 // to productive use, even when its answer was correct. No attempt ceiling.
 const cycle=plan.sentenceCyclePolicy===SENTENCE_CYCLE_POLICY;
 const correct=previous?.credit>=1&&previous?.contextSuccess===true&&!previous?.hintUsed&&!previous?.revealed&&!previous?.copiedExample;
 const type=cycle?(previous?.type==='subjective_use'||!correct?'mc_usage':'subjective_use'):(previous?.type==='subjective_use'?'mc_usage':'subjective_use');
 const {deferredGradeId,gradingBridge,roundReinforcement,...task}=plan;
 return {...task,id:String(index),type,stage:type==='subjective_use'?'use':'bridge',needsCard:false,
  review:true,firstLearning:false,practiceOnly:true,remedial:true,allowBankTypeFallback:true,answerSlot:index%5,
  taskDemand:plan.taskDemand==='initial-practice'?'standard':plan.taskDemand,
  supportLevel:state.supportLevel||0,successStreak:state.streak||0,
  contextSeed:'이전 문제와 다른 사건과 문장으로 뜻과 쓰임을 확인하세요. 재연습 '+results.filter(r=>r.word===plan.w.w).length};
}

// Pure checkpoint migration: never creates results, changes words, or touches the current input.
export function applyPendingReviewPolicy(saved,learner){
 if(!['daily','review'].includes(saved?.mode)||![DAILY_POLICY,LEGACY_DAILY_POLICY].includes(saved.completionPolicy)||(saved.reviewPolicy===REVIEW_POLICY&&saved.completionPolicy===DAILY_POLICY))return saved;
 const next=Number(saved.nextIndex),plans=saved.plans||[],ready=new Map(saved.ready||[]);
 if(!Number.isInteger(next)||next!==(saved.results||[]).length)return saved;
 if(Array.from({length:saved.baseCount||plans.length},(_,i)=>i).some(i=>!ready.has(i)))return saved;
 const original=saved.baseWords||[],fresh=new Set(saved.newWords||[]),currentWord=plans[next]?.w?.w;
 const reviews=original.filter(w=>!fresh.has(w.w)),selected=selectLevelReviews(reviews,learner,DAILY_REVIEW_WORDS,learningDay(),{includeNotDue:true});
 const current=reviews.find(w=>w.w===currentWord),floor=reviewFloor(learner.difficulty);
 // Keep an in-range current target in the shortened set until its sentence is
 // correct. Submitted answers and the displayed question keep their indexes.
 if(current&&inTargetBand(current,learner.difficulty)&&!selected.some(w=>w.w===currentWord)){
  if(selected.length<DAILY_REVIEW_WORDS)selected.push(current);
  else{const at=selected.findLastIndex(w=>w.band>=floor);if(at>=0)selected.splice(at,1,current)}
 }
 // An ineligible current item is a one-time carry, never a renewed completion target.
 const carry=current&&!selected.some(w=>w.w===currentWord);
 if(carry){const at=selected.findIndex(w=>w.w===currentWord);if(at>=0)selected.splice(at,1)}
 const allowed=new Set([...fresh,...selected.map(w=>w.w)]);
 const kept=[],keptReady=[],deferred=[];let retainedBase=0;
 for(let i=0;i<plans.length;i++){
  if(i<=next||allowed.has(plans[i].w.w)){
   const at=kept.length;if(i<(saved.baseCount||plans.length))retainedBase++;kept.push(i<=next?plans[i]:{...plans[i],id:String(at)});if(ready.has(i))keptReady.push([at,ready.get(i)]);
  }else deferred.push({originalIndex:i,plan:plans[i],question:ready.get(i)||null,reason:'review_outside_window'});
 }
 return {...saved,completionPolicy:DAILY_POLICY,reviewPolicy:REVIEW_POLICY,plans:kept,ready:keptReady,target:kept.length,baseCount:retainedBase,
  baseWords:original.filter(w=>allowed.has(w.w)),
  deferredReview:{policy:REVIEW_POLICY,originalBaseWords:saved.deferredReview?.originalBaseWords||original,originalTarget:saved.deferredReview?.originalTarget||saved.target,preservedCurrent:{index:next,word:currentWord},carriedCurrent:carry?{index:next,word:currentWord,oneTime:true}:null,items:[...(saved.deferredReview?.items||[]),...deferred]},
  pendingAnswer:saved.pendingAnswer||''};
}


