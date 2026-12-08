import * as studyHistory from '../lib/study-history.js';
import {DELIVERY_POLICY,localPracticeQuestion} from '../lib/local-delivery.js';
import {sentenceUseQuestionValid} from '../lib/sentence-use-template.js';
import * as authoredPolicy from '../lib/authored-policy.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/gm,'').split("window.addEventListener('beforeinstallprompt'")[0];
const clone=x=>JSON.parse(JSON.stringify(x));
const local=new Map(),cloud=new Map();
function fixture(account='family'){
 const nodes=new Map();const node=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',innerHTML:'',value:'',style:{},classList:{toggle(){},add(){},remove(){}}});return nodes.get(id)};
 const ctx=vm.createContext({studyHistory,AbortSignal,AUTHORED_REVISION:authoredPolicy.AUTHORED_REVISION,authoredQuestionValid:authoredPolicy.authoredQuestionValid,sentenceUseQuestionValid,DELIVERY_POLICY,localPracticeQuestion,console,Date,Math,Map,Set,Promise,setTimeout,clearTimeout,alert(){},window:{scrollTo(){}},document:{getElementById:node,querySelectorAll:()=>[]},localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v)},createClient:()=>({rpc:async(name,args)=>{
   assert.equal(name,'save_learning_patch');const state=clone(cloud.get(account));
   for(const op of args.p_operations){let target=state;for(const key of op.path.slice(0,-1))target=target[key];const key=op.path.at(-1);
    if(op.remove)delete target[key];else target[key]=clone(op.value);
   }cloud.set(account,state);return {data:{saved:true},error:null};
  },from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:cloud.has(account)?{state:clone(cloud.get(account))}:null,error:null})})}),upsert:async row=>{cloud.set(row.user_id,clone(row.state));return {error:null}}})})});
 const run=code=>vm.runInContext(code,ctx);run(fs.readFileSync(new URL('../lib/learning-model.js',import.meta.url),'utf8').replace(/export /g,''));run(fs.readFileSync(new URL('../lib/daily-practice.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/gm,'').replace(/export /g,''));run(source);run(`authUser={id:${JSON.stringify(account)}};loadedAccount=authUser.id;warmDailyQuestions=()=>{};`);return {run,node};
}
const f=fixture();
f.run("child().words['근거'].seen=9;child().words['근거'].independentCorrect=4;child().activeLesson={id:'paused',nextIndex:9};");
const learning=f.run('JSON.stringify(child().words)');
assert.equal(f.run('exploration(child()).xp'),57,'historical effort earns XP once');
assert.equal(f.run('exploration(child()).xp'),57);
assert.equal(f.run('JSON.stringify(child().words)'),learning,'migration preserves every learning counter');
f.run("selectCharacter('wolf')");await f.run('cloudSave()');
assert.equal(cloud.get('family').users.ayoung.characterId,'wolf');
assert.equal(cloud.get('family').users.ayoung.activeLesson.nextIndex,9);
const reopened=fixture();await reopened.run('cloudLoad()');
assert.equal(reopened.run('child().characterId'),'wolf');assert.equal(reopened.run('exploration(child()).xp'),57);
reopened.run("state.selected='inseong';selectCharacter('slime')");await reopened.run('cloudSave()');
assert.equal(cloud.get('family').users.inseong.characterId,'slime');assert.equal(cloud.get('family').users.ayoung.characterId,'wolf');
reopened.run("selectCharacter('<invalid>')");assert.equal(reopened.run('child().characterId'),'slime');
const other=fixture('another-account');await other.run('cloudLoad()');assert.equal(other.run('child().characterId'),'puppy');assert.equal(other.run('exploration(child()).xp'),0);
// Only one reward for a resumed answer or the same passage, even in a new lesson.
f.run("session={lessonId:'lesson-one',account:'family',profile:'ayoung',mode:'daily',results:[]};globalThis.q={w:{w:'근거'},type:'mc_context',signature:'first'}");
assert.equal(f.run('rewardAnswer(q,true)'),8);assert.equal(f.run('rewardAnswer(q,true)'),0);
f.run("session.lessonId='lesson-two'");assert.equal(f.run('rewardAnswer(q,true)'),0);
f.run("session.results.push({});q.signature='second'");assert.equal(f.run('rewardAnswer(q,false)'),5);
f.run("session.account='another-account';q.signature='third'");assert.equal(f.run('rewardAnswer(q,true)'),0);
f.run("session.account='family';session.profile='inseong'");assert.equal(f.run('rewardAnswer(q,true)'),0);
f.run("session.profile='ayoung';for(let i=2;i<35;i++){session.results=Array(i).fill({credit:1});q.signature='question-'+i;rewardAnswer(q,true)}");
assert.equal(f.run('exploration(child()).days[today()].keys.length'),30,'daily rewards stop at thirty questions');
assert.equal(f.run('rewardCompletion()'),40);assert.equal(f.run('rewardCompletion()'),0,'repeat completions do not duplicate a bonus');
const before=f.run('exploration(child()).xp');f.run("session.mode='level';delete exploration(child()).days[today()];");assert.equal(f.run('rewardCompletion()'),0);assert.equal(f.run('exploration(child()).xp'),before);
f.run('storeLearnerCheckpoint(state.selected);localSave()');await f.run('cloudSave()');
const earned=fixture();await earned.run('cloudLoad()');assert.equal(earned.run('exploration(state.users.ayoung).xp'),before,'reward totals survive cloud and local checkpoint recovery');
const rivals=f.run('JSON.stringify(explorationRanking().filter(x=>x.virtual))');
assert.equal(f.run('explorationRanking().length'),100);assert.equal(f.run('new Set(VIRTUAL_NAMES).size'),98);
assert.equal(f.run('new Set(CHARACTERS.map(x=>x.id)).size'),20);
const initialRank=f.run('explorationRanking().find(x=>x.isMe).rank');
const myRank=()=>f.run('explorationRanking().find(x=>x.isMe).rank'),myScore=()=>f.run('explorationRanking().find(x=>x.isMe).score');
f.run('exploration(child()).xp=500000;child().sessions=Array(60).fill({score:100});renderExploration()');
assert.equal(myRank(),initialRank,'XP and completed sessions cannot affect rank');
// Rank follows what was learned, never the difficulty of the questions.
for(const level of [9,2,5.5]){f.run(`child().difficulty=${level};child().leagueLevel=${level};renderExploration()`);assert.equal(myRank(),initialRank,'question difficulty does not move rank')}
const score0=myScore();
f.run("for(let i=0;i<100;i++)child().words['점수어'+i]={seen:1,sentenceMastery:{stage:'scheduled'}};renderExploration()");
assert.equal(myScore(),score0+100*4,'a word met is 1 point and a passed sentence 3 more');
const higherRank=myRank();assert.ok(higherRank<initialRank,'learning words improves rank');
f.run("child().words['점수어0'].sentenceMastery={stage:'month'};child().words['점수어1'].sentenceMastery={stage:'confirmed'};renderExploration()");
assert.equal(myScore(),score0+400+3+8,'the 14-day review adds 3 and the monthly review 5 more');
f.run("child().words['점수어1'].masteryPeak=3;child().words['점수어1'].sentenceMastery={stage:'learning'};renderExploration()");
assert.equal(myScore(),score0+411,'points earned are kept after relearning');
f.run("child().learningDays=(child().learningDays||0)+1;renderExploration()");assert.equal(myScore(),score0+413,'a study day adds 2');
assert.ok(f.node('explorerRank').textContent.includes('위'));assert.ok(f.node('rankDifficultyLabel').textContent.includes('탐험 점수'));
const rivalsToday=f.run('JSON.stringify(explorationRanking().filter(x=>x.virtual).map(({rank,tied,...x})=>x))');
assert.equal(f.run('JSON.stringify(explorationRanking().filter(x=>x.virtual).map(({rank,tied,...x})=>x))'),rivalsToday,'rival points stay the same during the same day');
f.run("state.users.inseong.words={가:{seen:1},나:{seen:1,sentenceMastery:{stage:'scheduled'}}};state.users.inseong.learningDays=1;state.selected='inseong';renderExploration()");
assert.equal(myScore(),f.run('explorationScore(state.users.inseong)'),'ranking uses the selected learner');assert.equal(myScore(),1+4+2);
assert.ok(!f.node('rankList').innerHTML.includes(' XP'));
assert.equal(f.run('rankingDifficulty(8.49)'),8.5);assert.equal(f.run('rankingDifficulty(99)'),9);
assert.ok(!f.node('rankList').innerHTML.includes('가상 친구'));assert.ok(!f.node('rankPodium').innerHTML.includes('가상 친구'));
assert.equal((f.node('rankList').innerHTML.match(/class="rank-row/g)||[]).length,100);
assert.equal((f.node('characterGrid').innerHTML.match(/data-character=/g)||[]).length,20);
// Both actual learners share one stable roster, while the selected learner is highlighted.
assert.equal(f.run("explorationRanking().filter(x=>!x.virtual).map(x=>x.id).sort().join(',')"),'ayoung,inseong');
assert.ok(f.node('rankList').innerHTML.includes('data-rank-profile="ayoung"'));
assert.ok(f.node('rankList').innerHTML.includes('data-rank-profile="inseong"'));
assert.ok(f.node('rankFamilyOverview').innerHTML.includes('아영'));
assert.ok(f.node('rankFamilyOverview').innerHTML.includes('인성'));
const order=f.run('JSON.stringify(explorationRanking().map(x=>[x.id,x.rank,x.score]))');
f.run("state.selected='ayoung';renderExploration()");
assert.equal(f.run('JSON.stringify(explorationRanking().map(x=>[x.id,x.rank,x.score]))'),order,'switching children must not change league order or ranks');
assert.equal((f.node('rankList').innerHTML.match(/ rank-me/g)||[]).length,1);
assert.equal(f.run('VIRTUAL_DIFFICULTIES.length'),98);
assert.equal(f.run('VIRTUAL_DIFFICULTIES.filter(x=>x<=3.4).length'),72,'most peers learn at a modest pace');
assert.ok(f.node('rankTarget').textContent.includes('계단 올라갈 수 있어요'));
f.run("state.selected='guest';renderExploration()");
assert.equal(f.run('explorationRanking().length'),100,'guest testing does not expand the league beyond one hundred');
assert.equal(f.run("explorationRanking().filter(x=>x.family).map(x=>x.id).sort().join(',')"),'ayoung,guest,inseong');
assert.equal(f.run('explorationRanking().find(x=>x.isMe).id'),'guest');
// Calendar days are deterministic; rivals keep a steady personal pace.
assert.equal(f.run("leagueDate(new Date('2026-10-07T14:59:59Z'))"),'2026-10-07');
assert.equal(f.run("leagueDate(new Date('2026-10-07T15:00:00Z'))"),'2026-10-08');
assert.equal(f.run("leagueRefreshDelay(Date.parse('2026-10-07T14:59:59Z'))"),1050,'refresh targets Seoul midnight');
assert.equal(f.run("leagueRefreshDelay(Date.parse('2026-10-07T15:00:00Z'))"),86400050,'after midnight the following refresh is tomorrow');
const calendarDay=f.run("leagueDay(new Date('2026-12-09T01:00:00Z'))");
const roster=d=>f.run(`JSON.stringify(explorationRanking(child(),state.selected,${d}).filter(x=>x.virtual).map(x=>[x.id,x.score,x.dailyChange,x.rank]))`);
assert.equal(roster(calendarDay),roster(calendarDay),'reloads cannot reroll rivals');
assert.notEqual(roster(calendarDay),roster(calendarDay+1),'the next Seoul day changes the roster');
for(let day=calendarDay;day<calendarDay+120;day++){
 const changes=f.run(`VIRTUAL_NAMES.map((_,i)=>rivalDailyChange(i,${day}))`);
 assert.ok(changes.every(x=>x>=0),'rival points never go down');
 assert.ok(new Set(changes).size>10,'rivals gain different amounts each day');
}
f.run("state.selected='ayoung'");
const still=Array.from({length:30},(_,i)=>f.run(`explorationRanking(child(),state.selected,${calendarDay+i}).find(x=>x.isMe).rank`));
assert.ok(still.at(-1)>still[0],'standing still lets rivals pass');
const climbing=Array.from({length:30},(_,i)=>{f.run(`for(let k=0;k<12;k++)child().words['매일${i}-'+k]={seen:1,sentenceMastery:{stage:'scheduled'}};child().learningDays++`);return f.run(`explorationRanking(child(),state.selected,${calendarDay+i}).find(x=>x.isMe).rank`)});
assert.ok(climbing.at(-1)<climbing[0],'steady learning climbs past rivals');
const untouched=f.run('JSON.stringify(state)');roster(calendarDay+60);assert.equal(f.run('JSON.stringify(state)'),untouched,'daily simulation cannot rewrite learner data or saved lessons');
f.run("state.selected='guest'");const crossDevice=fixture();crossDevice.run('state.selected="guest"');
assert.equal(crossDevice.run(`JSON.stringify(explorationRanking(child(),state.selected,${calendarDay}).filter(x=>x.virtual).map(x=>[x.id,x.score,x.dailyChange]))`),f.run(`JSON.stringify(explorationRanking(child(),state.selected,${calendarDay}).filter(x=>x.virtual).map(x=>[x.id,x.score,x.dailyChange]))`),'devices share the same date-based rivals');
f.run('renderExploration()');assert.ok(/▲ \d+점/.test(f.node('rankList').innerHTML));
assert.ok(f.node('rankDailyUpdate').textContent.includes('매일 자정'));
// Rank brackets unlock per-profile forms, preserve achievements and protect lesson records.
for(let stage=1;stage<=10;stage++){
 const low=101-stage*10,high=110-stage*10;
 assert.equal(f.run(`evolutionForRank(${low})`),stage);assert.equal(f.run(`evolutionForRank(${high})`),stage);
}
const evolutionFamily=fixture('evolution-family');
evolutionFamily.run("state.selected='ayoung';child().difficulty=1;child().activeLesson={id:'paused-real',nextIndex:9};child().words['근거'].seen=9;state.users.inseong.difficulty=2;");
const pendingLesson=evolutionFamily.run('JSON.stringify(child().activeLesson)'),pendingWords=evolutionFamily.run('JSON.stringify(child().words)');
evolutionFamily.run('renderExploration()');await evolutionFamily.run('cloudSave()');
const firstStage=evolutionFamily.run('evolutionState(child()).unlockedStage');
assert.equal(firstStage,1);
evolutionFamily.run('equipEvolution(10)');assert.equal(evolutionFamily.run('evolutionState(child()).equippedStage'),1,'locked forms cannot be equipped');
evolutionFamily.run('child().learningDays=100000;renderExploration()');await evolutionFamily.run('cloudSave()');
assert.equal(evolutionFamily.run('evolutionState(child()).unlockedStage'),10,'top-ten rank unlocks the ultimate form and skipped rewards');
assert.equal(evolutionFamily.run('evolutionState(child()).equippedStage'),10);
assert.equal(evolutionFamily.run('JSON.stringify(child().activeLesson)'),pendingLesson);
assert.equal(evolutionFamily.run('JSON.stringify(child().words)'),pendingWords);
assert.equal(evolutionFamily.run('evolutionState(state.users.inseong).unlockedStage')<10,true,'rewards remain separate between children');
evolutionFamily.run('child().learningDays=0;renderExploration()');
assert.equal(evolutionFamily.run('evolutionState(child()).unlockedStage'),10,'rank declines never revoke a reward');
evolutionFamily.run("equipEvolution(3);selectCharacter('dino')");await evolutionFamily.run('cloudSave()');
assert.equal(evolutionFamily.run('evolutionState(child()).equippedStage'),3,'older unlocked forms remain selectable after changing characters');
const replay=fixture('evolution-family');await replay.run('cloudLoad()');
assert.equal(replay.run('child().characterId'),'dino');assert.equal(replay.run('evolutionState(child()).unlockedStage'),10);assert.equal(replay.run('evolutionState(child()).equippedStage'),3);
assert.equal(replay.run("JSON.stringify(child().activeLesson,(key,value)=>key==='roundNumber'?undefined:value)"),pendingLesson,'cloud reload preserves the paused question');
const checkpoint=JSON.parse(local.get('vocab-lesson-evolution-family-ayoung'));
assert.equal(checkpoint.learner.characterEvolution.unlockedStage,10,'local recovery checkpoints retain the earned form');
assert.equal((replay.node('evolutionGrid').innerHTML.match(/data-evolution=/g)||[]).length,10);
const savedTime=replay.run('child().lessonCheckpointAt');replay.run('renderExploration()');assert.equal(replay.run('child().lessonCheckpointAt'),savedTime,'repeated rendering cannot award or checkpoint a reward twice');
const outsider=fixture('evolution-other');await outsider.run('cloudLoad()');assert.ok(outsider.run('evolutionState(child()).unlockedStage')<10,'another account cannot import earned forms');
for(const character of f.run('CHARACTERS.map(x=>x.id)')){
 const forms=Array.from({length:10},(_,i)=>f.run(`characterSvg(${JSON.stringify(character)},${i+1})`));assert.equal(new Set(forms).size,10,'each of the twenty characters has ten distinct forms');
}
console.log('Exploration verified: twenty characters with ten visible forms, rank-bracket rewards, permanent unlocks, selectable older forms, cloud/checkpoint persistence and account isolation, unchanged paused lessons, one-time legacy XP, bounded/idempotent rewards, one hundred league profiles with both actual children, 72 lower-stage competitors, stable cross-profile standings, Seoul-day fluctuations, bounded rise/fall/hold over a year, cross-device consistency, unchanged learner checkpoints, guest capacity and meaningful rank gains, points-based rank independent of question difficulty, kept points after relearning, steady rival pace, selected-profile ranking and name-only profiles.');
