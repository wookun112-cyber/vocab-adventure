import * as studyHistory from '../lib/study-history.js';
import {DELIVERY_POLICY,localPracticeQuestion} from '../lib/local-delivery.js';
import {sentenceUseQuestionValid} from '../lib/sentence-use-template.js';
import * as authoredPolicy from '../lib/authored-policy.js';
import {earlyCheckDue,recordEarlyCheck,adaptiveNewCount,dateAfter,MASTERY_REVIEW_WORDS,EARLY_CHECK_LIMIT,scheduleSentenceMastery} from '../lib/learning-model.js';
import {masteryWork} from '../lib/daily-practice.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// 1-day recall and 4-day choice sit between completion and the 14-day sentence.
const done=(day,stamp=1)=>({sentenceMastery:{stage:'scheduled',day,due:dateAfter(day,14),stamp}});
const st=done('2026-12-01');
assert.equal(earlyCheckDue(st,'2026-12-01'),null,'no check on the completion day');
assert.deepEqual(earlyCheckDue(st,'2026-12-02'),{kind:'d1',type:'subjective_recall'});
assert.deepEqual(earlyCheckDue(st,'2026-12-05'),{kind:'d4',type:'mc_context'});
assert.equal(earlyCheckDue(st,'2026-12-15'),null,'the 14-day sentence takes over');
recordEarlyCheck(st,'d1',false,'2026-12-02');
assert.equal(earlyCheckDue(st,'2026-12-03'),null,'one 1-day check per completion');
assert.equal(st.sentenceMastery.due,'2026-12-15','a missed check never moves the 14-day sentence');
recordEarlyCheck(st,'d1',true,'2026-12-03');assert.equal(st.earlyChecks.d1.passed,false,'the first result is kept');
assert.equal(earlyCheckDue({sentenceMastery:{stage:'month',day:'2026-12-01',due:'2027-01-01'}},'2026-12-02'),null,'monthly stage has no short checks');
assert.equal(earlyCheckDue({sentenceMastery:{stage:'learning',day:'2026-12-01'}},'2026-12-02'),null);
// Relearning that passes again starts a fresh set of short checks.
const relearn={...done('2026-12-01'),earlyChecks:{for:'2026-12-01|1',d1:{day:'2026-12-02',passed:true}}};
scheduleSentenceMastery(relearn,{type:'subjective_use',credit:1,contextSuccess:true,answeredAt:9},false,'2026-12-10');
assert.deepEqual(earlyCheckDue(relearn,'2026-12-11'),{kind:'d1',type:'subjective_recall'});

// New words per round follow recent short-check recall.
const learner=passed=>({words:Object.fromEntries(passed.map((p,i)=>['w'+i,{earlyChecks:{d1:{day:'2026-12-07',passed:p}}}]))});
assert.equal(adaptiveNewCount({words:{}},'2026-12-08'),3,'no evidence: three new words');
assert.equal(adaptiveNewCount(learner([true,true,true,true,false]),'2026-12-08'),4);
assert.equal(adaptiveNewCount(learner([true,true,false,true,false]),'2026-12-08'),3);
assert.equal(adaptiveNewCount(learner([false,false,true,false]),'2026-12-08'),2);
assert.equal(adaptiveNewCount(learner([false,false,false,false]),'2026-12-20'),3,'only the last week counts');

// A passed short check needs nothing more today; a miss becomes a new-context choice.
const active={baseWords:[],results:[
 {word:'근거',masteryKind:'early',type:'subjective_recall',credit:1,answeredAt:1},
 {word:'가설',masteryKind:'early',type:'mc_context',credit:0,answeredAt:2}],preparation:{plans:[]}};
assert.deepEqual(masteryWork(active).choice,['가설']);
assert.ok(MASTERY_REVIEW_WORDS<=4&&EARLY_CHECK_LIMIT===4);

