// One ability estimate per learner, updated after every first attempt of the
// day, together with a personal difficulty for each word (Elo-style). Raising
// and lowering use the same rule: a right answer the model expected moves the
// estimate a little, a surprising one moves it more, in either direction.
import {MIN_VOCABULARY_BAND,vocabularyBand,wordDifficulty,predictedRecall,learningDay,dateAfter,isLearningTarget} from './learning-model.js';
import {recentStudyAccuracy} from './study-history.js';

export const ABILITY_POLICY='elo-ability-20261209';
// Five-option choices can be guessed; recall and sentences are harder than
// recognising the same word. Offsets are app settings on the band scale.
const TASKS={choice:{guess:.2,offset:0},recall:{guess:0,offset:.3},use:{guess:0,offset:.5}};
const DAY_DOWN=.4,DAY_UP=.4,LEAGUE_DAYS=5;
const round1=x=>Math.round(x*10)/10;
const logit=p=>Math.log(p/(1-p));

export function taskKind(type=''){
 return type.startsWith('mc_')?'choice':type==='subjective_use'?'use':type.startsWith('subjective_')?'recall':null;
}
export function expectedScore(level,difficulty,type){
 const task=TASKS[taskKind(type)];if(!task)return null;
 return task.guess+(1-task.guess)*predictedRecall(level,difficulty+task.offset);
}
// A hint halves the credit; showing the answer counts as not knowing it.
export function answerScore(rec){
 if(!rec||!Number.isFinite(rec.credit)||rec.excludedFromVocabulary||rec.evaluationError||rec.result==='?')return null;
 let y=Math.max(0,Math.min(1,rec.credit));
 if(rec.hintUsed)y=Math.min(y,.5);
 if(rec.revealed)y=0;
 return y;
}

