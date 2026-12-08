// Reviewed bank items for one word share the same four confusable concepts, so a
// learner who sees the word again can answer by elimination. This module swaps
// repeated or weak wrong options for other reviewed words' scenes or words while
// keeping the correct option, the question signature and five unique options.
export const DISTRACTOR_VARIETY_POLICY='distractor-variety-12.16.86';

const clean=text=>String(text||'').normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu,'');
const plain=text=>String(text||'').trim().replace(/[.。]\s*$/,'');
const bigrams=text=>{const s=clean(text),out=new Set();for(let i=0;i<s.length-1;i++)out.add(s.slice(i,i+2));return out};
function coverage(text,reference){
 const ref=bigrams(reference);if(!ref.size)return 0;
 const own=bigrams(text);let hit=0;for(const g of ref)if(own.has(g))hit++;
 return hit/ref.size;
}
function hash(text){let h=2166136261;for(const ch of String(text))h=Math.imul(h^ch.codePointAt(0),16777619);return h>>>0}
function stems(word){
 const w=String(word||'');const out=[w];
 if(w.length>=3&&w.endsWith('다'))out.push(w.slice(0,-1));
 if(w.length>=4&&w.endsWith('하다'))out.push(w.slice(0,-2));
 return out.filter(s=>s.length>=2);
}
const isPredicate=word=>String(word||'').length>=2&&String(word).endsWith('다');
// "온도계를 보기만 해요" style options are eliminated without knowing the target.
export function weakDistractor(text){return /[가-힣]만(\s|$)|[가-힣]만[.요]*$/.test(String(text||'').trim())}
function related(a,b){
 if(!a?.w||!b?.w||a.w===b.w||a.w.includes(b.w)||b.w.includes(a.w))return true;
 // A word named in the other's meaning (가계부: 수입과 지출) is a near answer.
 if(String(a.d||'').includes(b.w)||String(b.d||'').includes(a.w))return true;
 if(a.cat&&b.cat&&a.cat===b.cat)return true;
 return coverage(a.d,b.d)>.35||coverage(b.d,a.d)>.35;
}
function priorChoices(history=[],related=[]){
 const texts=new Set(),items=[];
 for(const h of history)if(h?.options?.length){items.push(h.signature||'');for(const t of h.options)texts.add(clean(t))}
 for(const q of related)if(q?.opts?.length){items.push(q.signature||'');for(const o of q.opts)texts.add(clean(o.t))}
 return {texts,count:items.length};
}
function contextReason(choice,target){
 return `고른 보기 ‘${choice.w}’의 뜻은 ‘${plain(choice.d)}’입니다. 이 글에서 필요한 뜻은 ‘${plain(target.d)}’입니다. 두 뜻의 차이를 보면 정답은 ‘${target.w}’입니다.`;
}
function usageReason(text,source,target,correct){
 return `고른 보기는 ‘${plain(text)}’입니다. 이 장면은 ‘${source.w}’(${plain(source.d)})에 어울리는 장면이에요. 이 문제에서는 목표 어휘 ‘${target.w}’의 뜻(‘${plain(target.d)}’)까지 살펴야 해요. 정답 보기 ‘${plain(correct)}’에는 이 조건이 드러나요. 두 장면이 무엇을 하고 있는지 비교해 보세요.`;
}
function mixOrder(opts,seed){
 return opts.map(o=>[hash(seed+'|'+o.t),o]).sort((a,b)=>a[0]-b[0]).map(([,o])=>o);
}

