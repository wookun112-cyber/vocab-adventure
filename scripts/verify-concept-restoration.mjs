import assert from 'node:assert/strict';
import fs from 'node:fs';
import {AUTHORED_OWNER} from '../lib/authored-policy.js';
import {authoredCurriculum,authoredEntry,authoredStats,savedChoiceFeedback} from '../api/authored-bank.js';
import {prepare} from '../api/prepare-worker.js';
import {isLearningTarget,isContextOnlyExpression,copiedUsageExample,wordOnCooldown,applyCorrectCooldown,dateAfter,learningDay,calibratedWord} from '../lib/learning-model.js';
import * as studyHistory from '../lib/study-history.js';
import {bankCompatible} from '../lib/question-bank.js';
import {deliveryQuestionValid} from '../lib/local-delivery.js';

const CONCEPTS=[
 '높임 표현','글의 짜임','관용 표현','시간적 배경','공간적 배경','내적 갈등','외적 갈등',
 '공동체 의식','공정 거래','합리적 소비','권력 분립','대의 민주주의','표현의 자유','견제와 균형',
 '감각 기관','혈액 순환','화석 연료','기체의 압력','화학 반응','독립 변인',
];
assert.equal(authoredStats.conceptWords,20);
assert.equal(authoredStats.conceptQuestions,200);

const curr=authoredCurriculum(AUTHORED_OWNER);
const byWord=new Map(curr.map(r=>[r.word,r]));
const day=learningDay();

for(const word of CONCEPTS){
 assert.equal(isContextOnlyExpression(word),false,`${word} must not be context-only`);
 assert.equal(isLearningTarget(word),true,`${word} must be active target`);
 const row=byWord.get(word);
 assert.ok(row,`${word} must appear in authoredCurriculum`);
 const w=calibratedWord({w:row.word,d:row.definition,band:row.band,cat:row.domain,source:'fixed'});
 const learner={difficulty:row.band,words:{[word]:{seen:2,introducedAt:'2026-10-01'}}};
 for(const type of ['mc_context','mc_usage','subjective_recall','subjective_use']){
  const plan={id:'concept-'+type,w,type,review:true,taskDemand:'standard',supportLevel:0,answerSlot:1};
  const entry=authoredEntry(plan,learner,AUTHORED_OWNER);
  assert.ok(entry,`${word} ${type} entry missing`);
  const q=entry.question;
  assert.equal(q.authored,null,'concept bank entries stay independent of bank_authoring_items');
  assert.equal(q.validation.source,'concept_bank');
  assert.ok(bankCompatible(entry,plan,learner,AUTHORED_OWNER));
  assert.ok(deliveryQuestionValid(q,plan,row.band,AUTHORED_OWNER));
  if(type.startsWith('mc_')){
   assert.equal(savedChoiceFeedback(q,AUTHORED_OWNER).length,4);
  }
 }
}

// Check prepare() with restored concepts in a learner's due backlog (0 AI calls).
const dueWords=Object.fromEntries(CONCEPTS.slice(0,5).map(w=>[w,{seen:2,introducedAt:'2026-10-01',nextReviewAt:'2026-10-05'}]));
const conceptLearner={difficulty:4.0,levelTestCompleted:true,words:dueWords};
let aiCalls=0;
const packet=await prepare({id:'concept-prep',lease:'lease',account:AUTHORED_OWNER,profile:'inseong',learner:conceptLearner,curriculum:[],catalog:{}},'local',async()=>{aiCalls++;throw Error('No AI call expected')},async()=>true,{guided:true,mastery:true});
assert.equal(aiCalls,0);
assert.ok(packet.ready.length>=5);
assert.ok(packet.plans.some(p=>CONCEPTS.includes(p.w.w)));

// Check 50s idle budget for thinking windows (writing / reading) vs 10s for ordinary MC.
assert.equal(studyHistory.STUDY_THINKING_IDLE_LIMIT_MS,50000);
assert.equal(studyHistory.STUDY_IDLE_LIMIT_MS,10000);
const start=Date.parse('2026-12-10T10:00:00+09:00');
const writingSession={lessonId:'w',activeMs:0,clockStarted:start};
studyHistory.beginStudyWindow(writingSession,'writing:L1:0:권력 분립',start);
assert.equal(studyHistory.activeStudyTime(writingSession,start+30000),30000);
assert.equal(studyHistory.activeStudyTime(writingSession,start+50000),50000);
assert.equal(studyHistory.activeStudyTime(writingSession,start+90000),50000);

// Check daily downward cap is now -0.4 matching +0.4 upward cap.
const l={difficulty:3.0,words:{}};
studyHistory.ensureAbility(l,day);
for(let i=0;i<60;i++){
 l.words['w'+i]={seen:1};
 studyHistory.observeAbility(l,{w:'w'+i,band:3,d:'뜻',cat:'국어'},{type:'subjective_recall',credit:0,firstToday:true},day);
}
assert.equal(l.ability.theta,2.6);

// Preserve existing cooldown, copy detection, and Study Hub integration hook.
assert.equal(copiedUsageExample('권력 분립은 국가 권력을 입법 행정 사법으로 나누어 맡기는 것이다.',['권력 분립은 국가 권력을 입법·행정·사법으로 나누어 맡기는 것이다']),true);
const cooled={words:{'권력 분립':{seen:2,introducedAt:'2026-10-01'}}};
applyCorrectCooldown(cooled.words['권력 분립'],{type:'subjective_use',credit:1,contextSuccess:true,answeredAt:Date.now()},day);
assert.equal(wordOnCooldown(cooled,'권력 분립',dateAfter(day,6)),true);
assert.equal(wordOnCooldown(cooled,'권력 분립',dateAfter(day,7)),false);
const appSource=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
assert.ok(appSource.includes('syncStudyHubProgress'));

console.log('Concept restoration verified: 20 core concepts across bands 3-6 active with 0 AI calls, 50s thinking idle window, -0.4 daily cap, existing rules and Study Hub hook intact.');
