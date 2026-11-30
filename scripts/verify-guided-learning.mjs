import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {AUTHORED_OWNER} from '../lib/authored-policy.js';
import {authoredCurriculum} from '../api/authored-bank.js';
import {prepare} from '../api/prepare-worker.js';
import {GUIDED_LEARNING_POLICY,guidedStudyBudget,recordLearningEvidence,researchSchedule,dateAfter,learningDay,summarizeEvidence} from '../lib/learning-model.js';
import {localPracticeQuestion} from '../lib/local-delivery.js';
import {acceptsSavedRoundCompletion,ROUND_MIN_MS,ROUND_MAX_MS,ROUND_POLICY,roundState} from '../lib/study-rounds.js';
import {chooseGuidedReading,prepareGuidedReading} from '../lib/reading-exposure.js';
import {textbookReviewDue,textbookReviewResult} from '../lib/textbook-practice.js';

const day=learningDay(),yesterday=dateAfter(day,-1);
const curriculum=authoredCurriculum(AUTHORED_OWNER);
const datedWord={seen:1,lastFeedbackDate:yesterday,lastExposureAt:yesterday,nextReviewAt:day};
const cases=[];
for(const level of [2,3.5,5,7.4,9]){
 const atLevel=curriculum.filter(row=>row.band===Math.floor(level)).slice(0,4);
 const words=Object.fromEntries(atLevel.map(row=>[row.word,{...datedWord}]));
 const learner={difficulty:level,words,levelTestCompleted:true};
 let saved=null;
 const packet=await prepare({id:'lesson',account:AUTHORED_OWNER,profile:'test',learner,curriculum},'test',undefined,
  async (_name,args)=>{assert.equal(args.p_failed,false);saved=args.p_payload;return true},{guided:true});
 assert.equal(packet.guidedPolicy,GUIDED_LEARNING_POLICY);
 assert.equal(packet.sentenceCyclePolicy,null);
 assert.equal(saved.plans.length,saved.ready.length,'approved bank fully supplies '+level);
 assert.ok(packet.newWords.length>0);
 assert.ok(!packet.studyTopups);
 const reviews=packet.plans.filter(p=>p.review);
 assert.ok(reviews.length>0);
 assert.deepEqual(packet.plans.slice(0,packet.introAt),reviews);
 for(const [i,q] of packet.ready){
  const p=packet.plans[i];
  if(p.review){
   assert.equal(q.showTarget,false);
   assert.equal(q.type,'subjective_recall');
   assert.equal(q.opts.length,0);
   assert.ok(!q.q.includes('‘'+q.w.w+'’'));
  }else{
   assert.equal(q.type,'mc_usage');
   assert.ok(q.learningCard?.definition&&q.learningCard?.example);
   assert.ok(localPracticeQuestion({...p,needsCard:false,firstLearning:false,type:'subjective_use',taskDemand:'standard'},learner).showTarget);
  }
 }
 assert.ok(packet.guidedReading,'a fresh reviewed passage should be available for level '+level);
 assert.ok(packet.guidedReading.tasks.some(q=>packet.baseWords.some(w=>w.w===q.word)));
 cases.push({level,learner,packet});
}
const dryCases=cases.map(({level,learner,packet})=>({level,learner,packet}));
if(process.env.GUIDED_SQL_FIXTURES)writeFileSync(process.env.GUIDED_SQL_FIXTURES,JSON.stringify(dryCases));

