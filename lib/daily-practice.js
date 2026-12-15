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
 // A short 1-day/4-day check passes on an unassisted correct answer; a miss is
 // reinforced with a new-context choice like any other wrong choice.
 const earlyPassed=answer=>answer?.masteryKind==='early'&&answer.credit>=1&&!answer.hintUsed&&!answer.revealed;
 const choice=new Set([...latest].filter(([word,answer])=>!passed.has(word)&&!masteryAnswerPassed(answer)&&!earlyPassed(answer)).map(([word])=>word));
 const writing=[];
 for(const word of active.baseWords||[]){
  if(passed.has(word.w)||!isLearningTarget(word))continue;
  const answer=latest.get(word.w),recheck=!answer&&direct.has(word.w);
  if(recheck||masteryAnswerPassed(answer))writing.push({word,recheck});
  else choice.add(word.w);
 }
 return {choice:[...choice],writing};
}
export function spacedMasteryRetries(active,names){
 const answered=[...(active.results||[]).filter(r=>!r.excludedFromVocabulary&&Number.isFinite(r.credit)),...(active.readingPractice?.answers||[])]
  .sort((a,b)=>(Number(a.answeredAt)||0)-(Number(b.answeredAt)||0));
 const ready=[],waiting=[];
 for(const word of names){
  const last=answered.findLastIndex(r=>r.word===word);
  const different=new Set(answered.slice(last+1).map(r=>r.word));
  (last<0||different.size>=2?ready:waiting).push(word);
 }
 return {ready,waiting};
}

const normalizeMeaning=text=>String(text||'').normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu,'').toLowerCase();
const optionKey=options=>options.filter(option=>!option.ok).map(option=>option.t).sort().join('|');
const masteryChoiceSignature=(word,direction,options)=>'definition-choice-v2:'+word+':'+direction+':'+optionKey(options);
const masteryChoicePrompt=(word,direction)=>direction==='meaning'?'‘'+word.w+'’의 뜻으로 알맞은 것을 고르세요.':
 '뜻을 읽고 알맞은 어휘를 고르세요.\n'+word.d.trim();
function choicePosition(word,index){
 let hash=2166136261;
 for(const ch of word+'|'+index)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
 return (hash>>>16)%4;
}
const safeDefinition=word=>word.d.trim().split(word.w).join('이 말');
function distinctMeaning(word,other){
 const base=normalizeMeaning(word.d),candidate=normalizeMeaning(other.d);
 const shownMeaning=normalizeMeaning(safeDefinition(word)),otherShown=normalizeMeaning(safeDefinition(other));
 return candidate.length>=4&&otherShown.length>=4&&base!==candidate&&!base.includes(candidate)&&!candidate.includes(base)&&
  !shownMeaning.includes(otherShown)&&!otherShown.includes(shownMeaning)&&
  !(other.w.length>1&&word.d.includes(other.w))&&!(word.w.length>1&&other.d.includes(word.w));
}
export function masteryChoiceQuestion(plan,candidates,shown=[],recent=[]){
 const word=plan.w,index=Number(plan.id)||0;
 if(!word.d?.trim())return null;
 const distinct=[...new Map(candidates.filter(w=>w?.w!==word.w&&w?.d?.trim()&&isLearningTarget(w)&&distinctMeaning(word,w)).map(w=>[w.w,w])).values()];
 const otherTopics=distinct.filter(w=>w.cat!==word.cat);
 const others=(otherTopics.length>=3?otherTopics:distinct).sort((a,b)=>Math.abs(a.band-word.band)-Math.abs(b.band-word.band));
 if(others.length<3)return null;
 const signatures=new Set(shown.map(q=>q.signature));
 const directions=index%2?['meaning','word']:['word','meaning'];
 for(const direction of directions){
  if(direction==='word'&&normalizeMeaning(word.d).includes(normalizeMeaning(word.w)))continue;
  const answer=direction==='meaning'?safeDefinition(word):word.w;
  const choices=[...new Map(others.map(w=>direction==='meaning'?safeDefinition(w):w.w).map(t=>[normalizeMeaning(t),t])).values()];
  if(choices.length<3)continue;
  for(let offset=0;offset<choices.length;offset++){
   const start=(index+offset)%choices.length;
   const opts=[0,1,2].map(i=>({t:choices[(start+i)%choices.length],ok:false}));
   opts.splice(choicePosition(word.w,index),0,{t:answer,ok:true});
   const signature=masteryChoiceSignature(word.w,direction,opts);
   if(signatures.has(signature)||recent.some(key=>key===signature||key.startsWith(signature+'|')))continue;
   return {w:word,type:plan.type,stage:plan.stage,taskDemand:plan.taskDemand,needsCard:false,learningCard:null,
    opts,showTarget:false,hideWord:true,open:false,q:masteryChoicePrompt(word,direction),ctx:'',label:'뜻 맞히기',answerForm:word.w,
    signature,choiceDirection:direction,review:true,practiceOnly:plan.practiceOnly,remedial:plan.remedial,hints:[],
    feedbackCorrect:'‘'+word.w+'’의 뜻을 확인해 보세요.'};
  }
 }
 return null;
}
export function masteryChoiceValid(q,plan,historical=false){
 const opts=q?.opts,word=plan?.w;
 if(!plan?.masteryKind||!word?.d?.trim()||(!historical&&!isLearningTarget(word))||q.w?.w!==word.w||q.w.d!==word.d||q.w.band!==word.band||
  q.type!=='mc_usage'||plan.type!==q.type||q.needsCard||q.open!==false||q.showTarget!==false||q.hideWord!==true||q.ctx!==''||
  !Array.isArray(opts)||opts.length!==4||new Set(opts.map(o=>o.t)).size!==opts.length)return false;
 if(opts.filter(o=>o.ok===true).length!==1||opts.some(o=>typeof o.t!=='string'||!o.t.trim()||typeof o.ok!=='boolean')||q.answerForm!==word.w)return false;
 const correct=opts.find(option=>option.ok).t;
 const direction=q.choiceDirection;
 if(direction==='word'||direction==='meaning'){
  const expected=direction==='meaning'?safeDefinition(word):word.w;
  return correct===expected&&new Set(opts.map(o=>normalizeMeaning(o.t))).size===opts.length&&
   (direction!=='word'||!normalizeMeaning(word.d).includes(normalizeMeaning(word.w)))&&
   q.q===masteryChoicePrompt(word,direction)&&q.signature===masteryChoiceSignature(word.w,direction,opts);
 }
 // Preserve objective items already saved in earlier rounds.
 const first=Array.from(word.w)[0];
 return correct===word.w&&opts.every(o=>o.ok||Array.from(o.t)[0]!==first)&&
  q.q==='뜻과 첫 글자를 보고 알맞은 어휘를 고르세요.\n'+word.d.split(word.w).join('이 말')+'\n첫 글자 · '+first&&q.signature==='definition-choice:'+word.w+':'+optionKey(opts);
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