// Replaces word options that the learner already saw for this target.
function varyContext(q,target,prior,sources,seed){
 const correct=q.opts.find(o=>o.ok),wrong=q.opts.filter(o=>!o.ok);
 const seen=wrong.filter(o=>prior.texts.has(clean(o.t)));
 if(prior.count<1||seen.length<2)return null;
 const taken=new Set(q.opts.map(o=>clean(o.t))),ctx=clean(q.ctx);
 const picks=[];
 for(const w of sources){
  if(picks.length>=seen.length)break;
  const key=clean(w.w);
  if(!key||taken.has(key)||prior.texts.has(key)||ctx.includes(key)||related(w,target)||isPredicate(w.w)!==isPredicate(target.w)||String(w.d||'').includes(target.w))continue;
  taken.add(key);picks.push(w);
 }
 // Keep one reviewed confusable when every wrong option was seen before.
 const replaceable=seen.slice().sort((a,b)=>hash(seed+a.t)-hash(seed+b.t)).slice(0,Math.min(picks.length,wrong.length-1));
 if(!replaceable.length)return null;
 const drop=new Set(replaceable.map(o=>o.t));
 const next=[...wrong.filter(o=>!drop.has(o.t)),...picks.slice(0,replaceable.length).map(w=>({t:w.w,ok:false,reason:contextReason(w,target)}))];
 return {opts:[correct,...mixOrder(next,seed)],replaced:replaceable.length};
}

// Mixes other reviewed words' correct scenes into a target's scene options so
// repeats show new wrong scenes and the correct scene is not the lone long one.
function varyUsage(q,target,prior,scenes,seed){
 const correct=q.opts.find(o=>o.ok),wrong=q.opts.filter(o=>!o.ok),length=clean(correct.t).length;
 if(!length)return null;
 const repeat=prior.count>0;
 const fits=text=>{const n=clean(text).length;return n>=length*.7&&n<=length*1.4};
 const taken=new Set(q.opts.map(o=>clean(o.t))),sourcesUsed=new Set();
 const candidates=[];
 for(const s of scenes){
  const key=clean(s.text);
  if(!key||taken.has(key)||prior.texts.has(key)||sourcesUsed.has(s.word.w)||!fits(s.text)||related(s.word,target))continue;
  if(stems(target.w).some(stem=>key.includes(clean(stem))))continue;
  if(coverage(s.text,target.d)>.25||coverage(s.text,correct.t)>.4)continue;
  sourcesUsed.add(s.word.w);taken.add(key);candidates.push(s);
 }
 if(!candidates.length)return null;
 const near=o=>Math.abs(clean(o.t).length-length);
 const keep=wrong.filter(o=>!weakDistractor(o.t)&&!prior.texts.has(clean(o.t)))
  .sort((a,b)=>repeat?hash(seed+a.t)-hash(seed+b.t):near(a)-near(b));
 let kept=keep.slice(0,repeat?2:4);
 // The correct scene should not be the only long option.
 const longest=()=>[...kept].every(o=>clean(o.t).length<length);
 const slots=()=>4-kept.length;
 const longCandidate=candidates.filter(s=>clean(s.text).length>=length).sort((a,b)=>a.spent-b.spent)[0];
 if(!repeat&&kept.length===4&&longest()&&longCandidate){
  kept=kept.sort((a,b)=>clean(b.t).length-clean(a.t).length).slice(0,3);
 }
 if(slots()===0)return null;
 const ordered=[...candidates].sort((a,b)=>(a===longCandidate?-1:b===longCandidate?1:0)||(a.spent-b.spent)||Math.abs(clean(a.text).length-length)-Math.abs(clean(b.text).length-length)||hash(seed+a.text)-hash(seed+b.text));
 const added=ordered.slice(0,slots());
 // Not enough fresh scenes: refill from the original options rather than fail.
 for(const o of wrong)if(kept.length+added.length<4&&!kept.includes(o)&&!weakDistractor(o.t))kept.push(o);
 for(const o of wrong)if(kept.length+added.length<4&&!kept.includes(o))kept.push(o);
 const replaced=added.length;
 if(!replaced)return null;
 const next=[...kept,...added.map(s=>({t:s.text,ok:false,reason:usageReason(s.text,s.word,target,correct.t)}))];
 return {opts:[correct,...mixOrder(next,seed)],replaced};
}

