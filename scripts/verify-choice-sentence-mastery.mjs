import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {AUTHORED_OWNER} from '../lib/authored-policy.js';
import {authoredCurriculum} from '../api/authored-bank.js';
import {prepare} from '../api/prepare-worker.js';
import {SENTENCE_MASTERY_POLICY,dateAfter,learningDay,scheduleSentenceMastery,sentenceMasteryDue,sentenceMasterySchedule,studyBudget,vocabularyMasteryStatus} from '../lib/learning-model.js';
import {masteryWork,masteryChoiceQuestion,masteryChoiceValid} from '../lib/daily-practice.js';
import {ROUND_POLICY,ROUND_MIN_MS,roundState} from '../lib/study-rounds.js';

const curriculum=authoredCurriculum(AUTHORED_OWNER);
const source=curriculum.filter(w=>w.band===3).slice(0,5);
const [first,second,due,future,confirmed]=source.map(w=>w.word);
const today=learningDay(),prior=dateAfter(today,-14),tomorrow=dateAfter(today,1);
const seen={seen:2,lastFeedbackDate:prior,lastExposureAt:prior,nextReviewAt:today};
const learner={name:'테스트',difficulty:3,levelTestCompleted:true,words:{
 [first]:{...seen},[second]:{...seen},
 [due]:{...seen,sentenceMastery:{stage:'scheduled',day:prior,due:today,stamp:1}},
 [future]:{...seen,nextReviewAt:tomorrow,sentenceMastery:{stage:'scheduled',day:prior,due:tomorrow,stamp:1}},
 [confirmed]:{...seen,nextReviewAt:null,sentenceMastery:{stage:'confirmed',day:prior,due:null,stamp:1,monthPassed:true}}
},textbookReview:Object.fromEntries(Array.from({length:12},(_,i)=>[i,{word:'비례',nextReviewAt:today}]))};
assert.equal(studyBudget(learner,today).due,3);
const packet=await prepare({account:AUTHORED_OWNER,profile:'test',learner,curriculum},'test',undefined,
 async (_name,args)=>{assert.equal(args.p_failed,false);return true},{guided:true,mastery:true});
assert.equal(packet.masteryPolicy,SENTENCE_MASTERY_POLICY);
assert.deepEqual(new Set(packet.baseWords.map(w=>w.w)),new Set([first,second,due]));
assert.equal(packet.ready.length,3);

const target=packet.baseWords.find(w=>w.w===first);
const fallbackPlan={id:'2',w:target,type:'mc_usage',stage:'bridge',masteryKind:'choice'};
const words=curriculum.slice(0,80).map(row=>({w:row.word,d:row.definition,band:row.band,cat:row.domain}));
const original=masteryChoiceQuestion(fallbackPlan,words);
const retry=masteryChoiceQuestion(fallbackPlan,words,[original]);
assert.ok(masteryChoiceValid(original,fallbackPlan)&&masteryChoiceValid(retry,fallbackPlan));
assert.notEqual(original.signature,retry.signature);
assert.equal(masteryChoiceValid({...original,opts:original.opts.map(o=>({...o,ok:true}))},fallbackPlan),false);

const round={masteryPolicy:SENTENCE_MASTERY_POLICY,guidedPolicy:packet.guidedPolicy,roundPolicy:ROUND_POLICY,mode:'daily',
 baseWords:packet.baseWords,plans:packet.plans.map(p=>p.w.w===due?{...p,masteryDeferred:true}:p),results:[]};
const attempt=(word,type,credit,answeredAt,extra={})=>({word,type,credit,contextSuccess:credit===1,answeredAt,masteryKind:type==='subjective_use'?'sentence':'choice',...extra});
round.results.push(attempt(first,'mc_usage',0,1),attempt(second,'mc_usage',1,2));
assert.deepEqual(masteryWork(round).choice,[first]);
assert.ok(masteryWork(round).writing.some(w=>w.word.w===due&&w.recheck));
round.results.push(attempt(first,'mc_usage',1,3),attempt(due,'subjective_use',0,4));
assert.deepEqual(masteryWork(round).choice,[due]);
assert.equal(roundState(round,ROUND_MIN_MS).shouldEnd,false);
round.results.push(attempt(due,'mc_usage',1,5));
assert.ok(masteryWork(round).writing.some(w=>w.word.w===due&&!w.recheck));
round.results.push(attempt(first,'subjective_use',1,6),attempt(second,'subjective_use',1,7),attempt(due,'subjective_use',1,8));
assert.equal(roundState(round,ROUND_MIN_MS-1).shouldEnd,false);
assert.equal(roundState(round,ROUND_MIN_MS).shouldEnd,true);

