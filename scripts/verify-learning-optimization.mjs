import * as studyHistory from '../lib/study-history.js';
import {DELIVERY_POLICY,localPracticeQuestion} from '../lib/local-delivery.js';
import {sentenceUseQuestionValid} from '../lib/sentence-use-template.js';
import * as authoredPolicy from '../lib/authored-policy.js';
import {bundleSpareChoices} from '../api/practice-pool.js';
import {authoredCurriculum} from '../api/authored-bank.js';
import {reviewBacklog,adaptiveNewCount,BACKLOG_LIGHT,BACKLOG_HEAVY,DAILY_EXPOSURE_CAP,sentenceScaffold,weeklyDelayedRecall,dateAfter,isLearningTarget,ESSENTIAL_VOCABULARY,vocabularyBand} from '../lib/learning-model.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const day='2026-12-10';
const targets=Object.keys(ESSENTIAL_VOCABULARY).filter(w=>isLearningTarget(w));
assert.ok(targets.length>80,'seed vocabulary available');

// 1. Overdue reviews: the longest-unseen first; sentence-cycle words, words not
// yet due and words never studied stay out.
const words={};
words[targets[0]]={seen:2,nextReviewAt:'2026-12-09',lastReviewAt:'2026-11-20'};
words[targets[1]]={seen:2,nextReviewAt:'2026-12-01',lastReviewAt:'2026-10-01'};
words[targets[2]]={seen:2,nextReviewAt:'2026-12-20',lastReviewAt:'2026-10-01'};
words[targets[3]]={seen:2,nextReviewAt:'2026-12-01',lastReviewAt:'2026-09-01',sentenceMastery:{stage:'scheduled',day:'2026-12-01',due:'2026-12-15'}};
words[targets[4]]={seen:0,nextReviewAt:'2026-12-01'};
assert.deepEqual(reviewBacklog({words},day),[targets[1],targets[0]]);
assert.deepEqual(reviewBacklog({words},day,1),[targets[1]]);

// New words wait while the backlog is large; the short-check rule still applies below it.
const overdue=n=>Object.fromEntries(targets.slice(10,10+n).map((w,i)=>[w,{seen:1,nextReviewAt:'2026-12-01',lastReviewAt:dateAfter('2026-11-01',i%20)}]));
assert.equal(adaptiveNewCount({words:overdue(BACKLOG_LIGHT-1)},day),3,'small backlog: unchanged');
assert.equal(adaptiveNewCount({words:overdue(BACKLOG_LIGHT)},day),2,'backlog 30+: at most two new words');
assert.equal(adaptiveNewCount({words:overdue(BACKLOG_HEAVY)},day),1,'backlog 60+: one new word');
const strong={words:{...overdue(BACKLOG_LIGHT),...Object.fromEntries(['a','b','c','d'].map(k=>['check-'+k,{earlyChecks:{d1:{day:'2026-12-09',passed:true}}}]))}};
assert.equal(adaptiveNewCount(strong,day),2,'good recall cannot override a large backlog');

// 4. Sentence scaffold: frame + guiding question when sentences rarely succeed,
// fading per word and absent with little evidence or good success.
const evidence=(ok,n,word=targets[50])=>Array.from({length:n},(_,i)=>({kind:'use',word:i===n-1?word:targets[40+i%8],success:i<ok,date:day}));
assert.equal(sentenceScaffold({learningEvidence:evidence(0,9)},{w:targets[50]}),null,'too little evidence');
const low=sentenceScaffold({learningEvidence:evidence(2,20)},{w:'근거'});
assert.equal(low.level,2);assert.match(low.text,/문장 틀/);assert.match(low.text,/도움 질문/);
assert.doesNotMatch(low.text,/예를 들어|예문/,'no model sentence');
assert.match(sentenceScaffold({learningEvidence:evidence(2,20)},{w:'설명하다'}).text,/끝을 바꿔/);
assert.equal(sentenceScaffold({learningEvidence:evidence(8,20)},{w:'근거'}).level,1,'35–49%: guiding question only');
assert.equal(sentenceScaffold({learningEvidence:evidence(12,20)},{w:'근거'}),null,'50%+: free sentence');
const ownSuccess=[...evidence(2,19),{kind:'use',word:targets[50],success:true,date:day}];
assert.equal(sentenceScaffold({learningEvidence:ownSuccess},{w:targets[50]}).level,1,'a word written well last time gets less support');

// 5. Weekly 7-day+ recall trend.
const recall=(date,lag,success)=>({kind:'recall',word:targets[60],date,lagDays:lag,success,firstAttempt:true,unpromptedRecall:true});
const weeks=weeklyDelayedRecall({learningEvidence:[recall('2026-12-10',8,true),recall('2026-12-04',9,false),recall('2026-12-09',3,true),recall('2026-12-02',30,true),recall('2026-12-03',10,false)]},day,3);
assert.deepEqual(weeks.map(w=>[w.from,w.to,w.attempts,w.percent]),[['2026-11-20','2026-11-26',0,null],['2026-11-27','2026-12-03',2,50],['2026-12-04','2026-12-10',2,50]]);

