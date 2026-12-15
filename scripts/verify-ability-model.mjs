import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ABILITY_POLICY,ABILITY_START_REVISION,restartAbility,delayedEvidenceLevel,ensureAbility,observeAbility,settleAbilityRound,expectedScore,answerScore,abilityGrade,calibrateTaskLevel} from '../lib/study-history.js';
import {predictedRecall,selectDailyTargets,wordDifficulty,realtimeTargetBand} from '../lib/learning-model.js';

const day='2026-12-09';
const history=rows=>({version:1,entries:Object.fromEntries(rows.map(([date,total,good],i)=>['r'+i,{mode:'daily',days:{[date]:{total,good,unknown:0}}}]))});
const learner=(extra={})=>({difficulty:3.7,baselineDifficulty:2.9,leagueLevel:2.9,sessions:[],words:{},...extra});
const word=(w,band)=>({w,band,d:w+' 뜻',cat:'사회'});
const first=(type,credit,extra={})=>({type,credit,firstToday:true,...extra});

// Start: recent answers at 3.7 were right 46% of the time, so the estimate
// starts one band lower; a strong record does not raise the start.
const struggling=learner({studyHistory:history([['2026-12-01',73,10],['2026-11-30',34,23],['2026-11-28',121,71]])});
const a=ensureAbility(struggling,day);
assert.equal(a.policy,ABILITY_POLICY);assert.equal(a.theta,2.7);assert.equal(struggling.difficulty,2.7);
assert.deepEqual([a.start.from,a.start.accuracy],[3.7,46]);
const strong=learner({difficulty:3.9,studyHistory:history([['2026-12-07',142,130],['2026-12-08',154,144]])});
assert.equal(ensureAbility(strong,day).theta,3.9,'a high record is not trusted to raise the start');
assert.equal(ensureAbility(learner({difficulty:1.8}),day).theta,1.8,'a deliberately low level is kept');
// The 12.16.89 cap is measured from the level the answers were given at.
const capped=learner({studyHistory:struggling.studyHistory});calibrateTaskLevel(capped,'2026-12-08');
assert.equal(capped.difficulty,2.9);assert.equal(ensureAbility(capped,day).theta,2.7);
assert.equal(calibrateTaskLevel(capped,day),null,'the old cap no longer runs once the estimate exists');
// Delayed first answers (a day or more after the word was last seen) are real
// evidence: they may raise the start as well as lower it. Repeats after feedback
// (seen the same day) and second answers of a day are ignored.
const vocab=['갈등','근거','주장','가설','관점','비판','논리','추론','요약','분석','해석','설득','반론','타당','전제','사례','인과','대조','비유','함축','맥락','쟁점'];
const delayed=(ok,total,band=4,kind='recognition',extra={})=>vocab.slice(0,total).map((w,i)=>({date:'2026-12-08',word:w,kind,success:i<ok,lagDays:9,band,...extra}));
assert.equal(delayedEvidenceLevel(learner({learningEvidence:delayed(18,19)}),day),null,'fewer than 20 answers: no measurement');
const high=learner({difficulty:3.8,learningEvidence:delayed(20,22)});
assert.ok(ensureAbility(high,day).theta>=4.2,'many delayed correct answers on band-4 words raise the start');
assert.equal(high.ability.start.revision,ABILITY_START_REVISION);
const repeats=learner({difficulty:3.8,learningEvidence:delayed(22,22,4,'recognition',{lagDays:0})});
assert.equal(ensureAbility(repeats,day).theta,3.8,'same-day repeats are not evidence');
const twice=learner({difficulty:3.8,learningEvidence:[...delayed(0,22),...delayed(22,22).map(x=>({...x,lagDays:0}))]});
assert.ok(ensureAbility(twice,day).theta<3.8,'only the first answer of a day counts');
const low=learner({difficulty:2.4,learningEvidence:delayed(4,22,2)});
assert.equal(ensureAbility(low,day).theta,2,'never below band 2 from answers');
// An estimate started under the earlier rule restarts once from this evidence.
const earlier=learner({difficulty:3.8,learningEvidence:delayed(20,22),ability:{policy:ABILITY_POLICY,theta:3.8,n:20,day,dayStart:3.8,closes:{[day]:3.8},start:{from:3.9}}});
assert.equal(restartAbility(earlier,day),true);assert.ok(earlier.ability.theta>=4.2&&earlier.difficulty===earlier.ability.theta);
assert.equal(earlier.ability.start.restartedFrom,3.8);
assert.equal(restartAbility(earlier,day),false,'only once');
// Double-lowered revision (3.7 -> 2.8 -> 2.0) recovers against original start.from (3.7) and cumulative words.
const doubleLowered=learner({
 difficulty:2.0,leagueLevel:2.9,
 learningEvidence:delayed(13,20,3,'use'),
 words:Object.fromEntries(Array.from({length:60},(_,i)=>['누적어'+i,{seen:3,introducedAt:'2026-11-01',independentCorrect:i<42?2:0,wrong:i<42?0:1}])),
 ability:{policy:ABILITY_POLICY,theta:2.0,n:20,day,dayStart:2.0,closes:{[day]:2.0},start:{from:3.7,revision:'delayed-first-answers-20261210'}}
});
// Use real target words for cumulative word ledger check
for(const [i,w] of vocab.entries())doubleLowered.words[w]={seen:3,introducedAt:'2026-11-01',independentCorrect:i<15?2:0,wrong:i<15?0:1};
assert.equal(restartAbility(doubleLowered,day),true);
assert.ok(doubleLowered.ability.theta>=2.6&&doubleLowered.ability.theta<=3.4,'recovers from 2.0 floor using original anchor + cumulative words: '+doubleLowered.ability.theta);
// Cumulative words must use the stored full/partial/wrong outcomes, not only
// the sparse independentCorrect counter, or long histories collapse to ~6%.
const realistic=learner({difficulty:3.2,words:Object.fromEntries(Array.from({length:60},(_,i)=>['누적단어'+i,{seen:3,introducedAt:'2026-11-01',correct:13,assisted:4,wrong:5,independentCorrect:1}]))});
const cumulative=delayedEvidenceLevel(realistic,'2026-12-10',3);
assert.ok(cumulative&&cumulative.cumulativeWords===60);
assert.ok(cumulative.success>=65&&cumulative.success<=71,'stored correct/assisted/wrong outcomes restore realistic cumulative accuracy: '+cumulative.success);
// Accounts already at the current revision and difficulty are not restarted
// or overwritten when the code is deployed.
for(const level of [4.0,2.8]){
 const current=learner({difficulty:level,ability:{policy:ABILITY_POLICY,theta:level,n:80,day,dayStart:level,closes:{[day]:level},start:{from:level,revision:ABILITY_START_REVISION}}});
 assert.equal(restartAbility(current,day),false);assert.equal(ensureAbility(current,day).theta,level);assert.equal(current.difficulty,level);
}
const settled=learner({difficulty:3.8,learningEvidence:delayed(20,22),ability:{policy:ABILITY_POLICY,theta:3.8,n:90,day,dayStart:3.8,closes:{},start:{from:3.9}}});
assert.equal(restartAbility(settled,day),true);assert.equal(settled.ability.theta,3.8,'an estimate with its own evidence is kept');
// Nothing starts implicitly: a learner without an estimate keeps the old rules.
assert.equal(observeAbility(learner(),word('갈등',3),first('mc_usage',1),day),null);

