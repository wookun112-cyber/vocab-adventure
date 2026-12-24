import assert from 'node:assert/strict';
import {AUTHORED_OWNER} from '../lib/authored-policy.js';
import {authoredCurriculum,authoredEntry,authoredAvailability,pausedNewWord,SUPPLEMENT_PAUSE_POLICY} from '../api/authored-bank.js';
import {supplementRows} from '../lib/server/supplement-20261215-data.js';
import {calibratedWord} from '../lib/learning-model.js';
import {makePreparedPlan} from '../lib/prepared-plan.js';
import {buildDailyPlan} from '../lib/daily-practice.js';

// 2026-12-25: unreviewed 12/15 supplement words are not introduced as new words,
// but a word a learner already started keeps its questions and review schedule.
assert.equal(SUPPLEMENT_PAUSE_POLICY,'supplement-pause-20261225');
const paused=new Set(supplementRows.map(r=>r.word));
assert.equal(paused.size,251);
assert.ok([...paused].every(pausedNewWord));
const curriculum=authoredCurriculum(AUTHORED_OWNER);
assert.ok(curriculum.some(r=>paused.has(r.word)),'paused rows stay in the curriculum for reviews');
const row=curriculum.find(r=>paused.has(r.word)&&r.band===4)||curriculum.find(r=>paused.has(r.word));
const w=calibratedWord({w:row.word,d:row.definition,band:row.band,cat:row.domain,source:'fixed'});
const fresh={difficulty:w.band,words:{}};
const plan=buildDailyPlan([w],[],()=>({}),w.band,{assessment:false})[0];
assert.ok(plan&&!plan.review);
assert.equal(authoredEntry(plan,fresh,AUTHORED_OWNER),null,'paused word is not introduced');
assert.ok(!authoredAvailability(fresh,AUTHORED_OWNER).fresh.has(w.w));

const started={difficulty:w.band,words:{[w.w]:{seen:2,introducedAt:'2026-12-16',nextReviewAt:'2026-12-20'}}};
const review={...plan,review:true,firstLearning:false,type:'mc_usage'};
assert.ok(authoredEntry(review,started,AUTHORED_OWNER),'started word keeps review questions');
assert.ok(authoredEntry({...plan,type:'mc_usage'},started,AUTHORED_OWNER),'started word keeps its in-progress questions');

for(const band of [3,4,5,6]){
 const learner={difficulty:band,words:{}};
 const packet=makePreparedPlan(learner,{},curriculum,AUTHORED_OWNER,'test',{pausedNew:pausedNewWord});
 assert.ok(packet.plans.length>0,'band '+band+' still prepares new words');
 assert.ok(packet.plans.every(p=>!paused.has(p.w.w)),'band '+band+' new plans exclude paused words');
}
const reviewer={difficulty:w.band,words:{[w.w]:{seen:3,introducedAt:'2026-12-01',nextReviewAt:'2026-12-10',sentenceReviewAt:'2026-12-10'}}};
const reviewPacket=makePreparedPlan(reviewer,{},curriculum,AUTHORED_OWNER,'test',{pausedNew:pausedNewWord,reviewOnly:true});
assert.ok(reviewPacket.plans.every(p=>p.review));
console.log(`Supplement pause verified: ${paused.size} words excluded from new learning, started words keep their questions and reviews.`);
