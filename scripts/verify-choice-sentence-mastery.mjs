import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {AUTHORED_OWNER} from '../lib/authored-policy.js';
import {authoredCurriculum} from '../api/authored-bank.js';
import {prepare} from '../api/prepare-worker.js';
import {SENTENCE_MASTERY_POLICY,dateAfter,diverseVocabulary,learningDay,scheduleSentenceMastery,sentenceMasteryDue,sentenceMasterySchedule,studyBudget,vocabularyMasteryStatus} from '../lib/learning-model.js';
import {masteryWork,masteryChoiceQuestion,masteryChoiceValid,spacedMasteryRetries} from '../lib/daily-practice.js';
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
const domainExamples=new Map();
for(const row of curriculum.filter(w=>w.band===3&&!source.some(v=>v.word===w.word))){
 if(!domainExamples.has(row.domain))domainExamples.set(row.domain,row);
}
const supplemental=[...domainExamples.values()].slice(0,6);
for(const row of supplemental)learner.words[row.word]={...seen,nextReviewAt:dateAfter(today,90)};
const catalog=Object.fromEntries(supplemental.map(row=>[row.word,{w:row.word,d:row.definition,band:row.band,cat:row.domain,source:'fixed'}]));
assert.equal(studyBudget(learner,today).due,3);
const packet=await prepare({account:AUTHORED_OWNER,profile:'test',learner,curriculum},'test',undefined,
 async (_name,args)=>{assert.equal(args.p_failed,false);return true},{guided:true,mastery:true});
assert.equal(packet.masteryPolicy,SENTENCE_MASTERY_POLICY);
const baseNames=new Set(packet.baseWords.map(w=>w.w));
for(const expected of [first,second,due])assert.ok(baseNames.has(expected),'due review included: '+expected);
for(const excluded of [future,confirmed])assert.ok(!baseNames.has(excluded),'future/confirmed excluded: '+excluded);
assert.equal(packet.newWords.length,3,'adaptive mastery new-word count applies even when guided=true');
assert.equal(packet.ready.length,packet.plans.length);
assert.ok(new Set(packet.supplementalChoices.map(q=>q.w.cat)).size>=3);
assert.ok(packet.supplementalChoices.every(q=>q.ctx&&q.opts.length>0&&catalog[q.w.w]));

const target=packet.baseWords.find(w=>w.w===first);
const fallbackPlan={id:'2',w:target,type:'mc_usage',stage:'bridge',masteryKind:'choice'};
const words=curriculum.slice(0,80).map(row=>({w:row.word,d:row.definition,band:row.band,cat:row.domain}));
const original=masteryChoiceQuestion(fallbackPlan,words);
const retry=masteryChoiceQuestion(fallbackPlan,words,[original]);
assert.ok(masteryChoiceValid(original,fallbackPlan)&&masteryChoiceValid(retry,fallbackPlan));
assert.notEqual(original.signature,retry.signature);
assert.ok(!original.q.includes('첫 글자')&&!retry.q.includes('첫 글자'));
const fromHistory=masteryChoiceQuestion(fallbackPlan,words,[],[original.signature+'|'+original.opts.map(o=>o.t).join('§')]);
assert.notEqual(fromHistory.signature,original.signature);
assert.equal(masteryChoiceValid({...original,opts:original.opts.map(o=>({...o,ok:true}))},fallbackPlan),false);
const districts=diverseVocabulary(Object.values(catalog),learner,4,[],'fixture');
assert.equal(new Set(districts.map(w=>w.cat)).size,4,'fillers cover several domains across one round');
const sameTopic=[{w:'관찰',cat:'과학'},{w:'실험',cat:'과학'}];
assert.equal(diverseVocabulary(sameTopic,{words:{관찰:{lastChoiceAt:2},실험:{lastChoiceAt:1}}},1)[0].w,'실험');
assert.equal(diverseVocabulary(sameTopic,{words:{관찰:{lastChoiceAt:2}}},1,[sameTopic[0]])[0].w,'실험');

const round={masteryPolicy:SENTENCE_MASTERY_POLICY,guidedPolicy:packet.guidedPolicy,roundPolicy:ROUND_POLICY,mode:'daily',
 baseWords:packet.baseWords.filter(w=>[first,second,due].includes(w.w)),plans:packet.plans.filter(p=>[first,second,due].includes(p.w.w)).map(p=>p.w.w===due?{...p,masteryDeferred:true}:p),results:[]};
const attempt=(word,type,credit,answeredAt,extra={})=>({word,type,credit,contextSuccess:credit===1,answeredAt,masteryKind:type==='subjective_use'?'sentence':'choice',...extra});
round.results.push(attempt(first,'mc_usage',0,1),attempt(second,'mc_usage',1,2));
assert.deepEqual(masteryWork(round).choice,[first]);
assert.deepEqual(spacedMasteryRetries(round,[first]),{ready:[],waiting:[first]});
assert.deepEqual(spacedMasteryRetries({...round,results:[...round.results,attempt(second,'mc_usage',1,3)]},[first]),{ready:[],waiting:[first]});
assert.deepEqual(spacedMasteryRetries({...round,results:[...round.results,attempt('근거','mc_usage',1,3)]},[first]),{ready:[first],waiting:[]});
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

if(process.env.MASTERY_BROWSER_FIXTURE)writeFileSync(process.env.MASTERY_BROWSER_FIXTURE,JSON.stringify({packet,learner,catalog,first,second,due,future,confirmed,today}));
console.log('Choice-to-sentence mastery verified: varied topics, spaced objective retries, no initial-letter clues, 14-day and monthly checks.');