// Expected scores: equal ability and difficulty → about 80% recall; choices
// add the 20% guess; one band harder is about a coin flip.
assert.ok(Math.abs(predictedRecall(3,3)-.8)<.01);assert.ok(Math.abs(predictedRecall(3,4)-.5)<.01);
assert.ok(expectedScore(3,3,'mc_usage')>expectedScore(3,3,'subjective_recall'),'choices are easier than recall');
assert.ok(expectedScore(1,9,'mc_context')>=.2,'a five-option choice can always be guessed');
assert.equal(answerScore({credit:1,hintUsed:true}),.5);assert.equal(answerScore({credit:1,revealed:true}),0);
assert.equal(answerScore({credit:NaN}),null);assert.equal(answerScore({credit:1,excludedFromVocabulary:true}),null);

// Up and down use one rule: from the same start, a surprising miss moves the
// estimate down by more than an expected success moves it up.
const pair=()=>{const l=learner({difficulty:3});ensureAbility(l,day);l.words.가={seen:1};return l};
const up=pair(),down=pair();
const r1=observeAbility(up,word('가',3),first('subjective_recall',1),day),r2=observeAbility(down,word('가',3),first('subjective_recall',0),day);
assert.ok(up.ability.exact>3&&down.ability.exact<3);
assert.ok(3-down.ability.exact>up.ability.exact-3,'a surprising miss counts more than an expected success');
assert.ok(Math.abs((up.ability.exact-3)/(1-r1.expected/100)-(3-down.ability.exact)/(r2.expected/100))<.01,'same step size in both directions');
// Only first attempts of the day, not the answer right after a new word's card.
const quiet=pair();
assert.equal(observeAbility(quiet,word('가',3),{type:'mc_usage',credit:0,firstToday:false},day),null);
assert.equal(observeAbility(quiet,word('가',3),first('mc_usage',0,{afterCard:true}),day),null);
assert.equal(quiet.ability.theta,3);
// The word's personal difficulty moves the other way.
assert.ok(down.words.가.difficultyEstimate>3&&up.words.가.difficultyEstimate<3);
assert.equal(wordDifficulty(down,word('가',3)),down.words.가.difficultyEstimate);