const st={};
scheduleSentenceMastery(st,attempt(first,'subjective_use',1,1),false,today);
assert.equal(st.sentenceMastery.stage,'scheduled');
assert.equal(st.nextReviewAt,dateAfter(today,14));
assert.equal(sentenceMasteryDue(st,dateAfter(today,13)),false);
assert.equal(sentenceMasteryDue(st,dateAfter(today,14)),true);
assert.equal(vocabularyMasteryStatus(first,{words:{[first]:st}}).status,'used');
scheduleSentenceMastery(st,attempt(first,'subjective_use',.5,2),true,dateAfter(today,14));
assert.equal(st.sentenceMastery.stage,'learning');
scheduleSentenceMastery(st,attempt(first,'mc_usage',1,3),false,dateAfter(today,14));
assert.equal(st.sentenceMastery.stage,'learning','objective success is preparation for writing, not completion');
scheduleSentenceMastery(st,attempt(first,'subjective_use',1,4),false,dateAfter(today,14));
assert.equal(st.nextReviewAt,dateAfter(today,28));
scheduleSentenceMastery(st,attempt(first,'subjective_use',1,5),true,dateAfter(today,28));
assert.equal(st.sentenceMastery.stage,'month');
assert.ok(st.nextReviewAt>dateAfter(today,28));
assert.equal(sentenceMasteryDue(st,dateAfter(st.nextReviewAt,-1)),false);
assert.equal(sentenceMasteryDue(st,st.nextReviewAt),true);
scheduleSentenceMastery(st,attempt(first,'subjective_use',1,6),true,st.nextReviewAt);
assert.equal(st.sentenceMastery.stage,'confirmed');
assert.equal(st.sentenceMastery.monthPassed,true);
assert.equal(st.nextReviewAt,null);
assert.equal(vocabularyMasteryStatus(first,{words:{[first]:st}}).status,'mastered');
scheduleSentenceMastery(st,attempt(first,'subjective_use',0,4),true,dateAfter(today,28));
assert.equal(st.sentenceMastery.stage,'confirmed','older grading cannot overwrite the pass');

const example={sentenceMastery:{stage:'scheduled',day:'2027-01-17',due:'2027-01-31',stamp:1}};
scheduleSentenceMastery(example,attempt(first,'subjective_use',1,2),true,'2027-01-31');
assert.equal(example.nextReviewAt,'2027-02-28','a missing monthly day uses the last day of the month');
const legacy={sentenceMastery:{stage:'confirmed',day:'2028-01-31',due:null,stamp:1}};
assert.equal(sentenceMasterySchedule(legacy).due,'2028-02-29');
assert.equal(sentenceMasteryDue(legacy,'2028-02-28'),false);
assert.equal(sentenceMasteryDue(legacy,'2028-02-29'),true);
scheduleSentenceMastery(legacy,attempt(first,'subjective_use',0,2),true,'2028-02-29');
assert.equal(legacy.sentenceMastery.stage,'learning');
scheduleSentenceMastery(legacy,attempt(first,'mc_usage',1,3),false,'2028-02-29');
assert.equal(legacy.sentenceMastery.stage,'learning');
scheduleSentenceMastery(legacy,attempt(first,'subjective_use',1,4),false,'2028-02-29');
assert.equal(legacy.nextReviewAt,'2028-03-14');

if(process.env.MASTERY_BROWSER_FIXTURE)writeFileSync(process.env.MASTERY_BROWSER_FIXTURE,JSON.stringify({packet,learner,first,second,due,future,confirmed,today}));
console.log('Choice-to-sentence mastery verified: objective retry, 14-day and calendar-month checks, month-end dates, legacy schedules and carryover guards.');
