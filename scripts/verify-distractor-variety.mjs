import assert from 'node:assert/strict';
import {AUTHORED_OWNER,authoredQuestionValid} from '../lib/authored-policy.js';
import {bundlePractice} from '../api/practice-pool.js';
import {authoredCurriculum} from '../api/authored-bank.js';
import {calibratedWord} from '../lib/learning-model.js';
import {localPracticeQuestion} from '../lib/local-delivery.js';
import {varyDistractors,weakDistractor,levelWordOptions,DISTRACTOR_VARIETY_POLICY} from '../lib/distractor-variety.js';

const rows=authoredCurriculum(AUTHORED_OWNER);
const word=name=>{const r=rows.find(x=>x.word===name);assert.ok(r,name);return calibratedWord({w:r.word,d:r.definition,band:r.band,cat:r.domain,source:'fixed'})};
const names=['가설','갈등','가치','가격','가장자리','가로막다','가열','감상','강조','개발','거래','결심','경쟁','고유','공감','관찰','구분','규칙','기록','기후'].filter(n=>rows.some(r=>r.word===n));
const words=names.map(word);
const plans=words.map((w,i)=>({id:String(i),w,type:'mc_usage',taskDemand:'standard',stage:'bridge',supportLevel:0}));
const pool=bundlePractice({plans,ready:[]},{difficulty:3,words:{}},AUTHORED_OWNER).practicePool;
assert.ok(pool.filter(q=>q.type==='mc_usage').length>=20,'bank pool is available');

const clean=t=>String(t).normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu,'');
function play(target,rounds){
 const learner={difficulty:3,words:{[target.w]:{problemHistory:[],usedPassageKeys:[]}}};
 const ready=[],shown=[];
 for(let i=0;i<rounds;i++){
  const type=i%2?'mc_context':'mc_usage';
  const plan={id:String(100+i),w:target,type,taskDemand:'standard',stage:'bridge',review:true,practiceOnly:true,remedial:true,firstLearning:false,needsCard:false,
   sentenceCyclePolicy:'sentence-cycle',allowBankTypeFallback:true,answerSlot:i%5};
  const q=localPracticeQuestion(plan,learner,pool,ready,AUTHORED_OWNER);
  if(!q)break;
  assert.equal(q.opts.length,5);assert.equal(q.opts.filter(o=>o.ok).length,1);assert.equal(new Set(q.opts.map(o=>o.t)).size,5);
  assert.equal(q.opts.findIndex(o=>o.ok),plan.answerSlot%5,'answer slot is kept');
  assert.ok(authoredQuestionValid(q,AUTHORED_OWNER),'question stays a valid reviewed bank item');
  for(const o of q.opts.filter(o=>!o.ok))assert.ok(o.reason,'every wrong option explains itself');
  ready.push(q);shown.push(q);
  learner.words[target.w].problemHistory.push({word:target.w,signature:q.signature,context:q.ctx,options:q.opts.map(o=>o.t)});
 }
 return shown;
}

let repeatSame=0,repeatTotal=0,changed=0;
for(const target of words){
 const shown=play(target,6);
 const byType=new Map();
 for(const q of shown){
  const wrong=q.opts.filter(o=>!o.ok).map(o=>clean(o.t));
  if(q.type==='mc_context'){
   const before=byType.get(q.type)||[];
   for(const prev of before){repeatTotal++;if(wrong.filter(t=>prev.includes(t)).length>=3)repeatSame++}
   byType.set(q.type,[...before,wrong]);
  }
  if(q.distractorVariety){changed++;assert.equal(q.distractorVariety.policy,DISTRACTOR_VARIETY_POLICY)}
  for(const o of q.opts.filter(o=>!o.ok&&!o.ok))if(q.distractorVariety&&q.type==='mc_usage'&&!pool.some(p=>p.w.w===target.w&&p.opts.some(x=>x.t===o.t)))
   assert.ok(!clean(o.t).includes(clean(target.w).replace(/다$/,'')),'new scenes never name the target');
 }
}
assert.ok(changed>0,'repeat questions receive new distractors');
assert.ok(repeatSame/Math.max(1,repeatTotal)<.2,`repeated word-choice sets stay rare (${repeatSame}/${repeatTotal})`);