// A whole day of misses lowers at most 0.4; a day of successes raises at most 0.4.
const bad=pair(),good=pair();
for(let i=0;i<80;i++){bad.words['x'+i]={seen:1};good.words['x'+i]={seen:1};
 observeAbility(bad,word('x'+i,3),first('subjective_recall',0),day);observeAbility(good,word('x'+i,3),first('subjective_recall',1),day)}
assert.equal(bad.ability.theta,2.6);assert.equal(good.ability.theta,3.4);
// It stabilises where answers match expectations (about 80% right at its level).
const steady=pair();
for(let i=0;i<300;i++){steady.words['s'+i]={seen:1};observeAbility(steady,word('s'+i,3),first('subjective_recall',i%5===0?0:1),'2026-12-'+String(10+Math.floor(i/30)).padStart(2,'0'))}
assert.ok(Math.abs(steady.ability.theta-3.3)<=.2,'80% direct recall of band-3 words (recall is 0.3 harder than choosing) settles near 3.3: '+steady.ability.theta);

// A level set on purpose (parent setting, grade reset, level check) restarts it.
const reset=pair();reset.difficulty=2.2;ensureAbility(reset,day);assert.equal(reset.ability.theta,2.2);

// The long-term grade is the average of the last five study days' closing values.
const g=pair();g.ability.closes={'2026-12-01':2,'2026-12-02':2.5,'2026-12-03':3,'2026-12-04':3.5,'2026-12-05':4,'2026-12-06':4.5};
assert.equal(abilityGrade(g),3.5);
const adj=settleAbilityRound(g,[{abilityEvidence:{score:0,expected:80}},{abilityEvidence:{score:1,expected:80}}],day,'L1');
assert.deepEqual([adj.to,g.leagueLevel,g.baselineDifficulty,adj.samples,adj.score,adj.expected],[3.5,3.5,3.5,2,50,80]);
assert.match(adj.reason,/낮췄어요/);
assert.equal(settleAbilityRound(g,[],day,'L1'),adj,'one adjustment per round');

// Selection by expected success: at 2.0 a band-3 new word is a coin flip, so
// none is offered; at 2.4 it is likely enough. Bands mix smoothly by decimal.
const pool=[...Array.from({length:8},(_,i)=>word('이단'+i,2)),...Array.from({length:8},(_,i)=>word('삼단'+i,3))];
const upper=level=>selectDailyTargets(pool,{difficulty:level,words:{}},day,{reviewCount:0}).newWords.filter(w=>w.band===3).length;
assert.equal(upper(2),0);assert.ok(upper(2.4)>0);
const share=level=>Array.from({length:5},(_,i)=>realtimeTargetBand(level,i)).filter(b=>b>Math.floor(level)).length;
assert.ok(share(2.9)>=4&&share(3)===0||share(3)<=1,'2.9 mostly band 3, 3.0 band 3');

// Wiring: the estimate starts on account load, every first attempt updates it,
// and rounds settle the grade through it.
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
assert.ok(/if\(!c\.ability\)\{studyHistory\.ensureAbility\(c,today\(\)\);settledRecovery=true\}/.test(app));
assert.ok(/if\(studyHistory\.restartAbility\(c,today\(\)\)\)settledRecovery=true/.test(app),'existing estimates restart once on account load');
assert.ok(app.includes('studyHistory.observeAbility(child(),q.w,{...rec,firstToday,afterCard:!!q.needsCard},answerDay)'));
assert.ok(app.includes('if(c.ability)return studyHistory.settleAbilityRound(c,results,day,options.lessonId);'));

console.log('Ability model verified: start from delayed first answers (up or down, ±1) else recent accuracy (down only), one-time restart, first attempts of the day incl. reviews, guess-corrected choices, half credit with hints, symmetric step size, personal word difficulty, daily bounds, stable at ~80% success, parent/level resets, five-day grade, expected-success selection and smooth band mix.');
