import {offlineAuthoredEntry as authoredEntry} from '../lib/server/offline-bank-runtime.js';
import {authoredCurriculum} from './authored-bank.js';
import {AUTHORED_OWNER} from '../lib/authored-policy.js';
import {OFFLINE_ROWS} from '../lib/server/offline-bank-runtime.js';
import {authoredQuestionValid} from '../lib/authored-policy.js';
import {hydrateFromBank} from '../lib/question-bank.js';
import {DELIVERY_POLICY,deliveryQuestionValid,localSentenceQuestion} from '../lib/local-delivery.js';
import {calibratedWord,diverseVocabulary,inTargetBand,isLearningTarget,earlyCheckDue,EARLY_CHECK_LIMIT,learningDay,reviewBacklog,wordDifficulty} from '../lib/learning-model.js';

// A failed sentence must always have a reviewed multiple-choice bridge available.
// Novel variants are preferred; exhausting history must never remove that bridge.
export function approvedRemediation(plan,learner,account){
 if(!['mc_context','mc_usage'].includes(plan.type)||!plan.review||plan.firstLearning||plan.needsCard)return null;
 const row=[...authoredCurriculum(AUTHORED_OWNER),...OFFLINE_ROWS].find(r=>r.word===plan.w.w&&r.definition===plan.w.d&&r.band===plan.w.band);
 if(!row)return null;
 const clean={...learner,words:{...learner.words,[plan.w.w]:{}}};
 const entry=authoredEntry({...plan,supportLevel:3},clean,account,[]);
 const valid=entry&&(authoredQuestionValid(entry.question,account)||(account===AUTHORED_OWNER&&entry.question.validation?.source==='concept_bank'&&deliveryQuestionValid(entry.question,plan,learner.difficulty,account)));
 return valid?{...entry.question,repeatedRemediation:true}:null;
}
// Carry fresh alternatives with the lesson; no paid generation after an error.
export function bundlePractice(payload,learner,account,entries=[],reserved=[]){
 const pool=[],base=(payload.ready||[]).map(([,q])=>q),seen=new Set();
 for(const p of payload.plans){
  if(seen.has(p.w.w))continue;seen.add(p.w.w);
  const common={...p,firstLearning:false,needsCard:false,review:true,practiceOnly:true,taskDemand:p.taskDemand==='initial-practice'?'standard':p.taskDemand};
  for(const type of ['mc_context','mc_usage','subjective_recall'])for(let slot=0;slot<3;slot++){
   const plan={...common,id:'pool:'+p.w.w+':'+type+':'+slot,type,stage:type==='subjective_recall'?'check':'bridge'};
   const held=[...reserved,...base,...pool];
   const authored=authoredEntry({...plan,supportLevel:3},learner,account,held);
   const trial={account,plans:[plan],ready:[]};
   if(!hydrateFromBank(trial,learner,[...(authored?[authored]:[]),...entries],held))break;
   pool.push(trial.ready[0][1]);
  }
  if(!pool.some(q=>q.w.w===p.w.w&&q.type.startsWith('mc_'))){
   const fallback=approvedRemediation({...common,type:'mc_usage',stage:'bridge'},learner,account)
    ||approvedRemediation({...common,type:'mc_context',stage:'bridge'},learner,account);
   if(fallback)pool.push(fallback);
  }
  const own=localSentenceQuestion({...common,type:'subjective_use'});if(own)pool.push(own);
 }
 // Words due for a 4-day check get a reviewed new-context choice, so the
 // browser does not fall back to a plain definition choice.
 const day=payload.plannedFor||learningDay(),rows=new Map(authoredCurriculum(account).map(r=>[r.word,r]));
 const early=Object.entries(learner.words||{}).filter(([word,st])=>!seen.has(word)&&earlyCheckDue(st,day)?.kind==='d4'&&rows.has(word))
  .sort(([,a],[,b])=>String(a.sentenceMastery.day).localeCompare(String(b.sentenceMastery.day))).slice(0,EARLY_CHECK_LIMIT+2);
 for(const [word] of early){
  const r=rows.get(word),w=calibratedWord({w:r.word,d:r.definition,band:r.band,cat:r.domain,source:'fixed'});
  if(!isLearningTarget(w))continue;
  for(const type of ['mc_context','mc_usage']){
   const plan={id:'early:'+word+':'+type,w,type,stage:'bridge',firstLearning:false,needsCard:false,review:true,practiceOnly:true,taskDemand:'standard',supportLevel:0};
   const held=[...reserved,...base,...pool];
   const authored=authoredEntry({...plan,supportLevel:3},learner,account,held);
   const trial={account,plans:[plan],ready:[]};
   if(hydrateFromBank(trial,learner,[...(authored?[authored]:[]),...entries],held))pool.push(trial.ready[0][1]);
  }
 }
 payload.practicePool=pool;payload.deliveryPolicy=DELIVERY_POLICY;
 return payload;
}
export function bundleSupplementalChoices(payload,learner,account,curriculum,entries=[],reserved=[]){
 const assigned=new Set((payload.baseWords||[]).map(word=>word.w));
 const candidates=curriculum.map(row=>calibratedWord({w:row.word,d:row.definition,band:row.band,cat:row.domain,source:'fixed'})).filter(word=>{
  const state=learner.words?.[word.w];
  return !assigned.has(word.w)&&isLearningTarget(word)&&inTargetBand(word,learner.difficulty)&&
   (state?.seen||state?.introducedAt)&&(!state.sentenceMastery||state.sentenceMastery.stage==='learning');
 });
 const order=diverseVocabulary(candidates,learner,24,payload.baseWords,payload.plannedFor);
 const choices=[],held=[...reserved,...(payload.ready||[]).map(([,q])=>q),...(payload.practicePool||[])];
 let supplied=0;
 for(const word of order){
  const start=choices.length;
  for(const [slot,type] of ['mc_context','mc_usage','mc_context'].entries()){
   const plan={id:'supplement:'+word.w+':'+slot,w:word,type,review:true,practiceOnly:true,taskDemand:'standard',stage:'bridge',supportLevel:0,needsCard:false};
   const approved=authoredEntry({...plan,supportLevel:3},learner,account,[...held,...choices]);
   const trial={account,plans:[plan],ready:[]};
   if(hydrateFromBank(trial,learner,[...(approved?[approved]:[]),...entries],[...held,...choices])&&trial.ready[0][1].ctx?.trim()){
    choices.push(trial.ready[0][1]);
   }
  }
  if(choices.length>start&&++supplied>=12)break;
 }
 return choices;
}
// Bundle reviewed context choices for overdue backlog words and unseen
// challenge words (0.5–1.2 above the estimate) so spare-time practice prefers
// authored context questions over plain definition choices.
export function bundleSpareChoices(payload,learner,account,curriculum,entries=[],reserved=[]){
 const assigned=new Set((payload.baseWords||[]).map(word=>word.w));
 const day=payload.plannedFor||learningDay(),level=Number(learner.difficulty)||2;
 const allWords=curriculum.map(row=>calibratedWord({w:row.word,d:row.definition,band:row.band,cat:row.domain,source:'fixed'}));
 const byName=new Map(allWords.map(w=>[w.w,w]));
 const choices=[],held=[...reserved,...(payload.ready||[]).map(([,q])=>q),...(payload.practicePool||[]),...(payload.supplementalChoices||[])],bundled=new Set();
 const addContextChoices=(word,prefix,slots)=>{
  const start=choices.length;
  for(const [slot,type] of slots.entries()){
   const plan={id:prefix+':'+word.w+':'+slot,w:word,type,review:true,practiceOnly:true,taskDemand:'standard',stage:'bridge',supportLevel:0,needsCard:false};
   const approved=authoredEntry({...plan,supportLevel:3},learner,account,[...held,...choices]);
   const trial={account,plans:[plan],ready:[]};
   if(hydrateFromBank(trial,learner,[...(approved?[approved]:[]),...entries],[...held,...choices])&&trial.ready[0][1].ctx?.trim()){
    choices.push(trial.ready[0][1]);
   }
  }
  if(choices.length>start){bundled.add(word.w);return true}
  return false;
 };
 let backlogSupplied=0;
 for(const name of reviewBacklog(learner,day,16)){
  if(assigned.has(name)||bundled.has(name))continue;
  const word=byName.get(name);
  if(!word?.d?.trim()||!isLearningTarget(word))continue;
  if(addContextChoices(word,'backlog',['mc_context','mc_usage'])&&++backlogSupplied>=8)break;
 }
 const challengeCandidates=allWords.filter(word=>{
  const st=learner.words?.[word.w],b=wordDifficulty(learner,word);
  return !assigned.has(word.w)&&!bundled.has(word.w)&&word.d?.trim()&&isLearningTarget(word)&&!st?.seen&&!st?.introducedAt&&b>=level+.5&&b<=level+1.5;
 });
 let challengeSupplied=0;
 for(const word of diverseVocabulary(challengeCandidates,learner,12,payload.baseWords,day+':challenge')){
  if(addContextChoices(word,'challenge',['mc_context','mc_usage'])&&++challengeSupplied>=6)break;
 }
 return choices;
}
export default function handler(req,res){return res.status(404).json({error:'Not found'})}