// First-exposure scene questions: fewer "only the correct one is long" and "~만" cues.
let longestBefore=0,longestAfter=0,weakBefore=0,weakAfter=0,n=0;
for(const q of pool.filter(q=>q.type==='mc_usage')){
 const after=varyDistractors(structuredClone(q),{pool,ready:[],seed:'x'});
 const len=o=>clean(o.t).length,correct=x=>len(x.opts.find(o=>o.ok));
 n++;
 if(q.opts.filter(o=>!o.ok).every(o=>len(o)<correct(q)))longestBefore++;
 if(after.opts.filter(o=>!o.ok).every(o=>len(o)<correct(after)))longestAfter++;
 weakBefore+=q.opts.filter(o=>!o.ok&&weakDistractor(o.t)).length;
 weakAfter+=after.opts.filter(o=>!o.ok&&weakDistractor(o.t)).length;
 assert.equal(after.signature,q.signature);assert.equal(after.opts.find(o=>o.ok).t,q.opts.find(o=>o.ok).t);
}
assert.ok(longestAfter<longestBefore,'correct scene is less often the only long option');
assert.ok(weakAfter<=weakBefore,'weak "~만" options do not increase');

// The questions just answered never lend their scene or word as a wrong option.
{
 const usage=pool.filter(q=>q.type==='mc_usage');
 const recent=[...new Map(usage.map(q=>[q.w.w,q])).values()].slice(0,6);
 const recentScenes=new Set(recent.map(q=>clean(q.opts.find(o=>o.ok).t))),recentNames=new Set(recent.map(q=>clean(q.w.w)));
 let checked=0;
 for(const q of pool.filter(q=>q.type.startsWith('mc_')&&!recent.some(r=>r.w.w===q.w.w))){
  const history=[{word:q.w.w,signature:'old',context:'',options:q.opts.map(o=>o.t)}];
  const after=varyDistractors(structuredClone(q),{history,pool,ready:recent,seed:'recent'});
  if(after===q)continue;checked++;
  for(const o of after.opts.filter(o=>!o.ok))assert.ok(!recentScenes.has(clean(o.t))&&!recentNames.has(clean(o.t)),'recent answers are not reused as distractors');
 }
 assert.ok(checked>0,'recent-answer exclusion exercised');
}

// Scenes already answered as correct earlier would make the one unfamiliar
// scene the answer, so unseen scenes are used first.
{
 const usage=[...new Map(pool.filter(q=>q.type==='mc_usage').map(q=>[q.w.w,q])).values()];
 const answered=usage.slice(0,4),later=usage.slice(4,10),spentScenes=new Set(answered.map(q=>clean(q.opts.find(o=>o.ok).t)));
 let fromSpent=0,fromFresh=0;
 for(const q of pool.filter(q=>q.type==='mc_usage'&&![...answered,...later].some(a=>a.w.w===q.w.w))){
  const history=[{word:q.w.w,signature:'old',context:'',options:[]}];
  const after=varyDistractors(structuredClone(q),{history,pool,ready:[...answered,...later],seed:'spent'});
  for(const o of after.opts.filter(o=>!o.ok&&!q.opts.some(x=>x.t===o.t)))spentScenes.has(clean(o.t))?fromSpent++:fromFresh++;
 }
 assert.ok(fromFresh>fromSpent,`unseen scenes come first (${fromFresh} fresh, ${fromSpent} answered)`);
}

// Reading passages: unrelated first-grade options are swapped for words near
// the target's band; same-field confusables and the target stay.
{
 const catalog=rows.map(r=>calibratedWord({w:r.word,d:r.definition,band:r.band,cat:r.domain,source:'fixed'}));
 const ledger=catalog.find(w=>w.w==='가계부');
 if(ledger){
  const swapped=levelWordOptions(ledger,['연필','상자','수건','문'],catalog,{context:'이번 달 집에 들어온 돈과 나간 돈을 모아 적은 장부예요.',seed:'r'});
  assert.equal(swapped.length,4);assert.equal(new Set(swapped).size,4);
  for(const t of swapped){const w=catalog.find(x=>x.w===t);assert.ok(w&&Math.abs(w.band-ledger.band)<=1,'reading options match the target band');assert.ok(!ledger.d.includes(t),'words from the target meaning are not options')}
 }
 const conflict=catalog.find(w=>w.w==='갈등');
 if(conflict)assert.deepEqual(levelWordOptions(conflict,['우정','양보','배려심','애정'],catalog,{seed:'r'}),['우정','양보','배려심','애정'],'same-field confusables stay');
}

// Non-choice questions and missing sources are left untouched.
const sentence={w:words[0],type:'subjective_use',opts:[]};
assert.equal(varyDistractors(sentence,{pool}),sentence);
const lone=pool.find(q=>q.type==='mc_usage');
assert.equal(varyDistractors(lone,{pool:[lone]}),lone);

console.log(`Distractor variety verified: ${changed} repeat questions varied, repeated word sets ${repeatSame}/${repeatTotal}, correct-longest ${longestBefore}→${longestAfter}/${n}, weak options ${weakBefore}→${weakAfter}.`);