// The start is measured from cumulative real evidence: every stored delayed
// first answer of a day across the full history, supplemented by older studied
// words' cumulative independent accuracy per band. Same-day repeats are left out.
export const ABILITY_START_REVISION='cumulative-evidence-20261210';
const EVIDENCE_TYPES={recognition:'mc_usage',transfer:'mc_reading',recall:'subjective_recall',use:'subjective_use'};
const START_MIN=20,START_PRIOR_SD=1;
export function delayedEvidenceLevel(learner,day=learningDay(),around=Number(learner?.difficulty)||2){
 const seen=new Set(),coveredWords=new Set(),rows=[];
 for(const x of learner?.learningEvidence||[]){
  if(!x||!x.date||x.date>day||!(x.lagDays>=1)||!EVIDENCE_TYPES[x.kind]||!isLearningTarget(x.word))continue;
  const key=x.date+'|'+x.word;if(seen.has(key))continue;seen.add(key);coveredWords.add(x.word);
  rows.push({b:wordDifficulty(learner,{w:x.word,band:x.band}),type:EVIDENCE_TYPES[x.kind],y:x.success?1:0,w:1});
 }
 let cumulativeWords=0;
 for(const [word,st] of Object.entries(learner?.words||{})){
  if(coveredWords.has(word)||!st||!(Number(st.seen)>0)||st.introducedAt===day||!isLearningTarget(word))continue;
  const full=Number(st.correct)||0,partial=Number(st.assisted)||0,legacyFull=Number(st.independentCorrect)||0,miss=Number(st.wrong)||0;
  const ok=full>0?full:legacyFull,trials=ok+partial+miss;
  if(trials<=0)continue;
  cumulativeWords++;
  rows.push({b:wordDifficulty(learner,{w:word}),type:'mc_usage',y:(ok+.5*partial)/trials,w:.5});
 }
 const totalWeight=rows.reduce((s,r)=>s+r.w,0);
 if(totalWeight<START_MIN)return null;
 const span=totalWeight>=60?1.5:1,priorSd=totalWeight>=60?1.5:START_PRIOR_SD;
 let best=around,bestLl=-Infinity;
 for(let t=Math.max(1,around-span);t<=Math.min(9,around+span)+1e-9;t+=.05){
  let ll=-((t-around)**2)/(2*priorSd**2);
  for(const r of rows){const p=Math.min(.99,Math.max(.01,expectedScore(t,r.b,r.type)));ll+=r.w*(r.y*Math.log(p)+(1-r.y)*Math.log(1-p))}
  if(ll>bestLl){bestLl=ll;best=t}
 }
 // Answers never push the start below band 2, but a lower level set on purpose stays.
 best=Math.max(best,Math.min(MIN_VOCABULARY_BAND,around));
 return {theta:round1(best),count:rows.length,cumulativeWords,success:Math.round(rows.reduce((s,r)=>s+r.w*r.y,0)/totalWeight*100)};
}
// An estimate started under an earlier revision (including double-lowered starts)
// is recalibrated once from the original pre-calibration anchor and full cumulative evidence.
export function restartAbility(learner,day=learningDay()){
 const a=learner?.ability;
 if(a?.policy!==ABILITY_POLICY||a.start?.revision===ABILITY_START_REVISION)return false;
 a.start={...a.start,revision:ABILITY_START_REVISION};
 if((Number(a.n)||0)-20>=40)return true;
 const anchor=Number(a.start?.from??learner.taskLevelCalibration?.from??learner.leagueLevel??a.theta)||2;
 const measured=delayedEvidenceLevel(learner,day,anchor);
 if(!measured||Math.abs(measured.theta-a.theta)<.1)return true;
 const previous=learner.difficulty;
 Object.assign(a,{theta:measured.theta,exact:measured.theta,dayStart:measured.theta,day,closes:{...a.closes,[day]:measured.theta}});
 a.start={...a.start,from:anchor,evidence:measured.count,cumulativeWords:measured.cumulativeWords,evidenceSuccess:measured.success,restartedFrom:previous};
 learner.difficulty=measured.theta;
 return true;
}
export function ensureAbility(learner,day=learningDay()){
 if(!learner)return null;
 const a=learner.ability;
 if(a?.policy===ABILITY_POLICY){
  // The task level only changes through this model, so a different stored
  // level was set on purpose (a parent's setting, a grade reset, a level
  // check): the estimate restarts from it.
  const set=Number(learner.difficulty);
  if(Number.isFinite(set)&&Math.abs(set-a.theta)>=.05)Object.assign(a,{theta:set,exact:set,dayStart:set,day,closes:{...a.closes,[day]:set}});
  return a;
 }
 const measuredAt=Number(learner.taskLevelCalibration?.from??learner.difficulty)||2;
 const measured=delayedEvidenceLevel(learner,day,measuredAt);
 const recent=recentStudyAccuracy(learner);
 // Without delayed evidence, overall accuracy (repeats included) may only lower it.
 const correction=!measured&&recent?Math.max(-1,Math.min(0,(logit(Math.max(.05,Math.min(.95,recent.accuracy/100)))-logit(.8))/1.4)):0;
 // Without any correction the stored level is kept exactly as it was.
 const theta=measured?measured.theta:correction?round1(Math.max(Math.min(MIN_VOCABULARY_BAND,measuredAt),measuredAt+correction)):Number(learner.difficulty)||measuredAt;
 learner.ability={policy:ABILITY_POLICY,theta,n:20,day,dayStart:theta,closes:{[day]:theta},
  start:{day,from:measuredAt,accuracy:recent?.accuracy??null,graded:recent?.graded??0,revision:ABILITY_START_REVISION,
   ...(measured?{evidence:measured.count,cumulativeWords:measured.cumulativeWords,evidenceSuccess:measured.success}:{})}};
 learner.difficulty=theta;
 return learner.ability;
}