const guided=(baseWords,newWords,types)=>({guidedPolicy:GUIDED_LEARNING_POLICY,roundPolicy:ROUND_POLICY,mode:'daily',baseWords,newWords,results:types});
const review={w:'근거',band:3},fresh={w:'주장',band:3};
const rec=(word,type,credit)=>({word,type,credit,contextSuccess:true});
const reviewFinished=rec(review.w,'subjective_recall',0);
const choiceFinished=rec(fresh.w,'mc_usage',1);
const useFinished=rec(fresh.w,'subjective_use',1);
assert.equal(roundState(guided([review,fresh],[fresh.w],[reviewFinished,choiceFinished]),1000).shouldEnd,false);
const finished=guided([review,fresh],[fresh.w],[reviewFinished,choiceFinished,useFinished]);
assert.equal(roundState(finished,ROUND_MIN_MS-1).shouldEnd,false);
assert.equal(roundState(finished,ROUND_MIN_MS).shouldEnd,true);
assert.equal(roundState({...finished,readingPractice:{completed:false}},ROUND_MIN_MS).shouldEnd,false);
assert.equal(roundState({...finished,readingPractice:{completed:true}},ROUND_MIN_MS).shouldEnd,true);
const practiceOnly=guided([review],[],[{...reviewFinished,credit:1,minimumPractice:true}]);
assert.equal(roundState(practiceOnly,ROUND_MIN_MS).shouldEnd,false,'supplemental practice cannot replace a planned recall');
assert.equal(roundState({...finished,gradingQueue:[{id:'waiting',status:'needs_review'}]},ROUND_MAX_MS).shouldEnd,false);
const old={activeLesson:{id:'test-round',guidedPolicy:GUIDED_LEARNING_POLICY}};
const closure=(activeMs,ungradedSubmissions=[])=>({ungradedSubmissions,studyHistory:{entries:{'test-round':{
 status:'completed',roundEndReason:'completed',days:{[day]:{activeMs}}
}}}});
assert.equal(acceptsSavedRoundCompletion(old,closure(67947)),false);
assert.equal(acceptsSavedRoundCompletion(old,closure(ROUND_MAX_MS,[{lessonId:'test-round'}])),false);
assert.equal(acceptsSavedRoundCompletion(old,closure(ROUND_MIN_MS)),true);

const highBacklog={difficulty:3,words:{},textbookReview:Object.fromEntries(Array.from({length:12},(_,i)=>['book-'+i,{word:'비례',nextReviewAt:day}]))};
assert.equal(guidedStudyBudget(highBacklog,day).newCount,0);
assert.equal(guidedStudyBudget({difficulty:3,words:{},learningEvidence:Array.from({length:4},()=>({date:yesterday,unpromptedRecall:true,success:false}))},day).newCount,1);
const worked=Object.fromEntries(curriculum.filter(row=>row.band===3).slice(0,5).map(row=>[row.word,{introducedAt:day,nextReviewAt:dateAfter(day,1)}]));
const waiting=await prepare({account:AUTHORED_OWNER,profile:'test',learner:{difficulty:3,words:worked}},'test',undefined,
 async (_name,args)=>{assert.equal(args.p_failed,false);return true},{guided:true});
assert.equal(waiting.budget.newCount,0);
assert.equal(waiting.budget.waitingForReviews,true);
assert.equal(waiting.plans.length,0);
const current={...datedWord,recallStage:2};
const learner={difficulty:3,words:{[review.w]:current}};
const answer={credit:1,targetRecall:true,contextSuccess:true};
const recorded=recordLearningEvidence(learner,current,{type:'subjective_recall',w:review,showTarget:false},answer,day);
researchSchedule(current,recorded,answer,day);
assert.equal(current.nextReviewAt,dateAfter(day,7));
assert.equal(summarizeEvidence(learner).recall.success,1);
assert.equal(chooseGuidedReading([{w:'없는 테스트 어휘'}]),null);
const passage=chooseGuidedReading([{w:'굴절'}]);
assert.equal(passage.id,'guided-refraction');
assert.notEqual(chooseGuidedReading([{w:'굴절'}],{[passage.id]:true})?.id,passage.id);
assert.ok(prepareGuidedReading(passage).firstExposure);

const row={id:'a',word:'비례'},initial=textbookReviewResult(row,null,day);
assert.equal(textbookReviewDue({a:initial},day).length,0);
const tomorrow=dateAfter(day,1);
assert.equal(textbookReviewDue({a:initial},tomorrow)[0][0],'a');
const correct=textbookReviewResult(row,initial,tomorrow,{scheduled:true,correct:true});
assert.equal(correct.nextReviewAt,dateAfter(tomorrow,3));
assert.equal(correct.recallSuccess,1);
assert.equal(textbookReviewResult(row,correct,tomorrow,{scheduled:true,correct:true}),correct);
const failure=textbookReviewResult(row,correct,correct.nextReviewAt,{scheduled:true,correct:false});
assert.equal(failure.stage,0);
assert.equal(failure.nextReviewAt,dateAfter(correct.nextReviewAt,1));
assert.equal(failure.recallSuccess,1);
assert.equal(failure.recallAttempts,2);
assert.deepEqual(textbookReviewDue({a:correct,b:initial},tomorrow).map(([id])=>id),['b']);
console.log('Guided learning verified: five real bank packets, hidden delayed recall, new words before writing, unseen linked passages, daily budgets, the 20-minute minimum, and separate textbook schedules.');