// Words in the last few questions are still fresh in mind: their scenes and
// names would be eliminated from memory instead of from meaning.
const RECENT_QUESTIONS=6;
function recentWords(ready=[]){return new Set(ready.slice(-RECENT_QUESTIONS).map(q=>q?.w?.w).filter(Boolean))}
export function sceneSources(target,pool=[],ready=[]){
 const shown=new Set(ready.map(q=>q?.signature).filter(Boolean)),recent=recentWords(ready);
 const out=[],seen=new Set();
 for(const q of [...ready,...pool]){
  if(q?.type!=='mc_usage'||!q.w?.w||q.w.w===target.w||recent.has(q.w.w)||q.opts?.length!==5)continue;
  const ok=q.opts.filter(o=>o.ok);if(ok.length!==1)continue;
  const key=clean(ok[0].t);if(seen.has(key))continue;seen.add(key);
  out.push({text:ok[0].t,word:q.w,spent:shown.has(q.signature)?1:0});
 }
 // Unseen scene texts first, even for a word already answered with another scene.
 return out.sort((a,b)=>a.spent-b.spent);
}
export function wordSources(target,pool=[],ready=[],catalog=[]){
 const out=new Map(),recent=recentWords(ready);
 for(const w of [...ready.map(q=>q?.w),...pool.map(q=>q?.w),...catalog])if(w?.w&&w.d&&w.w!==target.w&&!recent.has(w.w)&&!out.has(w.w))out.set(w.w,w);
 const band=Number(target.band);
 return [...out.values()].filter(w=>!Number.isFinite(band)||!Number.isFinite(Number(w.band))||Math.abs(Number(w.band)-band)<=1.5)
  .sort((a,b)=>hash(target.w+a.w)-hash(target.w+b.w));
}

// Returns a new question, or the same object when nothing safe can change.
export function varyDistractors(q,{history=[],related=[],pool=[],ready=[],catalog=[],seed=''}={}){
 if(!q?.w?.w||!['mc_context','mc_usage'].includes(q.type)||q.opts?.length!==5||q.opts.filter(o=>o.ok).length!==1)return q;
 const prior=priorChoices(history,related),target=q.w,key=`${seed}|${q.signature||''}|${prior.count}`;
 const change=q.type==='mc_context'
  ?varyContext(q,target,prior,wordSources(target,pool,ready,catalog),key)
  :varyUsage(q,target,prior,sceneSources(target,pool,ready),key);
 if(!change||change.opts.length!==5||new Set(change.opts.map(o=>o.t)).size!==5||change.opts.filter(o=>o.ok).length!==1)return q;
 return {...q,opts:change.opts,distractorVariety:{policy:DISTRACTOR_VARIETY_POLICY,replaced:change.replaced}};
}

// Reading passages reuse a bank item's word options, and some of those are
// first-grade words (연필, 상자, 수건) that a reader rules out without reading.
// Options more than one band easier than the target are swapped for unrelated
// words near the target's band; the target and passage stay unchanged.
export function levelWordOptions(target,options,catalog=[],{context='',seed=''}={}){
 const band=Number(target?.band);
 if(!target?.w||!Number.isFinite(band)||!Array.isArray(options))return options;
 const known=new Map(catalog.filter(w=>w?.w).map(w=>[w.w,w]));
 // Same-field confusables (갈등: 우정, 양보) stay even when easier: they teach the contrast.
 const easy=o=>{const w=known.get(o);return !w||!Number.isFinite(Number(w.band))||Number(w.band)<band-1&&w.cat!==target.cat};
 const weak=options.filter(o=>o!==target.w&&easy(o));
 if(!weak.length)return options;
 const taken=new Set(options.map(clean)),ctx=clean(context);
 const picks=catalog.filter(w=>{
  const key=clean(w?.w);
  return key&&w.d&&!taken.has(key)&&!ctx.includes(key)&&Math.abs(Number(w.band)-band)<=1&&!related(w,target)&&
   isPredicate(w.w)===isPredicate(target.w)&&!String(w.d).includes(target.w);
 }).sort((a,b)=>hash(seed+a.w)-hash(seed+b.w));
 const swap=new Map();
 for(const o of weak){const w=picks.shift();if(!w)break;swap.set(o,w.w)}
 const next=options.map(o=>swap.get(o)||o);
 return new Set(next).size===next.length?next:options;
}
