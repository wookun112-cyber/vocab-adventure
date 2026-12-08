import assert from 'node:assert/strict';
import {calibrateTaskLevel,recentStudyAccuracy,TASK_LEVEL_POLICY} from '../lib/study-history.js';
import {selectDailyTargets,targetBandRange} from '../lib/learning-model.js';

const entry=(id,date,total,good,extra={})=>[id,{mode:'daily',status:'paused',days:{[date]:{activeMs:600000,total,good,wrong:total-good,partial:0,unknown:0,...extra}}}];
const learner=(rows,level={difficulty:3.7,baselineDifficulty:2.9,leagueLevel:2.9})=>({...level,words:{},sessions:[],
 studyHistory:{version:1,entries:Object.fromEntries(rows)}});

// The learner whose questions drifted 0.8 above the long-term grade while
// recent answers were mostly wrong returns to that grade.
const struggling=learner([entry('a','2026-12-01',73,10),entry('b','2026-11-30',34,23),entry('c','2026-11-28',121,71),entry('d','2026-11-27',56,20)]);
assert.deepEqual(recentStudyAccuracy(struggling).days,['2026-12-01','2026-11-30','2026-11-28'],'last three study days');
assert.equal(recentStudyAccuracy(struggling).accuracy,46);
const words={...struggling.words},schedule=JSON.stringify(struggling.studyHistory);
const change=calibrateTaskLevel(struggling,'2026-12-08');
assert.equal(struggling.difficulty,2.9,'below 50%: back to the long-term grade');
assert.equal(change.policy,TASK_LEVEL_POLICY);
assert.deepEqual([change.from,change.to],[3.7,2.9]);
assert.equal(struggling.baselineDifficulty,2.9,'the long-term grade is unchanged');
assert.equal(struggling.leagueLevel,2.9);
assert.deepEqual(struggling.words,words);
assert.equal(JSON.stringify(struggling.studyHistory),schedule,'records are not rewritten');
assert.equal(calibrateTaskLevel(struggling,'2026-12-08'),null,'idempotent');

// 50–69%: the task may stay at most 0.3 above the grade.
const middling=learner([entry('a','2026-12-01',50,30),entry('b','2026-11-30',50,31)]);
calibrateTaskLevel(middling,'2026-12-08');
assert.equal(middling.difficulty,3.2);

// Doing well, or not enough answers: nothing changes.
const strong=learner([entry('a','2026-12-07',142,130),entry('b','2026-12-08',154,144)],{difficulty:3.9,baselineDifficulty:3.2,leagueLevel:3.2});
assert.equal(calibrateTaskLevel(strong,'2026-12-08'),null);assert.equal(strong.difficulty,3.9);
const sparse=learner([entry('a','2026-12-01',9,0),entry('b','2026-11-30',8,0)]);
assert.equal(calibrateTaskLevel(sparse,'2026-12-08'),null,'days with fewer than 10 graded answers are ignored');
assert.equal(sparse.difficulty,3.7);
// A level check is not daily study.
const level=learner([['l',{mode:'level',status:'completed',days:{'2026-12-01':{total:40,good:2,wrong:38,unknown:0}}}]]);
assert.equal(calibrateTaskLevel(level,'2026-12-08'),null);
// Never below the grade, and a task already at or below the cap is untouched.
const low=learner([entry('a','2026-12-01',40,4)],{difficulty:2.5,baselineDifficulty:2.9,leagueLevel:2.9});
assert.equal(calibrateTaskLevel(low,'2026-12-08'),null);assert.equal(low.difficulty,2.5);

// Carried unfinished words above the current range wait behind easier ones.
const day='2026-12-08';
const carried=learner([],{difficulty:2.9,baselineDifficulty:2.9,leagueLevel:2.9});
carried.unfinishedUsage={독재:{word:{w:'독재',band:5,d:'권력을 독점하는 정치',cat:'사회'},day:'2026-12-01',assignedAt:1},
 가계부:{word:{w:'가계부',band:3,d:'수입과 지출을 적는 장부',cat:'경제'},day:'2026-12-02',assignedAt:2}};
assert.ok(targetBandRange(2.9).max<4);
assert.deepEqual(selectDailyTargets([],carried,day,{newCount:0,reviewCount:4}).reviewWords.map(w=>w.w),['가계부','독재'],'too-hard carried words come last, but stay');
carried.difficulty=4.2;
assert.deepEqual(selectDailyTargets([],carried,day,{newCount:0,reviewCount:4}).reviewWords.map(w=>w.w),['독재','가계부'],'within range the oldest carried word stays first');

console.log('Task level verified: recent accuracy below 50% returns questions to the long-term grade, below 70% caps them at +0.3, strong or sparse records unchanged, level checks ignored, grade/word records/review schedules kept, too-hard carried words deferred not dropped.');