// Browser round: short checks first, due sentences next, today's choices last,
// and today's sentences start by mastery rather than after 14 minutes.
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/gm,'').split("window.addEventListener('beforeinstallprompt'")[0];
const local=new Map();
const nodes=new Map();const node=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',innerHTML:'',value:'',style:{},classList:{toggle(){},add(){},remove(){},contains(){return false}}});return nodes.get(id)};
const ctx=vm.createContext({studyHistory,AbortSignal,AUTHORED_REVISION:authoredPolicy.AUTHORED_REVISION,authoredQuestionValid:authoredPolicy.authoredQuestionValid,sentenceUseQuestionValid,DELIVERY_POLICY,localPracticeQuestion,console,Date,Math,Map,Set,Promise,setTimeout,clearTimeout,alert(){},window:{scrollTo(){}},document:{getElementById:node,querySelectorAll:()=>[]},localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},createClient:()=>({rpc:async()=>({data:{saved:true},error:null}),from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:null})})}),upsert:async()=>({error:null})})})});
const run=code=>vm.runInContext(code,ctx);
run(fs.readFileSync(new URL('../lib/learning-model.js',import.meta.url),'utf8').replace(/export /g,''));
run(fs.readFileSync(new URL('../lib/daily-practice.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/gm,'').replace(/export /g,''));
run(source);run(`authUser={id:'schedule'};loadedAccount=authUser.id;warmDailyQuestions=()=>{};savePreparation=()=>{};checkpointSession=()=>false;`);
const day=run('today()');
const names=run(`WORDS.filter(w=>isLearningTarget(w)&&w.d&&w.d.trim()).slice(0,12).map(w=>w.w)`);
assert.ok(names.length>=8,'seed vocabulary available');
const [d1,d4,dueWord,...fresh]=names;
run(`state.selected='test';const c=child();c.difficulty=3;
 c.words[${JSON.stringify(d1)}]={...c.words[${JSON.stringify(d1)}],seen:3,introducedAt:'${dateAfter(day,-30)}',sentenceMastery:{stage:'scheduled',day:'${dateAfter(day,-1)}',due:'${dateAfter(day,13)}',stamp:1}};
 c.words[${JSON.stringify(d4)}]={...c.words[${JSON.stringify(d4)}],seen:3,introducedAt:'${dateAfter(day,-30)}',sentenceMastery:{stage:'scheduled',day:'${dateAfter(day,-5)}',due:'${dateAfter(day,9)}',stamp:2}};
 c.words[${JSON.stringify(dueWord)}]={...c.words[${JSON.stringify(dueWord)}],seen:3,introducedAt:'${dateAfter(day,-30)}',sentenceMastery:{stage:'scheduled',day:'${dateAfter(day,-14)}',due:'${day}',stamp:3}};`);
const base=fresh.slice(0,3);
run(`globalThis.p=createPreparation({mode:'daily',account:'schedule',profile:'test',key:'k',difficulty:3,masteryPolicy:'m',practicePool:[],
 baseWords:WORDS.filter(w=>${JSON.stringify(base)}.includes(w.w)),
 plans:${JSON.stringify(base)}.map((n,i)=>({id:String(i),w:WORDS.find(w=>w.w===n),type:'mc_usage',stage:'bridge',taskDemand:'standard',review:false,firstLearning:true,needsCard:false,answerSlot:i}))});
 p.plans.forEach((plan,i)=>p.ready.set(i,{w:plan.w,type:'mc_usage',q:'q',ctx:'',opts:[{t:'a'+i,ok:true},{t:'b',ok:false},{t:'c',ok:false},{t:'d',ok:false},{t:'e',ok:false}],signature:'s'+i}));
 prepareMasteryRound(p,child());`);
const order=JSON.parse(run(`JSON.stringify(p.plans.map(plan=>[plan.id,plan.masteryKind,plan.w.w,plan.earlyCheck||'']))`));
assert.deepEqual(order.map(x=>x[0]),order.map((_,i)=>String(i)),'plans are renumbered in order');
assert.deepEqual(order.map(x=>x[1]),['early','early','sentence','choice','choice','choice'],'short checks, due sentence, then today\'s choices');
assert.deepEqual(order.slice(0,2).map(x=>[x[2],x[3]]),[[d1,'d1'],[d4,'d4']]);
assert.equal(order[2][2],dueWord);
assert.ok(run('p.plans.every((plan,i)=>p.ready.has(i))'),'every plan has its question');
assert.equal(run('p.ready.get(0).type'),'subjective_recall','1-day check recalls the word from its meaning');
assert.ok(run('p.ready.get(1).opts.length>=4&&p.ready.get(1).opts.filter(o=>o.ok).length===1'),'4-day check is a choice');
assert.equal(run('p.baseCount'),6);

// Mastery decides the first sentence: three minutes in, a word that passed its
// choice two items ago gets its sentence.
run(`globalThis.active={masteryPolicy:'m',lessonId:'L',profile:'test',preparation:p,baseWords:p.baseWords,target:p.plans.length,
 results:[{word:${JSON.stringify(base[0])},masteryKind:'choice',type:'mc_usage',credit:1,contextSuccess:true,answeredAt:1},
  {word:${JSON.stringify(base[1])},masteryKind:'choice',type:'mc_usage',credit:1,contextSuccess:true,answeredAt:2},
  {word:${JSON.stringify(base[2])},masteryKind:'choice',type:'mc_usage',credit:1,contextSuccess:true,answeredAt:3}]};`);
// The due 14-day sentence (not yet answered) keeps priority, then today's word.
const written=[];
for(let i=0;i<2;i++){assert.equal(run('appendMasteryStep(active,3*60000)'),true);const [kind,word]=JSON.parse(run('JSON.stringify([p.plans.at(-1).masteryKind,p.plans.at(-1).w.w])'));assert.equal(kind,'sentence','sentences start three minutes in');written.push(word);run(`active.results.push({word:${JSON.stringify(word)},masteryKind:'sentence',type:'subjective_use',credit:1,contextSuccess:true,answeredAt:10+${i}})`)}
assert.deepEqual(written,[dueWord,base[0]],'the due review first, then the earliest-passed word');
assert.ok(!written.includes(base[2]),'a word answered just now waits for two other items');

// A slow sentence grade keeps the learner practising other learning-stage words
// with choices instead of parking them on the waiting screen.
const learning=run(`JSON.stringify(WORDS.filter(w=>isLearningTarget(w)&&inTargetBand(w,3)&&!p.plans.some(plan=>plan.w.w===w.w)).slice(0,4).map(w=>w.w))`);
run(`for(const n of ${learning})c.words[n]={...c.words[n],seen:1,introducedAt:'${dateAfter(day,-3)}'};
 active.gradingQueue=[{word:${JSON.stringify(base[1])},status:'pending'}];
 active.results=active.results.filter(r=>!(r.word===${JSON.stringify(base[1])}&&r.masteryKind==='sentence'));`);
// The first two spare items are challenge words above the current level.
for(let i=0;i<2;i++){assert.equal(run('appendMasteryStep(active,3*60000,true)'),true);assert.ok(run('p.plans.at(-1).challenge===true'),'challenge words first')}
const before=run('p.plans.length');
assert.equal(run('appendMasteryStep(active,3*60000,true)'),true,'practice continues while a sentence is graded');
const added=JSON.parse(run('JSON.stringify([p.plans.length,p.plans.at(-1).masteryKind,p.plans.at(-1).w.w,p.plans.at(-1).type])'));
assert.equal(added[0],before+1);
assert.equal(added[1],'choice','only choices are added while grading');
assert.ok(JSON.parse(learning).includes(added[2]),'the extra choice practises another learning-stage word');
assert.equal(run('appendMasteryStep(active,studyHistory.ROUND_MAX_MS,true)'),false,'nothing is added past the round limit');

console.log('Daily schedule verified: 1-day recall and 4-day choice without moving 14-day/monthly sentences, adaptive 2–4 new words, short checks → due sentences → choices, sentences by mastery not time.');