// 2–3. Browser round: spare time goes to overdue reviews, recall when it is
// likely to succeed and a choice otherwise; fill never repeats a word past the cap.
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/gm,'').split("window.addEventListener('beforeinstallprompt'")[0];
const local=new Map(),nodes=new Map();
const node=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',innerHTML:'',value:'',style:{},classList:{toggle(){},add(){},remove(){},contains(){return false}}});return nodes.get(id)};
const ctx=vm.createContext({studyHistory,AbortSignal,AUTHORED_REVISION:authoredPolicy.AUTHORED_REVISION,authoredQuestionValid:authoredPolicy.authoredQuestionValid,sentenceUseQuestionValid,DELIVERY_POLICY,localPracticeQuestion,console,Date,Math,Map,Set,Promise,setTimeout,clearTimeout,alert(){},window:{scrollTo(){}},document:{getElementById:node,querySelectorAll:()=>[]},localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},createClient:()=>({rpc:async()=>({data:{saved:true},error:null}),from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:null})})}),upsert:async()=>({error:null})})})});
const run=code=>vm.runInContext(code,ctx);
run(fs.readFileSync(new URL('../lib/learning-model.js',import.meta.url),'utf8').replace(/export /g,''));
run(fs.readFileSync(new URL('../lib/daily-practice.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/gm,'').replace(/export /g,''));
run(source);run(`authUser={id:'opt'};loadedAccount=authUser.id;warmDailyQuestions=()=>{};savePreparation=()=>{};checkpointSession=()=>false;`);
const today=run('today()');
const pool=JSON.parse(run(`JSON.stringify(WORDS.filter(w=>isLearningTarget(w)&&w.d&&w.d.trim()&&vocabularyBand(w)===3).slice(0,12).map(w=>w.w))`));
const [b0,b1,b2,old1,old2,old3]=pool;
const setup=level=>run(`state.selected='test';globalThis.c=child();c.difficulty=${level};c.learningEvidence=[];
 for(const n of ${JSON.stringify(pool)})delete c.words[n];
 c.words[${JSON.stringify(old1)}]={...wordState(${JSON.stringify(old1)}),seen:2,nextReviewAt:'${dateAfter(today,-3)}',lastReviewAt:'${dateAfter(today,-40)}'};
 c.words[${JSON.stringify(old2)}]={...wordState(${JSON.stringify(old2)}),seen:2,nextReviewAt:'${dateAfter(today,-3)}',lastReviewAt:'${dateAfter(today,-20)}'};
 c.words[${JSON.stringify(old3)}]={...wordState(${JSON.stringify(old3)}),seen:2,nextReviewAt:'${dateAfter(today,5)}',lastReviewAt:'${dateAfter(today,-60)}'};
 globalThis.p=createPreparation({mode:'daily',account:'opt',profile:'test',key:'k',difficulty:${level},masteryPolicy:'m',practicePool:[],
  baseWords:WORDS.filter(w=>${JSON.stringify([b0,b1,b2])}.includes(w.w)),
  plans:${JSON.stringify([b0,b1,b2])}.map((n,i)=>({id:String(i),w:WORDS.find(w=>w.w===n),type:'mc_usage',stage:'bridge',taskDemand:'standard',review:false,firstLearning:true,needsCard:false,answerSlot:i}))});
 p.plans.forEach((plan,i)=>p.ready.set(i,{w:plan.w,type:'mc_usage',q:'q',ctx:'',opts:[{t:'a'+i,ok:true},{t:'b',ok:false},{t:'c',ok:false},{t:'d',ok:false},{t:'e',ok:false}],signature:'s'+i}));
 prepareMasteryRound(p,c);
 globalThis.active={masteryPolicy:'m',lessonId:'L',profile:'test',preparation:p,baseWords:p.baseWords,target:p.plans.length,
  results:${JSON.stringify([b0,b1,b2])}.flatMap((n,i)=>[{word:n,masteryKind:'choice',type:'mc_usage',credit:1,contextSuccess:true,answeredAt:i+1},{word:n,masteryKind:'sentence',type:'subjective_use',credit:1,contextSuccess:true,answeredAt:i+10}])};`);
// Two challenge words come first: unseen, 0.5–1.2 above the estimate, as choices.
const challengePair=level=>{for(let i=0;i<2;i++){
 assert.equal(run('appendMasteryStep(active,4*60000)'),true,'spare time is filled');
 const [flag,b,seen,opts]=JSON.parse(run('JSON.stringify([!!p.plans.at(-1).challenge,wordDifficulty(c,p.plans.at(-1).w),!!c.words[p.plans.at(-1).w.w]?.seen,p.ready.get(p.plans.length-1).opts.length])'));
 assert.ok(flag&&!seen&&opts>=4,'challenge word is an unseen-word choice');assert.ok(b>=level+.5-1e-9&&b<=level+1.5+1e-9,'challenge band '+b+' at level '+level);
}};
setup(3.5);challengePair(3.5);
assert.equal(run('appendMasteryStep(active,5*60000)'),true,'spare time is filled');
let last=JSON.parse(run('JSON.stringify([p.plans.at(-1).w.w,!!p.plans.at(-1).backlogReview,p.ready.get(p.plans.length-1).type])'));
assert.deepEqual(last,[old1,true,'subjective_recall'],'the longest-unseen overdue word, recalled directly when likely to succeed');
assert.equal(run('appendMasteryStep(active,6*60000)'),true);
assert.ok(run('p.plans.at(-1).challenge===true'),'every fourth spare item is another challenge word');
assert.equal(run('appendMasteryStep(active,6*60000)'),true);
assert.equal(run('p.plans.at(-1).w.w'),old2,'then the next overdue word');
setup(2);challengePair(2);
assert.equal(run('appendMasteryStep(active,5*60000)'),true);
last=JSON.parse(run('JSON.stringify([p.plans.at(-1).w.w,p.ready.get(p.plans.length-1).opts.length>=4])'));
assert.deepEqual(last,[old1,true],'a harder overdue word comes as a choice question');
run(`c.words[${JSON.stringify(old1)}].nextReviewAt='${dateAfter(today,9)}';c.words[${JSON.stringify(old2)}].nextReviewAt='${dateAfter(today,9)}';
 for(const w of WORDS)if(c.words[w.w]&&!${JSON.stringify([b0,b1,b2])}.includes(w.w)){c.words[w.w].seen=0;delete c.words[w.w].introducedAt}`);
let added=0;
while(added<20&&run('appendMasteryStep(active,7*60000)')){added++;run(`active.results.push({word:p.plans.at(-1).w.w,masteryKind:'choice',type:'mc_usage',credit:1,contextSuccess:true,answeredAt:100+${added}})`)}
const counts=JSON.parse(run(`JSON.stringify(${JSON.stringify([b0,b1,b2])}.map(n=>p.plans.filter(plan=>plan.w.w===n).length))`));
assert.ok(counts.every(n=>n<=DAILY_EXPOSURE_CAP),'no word is shown more than three times while filling: '+counts);
assert.ok(added<20,'filling stops when nothing useful is left');
assert.ok(run('p.plans.filter(plan=>plan.challenge).length')<=6,'at most six challenge words a round');

// 6. Server spareChoices bundles reviewed context choices for both
// overdue backlog words (even outside target band) and unseen challenge words.
const curriculum=authoredCurriculum(authoredPolicy.AUTHORED_OWNER);
const backlogWord=curriculum.find(r=>isLearningTarget(r.word,r.domain,r.band)&&vocabularyBand({w:r.word,band:r.band})===2);
assert.ok(backlogWord,'band-2 authored word exists for backlog test');
const supLearner={difficulty:4.0,words:{[backlogWord.word]:{seen:2,nextReviewAt:'2026-12-01',lastReviewAt:'2026-11-01'}}};
const spareChoices=bundleSpareChoices({baseWords:[],ready:[],practicePool:[],supplementalChoices:[],plannedFor:day},supLearner,authoredPolicy.AUTHORED_OWNER,curriculum);
assert.ok(spareChoices.some(q=>q.w.w===backlogWord.word&&q.ctx?.trim()),'backlog word gets a reviewed context choice');
assert.ok(spareChoices.some(q=>!supLearner.words[q.w.w]?.seen&&q.w.band>=4.5&&q.w.band<=5.5&&q.ctx?.trim()),'unseen challenge word gets a reviewed context choice');
// Decimal levels .6/.7/.8 must still find integer-band challenge words.
setup(2.6);challengePair(2.6);

// 7. Report aligns with Elo ability rules and adaptive new-word cap, and
// ability changes also trigger study topup prefetching.
assert.ok(source.includes('if(levelCheck?.change||abilityStep&&abilityStep.from!==abilityStep.to)prefetchStudyTopups(session);'),'ability change triggers prefetchStudyTopups');
run(`state.selected='test';reportProfile='test';const r=child();studyHistory.ensureAbility(r,today());renderReport();`);
const reportHtml=nodes.get('reportBody').innerHTML;
assert.match(reportHtml,/새 어휘 회차당 \d+개 · 밀린 복습 \d+개/,'report shows adaptive new-word count and backlog');
assert.match(reportHtml,/하루 최대 \+0\.4 \/ −0\.6/,'report explains Elo ability adjustment when ability is active');
assert.doesNotMatch(reportHtml,/서로 다른 어휘 3개를 평가할 때마다/,'report omits legacy realtime rule text when ability is active');

console.log('Learning optimization verified: overdue reviews first (oldest first) and fewer new words under a backlog, spare time on reviews with recall/choice by predicted success, 3-exposure cap, two+ challenge words above the estimate, reviewed context choices for backlog/challenge words, aligned report, sentence scaffold that fades, weekly 7-day+ recall trend.');