// Update after a first attempt of the day. Returns null for answers that are
// not evidence (repeats after feedback, ungraded or excluded answers).
export function observeAbility(learner,word,rec,day=learningDay(),{personal=true}={}){
 // Started once when the account loads (ensureAbility); never implicitly here.
 const a=learner?.ability?.policy===ABILITY_POLICY?ensureAbility(learner,day):null,y=answerScore(rec);
 if(!a||y==null||!rec.firstToday||rec.afterCard)return null;
 const b=wordDifficulty(learner,word),p=expectedScore(a.theta,b,rec.type);
 if(p==null)return null;
 if(a.day!==day){a.day=day;a.dayStart=a.theta}
 const from=a.theta,k=Math.max(.05,.3/(1+a.n/30));
 // Keep a precise value too, so many small steps are not lost to rounding.
 // Never pushed below band 2 by answers, but a lower level set on purpose stays.
 const floor=Math.max(a.dayStart-DAY_DOWN,Math.min(MIN_VOCABULARY_BAND,a.dayStart)),ceiling=Math.min(9,a.dayStart+DAY_UP);
 a.exact=Math.max(floor,Math.min(ceiling,(Number.isFinite(a.exact)?a.exact:from)+k*(y-p)));
 a.theta=round1(a.exact);a.n++;
 a.closes={...Object.fromEntries(Object.entries(a.closes||{}).sort(([x],[z])=>x.localeCompare(z)).slice(-20)),[day]:a.theta};
 if(personal){
  const st=learner.words?.[word.w];
  if(st){
   const m=Number(st.difficultyN)||0,band=vocabularyBand(word),kb=.3/(1+m/3);
   st.difficultyEstimate=Math.round(Math.max(band-1.5,Math.min(band+1.5,b-kb*(y-p)))*100)/100;
   st.difficultyN=m+1;
  }
 }
 learner.difficulty=a.theta;
 return {from,to:a.theta,expected:Math.round(p*100),score:y,difficulty:b};
}

// The long-term grade is the average of the last few study days' closing
// ability: it follows the estimate, but slowly.
export function abilityGrade(learner){
 const closes=Object.entries(learner?.ability?.closes||{}).sort(([x],[z])=>x.localeCompare(z)).slice(-LEAGUE_DAYS).map(([,v])=>Number(v));
 return closes.length?round1(Math.max(1,Math.min(9,closes.reduce((s,v)=>s+v,0)/closes.length))):null;
}
export function settleAbilityRound(learner,results,day=learningDay(),lessonId=null){
 const a=ensureAbility(learner,day),history=Array.isArray(learner.levelAdjustmentHistory)?learner.levelAdjustmentHistory:[];
 const duplicate=lessonId&&history.find(x=>x.lessonId===lessonId);if(duplicate)return duplicate;
 const before=Number(learner.leagueLevel??learner.baselineDifficulty??a.theta);
 const to=abilityGrade(learner)??a.theta;
 const evidence=(results||[]).filter(r=>r.abilityEvidence);
 const score=evidence.length?Math.round(evidence.reduce((s,r)=>s+r.abilityEvidence.score,0)/evidence.length*100):null;
 const expected=evidence.length?Math.round(evidence.reduce((s,r)=>s+r.abilityEvidence.expected,0)/evidence.length):null;
 learner.leagueLevel=to;learner.baselineDifficulty=to;learner.stableBaselineAnchor=null;
 const adjustment={policy:ABILITY_POLICY,lessonId,date:day,from:round1(before),to,change:round1(to-before),
  taskLevelNext:a.theta,samples:evidence.length,score,expected,
  reason:!evidence.length?'이번 회차에는 첫 시도 기록이 없어 그대로 두었어요.':
   score>=expected+5?'예상보다 잘 맞혀 실력 추정이 올라갔어요.':score<=expected-5?'예상보다 어려워해 실력 추정을 낮췄어요.':'예상만큼 맞혀 실력 추정을 유지했어요.'};
 learner.lastLevelAdjustment=adjustment;
 if(lessonId)learner.levelAdjustmentHistory=[...history,adjustment].slice(-60);
 return adjustment;
}
