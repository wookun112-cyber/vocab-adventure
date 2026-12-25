import {AUTHORED_OWNER,AUTHORED_REVISION,authoredQuestionValid} from './lib/authored-policy.js';
import {sentenceUseQuestionValid} from './lib/sentence-use-template.js';
import {DELIVERY_POLICY,localPracticeQuestion} from './lib/local-delivery.js';
import * as studyHistory from './lib/study-history.js';import {READING_EXPOSURE_POLICY,readingPassageById,prepareReadingExposure,prepareGuidedReading,chooseGuidedReading,chooseSupplementalReading,recordedExposure} from './lib/reading-exposure.js';
import {DAILY_POLICY,MINIMUM_STUDY_POLICY,MINIMUM_STUDY_MS,minimumStudyReached,buildDailyPlan,usageCompleted,usageLessonComplete,nextUsagePlan,applyPendingReviewPolicy,masteryWork,masteryChoiceQuestion,masteryChoiceValid,spacedMasteryRetries} from './lib/daily-practice.js';
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {adaptiveNewCount,weeklyDelayedRecall,BACKLOG_LIGHT,sentenceScaffold,reviewBacklog,predictedRecall,wordDifficulty,DAILY_EXPOSURE_CAP,earlyCheckDue,recordEarlyCheck,EARLY_CHECK_LIMIT,spreadTie,copiedUsageExample,SENTENCE_CYCLE_POLICY,CORRECT_COOLDOWN_POLICY,wordOnCooldown,applyCorrectCooldown,GUIDED_LEARNING_POLICY,guidedStudyBudget,LEARNING_MODEL,QUESTION_POLICY,LEARNING_TYPES,LEARNING_LABELS,STAGE_LABELS,learningDay,dateAfter,daysBetween,studyBudget,buildLearningPlan,masteryConfirmed,recordLearningEvidence,researchSchedule,updateLearningLevels,SESSION_LEVEL_POLICY,REALTIME_LEVEL_POLICY,initRealtimeLevel,observeRealtimeLevel,realtimeTargetBand,reconcileLevelBackfill,presentWrittenQuestion,sentenceWritingTask,sentenceSenseCue,SENTENCE_MASTERY_POLICY,SENTENCE_MASTERY_SCHEDULE_REVISION,VOCABULARY_VARIETY_REVISION,diverseVocabulary,sentenceMasteryDue,sentenceMasterySchedule,scheduleSentenceMastery,summarizeEvidence,isLearningTarget,selectLevelReviews,selectDailyTargets,COVERAGE_POLICY,RETENTION_POLICY,isCoveragePlan,lowerVocabularyBacklog,vocabularyUsageConfirmed,syncUnfinishedUsage,SELECTION_POLICY,inTargetBand,calibratedWord,vocabularyBand,REVIEW_POLICY,MIN_VOCABULARY_BAND,VOCABULARY_POLICY,isRetiredVocabulary,isRecordedVocabulary,ESSENTIAL_VOCABULARY,sinoKoreanMeaning,sinoKoreanConnection,STABLE_BASELINE_POLICY,stableBaselineLevel,vocabularyMasteryStatus,curriculumMasterySummary} from './lib/learning-model.js';
const SUPABASE_URL='https://qhqumfgbbsurgmlpyira.supabase.co';
const SUPABASE_KEY='sb_publishable_c7R0cHF0-lY7D7MA9xJoog_x6BLpUMN';
const AUTH_LOGIN_TIMEOUT_MS=12000;
async function authFetch(input,options={}){
 const url=new URL(typeof input==='string'?input:input?.url||String(input));
 if(url.origin!==SUPABASE_URL||url.pathname!=='/auth/v1/token'||url.searchParams.get('grant_type')!=='password')return fetch(input,options);
 const controller=new AbortController(),signal=options.signal||input?.signal;
 const abort=()=>controller.abort(signal.reason);
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(()=>controller.abort(),AUTH_LOGIN_TIMEOUT_MS);
 try{return await fetch(input,{...options,signal:controller.signal})}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
const sb=createClient(SUPABASE_URL,SUPABASE_KEY,{global:{fetch:authFetch}});
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const today=()=>learningDay();
const dayOffset=n=>dateAfter(today(),n);
const isDue=date=>!date||date<=today();

const SEED_WORDS=[
{w:'근거',d:'생각이나 주장을 뒷받침하는 까닭이나 자료',pair:'주장',cat:'사고',lv:2},
{w:'객관적',d:'개인의 느낌보다 확인 가능한 사실을 바탕으로 하는',pair:'주관적',cat:'사고',lv:3},
{w:'구체적',d:'내용이 자세하고 분명한',cat:'국어',lv:2},
{w:'예측',d:'근거나 정보를 바탕으로 앞으로를 미리 판단함',pair:'추측',cat:'사고',lv:3},
{w:'추측',d:'확실한 근거가 부족한 상태에서 짐작함',pair:'예측',cat:'사고',lv:3},
{w:'결과',d:'어떤 원인이나 행동 뒤에 생긴 일',pair:'원인',cat:'사고',lv:2},
{w:'원인',d:'어떤 일이 생기게 만든 까닭',pair:'결과',cat:'사고',lv:2},
{w:'비교',d:'둘 이상의 공통점과 차이점을 살펴봄',pair:'대조',cat:'국어',lv:3},
{w:'대조',d:'서로 다른 점이 뚜렷하게 드러나도록 견주어 봄',pair:'비교',cat:'국어',lv:3},
{w:'주장',d:'자신의 생각이나 의견을 내세움',pair:'근거',cat:'국어',lv:3},
{w:'사실',d:'실제로 있었거나 확인할 수 있는 일',pair:'의견',cat:'국어',lv:2},
{w:'의견',d:'어떤 일에 대한 사람의 생각이나 판단',pair:'사실',cat:'국어',lv:2},
{w:'의도',d:'어떤 행동을 하려고 마음먹은 목적이나 생각',pair:'결과',cat:'사고',lv:3},
{w:'상속',d:'사망한 사람의 재산이나 권리를 이어받는 것',pair:'증여',cat:'사회',lv:4},
{w:'증여',d:'살아 있는 사람이 재산을 대가 없이 주는 것',pair:'상속',cat:'사회',lv:4},
{w:'영향',d:'어떤 것이 다른 것에 미치는 작용',cat:'사회',lv:2},
{w:'변화',d:'이전과 달라짐',cat:'과학',lv:2},
{w:'관찰',d:'대상을 자세히 살펴보고 알아봄',cat:'과학',lv:2},
{w:'특징',d:'다른 것과 구별되게 하는 성질',cat:'국어',lv:2},
{w:'과정',d:'일이 진행되어 가는 순서나 단계',cat:'사고',lv:2},
{w:'해석',d:'말이나 자료의 뜻을 풀어 이해함',cat:'국어',lv:4},
{w:'맥락',d:'말이나 글이 앞뒤로 이어지는 관계와 상황',cat:'국어',lv:4},
{w:'타당하다',d:'이치에 맞고 옳다고 받아들일 만하다',cat:'사고',lv:4},
{w:'반박',d:'다른 사람의 주장이나 의견이 옳지 않다고 근거를 들어 말함',cat:'국어',lv:4},
{w:'요약',d:'중요한 내용을 짧게 줄여 정리함',cat:'국어',lv:3},
{w:'공통점',d:'둘 이상의 대상이 함께 가진 점',cat:'국어',lv:2},
{w:'차이점',d:'서로 같지 않은 점',cat:'국어',lv:2},
{w:'조건',d:'어떤 일이 이루어지기 위해 필요한 사항',cat:'수학',lv:3},
{w:'기준',d:'판단하거나 비교할 때 바탕이 되는 것',cat:'사고',lv:3},
{w:'효율',d:'들인 노력이나 시간에 비해 얻는 결과의 정도',cat:'생활',lv:4}
].map(x=>({...x,band:x.band||x.lv||3,source:'seed',example:x.example||'',contrast:x.contrast||''}));
const BAND_NAMES={1:'기초 1',2:'기초 2',3:'기초 3',4:'확장 4',5:'확장 5',6:'확장 6',7:'심화 7',8:'심화 8',9:'심화 9'};
const bandLabel=v=>BAND_NAMES[clamp(Math.round(Number(v)||3),1,9)];
const FIXED_CACHE=new Map();
let WORDS=[...SEED_WORDS,...Object.entries(ESSENTIAL_VOCABULARY).filter(([w])=>!SEED_WORDS.some(s=>s.w===w)).map(([w,x])=>({w,...x,source:'fixed'}))];
const byWord=w=>WORDS.find(x=>x.w===w);
const freshWord=()=>({
 seen:0,correct:0,wrong:0,assisted:0,streak:0,days:[],level:1,mastered:false,last:null,types:{},confusions:[],
 independentCorrect:0,contextSuccess:0,targetRecall:0,recallDays:[],hintedCorrect:0,revealed:0,
 usedPassageKeys:[],problemHistory:[],contextKeys:[],reviewStage:0,nextReviewAt:null,lastReviewAt:null,supportLevel:0,introducedAt:null
});
const hydrateWordState=raw=>{
 const x={...freshWord(),...(raw||{})};
 x.days=Array.isArray(x.days)?x.days:[];
 x.recallDays=Array.isArray(x.recallDays)?x.recallDays:[];
 x.contextKeys=Array.isArray(x.contextKeys)?x.contextKeys:[];
 x.usedPassageKeys=Array.isArray(x.usedPassageKeys)?x.usedPassageKeys:[];
 x.problemHistory=Array.isArray(x.problemHistory)?x.problemHistory:[];
 x.confusions=Array.isArray(x.confusions)?x.confusions:[];
 x.types=x.types&&typeof x.types==='object'?x.types:{};
 return x;
};

// Exploration levels reward practice; school-stage difficulty remains independent.
const CHARACTERS=[
 ['puppy','구름 강아지','#f2c78e','dog'],['dragon','불꽃 드래곤','#86cba7','horn'],
 ['cat','달빛 고양이','#baacf0','cat'],['fox','햇살 여우','#f3aa75','cat'],
 ['bear','꿀곰','#cba580','round'],['panda','대나무 판다','#ecedf4','panda'],
 ['rabbit','별토끼','#e8bcdf','long'],['wolf','눈꽃 늑대','#9fb9ce','cat'],
 ['lion','용기 사자','#edc16c','lion'],['tiger','번개 호랑이','#eda875','tiger'],
 ['frog','초록 개구리','#a1d887','frog'],['slime','젤리 슬라임','#9edbcf','slime'],
 ['robot','탐험 로봇','#a6c8ed','robot'],['monster','꼬마 몬스터','#b3a6e5','horn'],
 ['owl','지혜 부엉이','#c6aa8c','owl'],['penguin','얼음 펭귄','#a3b9d3','penguin'],
 ['chick','콩알 병아리','#f3d37c','chick'],['koala','나무 코알라','#b6c2cc','round'],
 ['unicorn','꿈빛 유니콘','#d7bce9','unicorn'],['dino','숲속 공룡','#a8cf8a','dino']
].map(([id,name,color,shape])=>({id,name,color,shape}));
const DEFAULT_CHARACTERS={ayoung:'puppy',inseong:'dragon',guest:'robot',test:'robot'};
const EVOLUTION_FORMS=[
 ['씨앗','#a5b4ca','잠든 아기 · 큰 얼굴과 포근한 이불'],['새싹','#70bc9b','통통한 새싹 · 앉은 몸과 짧은 발'],['견습','#66a8d8','직립 견습 · 두 발로 선 탐험가'],
 ['모험가','#6f90de','달리는 모험가 · 펄럭이는 망토'],['수호자','#a187da','넓은 수호자 · 커다란 방패와 어깨'],['정예','#d580af','긴 체형의 정예 · 투구와 전신 갑옷'],
 ['영웅','#e6a16c','날개 달린 영웅 · 네 발의 비행수'],['별빛','#e3b85d','떠오른 별빛 · 영혼 꼬리와 마법 구슬'],['전설','#d4a44b','왕실의 전설 · 웅장한 몸과 왕관'],
 ['궁극','#9174dd','은하의 궁극 · 네 날개와 빛의 핵']
].map(([name,color,feature],i)=>({stage:i+1,name,color,feature,minRank:91-i*10,maxRank:100-i*10}));
const evolutionForRank=rank=>clamp(11-Math.ceil(clamp(Number(rank)||100,1,100)/10),1,10);
function evolutionState(c){
 const raw=c.characterEvolution||{},unlockedStage=clamp(Math.floor(Number(raw.unlockedStage)||1),1,10);
 return {version:1,unlockedStage,equippedStage:clamp(Math.floor(Number(raw.equippedStage)||unlockedStage),1,unlockedStage),bestRank:Number.isInteger(raw.bestRank)&&raw.bestRank>=1&&raw.bestRank<=100?raw.bestRank:null,awardedAt:Number.isFinite(Date.parse(raw.awardedAt))?raw.awardedAt:null};
}
let characterSvgSequence=0;
function characterSvg(id,evolution=1,look={}){
 const a=CHARACTERS.find(x=>x.id===id)||CHARACTERS[0],c=a.color,k=a.shape,stage=clamp(Math.floor(Number(evolution)||1),1,10),form=EVOLUTION_FORMS[stage-1];
 const uid='evo-'+(++characterSvgSequence),power=['horn','dino','robot','lion','tiger'].includes(k)||a.id==='wolf',bird=['owl','penguin','chick'].includes(k);
 const tint=(hex,amount)=>'#'+hex.slice(1).match(/../g).map(v=>{const n=parseInt(v,16);return Math.round(amount>=0?n+(255-n)*amount:n*(1+amount)).toString(16).padStart(2,'0')}).join('');
 const accent=({rose:'#eb86b3',ocean:'#518dd1',forest:'#479e83',royal:'#8670d2'})[look.outfit]||form.color,paint=name=>`url(#${uid}-${name})`,outline=tint(c,-.3);
 const defs=`<defs><radialGradient id="${uid}-skin" cx="32%" cy="22%" r="85%"><stop stop-color="${tint(c,.62)}"/><stop offset=".6" stop-color="${c}"/><stop offset="1" stop-color="${tint(c,-.18)}"/></radialGradient><linearGradient id="${uid}-metal" x2=".8" y2="1"><stop stop-color="${tint(accent,.55)}"/><stop offset=".45" stop-color="${accent}"/><stop offset="1" stop-color="${tint(accent,-.3)}"/></linearGradient><linearGradient id="${uid}-gold" x2=".3" y2="1"><stop stop-color="#fff3b4"/><stop offset=".5" stop-color="#f3cf72"/><stop offset="1" stop-color="#b98036"/></linearGradient><linearGradient id="${uid}-wing" x2="1" y2="1">${(stage===10?['#9be8f1','#baa9ef','#f3aad0','#ffe99a']:['#fff5d0',tint(accent,.4),accent]).map((color,i,arr)=>`<stop offset="${i/(arr.length-1)}" stop-color="${color}"/>`).join('')}</linearGradient><radialGradient id="${uid}-aura"><stop offset=".2" stop-color="${accent}" stop-opacity=".02"/><stop offset=".7" stop-color="${accent}" stop-opacity=".3"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs>`;
 const star=(x,y,r,color='#f3cf72')=>`<path d="M${x} ${y-r}l${r*.3} ${r*.7} ${r*.7} ${r*.3}-${r*.7} ${r*.3}-${r*.3} ${r*.7}-${r*.3}-${r*.7}-${r*.7}-${r*.3} ${r*.7}-${r*.3}Z" fill="${color}"/>`;
 const orb=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${paint('wing')}" stroke="#ffedb5" stroke-width="2"/>${star(x,y,r*.6,'#fff9e1')}`;
 const limb=(x,y,rx,ry,rotation=0)=>{
  const transform=`rotate(${rotation} ${x} ${y})`,fill=a.id==='panda'&&rx<22?'#3d4f60':a.id==='penguin'?'#435c75':paint('skin');
  if(a.id==='robot')return `<g transform="${transform}"><rect x="${x-rx}" y="${y-ry}" width="${rx*2}" height="${ry*2}" rx="${Math.min(rx,ry)*.4}" fill="${paint('skin')}" stroke="#56758e" stroke-width="1.5"/><path d="M${x-rx*.65} ${y+ry*.5}h${rx*1.3}" stroke="#e0edf4" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${Math.min(rx,ry)*.25}" fill="#7292a9" stroke="#c9e5ea" stroke-width="1"/></g>`;
  if(bird&&ry>rx*1.5&&x!==100)return `<path d="M${x-rx} ${y-ry}q${rx*2} ${-ry*.3} ${rx*2} ${ry}l-${rx*.3} ${ry}q-${rx*1.8} ${-ry*.2}-${rx*1.7}-${ry}Z" transform="${transform}" fill="${a.id==='penguin'?'#3e5368':tint(c,-.16)}" stroke="${outline}" stroke-width="1.5"/>`;
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="${transform}" fill="${fill}" stroke="${outline}" stroke-width="1.5"/>`;
 };
 const wing=(x,y,scale=1)=>`<g transform="translate(${x} ${y}) scale(${scale})" fill="${paint('wing')}" stroke="${stage===10?'#efd27f':accent}" stroke-width="1.5"><path d="${power?'M0 15Q-32 0-58-60l21 10-3-29 23 24 6-24L9-9Z':'M0 15Q-60-1-61-62q25 4 34 29-8-24-1-42Q2-62 9-9Z'}"/><path d="M0 7-44-47M3-3-21-57M-4 13-39-13" stroke="#fff9e2" fill="none" stroke-width="1.5" opacity=".8"/></g>`;
 // Every stage has its own body geometry, posture and head-to-body ratio.
 const poses=[
  [100,121,1.23,100,154,0],[99,91,1.13,100,139,0],[100,66,.98,100,120,0],
  [94,65,.93,105,116,-12],[100,64,.96,100,124,0],[100,60,.82,100,112,0],
  [72,79,.85,114,126,-7],[100,64,.8,100,117,0],[100,62,.94,100,121,0],[100,68,.74,100,119,0]
 ];
 const [hx,hy,hs,bx,by,tilt]=poses[stage-1];
 let background=`<circle cx="100" cy="100" r="91" fill="${tint(c,.87)}"/>`;
 if(look.background==='garden')background='<circle cx="100" cy="100" r="94" fill="#e3f6e8"/><path d="M12 143q40-35 88 0 46-44 88 0v20q-85 58-176 0" fill="#a5d6b1"/><g fill="#fff2aa"><circle cx="34" cy="119" r="7"/><circle cx="164" cy="151" r="8"/><circle cx="153" cy="42" r="6"/></g><path d="M34 125v22m130 11v15" stroke="#5da775" stroke-width="3"/>';
 if(look.background==='moon')background='<circle cx="100" cy="100" r="94" fill="#293969"/><circle cx="153" cy="47" r="22" fill="#fff1b2"/><circle cx="163" cy="38" r="20" fill="#293969"/>'+[[30,50],[42,110],[163,117],[69,24],[171,80]].map(([x,y])=>star(x,y,3,'#d3e8ff')).join('');
 if(look.background==='sunset')background='<circle cx="100" cy="100" r="94" fill="#fde3db"/><circle cx="144" cy="59" r="27" fill="#ffbf94"/><path d="M11 135 48 93l43 48 36-29 62 25v24q-90 58-178 0" fill="#beabd8"/><path d="M16 161q67-26 170-9" stroke="#fbe2d5" stroke-width="5" fill="none"/>';
 if(look.background==='galaxy')background='<circle cx="100" cy="100" r="94" fill="#382858"/><ellipse cx="100" cy="105" rx="88" ry="35" transform="rotate(-30 100 105)" fill="#7460a3" opacity=".6"/>'+Array.from({length:17},(_,i)=>star(21+(i*41)%162,24+(i*53)%151,i%3===0?4:2,i%2?'#f4ccdf':'#a8e5f0')).join('');
 let back='',body='',front='';
 if(stage===1){body=limb(100,156,26,15)+`<path d="M65 153q34 24 71 0l-9 28H76Z" fill="${paint('metal')}"/><path d="M75 164q25 10 51 0" stroke="#fff" opacity=".7" fill="none" stroke-width="3"/>`;}
 if(stage===2){body=limb(100,142,34,30)+limb(72,166,17,10)+limb(128,166,17,10)+limb(69,137,10,22,-25)+limb(131,137,10,22,25);front=`<path d="m76 118 23 8 24-8-5 16H81Z" fill="${paint('metal')}"/><path d="m108 129 16 26 8-22" fill="${paint('metal')}"/>`;}
 if(stage===3){body=limb(100,122,25,33)+limb(79,174,14,12)+limb(121,174,14,12)+limb(70,116,10,25,15)+limb(130,116,10,25,-15);front=`<path d="M78 104q22 13 44 0v39H78Z" fill="${paint('metal')}" stroke="#fff" stroke-width="2"/>${star(100,123,10,'#fff4bc')}<path d="M80 154v12m40-12v12" stroke="${outline}" stroke-width="3"/>`;}
 if(stage===4){back=`<path d="M85 94 146 85 171 159l-45-9-62 23Z" fill="${paint('metal')}" stroke="#f2d998" stroke-width="2"/>`;body=`<g transform="rotate(-12 103 125)">${limb(103,125,27,34)}${limb(81,168,14,11)}${limb(133,160,14,11)}${limb(65,110,12,24,36)}${limb(140,111,12,25,-43)}</g>`;front=`<path d="m74 96 24 9 28-10-7 14-23 5Z" fill="${paint('gold')}"/>${orb(153,87,9)}<path d="M153 95v56" stroke="#8d795c" stroke-width="5" stroke-linecap="round"/>`;}
 if(stage===5){back=`<path d="M64 101 38 167l61-12 62 12-25-66" fill="${paint('metal')}"/>`;body=limb(100,128,37,32)+limb(72,170,19,13)+limb(128,170,19,13)+limb(55,119,15,26,-15)+limb(145,119,15,26,15);front=`<path d="M66 104 100 97l34 7-8 45-26 16-26-16Z" fill="${paint('metal')}" stroke="${paint('gold')}" stroke-width="3"/>${orb(100,124,13)}<path d="m36 117 23-10 22 11-4 30-18 19-19-19Z" fill="${paint('gold')}" stroke="#ac7c48" stroke-width="2"/>${star(59,135,12,accent)}`;}
 if(stage===6){back=`<path d="m72 81-34 93 35-19 27 26 30-24 33 19-34-95Z" fill="${paint('metal')}"/>`;body=`<path d="M76 91 100 85l24 6 12 45-19 12H83l-19-12Z" fill="${paint('metal')}" stroke="${paint('gold')}" stroke-width="3"/>${limb(77,158,13,25,8)}${limb(123,158,13,25,-8)}<path d="m58 94 22 6-12 24-22-14m96-16-22 6 12 24 22-14" fill="${paint('gold')}"/>${limb(51,125,12,22,10)}${limb(149,125,12,22,-10)}${orb(100,108,12)}<path d="m84 128 16 9 16-9" stroke="#f8e3aa" stroke-width="3" fill="none"/>`;front=`<path d="M71 45 79 20l21 8 21-8 8 25-14-8-15 7-15-7Z" fill="${paint('metal')}" stroke="${paint('gold')}" stroke-width="2"/>`;}
 if(stage===7){back=wing(121,97,.92)+wing(143,103,-.75);body=`<path d="M141 124q39 18 39-18l-9 7-6-16q31 22 13 48l-30 4" fill="${paint('skin')}" stroke="${outline}" stroke-width="2"/>${limb(111,125,49,29,-8)}${limb(69,155,13,22,12)}${limb(94,157,13,22,-6)}${limb(141,151,13,24,-15)}<path d="m72 109 34-10 39 16-9 17-33-9-24 3Z" fill="${paint('metal')}" stroke="#f1d48c" stroke-width="2"/>`;front=`<path d="m46 99 33 3 16-7-4 18-37 1Z" fill="${paint('gold')}"/>`;}
 if(stage===8){back=`<g class="evo-aura"><circle cx="100" cy="99" r="79" fill="${paint('aura')}"/><circle cx="100" cy="85" r="66" fill="none" stroke="${paint('gold')}" stroke-width="2" stroke-dasharray="8 5"/></g><path d="M66 107Q11 117 36 171q-8-47 44-24m54-40q55 10 30 64 8-47-44-24" fill="${paint('wing')}" opacity=".8"/>`;body=`<path d="M80 91q20 18 40 0 22 50-20 85-10-22-26-25 19-5 6-60Z" fill="${paint('wing')}" stroke="${accent}" stroke-width="2"/>${limb(62,113,10,27,55)}${limb(138,113,10,27,-55)}${orb(100,116,14)}<ellipse cx="100" cy="181" rx="40" ry="7" fill="none" stroke="${accent}" stroke-width="2"/>`;front=orb(41,104,11)+orb(159,104,11)+`<ellipse cx="100" cy="21" rx="27" ry="6" fill="none" stroke="${paint('gold')}" stroke-width="4"/>`;}
 if(stage===9){back=`<path d="m60 82-27 96 66-17 68 17-28-96Z" fill="${paint('metal')}" stroke="${paint('gold')}" stroke-width="3"/><path d="M45 169 61 104m94 65-16-65" stroke="#fff1ca" stroke-width="3"/>`;body=power?`${limb(100,128,42,37)}${limb(58,162,18,21,8)}${limb(142,162,18,21,-8)}${limb(100,139,27,35)}<path d="m65 103 35-10 35 10-10 32h-50Z" fill="${paint('gold')}" stroke="#b78a43" stroke-width="2"/>`:`<path d="M79 91q21 11 42 0l34 77q-54 26-109 0Z" fill="${paint('wing')}" stroke="${paint('gold')}" stroke-width="3"/><path d="M80 121 63 161m38-35v43m18-48 19 40" stroke="#fff4d1" stroke-width="3"/>${limb(66,111,11,27,30)}${limb(134,111,11,27,-30)}`;front=`<path d="m77 32-4-21 17 9L100 3l10 17 17-9-4 21Z" fill="${paint('gold')}" stroke="#ac7c40" stroke-width="2"/>${orb(100,25,6)}${orb(100,116,14)}<path d="M160 83v84" stroke="${paint('gold')}" stroke-width="5"/>${orb(160,74,13)}`;}
 if(stage===10){back=`<g class="evo-aura"><circle cx="100" cy="100" r="95" fill="${paint('aura')}"/><circle cx="100" cy="100" r="86" fill="none" stroke="${paint('gold')}" stroke-width="2"/><ellipse cx="100" cy="100" rx="96" ry="51" transform="rotate(-30 100 100)" fill="none" stroke="#b4dff1" stroke-width="2"/></g>`+wing(83,103,1.05)+wing(117,103,-1.05)+wing(85,143,.85)+wing(115,143,-.85)+`<path d="M72 146q-53-21-51 25 17-28 57 6m44-31q53-21 51 25-17-28-57 6" fill="${paint('wing')}" stroke="#f4dc96" stroke-width="2"/>`;body=`<path d="M80 91q20 13 40 0l14 37-17 29-17 28-17-28-17-29Z" fill="${paint('metal')}" stroke="${paint('gold')}" stroke-width="3"/>${limb(70,116,11,25,45)}${limb(130,116,11,25,-45)}${limb(84,158,10,20,18)}${limb(116,158,10,20,-18)}${orb(100,117,18)}<path d="m82 142 18 15 18-15" stroke="#fff0ba" stroke-width="3" fill="none"/>`;front=`<path d="m81 40-9-22 19 9 9-22 9 22 19-9-9 22Z" fill="${paint('gold')}" stroke="#b08144" stroke-width="2"/>${orb(100,31,6)}${orb(29,101,9)}${orb(171,101,9)}`;}
 // Hand-drawn species silhouettes, facial planes and markings; no shared round-face template.
 const species=a.id,cream='#fff2d7',dark='#34445c';
 let ears='',face='',detail='',muzzle='',eyeY=48,eyeX=[36,64],eyeColor=dark;
 const skin=paint('skin'),edge=outline;
 const ell=(x,y,rx,ry,fill,stroke='none',width=1.5)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
 const path=(d,fill,stroke='none',width=1.5)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
 const smile=(x=50,y=64)=>path(`M${x-8} ${y}q8 8 16 0`,'none',dark,2);
 const snout=(x=50,y=62,rx=16,ry=11,fill=cream)=>ell(x,y,rx,ry,fill)+path(`M${x-4} ${y-5}q4-3 8 0l-4 4Z`,dark)+path(`M${x} ${y-1}v4m0-1q-5 6-10 1m10-1q5 6 10 1`,'none',dark,1.6);
 const whiskers=path('M22 57 12 54m10 9-11 1m67-7 10-3m-10 9 11 1','none',dark,1.5);
 const furLines=path('m30 34 3-3m12 0 4-2m14 3 4-2','none',tint(c,-.22),1.3);
 const tooth=path('m43 69 4 7 3-7m4 0 3 7 4-7','#fff9e7');
 if(species==='puppy'){
  ears=path('M26 29Q10 29 10 46L8 67q2 15 13 9l10-19Z','#b68157', '#936842',1.5)+path('M74 29q16 0 16 17l2 21q-2 15-13 9L69 57Z','#b68157','#936842',1.5)+path('M16 39q-6 26 2 31m66-31q6 26-2 31','none','#d6ac83',3);
  face=path('M22 45q0-20 28-20t28 20l-1 20q-6 19-27 18T23 65Z',skin,edge);
  detail=ell(33,47,12,16,'#ce9a6d')+path('m43 29q-5-9 4-11 11 1 7 9','none','#c59261',2)+path('M43 31q8-4 15 1','none','#fff1d3',3);
  muzzle=snout(50,64,20,14)+ell(47,59,1.3,1,'white')+path('m34 62 1 0m1 5 1 0m28-5 1 0m-1 5 1 0','none','#ae8160',1.8)+(stage<5?path('M47 72h7q0 10-4 10t-3-10','#ef9caa'):'');
 }else if(species==='dragon'){
  ears=path('M24 36Q10 22 16 9q5 15 21 18m27 0q17-3 21-18 6 13-8 27','#f4cd89','#b98a49',2)+path('m16 10 9 18m60-18-10 18','none','#fff2c7',2)+path('m22 41-13-5 4 15-6 9 17 2m54-21 13-5-4 15 6 9-17 2',tint(c,-.16),edge);
  face=path('M24 38 36 27h28l12 11 4 24-12 17H32L20 62Z',skin,edge,1.8);
  detail=path('m42 31 8-9 8 9-8 7Zm-13 9 5-4 5 4-5 5m22-5 5-4 5 4-5 5',tint(c,-.25))+path('m31 38 4 0m27 0 4 0','none',tint(c,.6),2);
  muzzle=path('M31 56q19-9 38 0l4 12-9 10H36l-9-10Z',tint(c,.45),edge)+ell(37,60,2,1.5,'#478868')+ell(63,60,2,1.5,'#478868')+smile(50,69)+tooth;
 }else if(species==='cat'){
  ears=path('M22 42 16 9 40 27m20 0L84 9l-6 33',skin,edge,2)+path('m23 20 4 15 8-7m30 0 8 7 4-15','#eaa9c4');
  face=path('M25 35q25-16 50 0l6 18-5 20-12-3-14 12-14-12-12 3-5-20Z',skin,edge);
  detail=path('m43 28 7 10 7-10',tint(c,-.3))+path('m26 57 8 8-6 6m46-14-8 8 6 6',tint(c,.6));
  muzzle=snout(50,64,14,10,'#f8eafa')+whiskers;
 }else if(species==='fox'){
  ears=path('M21 40 16 6l27 25m14 0L84 6l-5 34',skin,edge,2)+path('m22 14 4 20 13-5m22 0 13 5 4-20','#664c53')+path('m27 24 3 8 7-3m26 0 7 3 3-8','#f7dac0');
  face=path('M25 33q25-12 50 0l14 27-18 11-21 14-21-14-18-11Z',skin,edge,1.5);
  detail=path('M15 57 30 61 42 70 50 80 58 70 70 61 85 57 71 75 50 86 29 75Z',cream)+path('m39 35 11 8 11-8',tint(c,-.1));
  muzzle=path('m44 68 6-3 6 3-6 6Z','#4c3b42')+path('M50 74v3m0-1q-4 4-8 0m8 0q4 4 8 0','none','#5b4245',1.5);eyeY=51;eyeColor='#624844';
 }else if(species==='bear'){
  ears=ell(25,31,14,15,'#b17b52',edge)+ell(75,31,14,15,'#b17b52',edge)+ell(25,31,8,9,'#dfbb95')+ell(75,31,8,9,'#dfbb95');
  face=path('M22 41q2-18 28-18t28 18l3 24q-8 19-31 19T19 65Z',skin,edge);
  detail=furLines+path('M28 35q6-5 11-4m22 0q6-1 11 4','none','#9b6f4f',2);
  muzzle=snout(50,65,20,14,'#efcea4')+ell(49,59,2,1,'#fff3dd');
 }else if(species==='panda'){
  ears=ell(25,29,14,15,'#344557')+ell(75,29,14,15,'#344557')+ell(25,29,7,8,'#63758a')+ell(75,29,7,8,'#63758a');
  face=path('M22 41q2-18 28-18t28 18l3 24q-8 19-31 19T19 65Z','#fbfaf3','#bdc5ca');
  detail=`<ellipse cx="34" cy="49" rx="12" ry="16" transform="rotate(24 34 49)" fill="#394c60"/><ellipse cx="66" cy="49" rx="12" ry="16" transform="rotate(-24 66 49)" fill="#394c60"/>`;
  muzzle=snout(50,66,15,11,'#fffdf2');eyeColor='#1d2b3c';
 }else if(species==='rabbit'){
  ears=path('M28 37Q13 2 26-5q13-5 18 36m12 0Q60-5 74-3q14 5-3 40',skin,edge,1.7)+path('M29 24q-9-20-2-24 7 2 10 25m27 0q4-23 9-22 7 5-3 25','#efb2d4');
  face=path('M24 43q5-17 26-17t26 17l3 20q-5 20-29 22T21 63Z',skin,edge);
  detail=path('m44 32 6-5 6 5','none','#fff4f9',3);
  muzzle=ell(42,64,10,8,'#fff5f7')+ell(58,64,10,8,'#fff5f7')+path('m45 59 5-3 5 3-5 5Z','#d47aa2')+path('M45 70h10v10H45Z','#fffdf2', '#bb9baa',1)+path('M50 71v8','none','#d8c2cd',1)+whiskers;
 }else if(species==='wolf'){
  ears=path('M21 39 19 10l25 19m12 0 25-19-2 29',skin,edge,2)+path('m25 18 3 16 10-4m24 0 10 4 3-16','#667c93');
  face=path('M25 33 35 24l15 6 15-6 10 9 4 13 8 9-9 4 8 10-13 2-10 12-13-6-13 6-10-12-13-2 8-10-9-4 8-9Z',skin,edge);
  detail=path('M29 50 39 59 50 56 61 59 71 50l7 16-14 12-14-6-14 6-14-12Z','#e3edf2')+path('M40 31 50 45 60 31',tint(c,-.33));
  muzzle=snout(50,67,15,9,'#f3f6f5')+path('m40 72 3 5 3-5m8 0 3 5 3-5','#fffef2');eyeColor='#43677a';
 }else if(species==='lion'){
  ears=path('M50 10 59 18 72 14 76 26 90 31 84 43 94 55 83 63 87 78 73 78 66 91 53 85 41 92 33 81 18 82 19 67 7 59 17 47 10 34 24 29 29 16 40 19Z','#bb803e','#926237',2)+path('m25 31 8 6m-10 27 11-3m32-24 8-6m-9 30 12 4m-35 14 4-10m14 10-3-10','none','#e8b363',2)+ell(26,36,9,10,'#ddab62')+ell(74,36,9,10,'#ddab62');
  face=path('M26 41q24-20 48 0l3 21q-5 20-27 20T23 62Z',skin,edge);
  detail=path('m42 32 8 8 8-8','#f5d187');muzzle=snout(50,65,19,13,'#ffe5ad')+path('m32 62 1 0m4 5 1 0m29-5 1 0m-5 5 1 0','none','#ae824b',1.8);
 }else if(species==='tiger'){
  ears=ell(25,30,13,14,'#aa683b')+ell(75,30,13,14,'#aa683b')+ell(25,30,7,8,'#ffd7a2')+ell(75,30,7,8,'#ffd7a2');
  face=path('M24 38q26-19 52 0l4 25q-7 22-30 22T20 63Z',skin,edge);
  detail=path('m41 28 9 12 9-12-9 5Zm-18 14 13 4-14 4m0 4 13 4-11 5m53-21-13 4 14 4m0 4-13 4 11 5','#744d36')+path('M29 61q21-9 42 0l-4 16H33Z','#fff2d1');
  muzzle=snout(50,68,18,11,'#fff2d1')+whiskers;
 }else if(species==='frog'){
  ears=ell(30,31,15,16,skin,edge)+ell(70,31,15,16,skin,edge);
  face=path('M21 40q-12 7-11 23 0 19 40 19t40-19q1-16-11-23Z',skin,edge,1.7);
  detail=ell(30,31,10,11,'#eef8b9')+ell(70,31,10,11,'#eef8b9')+ell(20,58,4,3,'#70b468')+ell(80,58,4,3,'#70b468')+ell(26,67,2,2,'#70b468')+ell(74,67,2,2,'#70b468');
  muzzle=path('M25 66q25 19 50 0','none','#477946',2.4)+ell(45,57,1.8,1.2,'#518c4d')+ell(55,57,1.8,1.2,'#518c4d');eyeY=31;eyeX=[30,70];
 }else if(species==='slime'){
  face=path('M12 66q3-29 24-32 13-3 16-19 18 10 16 23 16 1 20 27 4 20-38 20T12 66Z',skin,'#66b8ac',1.7);
  detail=path('M24 55q1-13 12-16m13-12q3-2 4-5','none','#edffff',4)+ell(71,56,7,9,'#d9ffff')+ell(76,72,3,4,'#e8fffe')+ell(26,73,4,3,'#c2f7eb')+path('M19 78q31 12 62-1','none','#65b9ae',2);
  muzzle=path('M41 65q9 11 18 0','none','#438b84',2.5);eyeColor='#316f70';
 }else if(species==='robot'){
  ears=path('M50 28V12','none','#627e9d',4)+ell(50,10,5,5,'#f7ce69','#a88748')+path('M21 40H10v26h11m58-26h11v26H79','#7b9dba','#486684',2);
  face=path('M30 25h40l11 11v34L69 82H31L19 70V36Z',skin,'#526e8a',2)+path('M27 39h46v24H27Z','#23465d','#d1edf2',2);
  detail=path('M31 68h38v8H31Z','#e5eef0','#7a9aaa',1)+path('M36 69v6m7-6v6m7-6v6m7-6v6m7-6v6','none','#809aaa',1)+[ [27,31],[73,31],[25,70],[75,70] ].map(([x,y])=>ell(x,y,2,2,'#5c7d98')+path(`M${x-1} ${y}h2`,'none','#c1d3df',.8)).join('');
  muzzle='';eyeY=50;eyeColor='#8af0df';
 }else if(species==='monster'){
  ears=path('M26 39Q9 37 9 25l9 3-3-15q16 4 21 19m28 0q5-15 21-19l-3 15 9-3q0 12-17 14','#bc87d6','#84659d',2);
  face=path('M22 39 33 25l17 5 17-5 11 14 7 19-7 18-16 7-12-5-12 5-16-7-7-18Z',skin,edge,1.8);
  detail=ell(29,60,5,3,'#8b74bc')+ell(71,60,5,3,'#8b74bc')+path('m44 31 6-4 6 4','#ead7fc');
  muzzle=path('M34 65q16 24 32 0Z','#584773')+path('m37 67 4 8 4-6m10 0 4 6 4-8','#fff2db')+path('M44 77q6-5 12 0','#dd9abd');eyeColor='#5b426f';
 }else if(species==='owl'){
  ears=path('M24 41 17 16l21 12m24 0 21-12-7 25','#8f7151','#775d44',1.6);
  face=path('M24 35q26-16 52 0l5 22-8 22-23 8-23-8-8-22Z',skin,edge);
  detail=path('M22 48q-3-23 22-15l6 7 6-7q25-8 22 15l-4 20-24 11-24-11Z','#f5e5c6')+ell(34,49,13,15,'#e1c998','#987c5f',1)+ell(66,49,13,15,'#e1c998','#987c5f',1)+path('m30 70 4 6 4-6m8 5 4 6 4-6m8-5 4 6 4-6','#ba9565');
  muzzle=path('m45 58 5-4 5 4-5 12Z','#dfa750','#9f794d',1);eyeX=[34,66];eyeColor='#3c342d';
 }else if(species==='penguin'){
  face=path('M26 41q3-20 24-20t24 20l7 24q-6 21-31 23T19 65Z','#435c75','#30475f');
  detail=path('M26 50q0-15 15-14l9 13 9-13q15-1 15 14v21q-24 19-48 0Z','#f7f7e8')+path('M39 26q11-6 22 0','none','#7797b0',3);
  muzzle=path('M40 61q10-7 20 0l-10 9Z','#eda84f','#a97b43',1.3);eyeX=[35,65];eyeY=53;
 }else if(species==='chick'){
  ears=path('M43 29q-13-13 0-18l4 13q-1-18 11-19l-1 19q9-13 17-5L61 33','#f3b957','#cc974e',1.3);
  face=path('M23 41q6-19 27-19t27 19l3 21q-4 24-30 24T20 62Z',skin,edge);
  detail=path('M27 43q6-10 15-11','none','#fff4bd',3)+ell(27,64,7,4,'#efb787')+ell(73,64,7,4,'#efb787');
  muzzle=path('m42 59 8-3 8 3-8 13Z','#eaa34b','#bd863c',1.4)+path('M44 63h12','none','#ffd29a',1.3);eyeY=51;
 }else if(species==='koala'){
  ears=path('M30 30 24 16 14 17 8 25 9 39 4 43 10 47 11 55 26 54 36 42m28 0 10 12 15 1 1-8 6-4-5-4 1-14-6-8-10-1-6 14','#a6b6c3','#7b8f9f',1.5)+ell(20,36,10,13,'#dce7eb')+ell(80,36,10,13,'#dce7eb')+path('m10 28 7 4m-8 4 6 2m75-10-7 4m8 4-6 2','none','#edf4f5',2);
  face=path('M25 41q4-18 25-18t25 18l4 25q-8 18-29 18T21 66Z',skin,edge);
  detail=path('m43 30 7-5 7 5','none','#d9e7eb',3);muzzle=ell(50,59,9,17,'#455a69','#354955',1.4)+ell(47,53,2,5,'#768b98')+path('M43 76q7 4 14 0','none','#596d7e',1.7);eyeX=[32,68];eyeY=51;
 }else if(species==='unicorn'){
  ears=path('M23 41 22 17l19 15m18 0 19-15-1 24',skin,edge,1.5)+path('m27 25 3 11 7-2m26 0 7 2 3-11','#f2b9ce')+path('M41 31 51 1l10 30Z','#f1d799','#c9aa65',1.5)+path('m47 12 9 4m-12 3 14 5','none','#c6a252',1.3);
  face=path('M25 38q4-14 25-14t25 14l-4 22-7 18q-14 12-28 0l-7-18Z',skin,edge,1.5);
  detail=path('M28 37Q15 26 27 20q14-8 25 11-8-1-10 10L30 52Z','#aa8dda')+path('M61 29q20 6 17 21l-8 17 14 7q-16 3-23-8 15-7 0-37','#dfacd6')+path('M30 25q9-2 13 8','none','#e4cbf4',2);
  muzzle=ell(50,69,19,13,'#f6dbe5','#c6a5c6',1)+ell(40,66,2,2,'#a583a0')+ell(60,66,2,2,'#a583a0')+smile(50,73);eyeY=49;
 }else if(species==='dino'){
  ears=path('M31 37 36 18l11 14 7-21 10 20 11-10 1 18','#75a365','#507f4d',1.5);
  face=path('M26 35q24-16 46 2l6 17 6 8q2 17-31 22-30 3-37-14l3-20Z',skin,edge,1.8);
  detail=ell(24,53,4,3,'#86b974')+ell(72,48,4,3,'#86b974')+ell(66,35,3,2,'#d6eab0');
  muzzle=path('M25 57q24-9 52 3l3 12q-24 20-50 6Z','#d5e6aa', '#80a063',1.2)+ell(36,62,2,2,'#6c9158')+ell(66,62,2,2,'#6c9158')+smile(51,70)+path('m39 73 3 5 3-5m11 0 3 5 3-5','#fff8d9');eyeX=[32,66];eyeY=47;
 }
 const eyes=species==='robot'?(stage===1?path('M32 49h9m18 0h9','none','#93e9db',3):path('M32 46h9v9h-9Zm27 0h9v9h-9Z','#87eedc')+path('M33 46h3m24 0h3','none','#e1ffff',1.5)):
  stage===1?path(`M${eyeX[0]-5} ${eyeY}q5 6 10 0m${eyeX[1]-eyeX[0]-10} 0q5 6 10 0`,'none',eyeColor,2.5):eyeX.map(x=>ell(x,eyeY,species==='owl'?6:species==='frog'?5.5:power&&stage>=6?5:4.2,species==='owl'?8:power&&stage>=6?4:6,eyeColor)+ell(x-1.4,eyeY-2.3,1.7,2,'#fff')+(species==='owl'||species==='frog'?ell(x+1.3,eyeY+2,1,1,'#d9ecd7'):'')).join('')+(power&&stage>=5&&species!=='robot'?path(`M${eyeX[0]-7} ${eyeY-10}l12 3m${eyeX[1]-eyeX[0]-12} 0 12-3`,'none',edge,2):'');
 const blush=species==='robot'||species==='dragon'||species==='dino'||species==='wolf'?'':ell(eyeX[0]-8,eyeY+13,5,2.5,'#e99daf')+ell(eyeX[1]+8,eyeY+13,5,2.5,'#e99daf');
 // Tails and native anatomy remain visible around evolution clothing.
 const tailY=stage===1?158:stage===2?147:stage===7?139:151,tailScale=stage===1?.65:1;
 let anatomyBack='',anatomyFront='';
 const tail=(drawing)=>`<g class="species-tail" transform="translate(${stage===7?8:0} ${tailY-151}) scale(${tailScale})">${drawing}</g>`;
 if(species==='puppy')anatomyBack=tail(path('M126 151q24 13 37-6 9-16-1-23 2 17-16 19l-17-3Z','#c79467','#9a714f',1.5)+path('M160 128q4 12-8 15','none','#f5dcb7',3));
 if(species==='cat')anatomyBack=tail(path('M126 154q43 7 40-33-1-13-10-12-10 2-5 13 3-11 8-1 2 25-30 17Z',skin,edge,1.5)+path('M157 111q-8 3-3 12','none','#e6d7fb',3));
 if(species==='fox')anatomyBack=tail(path('M126 151q29 8 39-20 3-16 14-22 13 41-16 57-26 10-39-2Z',skin,edge,1.5)+path('M166 126 178 110q9 28-8 42l-7-6-5 7 2-17Z',cream));
 if(species==='wolf')anatomyBack=tail(path('M126 149q26-2 35-31l6 11 9-7-2 19 10-2-10 14 5 4-19 11-15-4-18 0Z',skin,edge,1.5)+path('m164 136 9-8-2 15 7-1-11 13-10-3Z','#dce8ef'));
 if(species==='lion')anatomyBack=tail(path('M129 151q38 24 34-25','none','#c89e55',7)+path('M165 108q18 7 11 21l-15 8-9-15Z','#ba7b3e','#936439',1.5)+path('m164 115 3 12','none','#e1ad5e',2));
 if(species==='tiger')anatomyBack=tail(path('M130 153q40 15 35-22-1-12-10-19','none','#dca06a',9)+path('m160 120 7-4m-3 17 6-2m-7 14 7 2m-15 11 2 7m-15-9-1 7','none','#744d36',4));
 if(species==='dragon'||species==='dino')anatomyBack=tail(path('M123 145q32 5 47-18l-2-14 17 9-3 18q-17 33-52 26Z',skin,edge,1.5)+path('m137 144 2-16 12 8 3-15 10 5 7-15 6 11',species==='dragon'?'#dfb367':'#73a25f',edge,1)+path('M135 159q31 0 43-24','none',tint(c,.5),3));
 if(species==='rabbit')anatomyBack=tail(ell(137,151,15,15,'#fff0f4','#d8b2cb',1.5)+path('m129 141 4-2m8 2 3 3m-15 12 4 2','none','#e1c6d8',1.3));
 if(species==='bear'||species==='panda'||species==='koala')anatomyBack=tail(ell(135,154,species==='koala'?8:11,10,species==='panda'?'#edf1e9':skin,edge));
 if(species==='unicorn')anatomyBack=tail(path('M126 148q23-10 35-2 15 10 10 29l-12-7-9 8 2-16-20 2Z','#ceaddf','#af86c2',1.5)+path('M146 149q16 3 17 18','none','#f2c6df',4)+path('M144 156q10 0 9 13','none','#b8dce9',3));
 if(species==='monster')anatomyBack=tail(path('M129 150q25 7 32-10l-6-9 18-5 7 17-11 1q-7 24-34 18Z',skin,edge)+path('m157 127 8 5 5-9','#dbc79a'));
 if(species==='owl')anatomyBack=tail(path('M79 151 86 181 96 177 101 184 108 177 118 181l6-30Z','#9a7a55','#775d43',1.5)+path('M94 161v16m14-16v16','none','#d8bd95',2));
 if(species==='penguin')anatomyBack=tail(path('m79 147 11 31 11-7 9 7 12-31Z','#3f576e','#2d4257',1.3));
 if(species==='chick')anatomyBack=tail(path('m125 153 19-18-3 15 13-3-7 18-21 1Z','#edbe60','#c89b46',1.5));
 if(species==='frog')anatomyBack=tail(path('m66 147-23 13-10 9 15 1-2 9 18-10 9-12m61-10 23 13 10 9-15 1 2 9-18-10-9-12',tint(c,-.1),edge,1.2));
 if(species==='robot')anatomyBack=tail(path('M139 131q31 4 25-23','none','#748fa6',4)+path('m160 99 10 1-2 10-10-1Z','#9bd8e1','#4e738d',1.5));
 // Small paw, hoof, scale and feather details make the body read as the chosen species.
 const feet=stage===1?[]:stage===2?[[72,166],[128,166]]:stage===3?[[79,174],[121,174]]:stage===4?[[81,168],[133,160]]:stage===5?[[72,170],[128,170]]:stage===6?[[77,173],[123,173]]:stage===7?[[69,169],[94,171],[141,167]]:stage===9?power?[[58,174],[142,174]]:[]:stage===10?[[84,171],[116,171]]:[];
 for(const [x,y] of feet){
  if(species==='unicorn')anatomyFront+=path(`M${x-9} ${y-4}h18v8h-18Z`,'#8e76a0','#715a86',1.2)+path(`M${x} ${y-3}v6`,'none','#ceb5db',1);
  else if(bird)anatomyFront+=path(`M${x} ${y-5}v6m0-2-9 5m9-5 9 5m-9-5v7`,'none','#d69a4a',3);
  else if(species==='dragon'||species==='dino'||species==='monster')anatomyFront+=[-6,0,6].map(dx=>path(`M${x+dx-2} ${y}l2 7 3-7Z`,'#fff0cc',edge,.7)).join('');
  else if(species!=='robot'&&species!=='slime'&&species!=='frog')anatomyFront+=path(`m${x-6} ${y-3}v4m6-4v4m6-4v4`,'none',tint(c,-.36),1.2);
 }
 if(species==='slime'){
  const spread=[28,38,27,32,44,32,54,29,48,40][stage-1],bottom=[174,176,182,178,183,184,179,173,184,184][stage-1];
  body=path(`M${bx-spread} ${by+22}q-7-24 ${spread-12}-35l12-15 13 15q${spread} 12 ${spread} 37l8 13q-${spread+5} 16-${spread*2+10} 0Z`,skin,'#68b4a8',1.8)+ell(bx+spread*.5,by+5,5,9,'#d9fff8')+path(`M${bx-spread+8} ${by+13}q-2-18 10-21`,'none','#e4fffb',4)+ell(bx,bottom-8,spread-4,6,'#83c8bd');
 }else if(species==='panda')anatomyFront+=path(`M${bx-21} ${by+22}q21 8 42 0v8q-21 8-42 0Z`,'#3d4f60');
 else if(species==='tiger')anatomyFront+=path(`m${bx-26} ${by+17} 12 3-10 4m48-7-12 3 10 4`,'none','#845535',3);
 else if(species==='owl'&&stage<5)anatomyFront+=[-12,0,12].map(dx=>path(`m${bx+dx-4} ${by+28} 4 5 4-5`,'none','#987851',2)).join('');
 else if(species==='dragon'||species==='dino')anatomyFront+=path(`M${bx-13} ${by+22}q13 5 26 0m-24 5q11 4 22 0`,'none',tint(c,-.24),1.4);
 anatomyBack=`<g class="species-anatomy-back" data-species="${species}">${anatomyBack}</g>`;
 anatomyFront=`<g class="species-anatomy-front">${anatomyFront}</g>`;
 let hat='';
 if(look.accessory==='bow')hat='<path d="M60 29 55 12l15 5 16-6-1 20-16-8Z" fill="#e36e99" stroke="#fff1ce" stroke-width="2"/><circle cx="69" cy="21" r="5" fill="#ffd5e4"/>';
 if(look.accessory==='visor')hat='<path d="M26 44h48l-4 14H30Z" fill="#28547f" stroke="#a2f0f0" stroke-width="2"/><path d="m32 46 7 10m5-10 7 10" stroke="#92e5ef" stroke-width="3"/>';
 if(look.accessory==='wizard')hat='<path d="M27 30 48-12 70 30Z" fill="#6660ba" stroke="#d8caef" stroke-width="2"/><ellipse cx="50" cy="31" rx="33" ry="7" fill="#8177ca"/>'+star(48,18,7,'#ffe2a0');
 if(look.accessory==='flower')hat='<g fill="#fff3a9" stroke="#eca877" stroke-width="1"><circle cx="70" cy="19" r="7"/><circle cx="80" cy="25" r="7"/><circle cx="76" cy="35" r="7"/><circle cx="64" cy="34" r="7"/><circle cx="60" cy="24" r="7"/></g><circle cx="70" cy="27" r="7" fill="#f7bb68"/>';
 const head=`<g class="evo-head" transform="translate(${hx} ${hy}) rotate(${tilt}) scale(${hs}) translate(-50 -55)">${ears}${face}${detail}${eyes}${blush}${muzzle}${hat}</g>`;
 // Tall ears stay outside the helmet; a unicorn's crown frames its horn.
 if(stage===6&&['rabbit','cat','fox','wolf','unicorn'].includes(species)){
  // The helmet is the only stage-six foreground element before cosmetics.
  front=`<g transform="translate(100 0) scale(.68 1) translate(-100 0)">${front}</g>`;
 }
 if(species==='rabbit'&&stage>=9)front=front.replace(/^<path[^>]+\/>/,crown=>`<g transform="translate(100 0) scale(.55 1) translate(-100 0)">${crown}</g>`);
 if(species==='unicorn'&&stage>=6)anatomyFront+=`<g transform="translate(${hx} ${hy}) rotate(${tilt}) scale(${hs}) translate(-50 -55)">${path('M41 31 51 1l10 30Z','#f1d799','#c9aa65',1.5)}${path('m47 12 9 4m-12 3 14 5','none','#c6a252',1.3)}</g>`;
 if(species==='unicorn'&&stage===9)front=front.replace('m77 32-4-21 17 9L100 3l10 17 17-9-4 21Z','m77 32-4-21 17 9 3-7 7 8 7-8 3 7 17-9-4 21Z');
 if(species==='unicorn'&&stage===10)front=front.replace('m81 40-9-22 19 9 9-22 9 22 19-9-9 22Z','m81 40-9-22 19 9 4-9 5 9 5-9 4 9 19-9-9 22Z');
 // A visible outfit remains available even on the baby or beast silhouettes.
 if(look.outfit)front+=`<path d="M${hx-21*hs} ${hy+29*hs}q${21*hs} ${12*hs} ${42*hs} 0l-${5*hs} ${10*hs}q-${16*hs} ${8*hs}-${32*hs} 0Z" fill="${paint('metal')}" stroke="#fff5d4" stroke-width="2"/>${star(hx,hy+39*hs,5,'#fff6cc')}`;
 let effects='';
 if(look.effect==='hearts')effects=[[27,69],[165,152],[163,27]].map(([x,y])=>`<path d="M${x} ${y}q-16-11-8-18 8-4 8 3 2-7 9-3 8 7-9 18" fill="#ed9cc3" stroke="#fff" stroke-width="1.5"/>`).join('');
 if(look.effect==='lightning')effects='<path d="m27 76 15-34-2 24 13-2-27 41 7-28Zm128 69 15-34-2 24 13-2-27 41 7-28Z" fill="#ffe293" stroke="#d1a354" stroke-width="1.5"/>';
 if(look.effect==='stardust')effects=Array.from({length:10},(_,i)=>`<g class="evo-spark" style="--spark-delay:${i*.2}s">${star(20+(i*43)%164,22+(i*57)%150,4,i%2?'#fae3ac':'#d3b7fb')}</g>`).join('');
 if(stage>=8)effects+=Array.from({length:stage-3},(_,i)=>`<g class="evo-spark" style="--spark-delay:${i*.3}s">${star(23+(i*57)%156,23+(i*33)%151,stage===10?5:3)}</g>`).join('');
 return `<svg class="evo-character" data-evo-stage="${stage}" data-body-form="${stage}" data-species="${a.id}" viewBox="0 0 200 200" role="img" aria-label="${a.name} · 진화 ${stage}단계 ${form.name}" xmlns="http://www.w3.org/2000/svg">${defs}${background}<ellipse cx="100" cy="183" rx="42" ry="6" fill="${accent}" opacity=".15"/>${back}${anatomyBack}<g class="evo-body">${body}</g>${head}${front}${anatomyFront}${effects}</svg>`;
}

const COSMETIC_SLOTS={outfit:'의상',background:'배경',accessory:'머리 장식',effect:'빛 효과'};
const COSMETIC_ITEMS=[
 ['rose','outfit','벚꽃 망토',20],['ocean','outfit','바다 기사',30],['forest','outfit','숲의 탐험가',40],['royal','outfit','보라빛 왕실',70],
 ['garden','background','꽃 피는 정원',20],['sunset','background','노을 산책',40],['moon','background','달빛 여행',60],['galaxy','background','은하 여행',120],
 ['bow','accessory','딸기 리본',20],['flower','accessory','햇살 꽃',30],['visor','accessory','우주 고글',50],['wizard','accessory','마법사 모자',80],
 ['hearts','effect','두근두근 하트',40],['lightning','effect','번개 에너지',60],['stardust','effect','반짝이는 별가루',90]
].map(([id,slot,name,price])=>({id,slot,name,price}));
function customization(c){
 if(c.customization?.version!==1)c.customization={version:1,balance:60,earned:0,owned:[],equipped:{}};
 const g=c.customization;
 g.balance=Math.max(0,Math.floor(Number(g.balance)||0));g.earned=Math.max(0,Math.floor(Number(g.earned)||0));
 g.owned=[...new Set((Array.isArray(g.owned)?g.owned:[]).filter(id=>COSMETIC_ITEMS.some(x=>x.id===id)))];
 const equipped=g.equipped&&typeof g.equipped==='object'?g.equipped:{};
 g.equipped=Object.fromEntries(Object.keys(COSMETIC_SLOTS).filter(slot=>COSMETIC_ITEMS.some(x=>x.id===equipped[slot]&&x.slot===slot&&g.owned.includes(x.id))).map(slot=>[slot,equipped[slot]]));
 return g;
}
let cosmeticTab='outfit',cosmeticPreview=null,cosmeticPreviewProfile=null;
function previewCosmetic(id){
 const item=COSMETIC_ITEMS.find(x=>x.id===id);if(!item||!authUser)return;
 cosmeticTab=item.slot;cosmeticPreview=id;cosmeticPreviewProfile=state.selected;renderCustomization();
}
function applyCosmetic(id){
 if(!authUser)return false;
 const item=COSMETIC_ITEMS.find(x=>x.id===id);if(!item)return false;
 const g=customization(child()),owned=g.owned.includes(id);
 if(!owned&&g.balance<item.price){if($('cosmeticStatus'))$('cosmeticStatus').textContent='별조각이 '+(item.price-g.balance)+'개 더 필요해요.';return false}
 if(!owned){g.balance-=item.price;g.owned.push(id)}
 g.equipped[item.slot]=id;cosmeticPreview=null;storeLearnerCheckpoint(state.selected);localSave();cloudSave();renderExploration();
 if($('cosmeticStatus'))$('cosmeticStatus').textContent=item.name+(owned?' 착용했어요.':' 구매하고 착용했어요.');return true;
}
function resetCosmetic(slot){
 if(!authUser||!Object.hasOwn(COSMETIC_SLOTS,slot))return;
 delete customization(child()).equipped[slot];cosmeticPreview=null;storeLearnerCheckpoint(state.selected);localSave();cloudSave();renderExploration();
 if($('cosmeticStatus'))$('cosmeticStatus').textContent=COSMETIC_SLOTS[slot]+'을 기본 모습으로 바꿨어요.';
}
function renderCustomization(){
 const c=child(),g=customization(c),stage=evolutionState(c).equippedStage;
 if(cosmeticPreviewProfile!==state.selected){cosmeticPreview=null;cosmeticPreviewProfile=state.selected}
 const preview=COSMETIC_ITEMS.find(x=>x.id===cosmeticPreview),look={...g.equipped};if(preview)look[preview.slot]=preview.id;
 if($('dressAvatar'))$('dressAvatar').innerHTML=characterSvg(c.characterId,stage,look);
 if($('starBalance'))$('starBalance').textContent=g.balance.toLocaleString();
 if($('homeStars'))$('homeStars').textContent='✦ 별조각 '+g.balance.toLocaleString()+'개 · 나만의 꾸미기';
 if($('dressCaption'))$('dressCaption').textContent=preview?preview.name+' · 미리보기':EVOLUTION_FORMS[stage-1].name+' · 현재 착용 모습';
 if($('cosmeticLoadout'))$('cosmeticLoadout').textContent=Object.values(g.equipped).map(id=>COSMETIC_ITEMS.find(x=>x.id===id)?.name).filter(Boolean).join(' · ')||'기본 꾸미기';
 if($('cosmeticTabs'))$('cosmeticTabs').innerHTML=Object.entries(COSMETIC_SLOTS).map(([slot,name])=>`<button type="button" data-cosmetic-tab="${slot}" aria-pressed="${slot===cosmeticTab}" class="${slot===cosmeticTab?'selected':''}">${name}</button>`).join('');
 if($('cosmeticGrid'))$('cosmeticGrid').innerHTML=COSMETIC_ITEMS.filter(x=>x.slot===cosmeticTab).map(x=>{const owned=g.owned.includes(x.id),equipped=g.equipped[x.slot]===x.id;return `<button type="button" class="cosmetic-item${cosmeticPreview===x.id?' previewing':''}${equipped?' equipped':''}" data-cosmetic-preview="${x.id}" aria-pressed="${cosmeticPreview===x.id}" aria-label="${x.name} 미리보기, ${equipped?'착용 중':owned?'보유 중':x.price+' 별조각'}">${characterSvg(c.characterId,stage,{...g.equipped,[x.slot]:x.id})}<strong>${x.name}</strong><span>${equipped?'✓ 착용 중':owned?'보유 중': '✦ '+x.price+' 별조각'}</span><small>미리보기</small></button>`}).join('');
 if($('cosmeticAction'))$('cosmeticAction').innerHTML=preview?`<button type="button" class="primary wide" data-cosmetic-apply="${preview.id}" ${g.equipped[preview.slot]===preview.id||(!g.owned.includes(preview.id)&&g.balance<preview.price)?'disabled':''}>${g.equipped[preview.slot]===preview.id?'착용 중':g.owned.includes(preview.id)?'이 꾸미기 착용하기':preview.price+' 별조각으로 구매하고 착용'}${!g.owned.includes(preview.id)&&g.balance<preview.price?' · '+(preview.price-g.balance)+'개 부족':''}</button>`:'<p class="muted">아이템을 눌러 내 캐릭터에 미리 입혀 보세요.</p>';
 if($('cosmeticReset'))$('cosmeticReset').innerHTML=`<button type="button" class="ghost" data-cosmetic-reset="${cosmeticTab}" ${g.equipped[cosmeticTab]?'':'disabled'}>${COSMETIC_SLOTS[cosmeticTab]} 기본 모습</button>`;
}

function exploration(c,profile=state.selected){
 if(!CHARACTERS.some(a=>a.id===c.characterId))c.characterId=DEFAULT_CHARACTERS[profile]||'puppy';
 if(c.exploration?.version!==1){
  const words=Object.values(c.words||{});
  c.exploration={version:1,xp:words.reduce((n,w)=>n+Math.max(0,Number(w.seen)||0)*5+Math.max(0,Number(w.independentCorrect)||0)*3,0),days:{}};
 }
 customization(c);
 c.exploration.xp=Math.max(0,Math.floor(Number(c.exploration.xp)||0));
 c.exploration.days=c.exploration.days&&typeof c.exploration.days==='object'?c.exploration.days:{};
 return c.exploration;
}
const explorationLevel=xp=>1+Math.floor(xp/200);
// Stars follow success: a correct choice earns 2, partial credit 1, and an
// independent correct sentence 5. Wrong or unknown answers earn nothing and do
// not use up the daily reward slots that later sentences need.
function answerStars(q,credit,independent){
 if(!(Number(credit)>0))return 0;
 if(Number(credit)<1)return 1;
 return q?.type==='subjective_use'&&independent?5:2;
}
function rewardAnswer(q,independent,credit=1){
 if(!authUser||!session?.lessonId||session.account!==authUser.id||session.profile!==state.selected)return 0;
 const game=exploration(child()),date=today(),day=game.days[date]||(game.days[date]={keys:[],bonus:false});
 const key=session.lessonId+':'+session.results.length;
 // Same question across lessons on one day counts once; resuming also counts once.
 const passage=q.signature||[q.w.w,q.type,q.ctx,q.q].join('|');
 const stars=answerStars(q,credit,independent);if(!stars)return 0;
 if(day.keys.length>=30||day.keys.some(x=>x.key===key||x.passage===passage))return 0;
 const xp=5+(independent?3:0);day.keys.push({key,passage,stars});game.xp+=xp;const wardrobe=customization(child());wardrobe.balance+=stars;wardrobe.earned+=stars;
 for(const old of Object.keys(game.days).sort().slice(0,-60))delete game.days[old];
 return xp;
}
function rewardCompletion(){
 if(!authUser||!session||session.account!==authUser.id||session.profile!==state.selected||['level','review'].includes(session.mode)||(session.completionPolicy===DAILY_POLICY?!usageLessonComplete(session.baseWords,session.results):session.results.filter(isVocabularyResult).length<(session.target||20)))return 0;
 const game=exploration(child()),day=game.days[today()]||(game.days[today()]={keys:[],bonus:false});
 if(day.bonus)return 0;day.bonus=true;game.xp+=40;const wardrobe=customization(child());wardrobe.balance+=20;wardrobe.earned+=20;return 40;
}
const BASE_RIVAL_NAMES=['별빛대장','용감한참새','책먹는공룡','우주고양이','초록번개','달토끼','구름기사','문장마법사','호기심곰','바람여우','반짝연필','숲속탐정','젤리전사','파도펭귄','불꽃소년','꿈꾸는별','햇살강아지','나무부엉이','꼬마로봇','은빛늑대','새싹요정','민트구름','복숭아곰','파란혜성','작은용','도토리친구','느긋한코알라','콩알병아리','무지개토끼','첫걸음탐험가'];
const RIVAL_PREFIXES=['푸른','노을','반짝','새벽','봄빛','달빛','초록','은하','바다','햇살'];
const RIVAL_FRIENDS=['고래','여우','토끼','사자','판다','호랑이','다람쥐','강아지','수달','부엉이'];
const VIRTUAL_NAMES=[...new Set([...BASE_RIVAL_NAMES,...RIVAL_PREFIXES.flatMap(prefix=>RIVAL_FRIENDS.map(friend=>prefix+friend))])].slice(0,98);
// Baseline distribution remains stable; daily changes stay inside each group.
const VIRTUAL_DIFFICULTIES=[9,8.5,8,7.5,7,6.5,
 ...Array.from({length:20},(_,i)=>Math.round((6.2-i*2.5/19)*10)/10),
 ...Array.from({length:71},(_,i)=>Math.round((3.4-i*2.3/70)*10)/10),1];
const rankingDifficulty=value=>Math.round(clamp(Number.isFinite(Number(value))?Number(value):2,1,9)*10)/10;
// A Seoul calendar day gives every device the same daily roster without AI calls.
const LEAGUE_DAY_MS=86400000;
const leagueDay=(date=new Date())=>Math.floor((date.getTime()+9*3600000)/LEAGUE_DAY_MS);
const leagueDate=(date=new Date())=>new Date(date.getTime()+9*3600000).toISOString().slice(0,10);
function dailyRivalDifficulty(index,day=leagueDay()){
 const base=VIRTUAL_DIFFICULTIES[index];
 const wave=.18*Math.sin((day+index*17)*2*Math.PI/(10+index%7))+.08*Math.sin((day+index*11)*2*Math.PI/(7+index%5));
 const [low,high]=index<6?[6.4,9]:index<26?[3.5,6.3]:[1,3.4];
 return rankingDifficulty(clamp(base+wave,low,high));
}
function rivalDailyChange(index,day=leagueDay()){
 return rivalScore(index,day)-rivalScore(index,day-1);
}
// Rank follows what was learned, not the difficulty of today's questions, so
// an easier level never looks like a demotion. Points: each word met 1, a
// sentence passed 3, the 14-day review passed +3, the monthly review passed
// +5, and 2 for every study day. Earned points are never taken back.
const LEAGUE_START_DAY=leagueDay(new Date('2026-10-05T00:00:00+09:00'));
const MASTERY_RANK={scheduled:1,month:2,confirmed:3},MASTERY_POINTS=[0,3,6,11];
function explorationScore(learner){
 let score=2*(Number(learner?.learningDays)||0);
 for(const st of Object.values(learner?.words||{})){
  if(!st?.seen&&!st?.introducedAt)continue;
  const peak=Math.max(Number(st.masteryPeak)||0,MASTERY_RANK[st.sentenceMastery?.stage]||0,st.usageConfirmedAt?1:0);
  score+=1+MASTERY_POINTS[Math.min(3,peak)];
 }
 return score;
}
// Rivals collect points at a steady personal pace from the league start, with
// a small daily wobble; the same date gives every device the same roster.
function rivalScore(index,day=leagueDay()){
 const elapsed=Math.max(0,day-LEAGUE_START_DAY+1.5*Math.sin((day+index*17)*2*Math.PI/(10+index%7)));
 return Math.round(2.8*VIRTUAL_DIFFICULTIES[index]*elapsed);
}
const dailyChangeLabel=change=>change>0?'▲ '+change+'점':change<0?'▼ '+Math.abs(change)+'점':'— 변동 없음';
let renderedLeagueDate='';
const rankCaption=row=>(row.tied?'공동 ':'')+row.rank+'위';
function explorationRanking(c=child(),profile=state.selected,day=leagueDay()){
 const familyIds=profile==='test'?['test']:['ayoung','inseong',...(profile==='guest'?['guest']:[])];
 const family=familyIds.map(id=>{
  const learner=id===profile?c:state.users[id];exploration(learner,id);
  return {id,name:learner.name,characterId:learner.characterId,score:explorationScore(learner),difficulty:rankingDifficulty(learner.leagueLevel??learner.difficulty),virtual:false,family:true,isMe:id===profile};
 });
 const friends=VIRTUAL_NAMES.slice(0,100-family.length).map((name,i)=>({id:'virtual-'+i,name,characterId:CHARACTERS[(i*7+1)%CHARACTERS.length].id,score:rivalScore(i,day),dailyChange:rivalDailyChange(i,day),virtual:true,family:false,isMe:false}));
 const rows=[...friends,...family].sort((a,b)=>b.score-a.score||Number(a.virtual)-Number(b.virtual)||a.id.localeCompare(b.id));
 let rank=0;
 return rows.map((x,i)=>{if(!i||x.score!==rows[i-1].score)rank=i+1;return {...x,rank,tied:rows.some((r,j)=>j!==i&&r.score===x.score)}});
}
function awardRankEvolutions(rows){
 if(!canSaveLearning())return [];
 const upgrades=[];let changed=false;
 for(const row of rows.filter(x=>x.family)){
  const c=state.users[row.id],previous=evolutionState(c),stage=Math.max(previous.unlockedStage,evolutionForRank(row.rank)),bestRank=Math.min(previous.bestRank||100,row.rank);
  if(!c.characterEvolution||c.characterEvolution.version!==1||stage>previous.unlockedStage||bestRank!==previous.bestRank){
   const improved=stage>previous.unlockedStage;
   c.characterEvolution={...previous,unlockedStage:stage,equippedStage:improved?stage:previous.equippedStage,bestRank,awardedAt:improved||!previous.awardedAt?new Date().toISOString():previous.awardedAt};
   storeLearnerCheckpoint(row.id);changed=true;
   if(improved)upgrades.push({profile:row.id,stage,rank:row.rank});
  }
 }
 if(changed){localSave();cloudSave().catch(()=>{})}
 return upgrades;
}
function equipEvolution(stage){
 const c=child(),owned=evolutionState(c),next=Number(stage);
 if(!authUser||!Number.isInteger(next)||next<1||next>owned.unlockedStage)return;
 c.characterEvolution={...owned,equippedStage:next};storeLearnerCheckpoint(state.selected);localSave();cloudSave().catch(()=>{});renderExploration();
 if($('characterStatus'))$('characterStatus').textContent='진화 '+next+'단계 '+EVOLUTION_FORMS[next-1].name+' 적용 완료';
}
function refreshDailyLeague(){if(renderedLeagueDate!==leagueDate()){renderExploration();renderTodayCompletion();if(['ayoung','inseong','test'].includes(reportProfile)&&$('report')?.classList.contains('active'))renderTodayCompletion(state.users[reportProfile],'reportTodayCompletion')}}
const leagueRefreshDelay=(now=Date.now())=>Math.max(1000,(leagueDay(new Date(now))+1)*LEAGUE_DAY_MS-9*3600000-now+50);
function scheduleDailyLeague(){setTimeout(()=>{refreshDailyLeague();scheduleDailyLeague()},leagueRefreshDelay())}
function selectCharacter(id){
 if(!authUser||!CHARACTERS.some(a=>a.id===id))return;
 child().characterId=id;exploration(child());storeLearnerCheckpoint(state.selected);localSave();cloudSave();renderExploration();
 $('characterStatus').textContent=CHARACTERS.find(a=>a.id===id).name+' 선택 완료';
}
function renderExploration(){
 if($('characterStatus'))$('characterStatus').textContent='';
 const date=new Date();renderedLeagueDate=leagueDate(date);
 const c=child(),rows=explorationRanking(c,state.selected,leagueDay(date)),me=rows.find(x=>x.isMe),ahead=rows.filter(x=>x.score>me.score).pop();
 awardRankEvolutions(rows);const owned=evolutionState(c),awardedToday=owned.awardedAt&&leagueDate(new Date(owned.awardedAt))===renderedLeagueDate;
 const rowSvg=x=>characterSvg(x.characterId,x.virtual?evolutionForRank(x.rank):evolutionState(state.users[x.id]).equippedStage,x.virtual?{}:customization(state.users[x.id]).equipped);
 for(const id of ['ayoung','inseong','guest','test']){
  const u=state.users[id];exploration(u,id);
  for(const prefix of ['profileAvatar-','reportAvatar-'])if($(prefix+id))$(prefix+id).innerHTML=characterSvg(u.characterId,evolutionState(u).equippedStage,customization(u).equipped);
 }
 if($('explorerAvatar'))$('explorerAvatar').innerHTML=characterSvg(c.characterId,owned.equippedStage,customization(c).equipped);
 if($('explorerName'))$('explorerName').textContent=c.name+' · '+bandLabel(c.leagueLevel??c.difficulty)+' 단계';
 if($('explorerRank'))$('explorerRank').textContent='현재 '+rankCaption(me)+' / '+rows.length+'명';
 if($('rankDifficultyLabel'))$('rankDifficultyLabel').textContent='탐험 점수 '+me.score.toLocaleString()+'점 · 장기 등급 '+Number(c.leagueLevel??c.difficulty).toFixed(1)+' · 출제 실력 '+c.difficulty.toFixed(1)+' · 학습용 추정값';
 const nextRank=ahead?1+rows.filter(x=>!x.isMe&&x.score>ahead.score).length:me.rank;
 const target=ahead?'탐험 점수 '+(ahead.score-me.score+1).toLocaleString()+'점을 더 모으면 '+(me.rank-nextRank)+'계단 올라갈 수 있어요! '+ahead.name+'에게 도전해요.':'1위예요! 새로운 문맥에서도 이해를 이어가요.';
 if($('rankDailyUpdate'))$('rankDailyUpdate').textContent=renderedLeagueDate.replaceAll('-','.')+' · 매일 자정에 친구 점수 반영';
 if($('rankTarget'))$('rankTarget').textContent=target;
 if($('characterTitle'))$('characterTitle').textContent=c.name+'의 캐릭터';
 if($('characterGrid'))$('characterGrid').innerHTML=CHARACTERS.map(a=>`<button type="button" class="character-choice${a.id===c.characterId?' selected':''}" data-character="${a.id}" aria-pressed="${a.id===c.characterId}">${characterSvg(a.id,owned.equippedStage,customization(c).equipped)}<strong>${a.name}</strong><small>${a.id===c.characterId?'선택됨':'선택하기'}</small></button>`).join('');
 if($('evolutionSummary'))$('evolutionSummary').textContent='진화 '+owned.equippedStage+'단계 · '+EVOLUTION_FORMS[owned.equippedStage-1].name;
 if($('evolutionGoal'))$('evolutionGoal').textContent=owned.unlockedStage===10?'10단계 보상을 모두 획득했어요!':(100-owned.unlockedStage*10)+'위 안에 들면 다음 진화형을 받아요.';
 if($('evolutionNotice')){$('evolutionNotice').textContent=awardedToday?'✨ 최고 '+owned.bestRank+'위 · 진화 '+owned.unlockedStage+'단계 '+EVOLUTION_FORMS[owned.unlockedStage-1].name+' 획득':'';$('evolutionNotice').classList.toggle('hidden',!awardedToday)}
 if($('evolutionGrid'))$('evolutionGrid').innerHTML=EVOLUTION_FORMS.map(form=>{const unlocked=form.stage<=owned.unlockedStage;return `<button type="button" class="evolution-form${unlocked?' unlocked':' locked'}${form.stage===owned.equippedStage?' equipped':''}" data-evolution="${form.stage}" ${unlocked?'':'disabled'} aria-pressed="${form.stage===owned.equippedStage}">${characterSvg(c.characterId,form.stage,customization(c).equipped)}<span class="evolution-range">${form.minRank}~${form.maxRank}위</span><strong>${form.stage}단계 · ${form.name}</strong><small>${form.feature}</small><b>${form.stage===owned.equippedStage?'사용 중':unlocked?'적용하기':'🔒 순위 보상'}</b></button>`}).join('');
 const card=x=>`<div class="podium-avatar">${rowSvg(x)}</div><span class="podium-place">${x.rank===1?'🥇':x.rank===2?'🥈':'🥉'} ${rankCaption(x)}</span><strong>${escapeHtml(x.name)}</strong><b>${x.score.toLocaleString()}점</b><small>진화 ${x.virtual?evolutionForRank(x.rank):evolutionState(state.users[x.id]).equippedStage}단계</small>${x.isMe?'<small>나</small>':x.family?'<small>가족</small>':''}`;
 if($('rankPodium'))$('rankPodium').innerHTML=[rows[1],rows[0],rows[2]].map(x=>`<div class="podium place-${x.rank}">${card(x)}</div>`).join('');
 if($('rankFamilyOverview'))$('rankFamilyOverview').innerHTML=rows.filter(x=>['ayoung','inseong'].includes(x.id)).sort((a,b)=>a.id.localeCompare(b.id)).map(x=>`<div class="rank-family-card${x.isMe?' selected':''}"><div class="rank-avatar">${rowSvg(x)}</div><div><strong>${escapeHtml(x.name)}</strong><b>${rankCaption(x)}</b><small>탐험 점수 ${x.score.toLocaleString()}점</small></div></div>`).join('');
 if($('rankMySummary'))$('rankMySummary').innerHTML=`<div class="rank-avatar">${characterSvg(c.characterId,owned.equippedStage,customization(c).equipped)}</div><div><strong>${escapeHtml(c.name)} · ${rankCaption(me)}</strong><p>${escapeHtml(target)}</p></div><span class="level-badge">${me.score.toLocaleString()}<small>탐험 점수</small></span>`;
 renderCustomization();
 if($('rankList'))$('rankList').innerHTML=rows.map(x=>`<li class="rank-row${x.family?' rank-family':''}${x.isMe?' rank-me':''}" data-rank-profile="${x.id}"><span class="rank-number">${x.rank}${x.tied?'<small>공동</small>':''}</span><div class="rank-avatar">${rowSvg(x)}</div><div class="rank-name"><strong>${escapeHtml(x.name)}</strong><small class="${x.virtual?'rank-change '+(x.dailyChange>0?'up':x.dailyChange<0?'down':'steady'):''}">${x.virtual?dailyChangeLabel(x.dailyChange):(x.isMe?'나 · ':'가족 · ')+'익힌 어휘·문장·복습 점수'}</small></div><span class="level-badge">${x.score.toLocaleString()}<small>점</small></span></li>`).join('');
}

const freshChild=name=>({
 name,difficulty:2,confidence:0,learningDays:0,sessions:[],
 words:Object.fromEntries(SEED_WORDS.map(x=>[x.w,freshWord()])),
 lastDate:null,levelTestCompleted:false,recentProblems:[]
});
const initial=()=>({v:5,curriculum:'elementary-to-high-3',selected:'ayoung',catalog:{},users:{ayoung:freshChild('아영'),inseong:freshChild('인성'),guest:freshChild('게스트'),test:freshChild('테스트')},updatedAt:Date.now()});
let state=initial(),authUser=null,deferredPrompt=null,session=null,current=0,selectedOption=null,answerSource='typed',saving=false,reportProfile=null,hintLevel=0,introIndex=0;
let wordbookView='levels',vocabularyFilter={band:0,query:'',status:'all',page:0};
let vocabularyIndex={account:null,rows:[],loaded:false,loading:false,error:'',task:null};
let reportHistoryFilter={from:'',to:'',mode:'study'},reportHistoryPage=0;
let loadedAccount=null,authEpoch=0,authLoadTask=null,authSubmitPending=false,cloudBaseline=null,cloudLoadSaveDelayed=false;
const canSaveLearning=()=>!!authUser&&loadedAccount===authUser.id;

function child(){return state.users[state.selected]}
function wordState(w){
 const c=child(),current=c.words[w];
 if(!current)c.words[w]=freshWord();
 else if(current.__v!==2)c.words[w]={...hydrateWordState(current),__v:2};
 return c.words[w];
}
function localSave(){if(canSaveLearning())localStorage.setItem('vocab-account-'+authUser.id,JSON.stringify({account:authUser.id,state}))}
async function cloudLoad(account=authUser?.id,epoch=authEpoch,options={}){
 if(!account)return false;
 let response;
 for(let attempt=0;attempt<3;attempt++){
  response=await withDeadline(sb.from('app_state').select('state').eq('user_id',account).maybeSingle(),12000,'기록 불러오기가 지연됐어요.');
  if(account!==authUser?.id||epoch!==authEpoch)return false;
  if(Number(response.error?.status)!==503||attempt===2)break;
  await new Promise(resolve=>setTimeout(resolve,600*(attempt+1)));
 }
 const {data,error}=response;
 if(account!==authUser?.id||epoch!==authEpoch)return false;
 if(error) throw error;
 cloudBaseline=data?.state?JSON.parse(JSON.stringify(data.state)):null;
 state=mergeState(data?.state||initial());
 loadedAccount=account;
 const recovered=mergeLearnerCheckpoints();
 let settledRecovery=false;
 if(!session)for(const c of Object.values(state.users))settledRecovery=settleReachedStudyDays(c.activeLesson)||settledRecovery;
 // Start the ability estimate once, from the level recent answers were given
 // at and how often they were right.
 if(!session)for(const c of Object.values(state.users))if(!c.ability){studyHistory.ensureAbility(c,today());settledRecovery=true}
 if(!session)for(const c of Object.values(state.users))if(studyHistory.restartAbility(c,today()))settledRecovery=true;
 localSave();
 let flushed=true;
 if(!data?.state||recovered||settledRecovery){
  try{flushed=await withDeadline(cloudSave(),20000,'학습 기록 동기화가 지연됐어요. 다시 시도해 주세요.');}
  catch{flushed=false}
 }
 // Reading the account succeeded; a temporary write failure must not lock the
 // learner behind the login gate. Keep the unsynced device checkpoint and
 // postpone remote grade reconciliation until the cloud catches up.
 if(flushed===false&&!canSaveLearning())throw new Error('서로 다른 기기의 학습 기록 충돌을 먼저 해결해야 합니다.');
 cloudLoadSaveDelayed=flushed===false;
 // Reconcile only at a load boundary, after flushing device-only work. Never
 // replace a learner while a live question or draft is being edited.
 if(!options.skipArchivedGradeRecovery&&!cloudLoadSaveDelayed&&!session&&Object.values(state.users).some(c=>(c.pausedLessonIndex||[]).some(row=>row.pendingGrades>0))){
  try{
   const {data:auth}=await withDeadline(sb.auth.getSession(),10000,'이전 답안 복구를 위한 로그인 확인이 지연됐어요.');
   if(auth.session?.access_token){
    await fetch('/api/recover-grades',{method:'POST',headers:{Authorization:'Bearer '+auth.session.access_token},signal:AbortSignal.timeout(18000)});
    const fresh=await withDeadline(sb.from('app_state').select('state').eq('user_id',account).maybeSingle(),10000,'이전 답안 확인 지연');
    if(account!==authUser?.id||epoch!==authEpoch)return false;
    if(!session&&!fresh.error&&fresh.data?.state){cloudBaseline=JSON.parse(JSON.stringify(fresh.data.state));state=mergeState(fresh.data.state);localSave()}
   }
  }catch{/* Saved drafts and the ordinary load remain usable. Retry next load. */}
 }
 renderAll();
 syncStudyHubProgress(state);
 return true;
}
function rebuildCatalog(){
 WORDS=[...SEED_WORDS];
 const seen=new Set(WORDS.map(x=>x.w));
 for(const x of Object.values(state.catalog||{})){
   const studied=Object.values(state.users||{}).some(u=>(u?.words?.[x?.w]?.seen||0)>0||u?.words?.[x?.w]?.introducedAt);
   if(!studied||!x?.w||seen.has(x.w))continue;
   seen.add(x.w);
   WORDS.push({...x,band:clamp(Number(x.band)||3,1,9)});
 }
 for(const x of FIXED_CACHE.values()){
   if(!x?.w||seen.has(x.w))continue;
   seen.add(x.w);
   WORDS.push(x);
 }
 WORDS=WORDS.map(calibratedWord);
}
function mergeState(raw){
 const base=initial(); const src=raw&&typeof raw==='object'?raw:{};
 base.catalog=src.catalog&&typeof src.catalog==='object'?src.catalog:{};
 base.selected=['ayoung','inseong','guest','test'].includes(src.selected)?src.selected:'ayoung';
 if(hubRequestedProfile&&!hubProfileApplied){base.selected=hubRequestedProfile;hubProfileApplied=true;}
 base.updatedAt=src.updatedAt||Date.now();
 for(const id of ['ayoung','inseong','guest','test']){
   const childSrc=src.users?.[id]||{},dst=base.users[id];
   Object.assign(dst,childSrc);
   dst.recentProblems=Array.isArray(childSrc.recentProblems)?childSrc.recentProblems.slice(-60):[];
   dst.words={...dst.words};
   for(const [w,st] of Object.entries(childSrc.words||{}))dst.words[w]={...hydrateWordState(st),__v:2};
   exploration(dst,id);
 }
 state=base;
 rebuildCatalog();
 return state;
}
const STUDY_HUB_SYNC_URL='https://study-hub.wookun111.workers.dev/api/sync/vocab';
const studyHubLastSync=new Map();
function hubQueryParam(name){
 try{
  if(typeof location==='undefined'||!location?.search)return '';
  for(const part of String(location.search).replace(/^\?/,'').split('&')){
   const eq=part.indexOf('=');if(eq<0)continue;
   if(decodeURIComponent(part.slice(0,eq))===name)return decodeURIComponent(part.slice(eq+1).replace(/\+/g,' '));
  }
 }catch{}
 return '';
}
const hubProfileAlias={'아영':'ayoung','ayoung':'ayoung','ayeong':'ayoung','인성':'inseong','inseong':'inseong'};
const hubRequestedProfile=hubProfileAlias[hubQueryParam('profile')]||null;
let hubProfileApplied=false;
function syncStudyHubProgress(snapshot){
 try{
  if(typeof location==='undefined'||!/^https?:$/.test(location?.protocol||'')||typeof fetch!=='function'||!snapshot?.users)return;
  const day=today();
  for(const [id,name] of [['ayoung','아영'],['inseong','인성']]){
   const learner=snapshot.users[id];if(!learner)continue;
   const entries=studyHistory.historyFor(learner).entries||{};
   let activeMs=0,completedRounds=0,totalQuestions=0,goodCount=0,partialCount=0,wrongCount=0;
   for(const entry of Object.values(entries)){
    if(!entry||entry.mode==='level')continue;
    const d=entry.days?.[day];if(!d)continue;
    activeMs+=Math.max(0,Number(d.activeMs)||0);
    totalQuestions+=Math.max(0,Number(d.total)||0);
    goodCount+=Math.max(0,Number(d.good)||0);
    partialCount+=Math.max(0,Number(d.partial)||0);
    wrongCount+=Math.max(0,Number(d.wrong)||0);
    if(entry.status==='completed'&&entry.completedDay===day)completedRounds++;
   }
   if(!activeMs&&!completedRounds&&!totalQuestions)continue;
   const payload={profile:name,day,activeSeconds:Math.round(activeMs/1000),completedRounds,totalQuestions,goodCount,partialCount,wrongCount};
   const sig=JSON.stringify(payload);
   if(studyHubLastSync.get(id)===sig)continue;
   studyHubLastSync.set(id,sig);
   fetch(STUDY_HUB_SYNC_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:sig,keepalive:true}).catch(()=>{});
  }
 }catch{}
}
let cloudSavePending=false,cloudSaveTask=null;
// Compare leaf values instead of replacing the whole family. Arrays are patched
// by index so appending one answer never uploads all previous questions.
function learningPatch(before,after,path=[],out=[]){
 if(JSON.stringify(before)===JSON.stringify(after))return out;
 const object=x=>x!==null&&typeof x==='object';
 if(object(before)&&object(after)&&Array.isArray(before)===Array.isArray(after)&&
   (!Array.isArray(after)||after.length>=before.length)){
  for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
   if(!path.length&&key==='updatedAt')continue;
   if(!(key in after))out.push({path:[...path,key],remove:true,before:before[key],exists:true});
   else if(!(key in before))out.push({path:[...path,key],value:after[key],exists:false});
   else learningPatch(before[key],after[key],[...path,key],out);
  }
 }else out.push({path,value:after,before,exists:before!==undefined});
 return out;
}
async function cloudSave(silent=true){
 if(!canSaveLearning())return;
 cloudSavePending=true;
 if(cloudSaveTask)return cloudSaveTask;
 const account=authUser.id;
 const epoch=authEpoch;
 cloudSaveTask=(async()=>{
  saving=true;
  let saveFailed=false;
  try{
   do{
    if(!canSaveLearning()||authUser.id!==account||epoch!==authEpoch)break;
    cloudSavePending=false;state.updatedAt=Date.now();localSave();
    const snapshot=JSON.parse(JSON.stringify(state));
    const operations=cloudBaseline?learningPatch(cloudBaseline,snapshot):null;
    if(operations&&!operations.length)break;
    let response;
    try{
     response=operations?await withDeadline(sb.rpc('save_learning_patch',{p_operations:operations}),15000,'학습 기록 저장이 지연됐어요.'):
      await withDeadline(sb.from('app_state').upsert({user_id:account,state:snapshot,updated_at:new Date().toISOString()}),15000,'학습 기록 저장이 지연됐어요.');
    }catch(error){response={error}}
    const error=response.error||(response.data?.conflict?{message:'LEARNING_STATE_REGRESSION: patch conflict'}:null);
    if(account!==authUser?.id||epoch!==authEpoch)break;
    const conflict=error?.message?.includes('LEARNING_STATE_REGRESSION');
    $('cloudPill').textContent=conflict?'기존 기록 보호됨 · 새로고침 필요':error?'저장 오류':'클라우드 저장됨';$('cloudPill').classList.toggle('on',!error);
    if(conflict){loadedAccount=null;$('authGate').classList.remove('hidden');setMsg('다른 기기의 최신 기록을 보호했어요. 아래의 “기록 다시 불러오기”를 눌러 주세요.',true);syncAuthControls()}
    if(error&&!silent)alert('클라우드 저장에 실패했어요. 인터넷 연결을 확인해 주세요.');
    if(error){saveFailed=true;break}
    cloudBaseline=snapshot;
    syncStudyHubProgress(snapshot);
   }while(cloudSavePending&&authUser?.id===account&&epoch===authEpoch);
  }finally{saving=false;cloudSaveTask=null}
  if(!saveFailed&&authUser?.id===account&&canSaveLearning())cloudLoadSaveDelayed=false;
  return !saveFailed;
 })();
 return cloudSaveTask;
}
function learnerCheckpointKey(profile,account=authUser?.id){return 'vocab-lesson-'+account+'-'+profile}
function savedLesson(profile=state.selected){
 const saved=state.users[profile]?.activeLesson;
 if(!saved||!authUser)return null;
 return saved.account===authUser?.id&&saved.profile===profile?saved:null;
}
function setStudyStartStatus(message='',error=false,preparationFailure=false){
 const el=$('learningStartStatus');
 if(!el)return;
 el.textContent=String(message||'');
 el.classList.toggle('hidden',!message);
 el.classList.toggle('error',!!error);
 el.classList.toggle('preparation-failure',preparationFailure);
}
function officialDailyCapReached(learner=child(),active=savedLesson()){
 return studyHistory.dailyStudyTime(learner,active,Date.now(),'daily')>=studyHistory.DAILY_STUDY_MAX_MS;
}
function cappedCurrentDailyLesson(saved=savedLesson()){
 if(studyHistory.isStudyRound(saved))return false;
 const studyDay=saved&&(typeof lessonStudyDay==='function'?lessonStudyDay(saved):saved.studyFallbackDay);
 return !!saved&&saved.mode==='daily'&&studyDay===today()&&officialDailyCapReached(child(),saved);
}
function renderResumeButton(){
 if(renderRoundStart())return;
 if(preparingSession)return;
 const saved=savedLesson();
 const done=!saved&&child().lastDate===today(),p=preparations.get(preparationKey('daily'));
 $('startDaily').disabled=false;
 const blocked=preparationBlock&&preparationBlock.account===authUser?.id&&preparationBlock.profile===state.selected||p?.jobs?.some(j=>j.error?.code==='ai_credit_exhausted');
 const pendingGrades=(saved?.gradingQueue||[]).filter(j=>['pending','ready','sending'].includes(j.status)).length;
 $('startDaily').textContent=saved&&pendingGrades&&saved.nextIndex>=saved.target?'채점 대기 '+pendingGrades+'개 · 이어서 확인':saved?(saved.nextIndex>=saved.target?(minimumStudyReached(saved,saved.activeMs)?'학습 완료 확인':'이어서 학습 · 20분까지 복습'):'이어서 학습 · '+((saved.results||[]).filter(isVocabularyResult).length+1)+'번째 문제'):blocked?'문제 생성 서비스 확인 필요':p&&!p.cancelled&&p.ready.size<p.baseCount?'문제 준비 중 · '+p.ready.size+'/'+p.baseCount+'개':p?.budget?.reviewShortfall?'학습 시작 · '+p.baseCount+'개 (복습 '+p.budget.availableReviews+'개) 준비':done?'오늘 다시 학습하기':'오늘의 학습 시작';
 // The 30-minute cap closes PRIMARY study, never voluntary extra review.
 // A saved capped primary checkpoint is archived atomically on click.
 if(officialDailyCapReached()&&(!saved||cappedCurrentDailyLesson(saved))){
  $('startDaily').textContent=saved?'기본 학습 25분 완료 · 추가 복습 시작':'오늘 추가 복습 시작';
  $('startDaily').disabled=false;
 }
}
function storeLearnerCheckpoint(profile){
 if(!canSaveLearning())return;
 const c=state.users[profile];
 c.lessonCheckpointAt=Math.max(Date.now(),(c.lessonCheckpointAt||0)+1);
 try{localStorage.setItem(learnerCheckpointKey(profile),JSON.stringify({account:authUser.id,profile,savedAt:c.lessonCheckpointAt,learner:c,catalog:state.catalog}))}catch{}
}
let renderedAnswerAt=null;
function recordStudyCheckpoint(active=session,completed=false){
 if(!canSaveLearning()||!active||active.account!==authUser.id||!state.users[active.profile])return false;
 return studyHistory.recordStudySession(state.users[active.profile],active,Date.now(),completed);
}
function checkpointSession(){
 const active=session,p=active?.preparation;
 if(!authUser||!p||active.completed||active.account!==authUser.id||active.profile!==state.selected)return false;
 recordStudyCheckpoint(active);
 settleReachedStudyDays(active);
 syncUnfinishedUsage(state.users[active.profile],active);
 const nextIndex=active.results.length;
 state.users[active.profile].activeLesson={
  version:1,engine:active.engine||PREPARATION_ENGINE,id:active.lessonId,account:active.account,profile:active.profile,
  guidedPolicy:active.guidedPolicy||null,sentenceCyclePolicy:active.sentenceCyclePolicy||null,roundPolicy:active.roundPolicy||null,roundNumber:active.roundNumber||null,readingPractice:active.readingPractice||null,
  ...(active.masteryPolicy?{masteryPolicy:active.masteryPolicy}:{}),
  ...(active.supplementalReadings?.length?{supplementalReadings:active.supplementalReadings}:{}),
  ...(active.minimumReviewProgress?{minimumReviewProgress:active.minimumReviewProgress}:{}),
  mode:active.mode,created:p.created,difficulty:active.difficulty,ability:active.ability,
  target:active.target,max:active.max,baseCount:p.baseCount,completionPolicy:active.completionPolicy,newWords:active.newWords,baseWords:active.baseWords,
  plans:p.plans,ready:[...p.ready],practicePool:p.practicePool||[],deliveryPolicy:p.deliveryPolicy||null,results:active.results,nextIndex,
  model:active.model,introAt:active.introAt,introWords:active.introWords,introCursor:active.introCursor,introDone:active.introDone,activeMs:active.activeMs||0,
  studyStartedAt:active.studyStartedAt,studyFallbackDay:active.studyFallbackDay,studyDays:active.studyDays,
  studyIdle:active.studyIdle?{...active.studyIdle}:null,
  reviewPolicy:active.reviewPolicy||null,deferredReview:active.deferredReview||null,
  vocabularyPolicy:active.vocabularyPolicy||null,deferredVocabulary:active.deferredVocabulary||null,
  minimumStudyPolicy:MINIMUM_STUDY_POLICY,studyTopups:active.studyTopups||null,timeAddedWords:active.timeAddedWords||[],
  adaptation:active.adaptation||null,adaptivePool:active.adaptivePool||null,gradingQueue:active.gradingQueue||[],
  hintLevel:current===nextIndex?hintLevel:0,
  pendingAnswer:current===nextIndex&&active.queue[current]?.open&&renderedAnswerAt?.id===active.lessonId&&renderedAnswerAt.index===current&&renderedAnswerAt.word===active.queue[current]?.w.w?String($('answer').value||''):current===nextIndex&&active.restoredDraft?.index===nextIndex?active.restoredDraft.value:''
 };
 // Serialize immediately: a close before the cloud write completes still has
 // both the last result and its corresponding word statistics on this device.
 storeLearnerCheckpoint(active.profile);renderResumeButton();return true;
}
function mergeLearnerCheckpoints(){
 let changed=false;
 for(const profile of ['ayoung','inseong','guest','test']){
  let saved;try{saved=JSON.parse(localStorage.getItem(learnerCheckpointKey(profile))||'null')}catch{continue}
  const c=state.users[profile];
  if(saved?.account!==authUser?.id||saved.profile!==profile||!saved.learner||!preservesLearning(c,saved.learner)||!(saved.savedAt>(c.lessonCheckpointAt||0)||hasMoreLearning(c,saved.learner)))continue;
  const reconciled=reconcileLevelBackfill(c,saved.learner);
  if(c.studyHistory||saved.learner.studyHistory)reconciled.studyHistory=studyHistory.mergeStudyHistories(c.studyHistory,saved.learner.studyHistory);
  state.users[profile]=reconciled;
  state.catalog={...state.catalog,...(saved.catalog||{})};changed=true;
 }
 if(changed)state=mergeState(state);
 return changed;
}
function preservesLearning(previous,next){
 if(!studyHistory.acceptsSavedRoundCompletion(previous,next))return false;
 if((next.learningDays||0)<(previous.learningDays||0)||(next.sessions||[]).length<(previous.sessions||[]).length||previous.levelTestCompleted&&!next.levelTestCompleted)return false;
 return Object.entries(previous.words||{}).every(([w,stats])=>(next.words?.[w]?.seen||0)>=(stats.seen||0));
}
function hasMoreLearning(previous,next){
 return (next.learningDays||0)>(previous.learningDays||0)||(next.sessions||[]).length>(previous.sessions||[]).length||Object.entries(next.words||{}).some(([w,s])=>(s.seen||0)>(previous.words?.[w]?.seen||0));
}
function applyVocabularyRetirement(saved){
 const plans=saved.plans||[],next=saved.results?.length||0,removed=plans.map((p,i)=>({p,i})).filter(x=>x.i>=next&&isRetiredVocabulary(x.p.w));
 const oldIntro=saved.introWords||[],baseWords=(saved.baseWords||[]).filter(w=>!isRetiredVocabulary(w));
 if(!removed.length&&baseWords.length===(saved.baseWords||[]).length&&!oldIntro.some(w=>isRetiredVocabulary(w)))return saved;
 const indexes=new Map(),kept=[];
 for(let i=0;i<plans.length;i++)if(i<next||!isRetiredVocabulary(plans[i].w)){indexes.set(i,kept.length);kept.push(i<next?plans[i]:{...plans[i],id:String(kept.length)})}
 const currentRemoved=removed.some(x=>x.i===next),introWords=oldIntro.filter(w=>!isRetiredVocabulary(w)),introCursor=oldIntro.slice(0,saved.introCursor||0).filter(w=>!isRetiredVocabulary(w)).length;
 return {...saved,vocabularyPolicy:VOCABULARY_POLICY,plans:kept,target:kept.length,baseCount:[...indexes.keys()].filter(i=>i<(saved.baseCount??plans.length)).length,
  ready:(saved.ready||[]).filter(([i])=>indexes.has(i)).map(([i,q])=>[indexes.get(i),q]),baseWords,newWords:(saved.newWords||[]).filter(w=>!isRetiredVocabulary(w)),
  practicePool:(saved.practicePool||[]).filter(e=>!isRetiredVocabulary(e.question?.w||e.w)),introWords,introCursor,introDone:saved.introDone!==false||introCursor>=introWords.length,
  introAt:[...indexes.keys()].filter(i=>(i<Number(saved.introAt||0))).length,pendingAnswer:currentRemoved?'':saved.pendingAnswer||'',hintLevel:currentRemoved?0:saved.hintLevel||0,
  deferredVocabulary:{policy:VOCABULARY_POLICY,items:[...(saved.deferredVocabulary?.items||[]),...removed.map(({p,i})=>({originalIndex:i,plan:p,question:new Map(saved.ready||[]).get(i)||null,reason:'level_one_removed'}))],
   currentDraft:currentRemoved?{word:plans[next].w.w,index:next,answer:saved.pendingAnswer||'',hintLevel:saved.hintLevel||0}:saved.deferredVocabulary?.currentDraft||null}};
}
function migrateSentenceCycle(saved){
 if(saved.mode==='level'||saved.roundPolicy!=='round-adaptive-breadth-25-5-20261019'||saved.guidedPolicy===GUIDED_LEARNING_POLICY||saved.sentenceCyclePolicy===SENTENCE_CYCLE_POLICY)return saved;
 const ready=new Map(saved.ready),plans=saved.plans.map((plan,i)=>{
  if(i<=saved.nextIndex||plan.deferredGradeId)return plan;
  const remedial=plan.remedial?nextUsagePlan({...plan,sentenceCyclePolicy:SENTENCE_CYCLE_POLICY},saved.results||[],i,child().words?.[plan.w.w]||{}):null;
  const next=remedial||{...plan,sentenceCyclePolicy:SENTENCE_CYCLE_POLICY,type:'subjective_use',stage:'use',needsCard:false,taskDemand:(saved.practicePool||[]).find(q=>q.w?.w===plan.w.w&&q.type.startsWith('mc_'))?.taskDemand||(plan.taskDemand==='initial-practice'?'standard':plan.taskDemand)};
  const question=localPracticeQuestion(next,child(),saved.practicePool||[],[...ready.values()],saved.account);
  if(!question)return plan;
  ready.set(i,question);return next;
 });
 return {...saved,sentenceCyclePolicy:SENTENCE_CYCLE_POLICY,plans,ready:[...ready],introWords:[],introDone:true,introCursor:0};
}
async function resumeLesson(saved){
 if(dailyLimitBlocked(saved.mode,saved))return;
 const profile=state.selected,account=authUser?.id;
 if(saved.version!==1||![PREPARATION_ENGINE,'10.8.0'].includes(saved.engine)||saved.profile!==profile||saved.account!==account||
  !Array.isArray(saved.plans)||!saved.plans.length||
  !Array.isArray(saved.results)||!Number.isInteger(saved.target)||saved.target<1||saved.target>saved.plans.length||
  saved.results.length>saved.target||saved.nextIndex!==saved.results.length||!Array.isArray(saved.ready))throw new Error('저장된 학습 정보를 확인하지 못했어요. 기록은 보관되어 있습니다.');
 // A close during the first request leaves a durable answer before any cursor move.
 for(const job of saved.gradingQueue||[]){
  if(job.status==='applied'||saved.results.some(r=>r.gradingJobId===job.id))continue;
  if(job.index===saved.results.length){saved.results.push({word:job.word,type:saved.plans[job.index].type,result:'채점 대기',credit:null,excludedFromVocabulary:true,gradingPending:true,gradingJobId:job.id,answeredAt:job.submittedAt,studyDate:job.submittedDay});saved.nextIndex=saved.results.length;}
 }
 let migrated=false;
 let ready=new Map(saved.ready);
 for(const [index,q] of ready)if(!Number.isInteger(index)||index<0||index>=saved.plans.length||!validPreparedQuestion(q,saved.plans[index],isRetiredVocabulary(saved.plans[index].w)))throw new Error('저장된 문제의 검수 정보를 확인하지 못했어요.');
 for(let i=0;i<saved.results.length;i++)if(!ready.has(i))throw new Error('채점된 문제의 저장 정보를 확인하지 못했어요.');
 for(const plan of saved.plans)if(plan.w?.source==='fixed')FIXED_CACHE.set(plan.w.w,plan.w);
 rebuildCatalog();
 const retired=applyVocabularyRetirement(saved);
 if(retired!==saved){
  saved=retired;migrated=true;ready=new Map(saved.ready);child().activeLesson=saved;
  if(!saved.baseWords.length&&!saved.plans.slice(saved.results.length).some(p=>isLearningTarget(p.w))){
   child().retiredLessons={...(child().retiredLessons||{}),[saved.id]:saved};child().activeLesson=null;
   if(session?.preparation)session.preparation.cancel();session=null;storeLearnerCheckpoint(profile);localSave();cloudSave();renderAll();show('home');
   alert('1단계 어휘를 제외해 이 학습의 남은 문제를 정리했어요. 기존 답안은 보관했고, 새 학습에서는 2단계 이상을 공부해요.');return;
  }
 }
let needsRecovery=saved.mode==='daily'&&Array.from({length:saved.baseCount||saved.plans.length},(_,i)=>i).some(i=>!ready.has(i));
 let remote=null;
 if(needsRecovery){
  remote=await serverLesson(profile);
  if(remote?.payload?.resumeId!==saved.id)throw new Error('남은 문제를 서버에서 준비 중이에요. 채점 기록은 유지됩니다. 잠시 뒤 다시 눌러 주세요.');
 }
 if(needsRecovery&&remote?.payload?.ready){
  for(const [i,q] of remote.payload.ready)if(!ready.has(i)&&validPreparedQuestion(q,saved.plans[i]))ready.set(i,q);
  saved={...saved,ready:[...ready]};
 }
 const cycleSaved=migrateSentenceCycle(saved);migrated=migrated||cycleSaved!==saved;saved=cycleSaved;
 const policySaved=applyPendingReviewPolicy(saved,child());migrated=migrated||policySaved!==saved;saved=policySaved;
 ready=new Map(saved.ready);
 needsRecovery=saved.mode==='daily'&&Array.from({length:saved.baseCount||saved.plans.length},(_,i)=>i).some(i=>!ready.has(i));
 let p;
 if(!migrated&&!needsRecovery&&session?.lessonId===saved.id&&session.account===account&&session.profile===profile&&!session.preparation.cancelled)p=session.preparation;
 else{
  if(session?.preparation)session.preparation.cancel();
  const meta={engine:saved.engine,model:saved.model,key:preparationKey(saved.mode,profile,account),account,profile,mode:saved.mode,snapshot:preparationSnapshot(profile),created:saved.created,difficulty:saved.difficulty,newWords:saved.newWords,baseWords:saved.baseWords,plans:saved.plans,baseCount:saved.baseCount||saved.plans.length,completionPolicy:saved.completionPolicy,practicePool:saved.practicePool||remote?.payload?.practicePool||[],deliveryPolicy:saved.deliveryPolicy||(saved.mode==='daily'?DELIVERY_POLICY:null),adopted:true,historicalPrefix:saved.results.length};
  p=needsRecovery?createServerPreparation({...meta,serverId:remote.id},remote.payload.ready||saved.ready):createPreparation(meta,saved.ready);
 }
 // The lesson was consumed on its first start. Resuming must never consume it
 // again or ask the server for a replacement lesson.
 const eligibleIntro=(saved.introWords||[]).filter(w=>isLearningTarget(w));
 const eligibleCursor=(saved.introWords||[]).slice(0,saved.introCursor||0).filter(w=>isLearningTarget(w)).length;
 session={guidedPolicy:saved.guidedPolicy||null,sentenceCyclePolicy:saved.sentenceCyclePolicy||null,roundPolicy:saved.roundPolicy,roundNumber:saved.roundNumber,readingPractice:saved.readingPractice||null,reviewPolicy:saved.reviewPolicy,deferredReview:saved.deferredReview,vocabularyPolicy:saved.vocabularyPolicy,deferredVocabulary:saved.deferredVocabulary,engine:saved.engine,model:saved.model,introAt:saved.introAt||0,introWords:eligibleIntro,introCursor:eligibleCursor,introDone:saved.introDone!==false||eligibleCursor>=eligibleIntro.length,activeMs:saved.activeMs||0,clockStarted:null,mode:saved.mode,queue:p.queue,preparation:p,results:saved.results.slice(),target:saved.target,max:saved.mode==='level'?(saved.max||30):null,completionPolicy:saved.mode==='level'?null:(saved.completionPolicy||null),difficulty:saved.difficulty,ability:saved.ability,intros:[],newWords:saved.newWords,baseWords:saved.baseWords,validated:true,loadingQuestions:null,profile,account,lessonId:saved.id};
 Object.defineProperty(session,'pendingPlans',{get:()=>p.plans.slice(p.queue.length)});
 session.supplementalReadings=saved.supplementalReadings||[];
 session.masteryPolicy=saved.masteryPolicy||null;
 session.minimumReviewProgress=saved.minimumReviewProgress?{...saved.minimumReviewProgress}:null;
 session.gradingQueue=(saved.gradingQueue||[]).map(j=>({...j,
  ...(j.status==='sending'||j.status==='needs_review'&&studyHistory.isStudyRound(saved)?{status:'pending',nextRetryAt:0}:{})}));
 session.restoredDraft={index:saved.nextIndex,value:String(saved.pendingAnswer||'')};
 session.studyStartedAt=saved.studyStartedAt||Number(state.users[profile].lessonCheckpointAt)||Date.now();
 session.studyIdle=saved.studyIdle?{...saved.studyIdle}:null;
 session.studyFallbackDay=saved.studyFallbackDay||learningDay(new Date(session.studyStartedAt));session.studyDays=saved.studyDays||{};
 if(migrated)state.users[profile].activeLesson=saved;
 current=saved.nextIndex;introIndex=0;hintLevel=0;$('next').disabled=false;
 session.studyTopups=saved.studyTopups||remote?.payload?.studyTopups||null;session.timeAddedWords=saved.timeAddedWords||[];
 session.adaptation=saved.adaptation||null;session.adaptivePool=saved.adaptivePool||remote?.payload?.adaptivePool||null;
 initRealtimeLevel(child(),session);
 if(current>=session.target){ensureUsageContinuation(session);if(current>=session.target){
   // A resumed lesson at its final cursor must enter the learning screen
   // *before* presenting the pending-grade boundary. Otherwise the progress
   // renderer sees a hidden learning screen and suppresses the recovery button.
   // Keep every original answer and grade request intact.
   show('learn');finishSession();return;
  }}
 prepareExtensions(session);
 await withDeadline(needsRecovery?Promise.all(Array.from({length:p.baseCount},(_,i)=>p.waitFor(i,true))):p.waitFor(current,true),QUESTION_WAIT_MS,'이어서 풀 문제를 서버에서 준비 중이에요. 채점 기록은 유지됩니다. 잠시 뒤 다시 눌러 주세요.');
 if(state.selected!==profile||authUser?.id!==account||session.preparation!==p)return;
 if(needsRecovery){
  const recovered={...saved,ready:[...p.ready]},policyRecovered=applyPendingReviewPolicy(recovered,child());
  if(policyRecovered!==recovered){
   // Recovery may finish after the first migration check. Apply the policy to
   // the complete checkpoint before showing a question or allowing completion.
   p.cancel();session=null;state.users[profile].activeLesson=policyRecovered;
   return resumeLesson(policyRecovered);
  }
 }
 show('learn');renderQuestion(saved.hintLevel||0);
}

async function expandCatalog(band=3,mode='daily',count=24){
 if(!authUser)return 0;
 const {data}=await withDeadline(sb.auth.getSession(),10000,'로그인 상태 확인이 지연됐어요. 다시 눌러 주세요.'); const token=data.session?.access_token;
 if(!token)return 0;
 const oldText=$('cloudPill').textContent;
 $('cloudPill').textContent=mode==='diagnostic'?'진단 어휘 준비 중':'새 어휘 준비 중';
 try{
   const exclude=WORDS.map(x=>x.w).slice(-500);
   const r=await fetch('/api/vocab',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({band,mode,count,exclude})});
   if(!r.ok)return 0;
   const j=await r.json(); let added=0;
   for(const x of j.words||[]){
     if(!x?.w||byWord(x.w))continue;
     state.catalog[x.w]={...x,band:clamp(Number(x.band)||band,1,9)};
     added++;
   }
   rebuildCatalog(); localSave(); await cloudSave();
   return added;
 }catch{return 0}
 finally{$('cloudPill').textContent=oldText||'클라우드 연결'}
}
async function loadFixedCurriculum(bands,perBand=180){
 if(!authUser)return 0;
 let added=0;
 const studiedWords=Object.entries(child().words||{}).filter(([,st])=>(st?.seen||0)>0).map(([w])=>w);
 await Promise.all(bands.map(async b0=>{
   const b=clamp(Math.round(b0),MIN_VOCABULARY_BAND,9);
   const cached=[...FIXED_CACHE.values()].filter(x=>x.band===b).map(x=>x.w);
   const exclude=[...new Set([...studiedWords,...cached])].slice(-2500);
   const {data,error}=await sb.rpc('get_curriculum_sample',{p_band:b,p_limit:Math.min(200,perBand),p_exclude:exclude});
   if(error)return;
   for(const x of data||[]){
     if(FIXED_CACHE.has(x.word))continue;
     FIXED_CACHE.set(x.word,{
       w:x.word,d:x.definition,band:x.band,cat:x.domain,
       example:x.example||'',pair:x.confusion||'',contrast:x.contrast||'',source:'fixed'
     });
     added++;
   }
 }));
 if(added)rebuildCatalog();
 return added;
}
async function ensureCatalog(band=3,mode='daily'){
 const b=clamp(Math.round(Number(band)||3),MIN_VOCABULARY_BAND,9);
 const unseen=b0=>[...FIXED_CACHE.values()].filter(w=>w.band===b0&&!(child().words[w.w]?.seen)&&!child().words[w.w]?.introducedAt).length;
 if(mode==='diagnostic'){
   const missing=[2,3,4,5,6,7,8,9].filter(x=>unseen(x)<25);
   if(missing.length)await loadFixedCurriculum(missing,80);
   return;
 }
 const bands=[b-1,b,b+1].filter(x=>x>=MIN_VOCABULARY_BAND&&x<=9);
 const missing=bands.filter(x=>unseen(x)<25);
 if(missing.length)await loadFixedCurriculum(missing,180);
 const near=WORDS.filter(w=>w.source==='fixed'&&Math.abs((w.band||3)-b)<=1&&!(child().words[w.w]?.seen)&&!child().words[w.w]?.introducedAt).length;
 if(near<25)await loadFixedCurriculum(bands,200);
}
async function curriculumStatus(){
 const {data,error}=await sb.rpc('curriculum_status');
 if(error)return null;
 return Object.fromEntries((data||[]).map(x=>[Number(x.band),Number(x.word_count)]));
}
async function buildFixedCurriculum(){
 const btn=$('buildCurriculum'),progress=$('curriculumProgress');
 if(!authUser)return;
 const counts=await curriculumStatus();
 if(!counts){
   progress.textContent='어휘 목록을 확인할 수 없어요. 연결을 확인해 주세요.';
   btn.textContent='다시 확인';btn.disabled=false;
   return;
 }
 const total=Object.values(counts).reduce((a,b)=>a+Number(b||0),0);
 const ready=total>=5000&&total<=7000;
 progress.textContent=ready
   ?'2차 선별 완료 · 학습용 어휘 '+total.toLocaleString()+'개 · 단계는 권장 수준입니다.'
   :'현재 사용 가능 어휘 '+total.toLocaleString()+'개 · 목록을 점검해 주세요.';
 btn.textContent=ready?'어휘 DB 확인 완료':'다시 확인';
 btn.disabled=ready;
}
function scorePriority(w){
 const st=wordState(w.w);
 let p=st.wrong*6+(5-Math.min(5,st.streak))*2+(st.supportLevel||0)*4+(st.seen?2:0);
 if(isDue(st.nextReviewAt))p+=10;
 if(st.targetRecall<2)p+=4;
 if(st.mastered&&!isDue(st.nextReviewAt))p-=30;
 if(st.streak>=5&&!isDue(st.nextReviewAt))p-=25;
 return p+Math.random()*2;
}
function chooseNew(n=5){
 const target=child().difficulty;
 return WORDS.filter(w=>isLearningTarget(w.w,w.cat,w.band)&&inTargetBand(w,child().difficulty)&&!(child().words[w.w]?.seen)&&!child().words[w.w]?.introducedAt)
   .map(w=>({w,score:Math.abs((w.band||3)-target)*5+(w.source==='fixed'?-3:2)+Math.random()*4}))
   .sort((a,b)=>a.score-b.score).slice(0,n).map(x=>x.w);
}
function chooseReview(n=10,includeNotDue=false){return selectLevelReviews(WORDS,child(),n,today(),{includeNotDue})}

function scheduleReview(st,{credit=0,independent=false,revealed=false,hintUsed=false}={},day=today()){
 if(credit>=1&&!independent&&!revealed&&!hintUsed)return;
 let days=1;
 const alreadyReviewedToday=st.lastReviewAt===day;
 if(revealed||credit<.5){
   st.reviewStage=0;days=1;
 }else if(hintUsed||credit<1){
   st.reviewStage=Math.min(st.reviewStage||0,1);days=1;
 }else if(independent){
   if(alreadyReviewedToday)return;
   const intervals=[1,3,7,14,30];
   const stage=Math.max(0,Math.min(intervals.length-1,Number(st.reviewStage)||0));
   days=intervals[stage];
   st.reviewStage=Math.min(stage+1,intervals.length-1);
 }
 st.lastReviewAt=day;
 st.nextReviewAt=dateAfter(day,days);
}
const QUIZ_TYPES=['mc_usage','mc_reading','subjective_recall','subjective_use'];
const TYPE_SEQUENCE=[
 'mc_context','mc_usage','mc_context','mc_usage','mc_context',
 'subjective_recall','mc_usage','subjective_use','subjective_recall','mc_context',
 'subjective_use','mc_usage','subjective_recall','subjective_use','mc_context',
 'subjective_recall','mc_usage','subjective_use','subjective_recall','subjective_use',
 'mc_context','subjective_recall','mc_usage','subjective_use','mc_context',
 'subjective_recall','mc_usage','subjective_use','mc_context','subjective_recall'
];
const TYPE_LABELS=LEARNING_LABELS;
const apiDomain=cat=>({'사고':'국어','수학':'수학·논리','논리':'국어'}[cat]||(['국어','사회','과학','수학·논리','감정·관계','생활'].includes(cat)?cat:'국어'));

function pickLeastUsed(candidates,usage,lastWord){
 const pool=candidates.filter(Boolean);
 if(!pool.length)return null;
 const sorted=[...pool].sort((a,b)=>(usage.get(a.w)||0)-(usage.get(b.w)||0)||Math.random()-.5);
 return sorted.find(x=>x.w!==lastWord)||sorted[0];
}
function makeQuestionPlan(newWords,reviewWords,total=20,mode='daily'){
 const plans=[],usage=new Map(),newQueue=[...newWords],all=[...reviewWords,...newWords];
 let lastWord='',objectiveSlot=0;
 for(let i=0;i<total;i++){
   const type=TYPE_SEQUENCE[i%TYPE_SEQUENCE.length];
   const objective=type.startsWith('mc_');
   let w=null;
   if(mode==='daily'&&i<5&&objective&&newQueue.length)w=newQueue.shift();
   if(!w){
     const candidates=all;
     w=pickLeastUsed(candidates,usage,lastWord);
   }
   if(!w)continue;
   usage.set(w.w,(usage.get(w.w)||0)+1);lastWord=w.w;
   const st=wordState(w.w);
   plans.push({
     id:String(i),type,w,
     answerSlot:objective?(objectiveSlot++%5):0,
     supportLevel:st.supportLevel||0,
     successStreak:st.streak||0,
     firstLearning:st.seen===0
   });
 }
 return plans;
}
function passageKeys(context,options=[]){
 const texts=[context,...options];
 const keys=new Set();
 for(const text of texts){
   const units=[String(text||''),...String(text||'').split(/[.!?。！？\n]+/)];
   for(const unit of units){
     const clean=unit.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu,'').toLowerCase();
     if(clean.length<12)continue;
     let a=2166136261,b=5381;
     for(let i=0;i<clean.length;i++){a=Math.imul(a^clean.charCodeAt(i),16777619);b=Math.imul(b,33)^clean.charCodeAt(i);}
     keys.add((a>>>0).toString(16)+'-'+(b>>>0).toString(16));
   }
 }
 return [...keys];
}
function questionMemory(q){return {word:q.w.w,signature:q.signature||'',context:q.ctx||'',options:(q.opts||[]).map(o=>o.t)}}
function rememberQuestion(q){
 if(q.w?.source==='fixed')state.catalog[q.w.w]=q.w;
 const st=wordState(q.w.w),memory=questionMemory(q);
 if(q.showTarget&&q.ctx)st.shownExamples=[...new Set([...(st.shownExamples||[]),q.ctx,...q.ctx.split(/[.!?。！？]+/).map(s=>s.trim()).filter(s=>s.includes(q.w.w))])].slice(-30);
 st.usedPassageKeys=[...new Set([...(st.usedPassageKeys||[]),...passageKeys(memory.context,memory.options)])];
 if(!(st.problemHistory||[]).some(x=>x.context===memory.context&&JSON.stringify(x.options)===JSON.stringify(memory.options))){
   st.problemHistory=[...(st.problemHistory||[]),memory].slice(-8);
 }
}
function recordChoicePresentation(q,plan,learner){
 if(!plan||plan.choicePresentedAt||!q.type.startsWith('mc_')||!q.opts?.length)return;
 const st=wordState(q.w.w),keys=passageKeys(q.ctx);
 const recent=Array.isArray(learner.recentChoicePassages)?learner.recentChoicePassages:[];
 const known=new Set([...recent,...(st.usedPassageKeys||[]),...(st.shownExamples||[]).flatMap(text=>passageKeys(text))]);
 plan.choicePresentedAt=Date.now();
 plan.freshChoiceContext=keys.length>0&&!keys.some(key=>known.has(key));
 st.lastChoiceAt=plan.choicePresentedAt;
 if(keys.length)learner.recentChoicePassages=[...new Set([...recent.filter(k=>!keys.includes(k)),...keys])].slice(-240);
}
const QUESTION_BATCH_SIZE=4;
const FIRST_QUESTION_COUNT=1;
let preparationBlock=null;
const creditMessage='문제 생성·문장 채점 서비스의 API 잔액이 소진됐어요. 관리자 충전 후 다시 시도해 주세요. 학습 기록은 유지됩니다.';
function serverPreparationError(remote){return remote?.payload?.preparationBlocked==='ai_credit_exhausted'||/credit_balance_exhausted|insufficient_quota/.test(remote?.payload?.preparationError||'')?Object.assign(new Error(creditMessage),{code:'ai_credit_exhausted'}):null}
let preparingSession=false;
const QUESTION_WAIT_MS=15000;
function withDeadline(task,milliseconds,message){
 let timer;
 return Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(message instanceof Error?message:new Error(message)),milliseconds)})]).finally(()=>clearTimeout(timer));
}
async function fetchValidatedQuestions(plans,extraRecent=[],preparedQuestions=[],profile=state.selected){
 const {data}=await withDeadline(sb.auth.getSession(),10000,'로그인 상태 확인이 지연됐어요. 다시 눌러 주세요.'); const token=data.session?.access_token;
 if(!token)throw new Error('로그인이 필요합니다.');
 const body={
   items:plans.map(p=>{
     const st=state.users[profile].words[p.w.w]||{},queued=[...(session?.profile===profile?session.queue:[]),...preparedQuestions].filter(q=>q.w.w===p.w.w).map(questionMemory);
     return ({
     id:p.id,type:p.type,word:p.w.w,definition:p.w.d,band:p.w.band||3,readerLevel:Number(state.users[profile].difficulty)||2,domain:apiDomain(p.w.cat),
     example:p.w.example||'',contextSeed:p.contextSeed||'',answerSlot:p.answerSlot,supportLevel:p.supportLevel,
     successStreak:p.successStreak,firstLearning:p.firstLearning,review:!!p.review,needsCard:!!p.needsCard,allowBankTypeFallback:p.allowBankTypeFallback===true,structureNote:p.structureNote||'',stage:p.stage||'',taskDemand:p.taskDemand||'standard',
     previousContexts:[...(st.problemHistory||[]),...queued].slice(-4),
     usedQuestionSignatures:[...new Set([...(st.problemHistory||[]),...queued].map(h=>h.signature).filter(Boolean))],
     usedPassageKeys:[...new Set([...(st.usedPassageKeys||[]),...queued.flatMap(q=>passageKeys(q.context,q.options))])]
   })}),
   recent:[...(state.users[profile].recentProblems||[]),...(extraRecent||[])].slice(-40)
 };
 const r=await fetch('/api/questions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000),body:JSON.stringify(body)});
 if(!r.ok){
   const j=await r.json().catch(()=>({}));
   if(j.code==='ai_credit_exhausted')throw Object.assign(new Error(creditMessage),{code:j.code});
   throw new Error([502,503,504].includes(r.status)?'문제를 준비하는 서버 응답이 늦어졌어요. 잠시 뒤 다시 눌러 주세요.':(j.error||'문제 검증에 실패했습니다.'));
 }
 const j=await r.json();
 if(!j.validated||!Array.isArray(j.questions)||j.questions.length!==plans.length)throw new Error('검증된 문제 수가 맞지 않습니다.');
 const planMap=new Map(plans.map(p=>[p.id,p]));
 const questions=j.questions.map(q=>{
   const p=planMap.get(String(q.id)); if(!p)throw new Error('문제 연결 오류');
   return {
     w:q.authored&&q.targetMeaning?{...p.w,d:q.targetMeaning}:p.w,type:q.type,stage:p.stage,taskDemand:p.taskDemand,needsCard:p.needsCard,practiceOnly:!!p.practiceOnly,review:!!p.review,remedial:!!p.remedial,learningCard:q.learningCard,answerForm:q.answerForm||p.w.w,label:TYPE_LABELS[q.type]||'문맥',q:q.prompt,ctx:q.context||'',
     showTarget:!!q.showTarget,open:q.type.startsWith('subjective_'),hideWord:!q.showTarget,
     opts:(q.options||[]).map(o=>({t:o.text,ok:!!o.correct,reason:o.reason||''})),
     acceptedAnswers:q.acceptedAnswers||[],hints:q.hints||[],feedbackCorrect:q.feedbackCorrect||'',
     signature:q.signature||'',validation:q.validation||null,authored:q.authored||null,bankFallbackFrom:q.bankFallbackFrom||null,semanticGraderRequired:!!q.semanticGraderRequired,allowNaturalDerivations:q.allowNaturalDerivations||[]
   };
 });
 if(j.deliveryPolicy===DELIVERY_POLICY){questions.practicePool=j.practicePool||[];questions.deliveryPolicy=DELIVERY_POLICY}
 return questions;
}
const PREPARATION_ENGINE=LEARNING_MODEL;
const PREPARATION_CONCURRENCY=4;
const PREPARATION_TTL=36*60*60*1000;
const preparations=new Map(),preparationLoads=new Map();
const SCENARIOS=['집에서 가족과 계획을 세우는 일','학교에서 친구들과 함께 해결하는 일','동네에서 이웃을 돕는 일','숲에서 동식물을 살피는 일','가게에서 물건을 고르는 일','도서관에서 정보를 찾는 일','여행에서 새로운 곳을 알아보는 일','운동이나 놀이를 하는 일','과학 활동에서 작은 실험을 하는 일','비나 바람 때문에 계획을 바꾸는 일','공원이나 거리의 불편을 개선하는 일','친구와 의견이 달라 대화하는 일'];
function preparationSnapshot(profile){
 const c=state.users[profile];
 const budget=guidedStudyBudget(c);
 const words=Object.entries(c.words||{}).filter(([,s])=>s.seen>0||s.introducedAt).sort(([a],[b])=>a.localeCompare(b)).map(([w,s])=>[w,s.seen,s.correct,s.wrong,s.streak,s.supportLevel,s.nextReviewAt,s.lastFeedbackDate,(s.usedPassageKeys||[]).length,s.introducedAt||null,s.lastChoiceAt||0]);
 return JSON.stringify([c.difficulty,c.levelTestCompleted,words,c.lastDate||null,Object.entries(c.unfinishedUsage||{}).sort(([a],[b])=>a.localeCompare(b)), 'round-25-errors-5-12.16.39',AUTHORED_REVISION+':'+REVIEW_POLICY+':'+COVERAGE_POLICY+':'+RETENTION_POLICY+':'+CORRECT_COOLDOWN_POLICY,GUIDED_LEARNING_POLICY,budget.textbookDue,budget.newCount,c.readingSeen?.at(-1)||null,SENTENCE_MASTERY_POLICY,SENTENCE_MASTERY_SCHEDULE_REVISION,VOCABULARY_VARIETY_REVISION]);
}
function preparationKey(mode,profile=state.selected,account=authUser?.id){return 'vocab-prepared-'+account+'-'+profile+'-'+mode}
function assignScenarios(plans){
 const counts=new Map(),offset=Math.floor(Math.random()*SCENARIOS.length);
 for(const plan of plans){
   const count=counts.get(plan.w.w)||0;counts.set(plan.w.w,count+1);
   plan.contextSeed=SCENARIOS[(offset+count)%SCENARIOS.length];
 }
 return plans;
}
function validPreparedQuestion(q,plan,historical=false){return q?.w?.w===plan?.w?.w&&q.type===plan.type&&(!plan.needsCard||!!q.learningCard?.example)&&(authoredQuestionValid(q,authUser?.id)||sentenceUseQuestionValid(q,plan,historical)||(plan.masteryKind&&masteryChoiceValid(q,plan,historical))||(q.validation?.deterministic===true&&q.validation?.aiVerified===true&&q.validation?.checks?.coherentSituation===true))}
function questionPassageKeys(q){return passageKeys(q.ctx,(q.opts||[]).map(o=>o.t))}
function savePreparation(p){
 if(p.adopted||p.cancelled)return;
 try{localStorage.setItem(p.key,JSON.stringify({coveragePolicy:p.coveragePolicy,coverage:p.coverage,reviewPolicy:p.reviewPolicy,budget:p.budget,selectionPolicy:p.selectionPolicy,questionPolicy:p.questionPolicy,engine:p.engine||PREPARATION_ENGINE,model:p.model,target:p.target,introAt:p.introAt,plannedFor:p.plannedFor,budget:p.budget,created:p.created,account:p.account,profile:p.profile,snapshot:p.snapshot,mode:p.mode,difficulty:p.difficulty,newWords:p.newWords,baseWords:p.baseWords,plans:p.plans,baseCount:p.baseCount,completionPolicy:p.completionPolicy,serverId:p.serverId,studyTopups:p.studyTopups||null,practicePool:p.practicePool||[],deliveryPolicy:p.deliveryPolicy||null,ready:[...p.ready]}))}catch{}
}
function createPreparation(meta,saved=[]){
 const p={...meta,baseCount:meta.baseCount||meta.plans.length,queue:[],ready:new Map(),jobs:[],waiters:[],running:0,adopted:!!meta.adopted,cancelled:false};
 p.notify=()=>{
   while(p.ready.has(p.queue.length))p.queue.push(p.ready.get(p.queue.length));
   const waiting=p.waiters;p.waiters=[];
   for(const w of waiting){
     const job=p.jobs.find(j=>j.indices.includes(w.index));
     if(p.cancelled)w.reject(new Error('문제 준비가 취소되었습니다.'));
     else if(p.ready.has(w.index))w.resolve(p.ready.get(w.index));
     else if(job?.error)w.reject(job.error);
     else p.waiters.push(w);
   }
   savePreparation(p);
   if(p.adopted&&!p.cancelled&&session?.preparation===p&&checkpointSession()){localSave();cloudSave()}
   if(!p.adopted&&!p.cancelled&&p.mode==='daily'&&authUser?.id===p.account&&state.selected===p.profile&&!preparingSession&&(!session||current>=session.target)){
     const failed=p.jobs.find(j=>j.indices.includes(0))?.error;
     const blocked=p.jobs.some(j=>j.error?.code==='ai_credit_exhausted');
     $('cloudPill').textContent=blocked?'API 잔액 확인 필요':failed?'문제 준비 지연 · 시작 버튼으로 재시도':p.queue.length>=p.baseCount?'학습 준비 완료':p.queue.length?'전체 문제 준비 중':'학습 문제 미리 준비 중';
     if(!blocked&&!failed&&p.queue.length>=p.baseCount&&$('learningStartStatus')?.classList.contains('preparation-failure'))setStudyStartStatus();
     renderResumeButton();
   }
 };
 p.append=(plans)=>{
   const start=p.plans.length;p.plans.push(...plans);
   for(let i=start;i<p.plans.length;){
     const size=i===0?FIRST_QUESTION_COUNT:QUESTION_BATCH_SIZE;
     const indices=Array.from({length:Math.min(size,p.plans.length-i)},(_,n)=>i+n);
     p.jobs.push({indices,running:false,error:null,duplicateRetries:0});i+=indices.length;
   }
 };
 const plans=p.plans;p.plans=[];p.append(plans);
 for(const [index,q] of saved){
   if(Number.isInteger(index)&&validPreparedQuestion(q,p.plans[index],index<(p.historicalPrefix||0)&&isRetiredVocabulary(p.plans[index]?.w)))p.ready.set(index,q);
 }
 p.notify();
 p.pump=()=>{
   if(p.cancelled||authUser?.id!==p.account||state.selected!==p.profile)return;
   if(!p.adopted&&preparationSnapshot(p.profile)!==p.snapshot){p.cancel();return}
   if(p.deliveryPolicy===DELIVERY_POLICY){
     let changed=false;
     for(const job of p.jobs){
       for(const index of job.indices){
         if(p.ready.has(index))continue;
         const plan=p.plans[index],q=localPracticeQuestion(plan,state.users[p.profile],p.practicePool||[],[...p.ready.values()],p.account);
         if(!q){
           if(p.adopted&&plan.sentenceCyclePolicy&&['mc_context','mc_usage'].includes(plan.type)&&plan.review&&!plan.firstLearning&&!plan.needsCard){
             p.repairs??=new Map();
             if(!p.repairs.has(index)){
               job.error=null;
               const repair=(async()=>{
                 const {data}=await withDeadline(sb.auth.getSession(),10000,'로그인 상태 확인이 지연됐어요.');
                 const token=data.session?.access_token;if(!token)throw new Error('로그인이 필요합니다.');
                 const r=await fetch('/api/practice-repair',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000),body:JSON.stringify({plan,readerLevel:state.users[p.profile].difficulty})});
                 if(!r.ok)throw new Error('검수된 복습 문제를 불러오지 못했어요. 다시 이어하기를 눌러 주세요.');
                 const result=await r.json(),replacement=result.question;
                 if(p.cancelled||authUser?.id!==p.account||state.selected!==p.profile)return;
                 if(!validPreparedQuestion(replacement,plan))throw new Error('복습 문제 검증에 실패했어요.');
                 p.practicePool=[...(p.practicePool||[]),replacement];p.ready.set(index,replacement);job.error=null;
               })().catch(e=>{if(!p.cancelled)job.error=e}).finally(()=>{p.repairs.delete(index);p.notify()});
               p.repairs.set(index,repair);
             }
           }else job.error=new Error('저장된 문제 구성을 확인하지 못했어요. 학습 기록은 유지됩니다.');
           continue;
         }
         if(q.type!==plan.type){
           if(plan.allowBankTypeFallback!==true||q.bankFallbackFrom!==plan.type||!validPreparedQuestion(q,{...plan,type:q.type})){
             job.error=new Error('저장된 문제 유형을 확인하지 못했어요.');continue;
           }
           plan.type=q.type;plan.stage=q.stage;
         }
         if(!validPreparedQuestion(q,plan)){job.error=new Error('저장된 문제 검증 정보를 확인하지 못했어요.');continue}
         p.ready.set(index,q);job.error=null;changed=true;
       }
     }
     if(changed||p.waiters.length)p.notify();
     return;
   }
   for(const job of p.jobs){
     if(p.running>=PREPARATION_CONCURRENCY)break;
     const missing=job.indices.filter(i=>!p.ready.has(i));
     if(!missing.length||job.running||job.error)continue;
     job.running=true;p.running++;
     const batch=missing.map(i=>({...p.plans[i]}));
     const known=[...p.ready.values()];
     fetchValidatedQuestions(batch,known.map(q=>q.signature).filter(Boolean),known,p.profile).then(questions=>{
       if(p.cancelled)return;
       if(questions.deliveryPolicy===DELIVERY_POLICY){
         const merged=new Map([...(p.practicePool||[]),...(questions.practicePool||[])].map(q=>[q.w.w+'|'+q.signature,q]));p.practicePool=[...merged.values()];p.bundleReceived=true;
       }
       let duplicate=false;
       questions.forEach((q,n)=>{
         const index=missing[n],plan=p.plans[index];
         if(q.type!==plan.type){
           const allowed=plan.allowBankTypeFallback===true&&q.bankFallbackFrom===plan.type&&
             ['mc_context','mc_usage','subjective_recall','subjective_use'].includes(q.type)&&
             (authoredQuestionValid(q,authUser?.id)||sentenceUseQuestionValid(q,{...plan,type:q.type}))&&validPreparedQuestion(q,{...plan,type:q.type});
           if(!allowed)throw new Error('문제 유형 전환 정보를 확인하지 못했습니다.');
           plan.type=q.type;plan.stage=q.type==='subjective_use'?'use':q.type==='subjective_recall'?'check':'bridge';
           q.stage=plan.stage;
         }
         if(!validPreparedQuestion(q,plan))throw new Error('문제 검증 정보를 확인하지 못했습니다.');
         const previous=new Set([...(state.users[p.profile].words[q.w.w]?.usedPassageKeys||[]),...(state.users[p.profile].words[q.w.w]?.problemHistory||[]).flatMap(h=>passageKeys(h.context,h.options||[])),...[...p.ready.values()].filter(prev=>prev.w.w===q.w.w).flatMap(questionPassageKeys)]);
         if(questionPassageKeys(q).some(key=>previous.has(key))){duplicate=true;return}
         p.ready.set(index,q);
       });
       if(duplicate){
         if(job.duplicateRetries++<1){
           for(const index of job.indices.filter(i=>!p.ready.has(i)))p.plans[index].contextSeed=SCENARIOS[(SCENARIOS.indexOf(p.plans[index].contextSeed)+5)%SCENARIOS.length];
         }else job.error=new Error('이전 문장과 겹쳐 새 문제를 다시 준비해야 합니다.');
       }
     }).catch(error=>{job.error=error}).finally(()=>{job.running=false;p.running--;if(p.bundleReceived&&p.ready.size>=p.baseCount)p.deliveryPolicy=DELIVERY_POLICY;p.notify();p.pump()});
   }
 };
 p.waitFor=(index,retry=false)=>{
   if(p.ready.has(index))return Promise.resolve(p.ready.get(index));
   const job=p.jobs.find(j=>j.indices.includes(index));
   if(!job)return Promise.reject(new Error('출제 계획을 찾지 못했습니다.'));
   if(retry){job.error=null;job.duplicateRetries=0}
   const result=new Promise((resolve,reject)=>p.waiters.push({index,resolve,reject}));
   p.pump();p.notify();return result;
 };
 p.cancel=()=>{p.cancelled=true;p.notify()};
 return p;
}
async function serverLesson(profile,activeId=null,retry=false){
 if(!['ayoung','inseong','guest','test'].includes(profile))return null;
 const name=activeId?'get_prepared_lesson':'ensure_prepared_lesson',args=activeId?{p_profile:profile,p_active_id:activeId}:{p_profile:profile,p_snapshot:preparationSnapshot(profile),p_retry:retry};
 const {data,error}=await withDeadline(sb.rpc(name,args),10000,'저장된 문제를 불러오는 응답이 늦어졌어요. 다시 눌러 주세요.');
 if(error)throw new Error('저장된 학습 문제를 확인하지 못했어요. 다시 눌러 주세요.');
 return data;
}
function createServerPreparation(meta,saved){
 const p=createPreparation(meta,saved),ordinaryPump=p.pump;
 let polling=false,timer=null;
 p.pump=()=>{
  if(p.cancelled||authUser?.id!==p.account||state.selected!==p.profile||polling)return;
  if(p.ready.size>=p.plans.length){if(p.plans.length>p.baseCount)ordinaryPump();return}
  // Adaptive additions come from the downloaded practice bundle.
  if(p.ready.size>=p.baseCount){ordinaryPump();return}
  polling=true;
  serverLesson(p.profile,p.serverId).then(remote=>{
   if(p.cancelled)return;
   if(remote?.id!==p.serverId)throw new Error('학습 기록이 바뀌어 준비된 문제를 다시 확인해야 해요.');
   const blocked=serverPreparationError(remote);if(blocked)throw blocked;
     if(remote?.payload?.budget?.waitingForReviews)throw Object.assign(new Error(remote.payload.guidedPolicy===GUIDED_LEARNING_POLICY?'오늘은 새 어휘와 일반 복습이 남아 있지 않아요.' : '현재 수준에 맞는 복습 후보가 아직 없어요. 학습 기록은 보관되어 있습니다.'),{noReviewCandidates:true});
   if(remote.status==='failed'){
    throw new Error('문제 준비가 지연됐어요. 잠시 뒤 다시 눌러 주세요.');
   }
   for(const [i,q] of remote.payload?.ready||[]){
    if(!validPreparedQuestion(q,p.plans[i]))throw new Error('문제 검증 정보를 확인하지 못했습니다.');
    p.ready.set(i,q);
   }
   if(remote.payload?.deliveryPolicy===DELIVERY_POLICY){p.deliveryPolicy=DELIVERY_POLICY;p.practicePool=remote.payload.practicePool||[]}
   if(remote.payload?.studyTopups){p.studyTopups=remote.payload.studyTopups;if(session?.preparation===p&&!session.studyTopups)session.studyTopups=p.studyTopups;}
   for(const job of p.jobs)job.error=null;
  }).catch(error=>{for(const job of p.jobs)job.error=error}).finally(()=>{
   polling=false;p.notify();
   if(!p.cancelled&&p.ready.size<p.baseCount&&!p.jobs.some(j=>j.error))timer=setTimeout(()=>p.pump(),1100);
  });
 };
 const cancel=p.cancel;p.cancel=()=>{clearTimeout(timer);cancel()};
 return p;
}
async function getPreparation(mode='daily',retry=false){
 const profile=state.selected,account=authUser?.id,key=preparationKey(mode,profile,account);
 if(!account)throw new Error('로그인이 필요합니다.');
 const snapshot=preparationSnapshot(profile),existing=preparations.get(key);
 if(existing&&!existing.adopted&&!existing.cancelled&&existing.snapshot===snapshot&&existing.plans.every(p=>isLearningTarget(p.w?.w,p.w?.cat,p.w?.band))&&Date.now()-existing.created<PREPARATION_TTL&&(mode!=='daily'||existing.plannedFor===today()&&existing.budget?.policy===DAILY_POLICY)&&!(retry&&existing.jobs.some(j=>j.error))){existing.pump();return existing}
 if(preparationLoads.has(key)){
  const pending=preparationLoads.get(key);
  if(retry&&!pending.explicitRetry){
   try{return await pending}catch(error){
    if(error.code!=='preparation_failed')throw error;
    if(authUser?.id!==account||state.selected!==profile)throw Error('학습 프로필이 변경되었습니다.');
    if(preparationLoads.get(key)===pending)preparationLoads.delete(key);
    return getPreparation(mode,true);
   }
  }
  return pending;
 }
 if(existing)existing.cancel();
 const loading=(async()=>{
   let saved=null;
   try{saved=JSON.parse(localStorage.getItem(key)||'null')}catch{}
   if(mode==='daily'&&['ayoung','inseong','guest','test'].includes(profile)){
     if(cloudSaveTask)await withDeadline(cloudSaveTask,10000,'학습 기록 저장이 늦어졌어요. 잠시 뒤 다시 눌러 주세요.');
     let remote=await serverLesson(profile,null,retry),tries=0;
     const blocked=serverPreparationError(remote);if(blocked)throw blocked;
     if(preparationBlock&&preparationBlock.account===account&&preparationBlock.profile===profile)preparationBlock=null;
     while(remote&&['pending','working'].includes(remote.status)&&!remote.payload&&tries<5){
       $('cloudPill').textContent='맞춤 학습 문제를 서버에서 미리 준비 중';
       // Fast first check, then a bounded backoff during longer preparation.
       const delay=[550,900,1400,1800,2200][tries++];
       await new Promise(resolve=>setTimeout(resolve,delay));
       if(authUser?.id!==account||state.selected!==profile)throw new Error('학습 프로필이 변경되었습니다.');
       remote=await serverLesson(profile);
     }
     if(authUser?.id!==account||state.selected!==profile)throw new Error('학습 프로필이 변경되었습니다.');
     const latestBlocked=serverPreparationError(remote);if(latestBlocked)throw latestBlocked;
     if(remote?.payload?.budget?.waitingForReviews){
       const data=remote.payload;
       const due=data.masteryPolicy&&data.snapshot===snapshot?dueMasteryWords(state.users[profile],today()).slice(0,10):[];
       if(due.length){
        const plans=due.map((word,i)=>masteryPlan(word,i,'sentence',{masteryDeferred:true}));
        const ready=plans.map((plan,i)=>[i,localPracticeQuestion(plan,state.users[profile])]);
        const p=createPreparation({...data,key,preparedIdentity:remote.id,plans,baseWords:due,baseCount:plans.length,target:plans.length},ready);
        preparations.set(key,p);return p;
       }
       throw Object.assign(new Error(data.guidedPolicy===GUIDED_LEARNING_POLICY?'오늘은 새 어휘와 일반 복습이 남아 있지 않아요.':'현재 수준에 맞는 복습 후보가 아직 없어요. 학습 기록은 보관되어 있습니다.'),{noReviewCandidates:true});
     }
     if(remote?.status==='failed')throw Object.assign(new Error('문제 묶음을 저장하지 못했어요. 기존 학습 기록은 보관되어 있습니다. 시작 버튼으로 다시 시도해 주세요.'),{code:'preparation_failed'});
     if(remote?.payload?.roundPolicy===studyHistory.ROUND_POLICY&&remote?.payload?.coveragePolicy===COVERAGE_POLICY&&remote?.payload?.reviewPolicy===REVIEW_POLICY&&remote?.payload?.snapshot===snapshot&&remote.payload.engine===PREPARATION_ENGINE&&remote.payload.selectionPolicy===SELECTION_POLICY&&remote.payload.questionPolicy===QUESTION_POLICY&&remote.payload.completionPolicy===DAILY_POLICY&&remote.payload.plans?.length>0&&remote.payload.plans.every(p=>isLearningTarget(p.w?.w,p.w?.cat,p.w?.band)&&(p.review||isCoveragePlan(p)||inTargetBand(p.w,child().difficulty)))&&remote.status!=='failed'){
       const data=remote.payload;
       for(const plan of data.plans)if(plan.w?.source==='fixed')FIXED_CACHE.set(plan.w.w,plan.w);
       rebuildCatalog();
       const p=createServerPreparation({...data,key,serverId:remote.id},data.ready||[]);
       preparations.set(key,p);p.pump();return p;
     }
     // Pending, failed or outdated server work must not start duplicate browser generation.
     if(remote)throw Object.assign(new Error(remote.status==='failed'?'문제 검수가 지연됐어요. 시작 버튼을 누르면 준비된 문제를 보관하고 나머지만 재시도해요.':'서버에서 맞춤 문제를 준비 중이에요. 준비 상태를 자동으로 다시 확인해요.'),{preparationPending:remote.status!=='failed'});
     // Missing storage responses must never fall back to live daily generation.
     throw new Error('저장된 맞춤 문제를 확인하지 못했어요. 학습 기록은 유지됩니다. 다시 눌러 주세요.');
   }
   let meta;
   const restored=(mode==='level'||saved?.coveragePolicy===COVERAGE_POLICY)&&saved?.reviewPolicy===REVIEW_POLICY&&saved?.questionPolicy===QUESTION_POLICY&&saved?.engine===PREPARATION_ENGINE&&saved.selectionPolicy===SELECTION_POLICY&&saved.account===account&&saved.profile===profile&&saved.snapshot===snapshot&&Date.now()-saved.created<PREPARATION_TTL&&saved.mode===mode&&saved.plans?.length>0&&saved.plans.every(p=>isLearningTarget(p.w?.w,p.w?.cat,p.w?.band)&&(mode==='level'||p.review||isCoveragePlan(p)||inTargetBand(p.w,child().difficulty)));
   if(restored){
     meta={...saved,key};
     for(const plan of saved.plans)if(plan.w?.source==='fixed')FIXED_CACHE.set(plan.w.w,plan.w);
     rebuildCatalog();
   }else{
     await withDeadline(ensureCatalog(state.users[profile].difficulty,mode==='level'?'diagnostic':'daily'),20000,'어휘를 불러오는 응답이 늦어졌어요. 다시 눌러 주세요.');
     if(authUser?.id!==account||state.selected!==profile)throw new Error('학습 프로필이 변경되었습니다.');
     let newWords=[],reviewWords=[];
     if(mode==='level')reviewWords=WORDS.filter(w=>isLearningTarget(w.w,w.cat,w.band)&&!(child().words[w.w]?.seen)&&!child().words[w.w]?.introducedAt).sort(()=>Math.random()-.5).slice(0,30);
     else{const selection=selectDailyTargets(WORDS,child(),today(),{reviewOnly:mode==='review',includeNotDue:mode==='review'||child().lastDate===today()});newWords=selection.newWords;reviewWords=selection.reviewWords}
     const baseWords=[...newWords,...reviewWords];
     if(!baseWords.length)throw new Error(mode==='review'?'아직 복습할 기록이 충분하지 않아요. 오늘의 학습을 먼저 진행해 주세요.':'출제할 어휘를 준비하지 못했습니다.');
     meta={coveragePolicy:COVERAGE_POLICY,reviewPolicy:REVIEW_POLICY,key,account,profile,mode,snapshot:preparationSnapshot(profile),created:Date.now(),difficulty:child().difficulty,newWords:newWords.map(w=>w.w),baseWords,selectionPolicy:SELECTION_POLICY,questionPolicy:QUESTION_POLICY,model:LEARNING_MODEL,completionPolicy:mode==='level'?null:DAILY_POLICY,target:mode==='level'?20:baseWords.length,introAt:0,plans:assignScenarios(mode==='level'?buildLearningPlan(newWords,reviewWords,20,mode,w=>wordState(w),{level:child().difficulty,strictBand:false}):buildDailyPlan(newWords,reviewWords,w=>wordState(w),child().difficulty))};
   }
   if(!restored&&mode!=='daily')for(const plan of meta.plans)Object.assign(plan,{allowBankTypeFallback:true,firstLearning:false,review:true});
   if(!restored&&mode==='daily')meta.introAt=meta.plans.filter(p=>p.stage==='check').length;
   const p=createPreparation(meta,restored?saved.ready||[]:[]);
   preparations.set(key,p);p.pump();return p;
 })();
 loading.explicitRetry=retry;
 preparationLoads.set(key,loading);
 try{return await loading}finally{if(preparationLoads.get(key)===loading)preparationLoads.delete(key)}
}
let preparationRetryTimer=null;
function warmDailyQuestions(){
 if(!authUser||preparingSession||savedLesson()||(session&&!session.completed&&current<session.target))return;
 const profile=state.selected,account=authUser.id;
 getPreparation('daily').catch(error=>{
  if(preparingSession)return;
  if(account!==authUser?.id||profile!==state.selected)return;
  if(error.noReviewCandidates){$('cloudPill').textContent=error.message;renderResumeButton();return}
  if(error.code==='preparation_failed'){clearTimeout(preparationRetryTimer);preparationRetryTimer=null;$('cloudPill').textContent='문제 준비 오류 · 시작 버튼으로 재시도';setStudyStartStatus('문제 묶음을 저장하지 못했어요. 기다려도 자동으로 시작되지 않습니다. 시작 버튼으로 다시 시도해 주세요. 기존 학습 기록은 보관되어 있어요.',true,true);renderResumeButton();return}
  if(error.code==='ai_credit_exhausted'){preparationBlock={account,profile};$('cloudPill').textContent='API 잔액 확인 필요';renderResumeButton();return}
  $('cloudPill').textContent=error.preparationPending?'학습 문제 미리 준비 중':'시작 버튼으로 문제 준비 재시도';
  if(error.preparationPending){clearTimeout(preparationRetryTimer);preparationRetryTimer=setTimeout(()=>{if(account===authUser?.id&&profile===state.selected)warmDailyQuestions()},10000)}
 });
}
let studyIdleTimer=null;
function activeTime(active=session){return studyHistory.activeStudyTime(active,Date.now())}
function dailyPracticeTime(active=session){if(studyHistory.isStudyRound(active))return activeTime(active);return ['level','review'].includes(active?.mode)?activeTime(active):studyHistory.dailyStudyTime(state.users[active?.profile],active,Date.now(),'daily')}
function dailyLimitBlocked(mode='daily',active=null){
 if(studyHistory.isStudyRound(active||child().activeLesson)||mode==='daily'&&!savedLesson())return false;
 if(settleReachedStudyDays(active||child().activeLesson)){storeLearnerCheckpoint(state.selected);localSave();cloudSave()}
 if(mode==='level'||mode==='review'||studyHistory.dailyStudyTime(child(),active,Date.now(),'daily')<studyHistory.DAILY_STUDY_MAX_MS)return false;
 alert('오늘의 실제 학습시간 25분을 채웠어요. 기록은 저장되어 있으며, 내일 다시 학습할 수 있어요.');return true;
}
// Called from every durable checkpoint and load, including a close before the
// timer fires. Only days with a recorded full daily budget are settled.
function settleReachedStudyDays(active){
 const c=state.users[active?.profile];
 if(studyHistory.isStudyRound(active))return false;
 if(!c||!active||['level','review'].includes(active.mode)||active.completed||!(active.lessonId||active.id))return false;
 let changed=false;
 const days=Object.keys(active.studyDays||{});
 if(!days.length&&active.studyFallbackDay)days.push(active.studyFallbackDay);
 for(const day of days.sort()){
  const now=Date.parse(day+'T12:00:00+09:00');
  const own=Number(active.studyDays?.[day]?.activeMs)||(!Object.keys(active.studyDays||{}).length?Number(active.activeMs)||0:0);
  if(own>0&&day<=today()&&studyHistory.dailyStudyTime(c,active,now,'daily')>=studyHistory.DAILY_STUDY_MAX_MS){
   const snapshot={...active,lessonId:active.lessonId||active.id,clockStarted:null};
   studyHistory.recordStudySession(c,snapshot,Date.now());
   changed=settleTimeLimitedSession(snapshot,day)||changed;
  }
 }
 return changed;
}
function settleTimeLimitedSession(active=session,day=today()){
 const c=state.users[active?.profile];if(!c||active.mode==='level')return;
 const id=active.lessonId+':time-limit:'+day;
 c.sessions=c.sessions||[];
 if(c.sessions.some(row=>row.lessonId===id))return;
 const r=active.results.filter(x=>isVocabularyResult(x)&&(x.studyDate||learningDay(new Date(x.answeredAt||Date.now())))===day);
 if((c.lastStudyDate||c.lastDate)!==day&&!c.sessions.some(row=>row.date===day)){c.learningDays=(c.learningDays||0)+1;c.lastStudyDate=[c.lastStudyDate||c.lastDate||'',day].sort().at(-1)}
 // Settle earned ability, never manufacture word mastery or a completion bonus.
 if(active.adaptation)active.adaptation.startLeague=Number(c.leagueLevel??c.difficulty);
 if(!(c.levelAdjustmentHistory||[]).some(row=>row.date>day))settleLevels(c,r,day,{lessonId:id,active});
 c.sessions.unshift({lessonId:id,sourceLessonId:active.lessonId,date:day,mode:active.mode,status:'time_limit',
  score:r.length?Math.round(r.reduce((sum,x)=>sum+(x.credit??resultCredit(x.result)),0)/r.length*100):null,
  total:r.length,good:r.filter(x=>x.credit>=1).length,wrong:r.filter(x=>x.credit===0).length,
  difficulty:c.difficulty,model:active.model,activeMinutes:Math.round((active.studyDays?.[day]?.activeMs||activeTime(active))/6000)/10,
  recognition:r.filter(x=>x.type.startsWith('mc_')).length,recall:r.filter(x=>x.evidence?.kind==='recall').length,use:r.filter(x=>x.evidence?.kind==='use').length,
  levelAdjustment:c.lastLevelAdjustment});
 c.sessions=c.sessions.slice(0,60);
 if(active.adaptation)active.adaptation.startLeague=Number(c.leagueLevel??c.difficulty);
 syncUnfinishedUsage(c,active);
 return true;
}
function stopAtDailyLimit(){
 if(studyHistory.isStudyRound(session)){
  if(session.completed)return false;
  studyHistory.bindDailyStudyLimit(state.users[session.profile],session,Date.now());
  const elapsed=activeTime(),status=studyHistory.roundState(session,elapsed);
  if(status.shouldEnd){
   if(current>=session.target&&elapsed<studyHistory.ROUND_MAX_MS&&needsFinalSentence(session))return false;
   completeStudyRound(status.reason);return true;
  }
  if(status.pending&&activeTime()>=studyHistory.ROUND_MAX_MS&&current>=session.target&&
   !session.waitingForGradeResults&&$('reading')?.classList.contains('active')){
   finishStudyRoundBoundary();return true;
  }
  return false;
 }
 if(!session||['level','review'].includes(session.mode)||session.completed)return false;
 const learner=state.users[session.profile];if(!learner)return false;
 studyHistory.bindDailyStudyLimit(learner,session,Date.now());
 if(session.dailyStudyLimit.remainingMs>0)return false;
 pauseLearningClock();
 if(session.timeLimitStoppedDay!==today()){
  session.timeLimitStopped=true;session.timeLimitStoppedDay=today();recordStudyCheckpoint(session);settleTimeLimitedSession(session);checkpointSession();localSave();cloudSave();show('home');renderResumeButton();
  alert('오늘의 실제 학습시간 25분을 채웠어요. 답안과 학습 기록을 저장했습니다. 아직 익히지 못한 내용은 숙달로 처리하지 않고 다음 학습에서 다시 확인해요.');
 }
 return true;
}
function renderStudyClock(){
 if(!session)return;
 const idle=studyHistory.studyWindowRemaining(session,Date.now())<=0;
 const elapsed=studyHistory.isStudyRound(session)?activeTime():['level','review'].includes(session.mode)?activeTime():studyHistory.dailyStudyTime(state.users[session.profile],session,Date.now(),'daily');
 if(studyHistory.isStudyRound(session)){
  const remaining=studyHistory.ROUND_MIN_MS-elapsed;
  const elapsedLabel=studyHistory.formatStudyTime(Math.floor(elapsed/1000)*1000);
  const remainingLabel=studyHistory.formatStudyTime(Math.ceil(remaining/1000)*1000);
  const finalSentence=session.minimumReview&&session.minimumReviewProgress?.finalWord&&needsFinalSentence(session);
  const timeLabel=remaining>0?'20분까지 '+remainingLabel:finalSentence?'20분 완료 · 문장을 저장하면 마쳐요':'기본 20분 완료 · 최대 25분';
  $('studyTime').textContent=session.roundNumber+'회차 · '+elapsedLabel+' · '+timeLabel+(idle&&!(finalSentence&&remaining<=0)?' · 측정 일시정지':'');
  if($('reading')?.classList.contains('active'))$('readingTime').textContent=$('studyTime').textContent;
  if($('breakNotice')){$('breakNotice').textContent=studyHistory.isBreadthRound(session)?'미숙달 단어는 다음 회차에 다시 나와요. 20분 이후에는 최대 5분만 더 연습해요.':'같은 회차에서 남은 단어만 복습해요. 모두 해결하거나 25분이 되면 마쳐요.';$('breakNotice').classList.toggle('hidden',elapsed<MINIMUM_STUDY_MS)}return;
 }
 if($('studyTime'))$('studyTime').textContent=Math.floor(elapsed/60000)+'분 · '+(idle?'측정 일시정지 · 입력하거나 학습을 계속하면 재개':session.mode==='level'?'시작 수준 확인':session.mode==='review'?'오늘 추가 복습 · 언제든 쉬기 가능':'기본 학습 20~25분 · 25분에 자동 저장 후 종료');
 if($('breakNotice')){$('breakNotice').textContent='20분 이상 학습했어요. 남은 내용을 확인하되, 하루 25분에 도달하면 자동 저장하고 마쳐요.';$('breakNotice').classList.toggle('hidden',session.mode==='level'||session.mode==='review'||elapsed<MINIMUM_STUDY_MS)}
}
function armStudyIdleTimer(){
 clearTimeout(studyIdleTimer);studyIdleTimer=null;
 const active=session,remaining=studyHistory.studyWindowRemaining(active,Date.now());
 if(!Number.isFinite(active?.clockStarted)||!Number.isFinite(remaining)||remaining<=0)return;
 studyIdleTimer=setTimeout(()=>{
  studyIdleTimer=null;
  if(session!==active||active.completed||authUser?.id!==active.account||state.selected!==active.profile)return;
  studyHistory.captureStudyClock(active,Date.now());if(stopAtDailyLimit())return;renderStudyClock();
  if(studyHistory.studyWindowRemaining(active,Date.now())>0){armStudyIdleTimer();return}
  if(checkpointSession()){localSave();cloudSave()}
 },Math.ceil(remaining));
 // Browser timer IDs have no unref; keep isolated Node verification bounded.
 studyIdleTimer?.unref?.();
}
function resumeLearningClock(){
 if(!session||session.completed||session.waitingForGrading||session.waitingForGradeResults||session.waitingForTopup||session.waitingForQuestions||document.hidden)return;
 if(stopAtDailyLimit())return;
 if(studyHistory.studyWindowRemaining(session,Date.now())<=0){studyHistory.captureStudyClock(session,Date.now());renderStudyClock();return}
 if(!Number.isFinite(session.clockStarted))session.clockStarted=Date.now();
 armStudyIdleTimer();renderStudyClock();
}
function pauseLearningClock(){
 clearTimeout(studyIdleTimer);studyIdleTimer=null;
 if(session){studyHistory.captureStudyClock(session,Date.now());session.clockStarted=null}
}
function beginLearningWindow(key,renew=false){
 studyHistory.beginStudyWindow(session,key,Date.now(),renew);resumeLearningClock();
}
function markStudyActivity(event){
 if(event?.isTrusted===false||!session||session.completed||session.waitingForGrading||session.waitingForGradeResults||session.waitingForTopup||session.waitingForQuestions||document.hidden||
  !['learn','intro','reading'].some(id=>$(id)?.classList.contains('active')))return;
 if(stopAtDailyLimit())return;
 studyHistory.recordStudyActivity(session,Date.now());armStudyIdleTimer();renderStudyClock();
}
// Optional meaning-based word parts only: no extra question or score change.
function renderSinoMeaning(id,word,kind='learning'){
 const el=$(id);if(!el)return false;
 const root=sinoKoreanMeaning(word);
 el.classList.toggle('hidden',!root);
 if(!root){el.innerHTML='';return false}
 const parts=root.parts.map(p=>'<span class="sino-part"><strong>'+escapeHtml(p.sound)+'</strong><span>'+escapeHtml(p.meaning)+'</span></span>').join('');
 const similar=kind==='hint'?null:sinoKoreanConnection(word);
 const transfer=similar?'<p class="sino-transfer">함께 생각해 보기: <strong>'+escapeHtml(similar.word)+'</strong>의 ‘'+escapeHtml(similar.sound)+'’도 ‘'+escapeHtml(similar.meaning)+'’라는 뜻이에요.</p>':'';
 el.innerHTML='<strong class="sino-heading">'+(kind==='hint'?'뜻을 떠올리는 힌트':'낱말 속 뜻 조각')+'</strong>'+
  '<div class="sino-parts">'+parts+'</div><p class="sino-summary">합치면 <strong>'+escapeHtml(root.meaning)+'</strong>이라는 뜻이 돼요.</p>'+transfer+
  (kind==='learning'?'<small class="sino-note">한자를 외울 필요는 없어요. 글자마다 담긴 뜻만 살펴보세요.</small>':'');
 return true;
}
function renderIntro(){
 if(stopAtDailyLimit())return;
 const active=session,list=active?.introWords||[];
 if(!active||active.introCursor>=list.length){if(active)active.introDone=true;show('learn');renderQuestion();return}
 const name=list[active.introCursor],q=active.queue.find(q=>q.w.w===name&&q.learningCard?.example),w=q?.w||byWord(name),card=q?.learningCard;
 if(!w||!card?.example)throw new Error('새 단어 학습 자료를 확인하지 못했어요.');
 beginLearningWindow('intro:'+active.lessonId+':'+active.introCursor+':'+name);
 const st=wordState(w.w);st.shownExamples=[...new Set([...(st.shownExamples||[]),card.example,...card.example.split(/[.!?。！？]+/).map(s=>s.trim()).filter(s=>s.includes(w.w))])].slice(-30);if(!st.introducedAt)st.introducedAt=today();st.lastExposureAt=today();
 if(w.source==='fixed')state.catalog[w.w]=w;
 $('introCounter').textContent=(active.introCursor+1)+'번째 새 단어';$('introWord').textContent=w.w;
 $('introDefinition').textContent=card.definition||w.d;$('introExample').textContent=card.example;
 renderSinoMeaning('introWordRoots',w.w);
 if($('introNonExample'))$('introNonExample').textContent=card.nonExample;
 if($('introStructure')){$('introStructure').textContent=card.structureNote||'';$('introStructure').classList.toggle('hidden',!card.structureNote)}
 $('introNext').textContent=active.introCursor===list.length-1?'뜻과 쓰임 연습하기':'다음 단어 익히기';
 checkpointSession();localSave();cloudSave();
}
function nextIntro(){if(!session)return;session.introCursor++;checkpointSession();localSave();cloudSave();renderIntro()}

async function buildSession(mode='daily'){
 if(preparingSession){setStudyStartStatus('이전 요청을 처리하고 있습니다. 잠시만 기다려 주세요.');return}
 const requestedMode=mode,prior=savedLesson();
 if(mode==='review')mode='daily';
 preparingSession=true;
 setStudyStartStatus('학습을 시작할 준비를 하고 있어요.');
 const profile=state.selected,account=authUser?.id,button=requestedMode==='level'?'levelTest':requestedMode==='review'?'startReview':'startDaily',oldText=$(button).textContent;
 for(const id of ['startDaily','startReview','levelTest'])$(id).disabled=true;
 $(button).textContent='준비된 문제를 불러오는 중…';$('cloudPill').textContent='문제 준비 중';
 let startFailure=null;
 try{
   const paused=savedLesson(profile);
   if(paused){await resumeLesson(paused);return}
   if(cloudSavePending&&!(await cloudSave()))throw Error('먼저 이전 회차 기록을 서버에 저장해야 해요. 기록은 기기에 보관되어 있습니다. 잠시 뒤 다시 눌러 주세요.');
   // The background queue keeps preparing after this bounded UI wait ends.
   setStudyStartStatus('검수된 오늘 학습 문제를 불러오는 중입니다.');
   const p=await withDeadline((async()=>{
     const prepared=await getPreparation(mode,true);
     if(prepared.serverId||prepared.mode==='daily'){
       // Start a cloud lesson only when every base question is saved, so moving
       // through the lesson never waits for generation or a background retry.
       await Promise.all(prepared.plans.slice(0,prepared.baseCount).map((_,i)=>prepared.waitFor(i,true)));
     }else await prepared.waitFor(0,true);
     return prepared;
   })(),QUESTION_WAIT_MS,Object.assign(new Error('맞춤 문제를 서버에서 준비 중이에요. 준비가 끝나면 시작 버튼이 바뀌어요.'),{preparationPending:true}));
   if(state.selected!==profile||authUser?.id!==account)return;
   if(p.masteryPolicy)prepareMasteryRound(p,state.users[profile]);
   if(p.serverId){
     const {data,error}=await withDeadline(sb.rpc('consume_prepared_lesson',{p_profile:profile,p_id:p.serverId}),10000,'학습 시작 확인이 지연됐어요. 기록은 유지됩니다. 다시 눌러 주세요.');
     if(error||!data){p.cancel();preparations.delete(p.key);localStorage.removeItem(p.key);throw new Error('이 학습은 이미 시작되었거나 기록이 바뀌었어요. 시작 버튼을 다시 눌러 주세요.')}
     if(state.selected!==profile||authUser?.id!==account)return;
   }
   p.adopted=true;preparations.delete(p.key);
   try{localStorage.removeItem(p.key)}catch{}
   session={guidedPolicy:mode==='level'?null:p.guidedPolicy,sentenceCyclePolicy:mode==='level'?null:p.sentenceCyclePolicy,roundPolicy:mode==='level'?null:p.roundPolicy,readingPractice:p.guidedPolicy===GUIDED_LEARNING_POLICY?prepareGuidedReading(p.guidedReading):mode==='level'||p.roundPolicy!=='round-adaptive-breadth-25-5-20261019'||typeof prepareReadingExposure!=='function'?null:prepareReadingExposure(p.newWords,(p.baseWords||[]).filter(w=>!p.newWords.includes(w.w)),p.serverId||profile+'|'+p.created),reviewPolicy:p.reviewPolicy||null,deferredReview:null,engine:p.engine||PREPARATION_ENGINE,model:p.model,introAt:p.introAt||0,introWords:p.model===LEARNING_MODEL?(p.newWords||[]).filter(w=>p.plans.some(plan=>plan.w.w===w&&plan.needsCard)):[],introCursor:0,introDone:!p.plans.some(plan=>plan.needsCard)||p.model!==LEARNING_MODEL,activeMs:0,clockStarted:null,mode,queue:p.queue,preparation:p,results:[],target:p.plans.length,max:mode==='level'?30:null,completionPolicy:mode==='level'?null:(p.completionPolicy||null),difficulty:p.difficulty,ability:clamp(p.difficulty||3,1,9),intros:[],newWords:p.newWords,baseWords:p.baseWords,validated:true,loadingQuestions:null,profile,account,lessonId:p.serverId||('lesson-'+Date.now()+'-'+Math.random().toString(36).slice(2))};
   Object.defineProperty(session,'pendingPlans',{get:()=>p.plans.slice(p.queue.length)});
   session.masteryPolicy=p.masteryPolicy||null;
   if(p.preparedIdentity)session.lessonId=p.preparedIdentity;
   if(session.masteryPolicy&&session.readingPractice){
    const passage=session.readingPractice.passage;
    const choiceTargets=new Set(p.plans.filter(plan=>!plan.masteryDeferred).map(plan=>plan.w.w));
    const tasks=passage.tasks.filter(task=>choiceTargets.has(task.word));
    session.readingPractice=tasks.length?prepareGuidedReading({...passage,tasks}):null;
   }
   session.studyTopups=p.studyTopups||null;session.timeAddedWords=[];
   studyHistory.organizeStudyRounds(child(),studyHistory.historyFor(child()),session);
   session.adaptivePool=p.adaptivePool||null;initRealtimeLevel(child(),session);
   current=0;introIndex=0;hintLevel=0;$('next').disabled=false;
   show('learn');renderQuestion();prefetchQuestions();setStudyStartStatus('');
 }catch(e){
   if(state.selected===profile&&authUser?.id===account){if(e.code==='ai_credit_exhausted')preparationBlock={account,profile};if(!e.preparationPending)alert('문제 준비를 완료하지 못했어요. 학습 기록은 유지됩니다.\n'+String(e?.message||e));startFailure=e;setStudyStartStatus(e.preparationPending?'오늘 학습 문제를 준비 중입니다. 잠시 뒤 다시 눌러 주세요.':String(e?.message||e),!e.preparationPending,e.code==='preparation_failed');if(!$('home').classList.contains('active'))show('home')}
 }finally{
   preparingSession=false;
   $(button).textContent=oldText;
   for(const id of ['startDaily','startReview','levelTest'])$(id).disabled=false;
   renderResumeButton();
   $('cloudPill').textContent=startFailure?(startFailure.preparationPending?'학습 문제 준비 중':'학습 시작 확인 필요'):preparationBlock&&preparationBlock.account===account&&preparationBlock.profile===profile?'API 잔액 확인 필요':'클라우드 연결';$('cloudPill').classList.add('on');
 }
}
function renderQuestion(savedHint=0){
 if(!session||session.completed||stopAtDailyLimit())return;
 session.waitingForGradeResults=false;
 $('holdPendingGrades')?.classList.add('hidden');
 let skipped=0;
 while(current<session.queue.length&&current<session.target){
  const masteryPlan=session.masteryPolicy&&session.preparation.plans[current];
  if(masteryPlan?.masteryDeferred){
   session.results.push({word:masteryPlan.w.w,type:masteryPlan.type,result:'예정 문장 확인',excludedFromVocabulary:true,exclusionReason:'scheduled_sentence'});
   current++;skipped++;continue;
  }
  const pending=session.queue[current],gradeDelivery=!!session.preparation.plans[current]?.deferredGradeId,staleGradeDelivery=gradeDelivery&&(session.gradingQueue||[]).some(j=>j.id===session.preparation.plans[current].deferredGradeId&&j.status==='applied'),pendingGrade=!gradeDelivery&&!(session.preparation.plans[current]?.gradingBridge&&pending.type?.startsWith('mc_'))&&(session.gradingQueue||[]).some(j=>j.word===pending.w.w&&['pending','ready','sending'].includes(j.status)),pinned=session.deferredReview?.preservedCurrent?.index===current&&session.deferredReview.preservedCurrent.word===pending.w.w&&session.results.length===current;
  const minimumPractice=session.preparation.plans[current]?.minimumPractice;
  const repeatedPractice=minimumPractice&&session.queue.slice(0,current).some((q,i)=>
   !session.results[i]?.excludedFromVocabulary&&(practiceContent(q)===practiceContent(pending)||session.preparation.plans[i]?.minimumPractice&&q.w.w===pending.w.w));
  if(minimumPractice&&!repeatedPractice&&isLearningTarget(pending.w)&&pending.validation?.checks?.vocabularyFocus!==false)break;
  if(masteryPlan?.masteryExtra&&isLearningTarget(pending.w))break;
  if(!repeatedPractice&&!staleGradeDelivery&&!pendingGrade&&(!studyHistory.isBreadthRound(session)||!wordOnCooldown(child(),pending.w.w)||gradeDelivery)&&isLearningTarget(pending.w.w,pending.w.cat,pending.w.band)&&pending.validation?.checks?.vocabularyFocus!==false&&(gradeDelivery||session.mode==='level'||pending.review||session.preparation.plans[current]?.realtimeLevelPolicy===REALTIME_LEVEL_POLICY||isCoveragePlan(session.preparation.plans[current])||inTargetBand(pending.w,session.difficulty||child().difficulty))&&!(session.completionPolicy===DAILY_POLICY&&(studyHistory.isStudyRound(session)?!studyHistory.roundUnfinished(session).some(w=>w.w===pending.w.w):usageCompleted(session.results).has(pending.w.w))&&(!pinned||session.sentenceCyclePolicy)&&!gradeDelivery&&(!session.preparation.plans[current]?.roundReinforcement||studyHistory.isBreadthRound(session))))break;
  // Keep the original cursor and answered records. Excluded questions get a
  // checkpoint entry, never a wrong answer, word statistic or reward.
  if(session.results.length!==current)throw Error('학습 순서를 확인하지 못했어요. 기존 답안은 보관되어 있어요.');
  session.results.push({word:pending.w.w,type:pending.type,result:'제외',credit:null,practiceOnly:true,excludedFromVocabulary:true,exclusionReason:repeatedPractice?'supplement_already_practiced':staleGradeDelivery?'grading_already_applied':pendingGrade?'grading_pending':wordOnCooldown(child(),pending.w.w)?'correct_cooldown':studyHistory.isBreadthRound(session)&&!studyHistory.roundUnfinished(session).some(w=>w.w===pending.w.w)?'round_confirmed':usageCompleted(session.results).has(pending.w.w)?'usage_confirmed':isLearningTarget(pending.w.w,pending.w.cat,pending.w.band)?'out_of_target_band':'excluded_target',stars:0,xp:0});
  current++;skipped++;
 }
 if(skipped){checkpointSession();localSave();cloudSave()}
 if(current>=session.queue.length||current>=session.target){finishSession();return}
 if(session.model===LEARNING_MODEL&&!session.introDone&&current>=session.introAt){show('intro');renderIntro();return}
 const deliveredJob=(session.gradingQueue||[]).find(j=>j.id===session.preparation.plans[current]?.deferredGradeId&&j.status==='ready');
 const q=presentWrittenQuestion({...session.queue[current],w:calibratedWord(session.queue[current].w)});
 if(session.masteryPolicy)recordChoicePresentation(q,session.preparation.plans[current],child());
 rememberQuestion(q);selectedOption=null;answerSource='typed';hintLevel=clamp(savedHint,0,(q.hints||[]).length);
 const windowPrefix=q.type==='subjective_use'?'writing:':(q.type==='mc_reading'||String(q.ctx||'').trim().length>=90?'passage:':'question:');
 beginLearningWindow(windowPrefix+session.lessonId+':'+current+':'+q.w.w);
 $('learnType').textContent=session.preparation.plans[current]?.minimumPractice?'보충 복습':STAGE_LABELS[q.stage]||(session.mode==='level'?'시작 수준 확인':session.mode==='review'?'집중 복습':'오늘의 학습');
 if($('learningPath'))$('learningPath').textContent=session.masteryPolicy?'떠올리기 → 문장 복습 → 새 어휘 → 문장 만들기':session.guidedPolicy===GUIDED_LEARNING_POLICY?'예정 복습 → 새 어휘 뜻과 쓰임 → 내 문장 → 연결 독해':studyHistory.isBreadthRound(session)&&!session.sentenceCyclePolicy
 ?'핵심 어휘 의미 확인 '+sessionUsageCount(session)+'/'+session.baseWords.length+'개 · 어휘 확장 독해 2문제 · 미숙달 어휘는 자동 복습'
 :session.completionPolicy===DAILY_POLICY?'문장 사용 확인 '+sessionUsageCount(session)+'/'+session.baseWords.length+'개 · 모두 확인할 때까지 연습'+submissionProgress(session):'';
 renderStudyClock();
 if($('finishEarly'))$('finishEarly').classList.toggle('hidden',session.results.length<1);
 $('counter').textContent=(session.roundNumber?session.roundNumber+'회차 · ':'')+(deliveredJob?'채점 결과 확인':(submittedQuestionCount(session.results)+1)+'번째 문제'); $('progressBar').style.width=Math.round((session.completionPolicy===DAILY_POLICY?sessionUsageCount(session)/Math.max(1,session.baseWords.length):current/session.target)*100)+'%';
 $('qTag').textContent=q.label; $('difficulty').textContent='출제 난이도 '+child().difficulty.toFixed(1)+' · 어휘 '+vocabularyBand(q.w)+'단계';
 if(session.masteryPolicy&&session.preparation.plans[current]?.earlyCheck){
  $('qTag').textContent=session.preparation.plans[current].earlyCheck==='d1'?'어제 익힌 어휘 떠올리기':'며칠 전 익힌 어휘 확인';
 }
 if(session.masteryPolicy&&session.preparation.plans[current]?.challenge){
  $('qTag').textContent='도전 어휘 · 처음 보는 어려운 낱말';
 }
 if(session.masteryPolicy&&session.preparation.plans[current]?.backlogReview){
  $('qTag').textContent='오래 못 본 어휘 다시 떠올리기';
 }
 if(session.masteryPolicy&&session.preparation.plans[current]?.masteryRecheck){
  $('qTag').textContent=sentenceMasterySchedule(child().words[q.w.w])?.stage==='month'?'한 달 뒤 문장 확인':'14일 뒤 문장 확인';
 }
 $('qWord').textContent=q.showTarget?q.w.w:'';
 $('qWord').classList.toggle('hidden',!q.showTarget);
 $('qText').textContent=[q.type==='subjective_use'?sentenceSenseCue(q.w):'',q.q].filter(Boolean).join('\n');
 const scaffold=q.type==='subjective_use'&&!q.ctx?sentenceScaffold(child(),q.w):null;
 $('qContext').classList.toggle('hidden',!q.ctx&&!scaffold); $('qContext').textContent=q.ctx||scaffold?.text||'';
 $('feedback').className='feedback hidden'; $('hintBox').className='feedback hidden'; $('hintBox').textContent='';
 renderSinoMeaning('wordRootHint',null);renderSinoMeaning('wordRootFeedback',null);
 $('next').classList.add('hidden');
 const draft=state.users[session.profile].activeLesson;
 renderedAnswerAt={id:session.lessonId,index:current,word:q.w.w};
 $('answer').value=q.open&&draft?.id===session.lessonId&&draft.nextIndex===current?String(draft.pendingAnswer||''):'';
 session.restoredDraft=null;
 $('options').innerHTML='';
 $('answer').classList.toggle('hidden',!q.open); $('voiceRow').classList.toggle('hidden',!q.open);
 const submit=$('submit'),grading=session.waitingForGrading===true;
 submit.classList.toggle('hidden',!q.open);
 submit.disabled=grading;submit.textContent=grading?'답안 확인 중…':'채점하기';
 $('answer').placeholder=q.type==='subjective_use'?'이 단어를 넣어 나만의 문장을 써 보세요.':'설명에 해당하는 단어를 써 보세요.';
 $('hint').classList.toggle('hidden',!!q.choiceDirection&&!q.hints?.length);$('dontKnow').classList.remove('hidden'); $('hint').disabled=false; $('hint').textContent='힌트';
 if(q.opts?.length)q.opts.forEach((o,i)=>{
   const b=document.createElement('button');b.className='option';b.textContent=o.t;
   b.onclick=()=>{if($('next').classList.contains('hidden')){selectedOption=i;document.querySelectorAll('#options .option').forEach((x,j)=>x.classList.toggle('selected',j===i));gradeCurrent(false)}};
   $('options').appendChild(b);
 });
 if(hintLevel){
   $('hintBox').textContent='힌트 '+hintLevel+': '+q.hints[hintLevel-1];$('hintBox').className='feedback';
   renderSinoMeaning('wordRootHint',q.w.w,'hint');
   $('hint').textContent=hintLevel<q.hints.length?'힌트 하나 더':'힌트 모두 사용';$('hint').disabled=hintLevel>=q.hints.length;
 }
 checkpointSession();localSave();cloudSave();prefetchQuestions();
 if(deliveredJob){$('answer').value=deliveredJob.answer;deliveredJob.status='applied';applyGradedAnswer(q,deliveredJob.grade,deliveredJob);}
 processGradingQueue(session);
}
function resultCredit(result){return result==='◎'||result==='○'?1:result==='△'?.5:result==='?'?.25:0}
// A pending placeholder and its later graded delivery represent ONE submission.
function submittedQuestionCount(results){
 const submitted=new Set();
 for(const [index,r] of (results||[]).entries()){
  if(!r.gradingPending&&!r.gradingReviewRequired&&!isVocabularyResult(r))continue;
  submitted.add(r.gradingJobId||'answer:'+index);
 }
 return submitted.size;
}
function submissionProgress(active){
 const waiting=(active.gradingQueue||[]).filter(j=>['pending','sending','ready'].includes(j.status)).length;
 return ' · 답안 제출 '+submittedQuestionCount(active.results)+'개'+(waiting?' · 결과 확인 전 '+waiting+'개':'');
}
function isVocabularyResult(r){return !r.excludedFromVocabulary&&(!r.word||isRecordedVocabulary(r.word))}
function applyResult(q,result,feedback,normalized='',meta={}){
 const assessmentPlan=session.preparation?.plans[current],minimumPractice=assessmentPlan?.minimumPractice===true;
 if(!minimumPractice&&session.model===LEARNING_MODEL&&session.preparation)initRealtimeLevel(child(),session);
 beginLearningWindow('feedback:'+session.lessonId+':'+current+':'+q.w.w,true);
 exploration(child());
 rememberQuestion(q);
 const savedWord=wordState(q.w.w),st=minimumPractice?structuredClone(savedWord):savedWord;
 const priorFeedbackDate=st.lastFeedbackDate,priorExposure=st.lastExposureAt||st.lastFeedbackDate||st.introducedAt;
 const answeredAt=meta.submittedAt||Date.now(),answerDay=meta.submittedDay||learningDay(new Date(answeredAt)),delayed=answerDay!==today();
 const newer=(priorExposure||'')>answerDay||Number(st.usageConfirmedStamp)>answeredAt;
 const protectedProgress=newer?Object.fromEntries(['last','lastFeedbackDate','streak','supportLevel','level','mastered'].map(k=>[k,st[k]])):null;
 let credit=Number.isFinite(meta.credit)?clamp(meta.credit,0,1):resultCredit(result);
 const hintUsed=Boolean(meta.hintUsed);
 const copiedExample=q.type==='subjective_use'&&(meta.copiedExample===true||copiedUsageExample(meta.rawAnswer??normalized,st.shownExamples||[]));
 const revealed=Boolean(meta.revealed)||copiedExample;
 const contextSuccess=meta.contextSuccess??credit>=.5;
 const targetRecall=q.showTarget||q.type==='subjective_use'?false:Boolean(meta.targetRecall);
 const practiceOnly=delayed||newer||!!q.practiceOnly||st.introducedAt===answerDay||st.lastFeedbackDate===answerDay||session.results.some(r=>r.word===q.w.w&&!r.excludedFromVocabulary);
 const independent=!practiceOnly&&Boolean(meta.independent??(!hintUsed&&!revealed&&credit>=1));
 if(hintUsed&&credit>=1){credit=.75;result='△'}
 st.seen++;st.last=result;st.types[q.type]=(st.types[q.type]||0)+1;
 st.lastFeedbackDate=answerDay;
 if(credit>=1){st.correct++}else if(credit>0){st.assisted++}else{st.wrong++}
 if(independent&&contextSuccess&&credit>=1){
   st.streak++;st.independentCorrect++;
   if(!st.days.includes(answerDay))st.days.push(answerDay);
 }else if(credit<1||hintUsed||revealed)st.streak=0;
 if(contextSuccess)st.contextSuccess++;
 if(targetRecall){
   st.targetRecall++;
   if(independent&&!st.recallDays.includes(answerDay))st.recallDays.push(answerDay);
 }
 if(hintUsed&&contextSuccess)st.hintedCorrect++;
 if(revealed)st.revealed++;
 if(credit<.5)st.supportLevel=clamp((st.supportLevel||0)+1,0,3);
 else if(independent&&credit>=1)st.supportLevel=clamp((st.supportLevel||0)-1,0,3);
 if(q.signature&&independent&&contextSuccess){
   if(!st.contextKeys.includes(q.signature))st.contextKeys.push(q.signature);
   st.contextKeys=st.contextKeys.slice(-12);
 }
 st.level=clamp(1+Math.floor((st.independentCorrect||0)/2)-Math.floor(st.wrong/2),1,5);
 st.mastered=st.streak>=5&&st.days.length>=3&&st.contextKeys.length>=3&&(st.independentCorrect||0)>=5&&(st.targetRecall||0)>=2&&st.recallDays.length>=2;
 if(session.model!==LEARNING_MODEL&&!newer)scheduleReview(st,{credit,independent,revealed,hintUsed},answerDay);
 if(q.w.pair&&credit<.5&&!st.confusions.includes(q.w.pair))st.confusions.push(q.w.pair);
 const rec={rawAnswer:meta.rawAnswer??normalized,inputAtReveal:meta.inputAtReveal||'',submissionAction:meta.submissionAction||(meta.gradingJobId?'graded':'direct'),feedback:String(feedback||'').slice(0,800),copiedExample,gradingJobId:meta.gradingJobId||null,word:q.w.w,result,credit,type:q.type,band:q.w.band||3,contextSuccess,targetRecall,independent,practiceOnly,hintUsed,revealed,meaningUnknown:meta.meaningUnknown===true,signature:q.signature||'',remedial:!!q.remedial,answeredAt,studyDate:answerDay};
 if(minimumPractice)rec.minimumPractice=true;
 if(session.masteryPolicy&&assessmentPlan?.masteryKind)rec.masteryKind=assessmentPlan.masteryKind;
 if(session.masteryPolicy&&assessmentPlan?.earlyCheck){rec.earlyCheck=assessmentPlan.earlyCheck;recordEarlyCheck(st,assessmentPlan.earlyCheck,credit>=1&&!hintUsed&&!revealed,answerDay)}
 if(assessmentPlan?.freshChoiceContext)rec.freshChoiceContext=true;
 // Due reviewed words count toward the assessment on their first unassisted
 // attempt, without being reintroduced or earning premature spaced mastery.
 const firstToday=!delayed&&!newer&&priorFeedbackDate!==answerDay&&!session.results.some(r=>r.word===q.w.w&&!r.excludedFromVocabulary);
 const dueReview=assessmentPlan?.review===true&&st.seen>1&&(!st.nextReviewAt||st.nextReviewAt<=answerDay)&&!wordOnCooldown(child(),q.w.w,answerDay);
 rec.levelEligible=assessmentPlan?.levelEligible!==false&&!isCoveragePlan(assessmentPlan)&&!q.needsCard&&!q.remedial&&firstToday&&(!practiceOnly||dueReview);
 rec.assessmentEligible=rec.levelEligible&&!hintUsed&&(!revealed||rec.meaningUnknown&&credit===0);
 rec.assessedUpper=rec.assessmentEligible&&vocabularyBand(q.w)>=Math.floor(stableBaselineLevel(child()))+1;
 if((session.preparation?.plans[current]?.realtimeProbe||session.sentenceCyclePolicy&&session.preparation?.plans[current]?.firstLearning)&&!st.introducedAt)st.introducedAt=answerDay;
 if(!minimumPractice&&session.model===LEARNING_MODEL){const exposureAfter=st.lastFeedbackDate;st.lastExposureAt=priorExposure;const evidence=recordLearningEvidence(child(),st,q,rec,answerDay);st.lastFeedbackDate=exposureAfter;if(!session.masteryPolicy||!st.sentenceMastery)researchSchedule(st,evidence,rec,answerDay);rec.evidence=evidence}
 if(session.masteryPolicy&&assessmentPlan?.masteryKind==='sentence')scheduleSentenceMastery(st,rec,assessmentPlan.masteryRecheck===true,answerDay);
 if(session.guidedPolicy===GUIDED_LEARNING_POLICY)st.guidedRecall=true;
 else applyCorrectCooldown(st,rec,answerDay);
 if(protectedProgress)Object.assign(st,protectedProgress);
 rec.xp=minimumPractice||delayed?0:rewardAnswer(q,independent,credit);rec.stars=rec.xp?answerStars(q,credit,independent):0;
 session.results.push(rec);
 if(rec.gradingJobId&&child().ungradedSubmissions?.some(job=>job.id===rec.gradingJobId))
  child().ungradedSubmissions=child().ungradedSubmissions.filter(job=>job.id!==rec.gradingJobId);
 // Every first attempt of the day is evidence, reviews and short checks included;
 // the answer right after a new word's card and retries after feedback are not.
 const abilityStep=!minimumPractice&&!delayed&&session.mode!=='level'&&session.model===LEARNING_MODEL?
  studyHistory.observeAbility(child(),q.w,{...rec,firstToday,afterCard:!!q.needsCard},answerDay):null;
 if(abilityStep)rec.abilityEvidence={expected:abilityStep.expected,score:abilityStep.score,from:abilityStep.from,to:abilityStep.to};
 const levelCheck=!minimumPractice&&!child().ability&&session.model===LEARNING_MODEL&&session.preparation?observeRealtimeLevel(child(),session):null;
 if(session.preparation&&(levelCheck?.change||abilityStep&&abilityStep.from!==abilityStep.to)){
  for(const plan of session.preparation.plans)if(child().words[plan.w.w]?.seen||child().words[plan.w.w]?.introducedAt||plan.realtimeProbe)plan.realtimeLevelPolicy=REALTIME_LEVEL_POLICY;
  $('difficulty').textContent='출제 난이도 '+child().difficulty.toFixed(1)+' · 어휘 '+vocabularyBand(q.w)+'단계';
 }
 if(session.completionPolicy===DAILY_POLICY&&(!studyHistory.isBreadthRound(session)||session.sentenceCyclePolicy)&&
  !session.preparation.plans[current]?.gradingBridge&&!(session.gradingQueue||[]).some(j=>j.word===q.w.w&&['pending','sending','ready'].includes(j.status))){
  const plan=session.baseWords.some(w=>w.w===q.w.w)?nextUsagePlan({...session.preparation.plans[current],...(session.sentenceCyclePolicy?{sentenceCyclePolicy:SENTENCE_CYCLE_POLICY}:{})},roundAttemptResults(session,q.w.w),session.preparation.plans.length,st):null;
  if(plan){session.preparation.append([plan]);session.target=session.preparation.plans.length;session.preparation.pump()}
 }
 if(q.signature){
   const c=child();c.recentProblems=Array.isArray(c.recentProblems)?c.recentProblems:[];
   const optionKey=q.opts?.length?'|'+q.opts.map(o=>o.t).join('§'):'';c.recentProblems.push(q.signature+optionKey);c.recentProblems=c.recentProblems.slice(-60);
 }
 const recent=session.results.filter(x=>isVocabularyResult(x)&&!x.practiceOnly).slice(-6),bad=recent.filter(x=>x.credit<.75).length;
 if(session.mode==='level'){
   const qualifying=session.results.filter(isVocabularyResult),answered=qualifying.length;
   if(answered%4===0){
     const last=qualifying.slice(-4),g=last.reduce((sum,x)=>sum+x.credit,0);
     if(g>=3)session.ability=clamp(session.ability+.5,1,9); else if(g<=1.5)session.ability=clamp(session.ability-.5,1,9);
   }
   if(answered===20){
     const ratio=qualifying.reduce((sum,x)=>sum+x.credit,0)/20;
     if(ratio>=.35&&ratio<=.85)session.target=Math.min(26,session.max);
   }else if(answered===26&&session.target===26){
     const last6=qualifying.slice(-6).reduce((sum,x)=>sum+x.credit,0);
     if(last6>=2&&last6<=4.5)session.target=Math.min(30,session.max);
   }
 }else if(session.model!==LEARNING_MODEL){
   if(session.target===20&&current>=14&&bad>=3)session.target=Math.min(26,session.max);
   else if(session.target===26&&current>=24&&bad>=3)session.target=Math.min(30,session.max);
 }
 if(copiedExample)feedback='예문을 활용한 연습은 잘했어요. 이번에는 다른 내용으로 나만의 문장을 만들어 보세요.';
 const full=credit>=.99&&!hintUsed&&!copiedExample,partial=credit>0&&!full;
 const assistedCorrect=hintUsed&&contextSuccess&&credit>0&&!copiedExample;
 $('feedback').className='feedback '+(full?'good':credit<=0?'bad':'');
 const sentenceUse=q.type==='subjective_use',correctOption=q.opts?.find(o=>o.ok);
 const example=sentenceUse?String(meta.exampleAnswer||((credit>=1&&contextSuccess)?normalized||$('answer').value:'')||q.learningCard?.example||q.w.example||'').trim():'';
 if(sentenceUse&&example){st.shownExamples=[...new Set([...(st.shownExamples||[]),example])].slice(-30);rec.exampleAnswer=example;}
 const answerLabel=sentenceUse?(example?'자연스러운 표현 예':'목표 어휘의 뜻'):'정답';
 const answerText=sentenceUse?(example||q.w.d):(correctOption?.t||q.answerForm||q.w.w);
 const notes=(levelCheck?.change?'<small>출제 난이도 '+levelCheck.from.toFixed(1)+' → '+levelCheck.to.toFixed(1)+' · '+escapeHtml(levelCheck.reason)+'</small>':'')+(rec.stars?'<small class="earned-stars">✦ 별조각 +'+rec.stars+' · 캐릭터 꾸미기에 쓸 수 있어요.</small>':'')+(full&&contextSuccess&&!targetRecall&&!q.showTarget?'<small>문맥에 맞는 답이에요. 목표 단어를 떠올렸는지는 따로 기록해요.</small>':'')+(practiceOnly&&full?'<small>이번 정답은 연습 기록이에요. 숙달은 다른 날 새 문맥에서 다시 확인해요.</small>':'')+(normalized&&normalized!==$('answer').value?'<small>제가 이해한 답: '+escapeHtml(normalized)+'</small>':'');
 $('feedback').innerHTML='<strong class="feedback-result">'+(copiedExample?'따라 쓰기 연습':full?'○ 잘했어요!':partial?(assistedCorrect?'○ 힌트로 맞혔어요':'△ 부분 이해'):'× 다시 살펴봐요')+'</strong><p class="feedback-word"><strong>'+escapeHtml(q.w.w)+'</strong> · '+escapeHtml(q.w.d)+'</p><section class="feedback-answer"><h3>'+answerLabel+'</h3><p>'+escapeHtml(answerText)+'</p></section><section class="feedback-explanation"><h3>해설</h3><p>'+escapeHtml(feedback||q.feedbackCorrect||q.w.d)+'</p></section>'+(notes?'<div class="feedback-details">'+notes+'</div>':'');
 if((session.sentenceCyclePolicy||session.masteryPolicy)&&sentenceUse&&(!full||!contextSuccess)){rec.explanationShown=true;$('feedback').innerHTML+='<section class="feedback-explanation"><h3>뜻을 익힌 뒤 다시 연습해요</h3><p>'+escapeHtml(q.w.d)+'</p>'+(q.w.example?'<p>'+escapeHtml(q.w.example)+'</p>':'')+'<p>객관식에서 뜻과 쓰임을 맞힌 뒤 새 문장을 만들어요.</p></section>';}
 if(session.masteryPolicy&&full&&contextSuccess&&sentenceUse&&st.sentenceMastery){
  const review=st.sentenceMastery;
  const scheduleMessage=review.stage==='confirmed'?'한 달 뒤 문장 확인을 통과했어요.':
   review.stage==='month'?'14일 뒤 문장 확인 통과 · 한 달 뒤인 '+review.due+'에 다시 확인해요.':
   '어휘 학습 완료 · '+review.due+'에 문장으로 다시 확인해요.';
  $('feedback').insertAdjacentHTML('beforeend','<p>'+escapeHtml(scheduleMessage)+'</p>');
 }
 $('feedback').classList.remove('hidden');$('next').classList.remove('hidden');$('submit').classList.add('hidden');$('hint').classList.add('hidden');
 renderSinoMeaning('wordRootHint',null);renderSinoMeaning('wordRootFeedback',q.w.w,'feedback');
 checkpointSession();localSave();cloudSave();
 if(levelCheck?.change||abilityStep&&abilityStep.from!==abilityStep.to)prefetchStudyTopups(session);
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
function showHint(){
 if(!session?.queue?.[current]||!$('next').classList.contains('hidden'))return;
 const q=presentWrittenQuestion(session.queue[current]),hints=q.hints||[];
 if(!hints.length){$('hint').classList.add('hidden');return}
 hintLevel=Math.min(hints.length,hintLevel+1);
 $('hintBox').textContent='힌트 '+hintLevel+': '+hints[hintLevel-1];
 $('hintBox').className='feedback';
 renderSinoMeaning('wordRootHint',q.w.w,'hint');
 $('hint').textContent=hintLevel<hints.length?'힌트 하나 더':'힌트 모두 사용';
 if(hintLevel>=hints.length)$('hint').disabled=true;
 checkpointSession();localSave();cloudSave();
}
const normalizeTyped=s=>String(s||'').normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/[\s"'“”‘’.,!?()\[\]{}]/g,'').trim();

async function gradeCurrent(dontKnow){
 if(stopAtDailyLimit())return;
 const active=session,q=presentWrittenQuestion(active.queue[current]);if(active.waitingForGrading||active.results.length>current||!$('next').classList.contains('hidden'))return;
 const hintUsed=hintLevel>0;
 if(dontKnow===true){
   const clue=q.feedbackCorrect||('정답은 “'+q.w.w+'”입니다.');
   applyResult(q,'×',clue+' 정답을 본 뒤 따라 쓰는 것은 숙달로 계산하지 않아요.','',{
     credit:0,contextSuccess:false,targetRecall:false,independent:false,hintUsed,revealed:true,inputAtReveal:$('answer').value,submissionAction:'reveal',meaningUnknown:q.type!=='subjective_use'&&!hintUsed
   });
   return;
 }
 if(q.opts?.length){
   if(selectedOption==null)return;
   const selected=q.opts[selectedOption],correct=q.opts.find(o=>o.ok),ok=Boolean(selected?.ok);
   document.querySelectorAll('#options .option').forEach((x,i)=>{
     if(q.opts[i].ok)x.classList.add('correct');
     else if(i===selectedOption&&!ok)x.classList.add('wrong');
   });
   const feedback=ok
     ?(q.feedbackCorrect||'지문의 핵심 단서와 이 어휘의 쓰임이 잘 맞아요.')
     :((selected?.reason?selected.reason+' ':'')+(q.feedbackCorrect||('정답은 “'+(correct?.t||q.w.w)+'”입니다.')));
   applyResult(q,ok?'○':'×',feedback,'',{
     credit:ok?1:0,contextSuccess:ok,targetRecall:false,independent:ok&&!hintUsed,hintUsed,revealed:false
   });
   return;
 }
 const answer=$('answer').value.trim();
 if(!answer)return alert('답을 쓰거나 “모르겠어”를 눌러주세요.');
 const expected=normalizeTyped(q.w.w),typed=normalizeTyped(answer);
 const listed=(q.acceptedAnswers||[]).map(x=>typeof x==='string'?{text:x,credit:1,targetRecall:normalizeTyped(x)===expected}:x).find(x=>x&&normalizeTyped(x.text)===typed&&[0,.5,1].includes(Number(x.credit)));
 if(q.type!=='subjective_use'&&(typed===expected||typed===normalizeTyped(q.answerForm||'')||listed)){
   const credit=listed?Number(listed.credit):1;
   if(typed!==expected&&typed!==normalizeTyped(q.answerForm||'')&&listed){applyResult(q,credit===1?'○':'△',q.feedbackCorrect||'문맥에 맞는 표현이에요.',answer,{credit,contextSuccess:credit>=1,targetRecall:listed.targetRecall===true,independent:credit>=1&&!hintUsed,hintUsed,revealed:false});return}
   applyResult(q,'◎',q.feedbackCorrect||'문맥의 단서를 보고 목표 어휘를 직접 떠올렸어요.',answer,{
     credit:1,contextSuccess:true,targetRecall:true,independent:!hintUsed,hintUsed,revealed:false
   });
   return;
 }
 if(active.preparation.plans[current]?.minimumPractice){
  applyResult(q,'×',q.feedbackCorrect||q.w.d,answer,{credit:0,contextSuccess:false,targetRecall:false,independent:false,hintUsed});
  return;
 }
 const job={id:active.lessonId+':'+current+':'+Date.now(),index:current,word:q.w.w,answer,source:answerSource,hintUsed,
  submittedAt:Date.now(),submittedDay:today(),status:'pending',attempts:0,nextRetryAt:0,
  payload:{assignmentId:active.lessonId+':'+current,gradingPolicy:'meaning-first-20261018',taskType:q.type==='subjective_use'?'sentence_use':q.type==='subjective_recall'&&!q.authored?'definition_recall':'context_answer',taskDemand:q.taskDemand||'standard',readerLevel:child().difficulty,
   question:q.q+'\n지문: '+q.ctx,targetWord:q.w.w,definition:q.w.d,band:q.w.band||3,acceptedAnswers:q.acceptedAnswers||[],allowNaturalDerivations:q.allowNaturalDerivations||[],previousExamples:wordState(q.w.w).shownExamples||[],answer,source:answerSource}};
 active.gradingQueue=active.gradingQueue||[];active.gradingQueue.push(job);
 checkpointSession();localSave();cloudSave();
 $('submit').disabled=true;$('submit').textContent='답안 확인 중…';
 pauseLearningClock();active.waitingForGrading=true;
 // AI meaning assessment must remain the original single paid request. Its
 // server fetch continues after the short UI wait; never abort it just to
 // advance the next question. The same job ID and answer are retained.
 let autoAdvance=false;
 const showPending=(message)=>{
  // Submitted-answer feedback is an active learning screen, not AI wait time.
  // Renew the bounded clock only when the student can read/continue again.
  beginLearningWindow('feedback:'+active.lessonId+':'+current+':'+q.w.w,true);
  if(!active.results.some(r=>r.gradingJobId===job.id))
   active.results.push({word:q.w.w,type:q.type,result:'채점 대기',credit:null,excludedFromVocabulary:true,gradingPending:true,gradingJobId:job.id,answeredAt:job.submittedAt,studyDate:job.submittedDay});
  $('feedback').className='feedback';$('feedback').textContent=message;
  $('next').classList.remove('hidden');$('submit').classList.add('hidden');$('hint').classList.add('hidden');
  checkpointSession();localSave();cloudSave();
 };
 try{
  const inFlight=requestGrade(job,22000).then(graded=>({graded}),error=>({error}));
  let uiTimer;
  const first=await Promise.race([inFlight,new Promise(resolve=>{uiTimer=setTimeout(()=>resolve(null),0)})]);
  clearTimeout(uiTimer);
  if(session!==active||state.selected!==active.profile)return;
  if(first===null){
   job.status='sending';autoAdvance=true;
   showPending('답안을 안전하게 저장했어요. 서버 저장과 AI 의미 채점을 확인 중이니 다음 문제를 먼저 풀어도 돼요. 결과가 오면 기존 답안에 반영됩니다.');
   // Preserve one in-flight request instead of aborting/rebilling at 3 s.
   void inFlight.then(outcome=>{
    if(session!==active||active.completed||authUser?.id!==active.account||state.selected!==active.profile)return;
    if(job.status!=='sending')return;
    if(outcome.error){
     job.status='pending';deferGradingJob(job,outcome.error);
     if(active.waitingForGradeResults)renderGradingProgress(active);
    }else{
     job.grade=outcome.graded;job.status='ready';job.pollFailures=0;
     appendReadyGrades(active);
     if(active.waitingForGradeResults&&current<active.target&&!active.waitingForGrading){
      active.waitingForGradeResults=false;renderQuestion();
     }
    }
    checkpointSession();localSave();cloudSave();
   });
   return;
  }
  if(first.error)throw first.error;
  active.gradingQueue=active.gradingQueue.filter(j=>j.id!==job.id);
  applyGradedAnswer(q,first.graded,job);
 }catch(e){
  if(session!==active||state.selected!==active.profile)return;
  deferGradingJob(job,e);
  showPending(e.code==='ai_credit_exhausted'
   ?'답안을 저장했어요. 관리자에게 채점 잔액 확인이 필요해요. 다른 문제는 계속 풀 수 있고, 충전 후 다시 확인해요.'
   :'답안을 보관했어요. 다음 문제를 풀면서 원래 채점 결과를 확인할 수 있어요. 앱을 껐다 켜도 이어서 확인할 수 있어요.');
 }finally{
  active.waitingForGrading=false;
  if(session===active){if(!document.hidden)resumeLearningClock();$('submit').disabled=false;$('submit').textContent='채점하기'}
  // Move only the still-displayed submitted task. Late results never move a
  // newer question, another profile, or a hidden/closed learning screen.
  if(autoAdvance&&session===active&&!active.completed&&state.selected===active.profile&&authUser?.id===active.account&&!document.hidden&&current===job.index&&$('learn').classList.contains('active')){
   await nextQuestion();
   if(session===active&&active.waitingForGradeResults)void continuePendingLearning();
  }
 }
}
// 12.16.105: the server only checks that this question already exists in the
// saved lesson. When the last cloud save already holds the identical lesson
// entry, start grading at once and let the answer save continue in background
// (the answer is already kept locally) instead of waiting 5-12 s for the large
// learning document to be rewritten.
function gradeAssignmentInCloud(job,profile){
 const id=job?.payload?.assignmentId;
 if(typeof id!=='string'||!cloudBaseline||!profile)return false;
 const [lessonId,slot]=id.split(':');
 const remote=cloudBaseline.users?.[profile]?.activeLesson,local=state.users?.[profile]?.activeLesson;
 if(!remote||!local||remote.id!==lessonId||local.id!==lessonId)return false;
 const find=l=>(l.ready||[]).find(e=>String(e?.[0])===slot);
 const a=find(remote),b=find(local);
 if(!a||!b||JSON.stringify(a)!==JSON.stringify(b))return false;
 const index=Number(slot);
 return JSON.stringify(remote.plans?.[index])===JSON.stringify(local.plans?.[index]);
}
async function requestGrade(job,timeout=25000,pollOnly=false){
 const account=authUser?.id,active=session;
 let needsSave=!pollOnly&&session?.gradingQueue?.some(pending=>pending.id===job.id);
 if(needsSave&&typeof gradeAssignmentInCloud==='function'&&gradeAssignmentInCloud(job,active?.profile)){needsSave=false;Promise.resolve().then(()=>cloudSave()).catch(()=>{})}
 const [{data},saved]=await Promise.all([
  withDeadline(sb.auth.getSession(),5000,'로그인 확인 지연'),
  needsSave?(typeof waitForGradeSave==='function'?waitForGradeSave(job):cloudSave()):Promise.resolve(true)
 ]);
 const token=data.session?.access_token;if(!token)throw new Error('로그인이 필요합니다.');
 if(saved!==true)throw Object.assign(new Error('답안 서버 저장을 확인하고 있어요.'),{code:'grading_assignment_pending'});
 if(needsSave&&(authUser?.id!==account||session!==active))throw Object.assign(new Error('학습 프로필이 변경됐어요.'),{code:'grading_assignment_pending'});
 const r=await fetch('/api/grade',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},signal:AbortSignal.timeout(timeout),body:JSON.stringify({...job.payload,requestId:job.id,pollOnly,...(job.providerReceipt?{providerReceipt:job.providerReceipt}:{}),...(job.gradeReceipt?{gradeReceipt:job.gradeReceipt}:{})})});
 const value=await r.json();
 if(typeof value?.providerReceipt==='string')job.providerReceipt=value.providerReceipt;
 if(typeof value?.gradeReceipt==='string')job.gradeReceipt=value.gradeReceipt;
 if(!r.ok||r.status===202||![0,.5,1].includes(value.score))throw Object.assign(new Error(value.error||'채점 대기'),{code:value.code||'grading_pending'});
 return value;
}
function applyGradedAnswer(q,graded,job){
 // A delayed/cached AI result cannot override an exact headword answer.
 const entered=normalizeTyped(job.answer),exact=q.type!=='subjective_use'&&!q.opts?.length&&entered&&[q.w.w,q.answerForm].filter(Boolean).some(w=>normalizeTyped(w)===entered);
 if(exact)graded={...graded,score:1,result:'○',contextSuccess:true,targetRecall:true,normalizedAnswer:job.answer,feedback:q.feedbackCorrect||'입력한 답이 정답 어휘와 일치해요.',copiedExample:false,gradingMethod:'exact_word_recovery'};
 const credit=Number(graded.score),result=credit===1?'○':credit===.5?'△':'×';
 applyResult(q,result,graded.feedback||q.feedbackCorrect,graded.normalizedAnswer||job.answer,{credit,contextSuccess:Boolean(graded.contextSuccess),targetRecall:q.type==='subjective_use'?false:Boolean(graded.targetRecall),
  independent:credit===1&&!job.hintUsed,hintUsed:job.hintUsed,revealed:false,copiedExample:graded.copiedExample===true,rawAnswer:job.answer,exampleAnswer:graded.exampleAnswer,gradingJobId:job.id,submittedAt:job.submittedAt,submittedDay:job.submittedDay});
}
function appendReadyGrades(active){
 for(const job of active.gradingQueue||[]){
  if(job.status!=='ready'||active.preparation.plans.some(p=>p.deferredGradeId===job.id))continue;
  const plan={...active.preparation.plans[job.index],id:String(active.preparation.plans.length),deferredGradeId:job.id};
  const question=active.preparation.ready.get(job.index);if(!question)continue;
  active.preparation.append([plan]);active.preparation.ready.set(Number(plan.id),question);active.target=active.preparation.plans.length;
 }
 active.preparation.notify();
}
function deferGradingJob(job,error){
 const code=typeof error?.code==='string'?error.code:'temporary';
 job.errorCode=code;
 if(['grading_pending','grading_retryable'].includes(code)){job.pollFailures=0;job.nextRetryAt=Date.now()+2000;return}
 if(code==='grading_result_recovery_required'){job.nextRetryAt=Date.now()+15000;return}
 job.attempts=(job.attempts||0)+1;
 job.pollFailures=(job.pollFailures||0)+1;
 const delay=code==='grading_daily_limit'?Math.max(60000,Date.parse(today()+'T00:00:00+09:00')+86400000-Date.now()):
  ['ai_credit_exhausted','grading_account_not_allowed'].includes(code)?300000:
  code==='grading_rate_limit'?15000:Math.min(15000,2000*2**Math.min(3,job.pollFailures-1));
 job.nextRetryAt=Date.now()+delay;
}
function renderGradingProgress(active=session){
 if(!active||session!==active||!active.waitingForGradeResults||!$('learn').classList.contains('active'))return;
 const jobs=(active.gradingQueue||[]).filter(j=>['pending','ready','sending'].includes(j.status));
 const round=studyHistory.isStudyRound(active),count=round?studyHistory.unresolvedRoundGrades(active).size:jobs.length;
 const hold=$('holdPendingGrades');
 if(hold){hold.classList.toggle('hidden',count===0);hold.disabled=!!active.pendingContinueBusy||round&&!!active.gradingBusy;
  hold.textContent=round?'채점 결과 다시 확인':active.pendingContinueBusy?'다음 새 단어 준비 중…':'채점은 계속하고 다른 새 단어 풀기';}
 $('feedback').className='feedback';
 $('feedback').textContent=round
  ?'채점 확인 중 '+count+'개 · 모든 채점이 끝나면 회차가 완료돼요. 잠시 쉬고 이어서 확인할 수 있어요.'
  :'채점 확인 중 '+jobs.length+'개 · 답안은 저장되어 있어요. 아래 버튼으로 다른 새 단어를 바로 풀 수 있어요. 결과는 나중에 반영하며, 준비·채점 대기는 학습시간에 넣지 않아요.';

}
// An already-started provider request with no saved result cannot safely be
// billed again. Explicitly set aside only overdue submissions, preserving their
// full payload for manual review. This is never recorded as a correct/wrong grade.
async function holdStaleGradingQueue(automatic=false,confirmedJobId=null){
 const active=session;
 if(!active||active.completed||studyHistory.isStudyRound(active)||(!automatic&&!active.waitingForGradeResults)||active.gradeHoldInProgress)return;
 if(active.gradingBusy){active.gradeHoldRequested=true;$('holdPendingGrades').disabled=true;$('holdPendingGrades').textContent='채점 상태 확인 후 이어서 진행 중…';return}
 const jobs=(active.gradingQueue||[]).filter(j=>j.status==='pending'&&Date.now()-Number(j.submittedAt||0)>=90000&&(!automatic||(j.id===confirmedJobId&&j.errorCode==='grading_result_recovery_required'))&&active.results.some(r=>r.gradingPending&&r.gradingJobId===j.id));
 if(!jobs.length){renderGradingProgress(active);return}
 active.gradeHoldInProgress=true;
 $('holdPendingGrades').disabled=true;
 $('holdPendingGrades').textContent='기존 답안 보관 및 다음 문제 준비 중…';
 try{
  // Final read-only grade lookup before explicitly filing any missing grade.
  // No retryable status can ever authorize a paid resubmission in this path.
  if(!automatic){
   for(const job of jobs){
    if(session!==active||authUser?.id!==active.account||state.selected!==active.profile)return;
    try{
     const result=await requestGrade(job,4500,true);
     if(session!==active||authUser?.id!==active.account||state.selected!==active.profile)return;
     job.grade=result;job.status='ready';job.pollFailures=0;
    }catch{} // Keep the exact original answer, ungraded, if cache is still missing.
   }
   if(jobs.some(j=>j.status==='ready'))appendReadyGrades(active);
  }
  const unresolved=jobs.filter(j=>j.status==='pending');
  const held=state.users[active.profile].ungradedSubmissions||[];
  const existing=new Set(held.map(j=>j.id));
  for(const job of unresolved){
   if(!existing.has(job.id)){held.push({...job,status:'needs_review',manualReviewRequired:true,heldAt:Date.now(),lessonId:active.lessonId,holdReason:automatic?'missing_result':'manual'});existing.add(job.id)}
   job.status='needs_review';job.manualReviewRequired=true;job.heldAt=Date.now();
   for(const r of active.results)if(r.gradingJobId===job.id&&r.gradingPending){
    r.result='확인 필요';r.credit=null;r.gradingPending=false;r.gradingReviewRequired=true;r.excludedFromVocabulary=true;
   }
  }
  state.users[active.profile].ungradedSubmissions=held;
  const wasWaiting=active.waitingForGradeResults;
  active.waitingForGradeResults=false;
  checkpointSession();localSave();
  // A failed remote save never removes the durable device checkpoint.
  cloudSave().catch(()=>{});
  if(!wasWaiting)return; // Do not replace a question the learner is still answering.
  prepareExtensions(active);
  if(current<active.target){
   try{await withDeadline(active.preparation.waitFor(current,true),QUESTION_WAIT_MS,'이어갈 문제 준비가 지연됐어요.')}
   catch{show('home');renderResumeButton();alert('미평가 답안은 보관했어요. 나머지 문제는 홈에서 이어서 학습할 수 있어요.');return}
   if(session!==active||state.selected!==active.profile)return;
   show('learn');renderQuestion();
  }else{show('home');renderResumeButton()}
  if(!automatic)alert(unresolved.length?
   '채점 결과가 없는 답안 '+unresolved.length+'개를 확인 필요로 보관했습니다. 정오답과 난이도에는 반영하지 않았고, 중복 유료 채점을 실행하지 않았습니다. 남은 어휘는 계속 학습할 수 있습니다.':
   '서버에 보관된 채점 결과를 찾았습니다. 원래 답안을 다시 유료 채점하지 않고 결과를 이어서 반영합니다.');
 }finally{
  active.gradeHoldInProgress=false;active.gradeHoldRequested=false;
  if(session===active)renderGradingProgress(active);
 }
}
async function processGradingQueue(active,force=false){
 if(!active||active.completed||active.gradingBusy||active.gradeHoldInProgress||active.waitingForGrading||session!==active||authUser?.id!==active.account||state.selected!==active.profile)return;
 for(const pending of active.gradingQueue||[])if(pending.status==='pending'&&pending.pollPolicy!=='status-poll-12.16.35'){
  pending.pollPolicy='status-poll-12.16.35';
  if(!['ai_credit_exhausted','grading_daily_limit','grading_account_not_allowed','grading_result_recovery_required'].includes(pending.errorCode))pending.nextRetryAt=Math.min(Number(pending.nextRetryAt)||0,Date.now()+2000);
 }
 const job=(active.gradingQueue||[]).filter(j=>j.status==='pending'&&(force||j.nextRetryAt<=Date.now())&&active.results.some(r=>(r.gradingPending||r.gradingReviewRequired)&&r.gradingJobId===j.id))
  .sort((a,b)=>(a.lastPolledAt||0)-(b.lastPolledAt||0))[0];
 if(!job){renderGradingProgress(active);return}
 const priorStatus=job.status,priorError=job.errorCode;
 active.gradingBusy=true;job.lastPolledAt=Date.now();
 renderGradingProgress(active);
 try{
  let graded;
  try{graded=await requestGrade(job,15000,true)}catch(error){
   // Only the server may certify that a request never started (or failed
   // definitively). A timeout/pending result never starts another paid request.
   if(error.code!=='grading_retryable')throw error;
   if(session!==active||authUser?.id!==active.account||state.selected!==active.profile)return;
   graded=await requestGrade(job,22000);
  }
  if(session!==active||authUser?.id!==active.account||state.selected!==active.profile)return;
  job.grade=graded;job.status='ready';job.pollFailures=0;
  const atBoundary=current>=active.target;appendReadyGrades(active);
  if(atBoundary&&current<active.queue.length){
   if(active.minimumReview&&$('reading').classList.contains('active')){active.minimumReview=false;show('learn')}
   if($('learn').classList.contains('active'))renderQuestion();
  }
 }catch(e){deferGradingJob(job,e)}
 finally{active.gradingBusy=false;if(session===active&&authUser?.id===active.account&&state.selected===active.profile){renderGradingProgress(active);checkpointSession();localSave();if(job.status!==priorStatus||job.errorCode!==priorError||Date.now()-Number(active.lastGradeCloudSaveAt||0)>=30000){active.lastGradeCloudSaveAt=Date.now();cloudSave()}if(job.status==='pending'&&job.errorCode==='grading_result_recovery_required'&&Date.now()-Number(job.submittedAt||0)>=90000){await holdStaleGradingQueue(true,job.id)}else if(active.gradeHoldRequested){active.gradeHoldRequested=false;void holdStaleGradingQueue()}}}
}

function fallbackOpen(q,answer){
 const key=q.w.w,def=q.w.d; const words=def.replace(/[.,()]/g,'').split(/\s+/).filter(x=>x.length>=2).slice(0,5);
 const hit=answer.includes(key)||words.some(x=>answer.includes(x)); applyResult(q,hit?'△':'×',hit?'AI 연결 전이라 임시 채점했어요. 뜻의 방향은 맞아 보여요.':'AI 연결 전이라 임시 채점했어요. 핵심 뜻을 다시 확인해 보세요: '+def,answer);
}
function makeExtensionPlan(start,count){
 const base=session?.baseWords||session?.queue?.map(q=>q.w)||[];
 const usage=new Map();
 for(const q of session.queue||[])usage.set(q.w.w,(usage.get(q.w.w)||0)+1);
 let lastWord=session.queue?.at(-1)?.w?.w||'';
 let objectiveSlot=(session.queue||[]).filter(q=>q.type?.startsWith('mc_')).length%5;
 const plans=[];
 for(let i=start;i<start+count;i++){
   const type=TYPE_SEQUENCE[i%TYPE_SEQUENCE.length],objective=type.startsWith('mc_');
   const w=pickLeastUsed(base,usage,lastWord);if(!w)break;
   usage.set(w.w,(usage.get(w.w)||0)+1);lastWord=w.w;
   const st=wordState(w.w);
   plans.push({
     id:String(i),type,w,answerSlot:objective?(objectiveSlot++%5):0,
     supportLevel:st.supportLevel||0,successStreak:st.streak||0,firstLearning:false,
     ...(session?.preparation?.deliveryPolicy===DELIVERY_POLICY?{review:true,needsCard:false,allowBankTypeFallback:true,taskDemand:session.preparation.plans.find(p=>p.w.w===w.w)?.taskDemand||'standard'}:{})
   });
 }
 return plans;
}
function sessionUsageCount(active){if(studyHistory.isStudyRound(active))return active.baseWords.length-studyHistory.roundUnfinished(active).length;const done=usageCompleted(active.results);return active.baseWords.filter(w=>done.has(w.w)).length}
function sessionUsageComplete(active){if(studyHistory.isStudyRound(active))return studyHistory.roundUnfinished(active).length===0;return usageLessonComplete(active.baseWords,active.results)||(active.reviewPolicy===REVIEW_POLICY&&!active.baseWords.length&&active.results.length>=active.target)}
function availableAdaptiveTargets(active){
 if(active.adaptation?.policy!==REALTIME_LEVEL_POLICY||active.adaptivePool?.policy!==REALTIME_LEVEL_POLICY||!Array.isArray(active.adaptivePool.targets))return [];
 const held=new Set(active.baseWords.map(w=>w.w));
 return (active.adaptivePool.targets||[]).filter(t=>{
  const w=t.plan?.w,st=w&&(child().words[w.w]||{});
  return w&&!held.has(w.w)&&!st.seen&&!st.introducedAt&&isLearningTarget(w)&&inTargetBand(w,child().difficulty)&&
   t.plan.firstLearning===true&&validPreparedQuestion(t.question,t.plan)&&
   t.probePlan?.w.w===w.w&&t.probePlan.realtimeProbe===true&&t.probePlan.needsCard===false&&
   !t.probeQuestion?.showTarget&&!t.probeQuestion?.learningCard&&validPreparedQuestion(t.probeQuestion,t.probePlan);
 });
}
function takeAdaptiveTarget(active){
 const candidates=availableAdaptiveTargets(active);if(!candidates.length)return null;
 const a=active.adaptation,ordinal=a.selectionOrdinal||0;
 const desired=realtimeTargetBand(child().difficulty,ordinal,a.estimate>=80);
 candidates.sort((x,y)=>Math.abs(x.plan.w.band-desired)-Math.abs(y.plan.w.band-desired));
 const selected=candidates[0],probe=selected.plan.w.band>=Math.floor(child().difficulty);
 const target={...selected,plan:{...(probe?selected.probePlan:selected.plan)},question:structuredClone(probe?selected.probeQuestion:selected.question)};
 a.selectionOrdinal=ordinal+1;
 active.adaptivePool.targets=active.adaptivePool.targets.filter(t=>t.plan.w.w!==selected.plan.w.w);
 return target;
}
function adaptPendingTargets(active){
 if(studyHistory.isStudyRound(active)&&(studyHistory.isBreadthRound(active)?!sessionUsageComplete(active):studyHistory.roundHasErrors(active)))return false;
 const a=active.adaptation,p=active.preparation;
 if(!a||a.rows.length<3||active.mode==='level'||active.completionPolicy!==DAILY_POLICY)return false;
 const key=child().difficulty+'|'+(a.estimate>=80?'fast':'normal');if(a.selectionKey===key)return false;
 let changed=false;
 for(let i=current;i<p.baseCount;i++){
  const old=p.plans[i],st=child().words[old.w.w]||{};
  if(isCoveragePlan(old)||old.review||!old.firstLearning||st.seen||st.introducedAt||
   renderedAnswerAt?.id===active.lessonId&&renderedAnswerAt.index===i)continue;
  const target=takeAdaptiveTarget(active);if(!target)break;
  const plan={...target.plan,id:String(i),...(active.sentenceCyclePolicy?{sentenceCyclePolicy:SENTENCE_CYCLE_POLICY,type:'subjective_use',stage:'use',needsCard:false,taskDemand:(target.practicePool||[]).find(q=>q.type.startsWith('mc_'))?.taskDemand||'standard'}:{})},q=active.sentenceCyclePolicy?localPracticeQuestion(plan,child()):target.question;
  p.plans[i]=plan;p.ready.set(i,q);p.queue[i]=q;
  active.baseWords=active.baseWords.map(w=>w.w===old.w.w?plan.w:w);
  active.newWords=active.newWords.map(w=>w===old.w.w?plan.w.w:w);
  p.practicePool=[...(p.practicePool||[]),...(target.practicePool||[])];
  a.replacements=[...(a.replacements||[]),{index:i,from:old.w.w,to:plan.w.w,level:child().difficulty}];changed=true;
 }
 if(changed){
  const shown=(active.introWords||[]).slice(0,active.introCursor||0);
  const remaining=p.plans.slice(current,p.baseCount).filter(plan=>plan.needsCard&&!child().words[plan.w.w]?.introducedAt).map(plan=>plan.w.w);
  active.introWords=[...shown,...remaining];active.introDone=active.introCursor>=active.introWords.length;
  p.baseWords=active.baseWords;p.newWords=active.newWords;a.selectionKey=key;
  checkpointSession();localSave();cloudSave();
 }
 return changed;
}
function availableStudyTopups(active){
 const pool=active.studyTopups;
 if(pool?.policy!==MINIMUM_STUDY_POLICY)return [];
 const sameLevel=Math.abs(Number(pool.level)-Number(child().difficulty))<=.35;
 const held=new Set(active.baseWords.map(w=>w.w));
 return (pool.targets||[]).filter(t=>{
  const w=t.plan?.w,st=w&&(child().words[w.w]||{});
  return w&&!held.has(w.w)&&!st.seen&&!st.introducedAt&&isLearningTarget(w)&&(isCoveragePlan(t.plan)||sameLevel&&inTargetBand(w,child().difficulty))&&
   t.plan.firstLearning===true&&t.plan.needsCard===true&&validPreparedQuestion(t.question,t.plan);
 });
}
function prefetchStudyTopups(active,force=false,whileGrading=false){
 if(active?.guidedPolicy===GUIDED_LEARNING_POLICY)return Promise.resolve(false);
 if(session!==active||authUser?.id!==active.account||state.selected!==active.profile||active.mode!=='daily'||active.completionPolicy!==DAILY_POLICY||active.completed||!whileGrading&&(studyHistory.isStudyRound(active)&&(studyHistory.isBreadthRound(active)?!sessionUsageComplete(active):studyHistory.roundHasErrors(active))||minimumStudyReached(active,dailyPracticeTime(active))))return Promise.resolve(null);
 if(active.topupRequest)return active.topupRequest;
 if(!force&&active.topupErrorLevel===child().difficulty&&active.topupRetryAt>Date.now())return Promise.resolve(null);
 const held=availableStudyTopups(active);
 const adaptive=availableAdaptiveTargets(active),desired=active.adaptation&&Math.min(Math.floor(child().difficulty+1),realtimeTargetBand(child().difficulty,active.adaptation.selectionOrdinal||0,active.adaptation.estimate>=80));
 const needAdaptive=active.adaptivePool?.policy===REALTIME_LEVEL_POLICY&&!!active.adaptation&&(adaptive.length<3||adaptive.filter(t=>t.plan.w.band===desired).length<2);
 if(!needAdaptive&&(held.length>=2||!force&&active.studyTopups?.exhausted))return Promise.resolve(active.studyTopups);
 active.topupRequest=(async()=>{
  if(cloudSaveTask)await withDeadline(cloudSaveTask,10000,'학습 기록을 저장하고 있어요.');
  const {data}=await withDeadline(sb.auth.getSession(),10000,'로그인 상태 확인이 늦어졌어요.'),token=data.session?.access_token;
  if(!token)throw Error('로그인이 필요합니다.');
  const excluded=[...new Set([...active.baseWords.map(w=>w.w),...held.map(t=>t.plan.w.w),...Object.entries(child().words).filter(([,st])=>st.seen||st.introducedAt).map(([word])=>word)])];
  const r=await fetch('/api/study-topups',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000),
   body:JSON.stringify({profile:active.profile,level:child().difficulty,excluded,adaptive:!!active.adaptation,seed:active.lessonId+'|'+(active.timeAddedWords||[]).length})});
  if(!r.ok)throw Error('추가 새 단어를 불러오지 못했어요. 다시 시도해 주세요.');
  const pool=await r.json();
  if(session!==active||active.completed||authUser?.id!==active.account||state.selected!==active.profile)return null;
  const expanded=pool.adaptivePool?.policy===REALTIME_LEVEL_POLICY&&Array.isArray(pool.adaptivePool.targets)&&pool.adaptivePool.floor<=Math.max(MIN_VOCABULARY_BAND,Math.floor(child().difficulty))&&pool.adaptivePool.ceiling>=Math.max(MIN_VOCABULARY_BAND,Math.ceil(child().difficulty));
  if(pool.policy!==MINIMUM_STUDY_POLICY||!Number.isFinite(pool.level)||Math.abs(pool.level-child().difficulty)>.35&&!expanded||!Array.isArray(pool.targets))throw Error('추가 어휘의 수준을 확인하지 못했어요.');
  if(expanded){
   const combined=new Map([...(active.adaptivePool?.targets||[]),...pool.adaptivePool.targets].map(t=>[t.plan?.w?.w,t]));
   const counts=new Map(),committed=new Set(active.baseWords.map(w=>w.w));
   const targets=[...combined.values()].filter(t=>{
    const w=t.plan?.w;if(!w||committed.has(w.w)||child().words[w.w]?.seen||child().words[w.w]?.introducedAt||w.band<pool.adaptivePool.floor||w.band>pool.adaptivePool.ceiling)return false;
    const n=counts.get(w.band)||0;if(n>=4)return false;counts.set(w.band,n+1);return true;
   });
   active.adaptivePool={...pool.adaptivePool,targets};
  }
  const merged=new Map([...availableStudyTopups(active),...pool.targets.slice(0,5)].map(t=>[t.plan?.w?.w,t]));
  active.studyTopups={...pool,targets:[...merged.values()]};
  active.studyTopups.targets=availableStudyTopups(active);active.topupError=null;
  if(checkpointSession()){localSave();cloudSave()}
  return active.studyTopups;
 })().catch(error=>{active.topupError=error;active.topupErrorLevel=child().difficulty;active.topupRetryAt=Date.now()+5000;return null}).finally(()=>{active.topupRequest=null});
 return active.topupRequest;
}
function appendStudyTopup(active,whileGrading=false){
 if(active.guidedPolicy===GUIDED_LEARNING_POLICY)return false;
 if(activeTime(active)>=studyHistory.ROUND_MAX_MS)return false;
 if(!whileGrading&&studyHistory.isStudyRound(active)&&(studyHistory.isBreadthRound(active)?!sessionUsageComplete(active):studyHistory.roundHasErrors(active)))return false;
 if(!whileGrading&&(minimumStudyReached(active,dailyPracticeTime(active))||!sessionUsageComplete(active)))return false;
 const held=availableStudyTopups(active),target=held.find(t=>isCoveragePlan(t.plan))||takeAdaptiveTarget(active)||held[0];if(!target)return false;
 const p=active.preparation,index=p.plans.length,plan={...target.plan,id:String(index),...(active.sentenceCyclePolicy?{sentenceCyclePolicy:SENTENCE_CYCLE_POLICY,type:'subjective_use',stage:'use',needsCard:false,taskDemand:(target.practicePool||[]).find(q=>q.type.startsWith('mc_'))?.taskDemand||'standard'}:{})},w=plan.w;
 if(active.studyTopups)active.studyTopups.targets=active.studyTopups.targets.filter(t=>t.plan.w.w!==w.w);
 active.baseWords.push(w);active.newWords.push(w.w);active.timeAddedWords=[...(active.timeAddedWords||[]),w.w];
 if(plan.needsCard){active.introWords.push(w.w);active.introDone=false;active.introAt=index}active.target=index+1;
 p.baseWords=active.baseWords;p.newWords=active.newWords;
 p.practicePool=[...(p.practicePool||[]),...(target.practicePool||[]).filter(q=>q.w?.w===w.w)];
 p.append([plan]);p.ready.set(index,active.sentenceCyclePolicy?localPracticeQuestion(plan,child()):structuredClone(target.question));p.notify();p.pump();
 if(checkpointSession()){localSave();cloudSave()}
 return true;
}
async function continuePendingLearning(checkAgain=false){
 const active=session;
 if(!active||active.completed||!active.waitingForGradeResults||active.pendingContinueBusy)return;
 if(studyHistory.isStudyRound(active)){
  appendReadyGrades(active);
  if(current<active.target){show('learn');renderQuestion()}
  else if(checkAgain)await processGradingQueue(active,true);
  return;
 }
 if(activeTime(active)>=studyHistory.ROUND_MAX_MS){completeStudyRound('time_limit');return}
 active.pendingContinueBusy=true;renderGradingProgress(active);
 try{
  appendReadyGrades(active);
  if(current>=active.target&&!appendStudyTopup(active,true)){
   await prefetchStudyTopups(active,true,true);
   if(session!==active||authUser?.id!==active.account||state.selected!==active.profile)return;
   if(!appendStudyTopup(active,true))throw Error('현재 수준의 새 단어를 더 준비하지 못했어요. 원본 답안은 저장되어 있어요.');
  }
  active.waitingForGradeResults=false;show('learn');renderQuestion();
 }catch(error){if(session===active)$('qText').textContent=error.message}
 finally{active.pendingContinueBusy=false;if(session===active)renderGradingProgress(active)}
}
function waitForStudyTopup(active){
 if(active.topupBoundary)return active.topupBoundary;
 active.waitingForTopup=true;pauseLearningClock();
 if(checkpointSession()){localSave();cloudSave()}
 show('learn');
 $('qWord').textContent='';
 $('qText').textContent='20분을 채울 수 있도록 새 단어를 불러오고 있어요.';
 $('qContext').textContent='';$('qContext').classList.add('hidden');$('options').innerHTML='';
 for(const id of ['answer','voiceRow','submit','hint','feedback','hintBox'])$(id).classList.add('hidden');
 $('next').classList.remove('hidden');$('next').disabled=true;$('next').textContent='추가 새 단어 불러오는 중…';
 if($('finishEarly'))$('finishEarly').classList.remove('hidden');
 active.topupBoundary=withDeadline(prefetchStudyTopups(active,true),QUESTION_WAIT_MS,'추가 단어를 불러오는 응답이 늦어졌어요.').then(()=>{
  if(session!==active||state.selected!==active.profile||active.completed)return;
  if(!appendStudyTopup(active))throw Error(active.studyTopups?.exhausted?'현재 수준에 맞는 새 단어를 더 준비하지 못했어요. 기록은 저장되어 있어요.':String(active.topupError?.message||'추가 새 단어를 불러오지 못했어요.'));
  active.waitingForTopup=false;
  if(!document.hidden&&$('learn').classList.contains('active')){show('learn');renderQuestion()}
 }).catch(error=>{
  if(session!==active||state.selected!==active.profile)return;
  $('qText').textContent=error.message+' 잠시 쉬거나 아래 버튼으로 다시 불러올 수 있어요.';
  $('next').textContent='추가 새 단어 다시 불러오기';
 }).finally(()=>{
  active.topupBoundary=null;
  if(session===active)$('next').disabled=false;
 });
 return active.topupBoundary;
}
function ensureUsageContinuation(active){
 // Breadth rounds do not force endless own-sentence resubmissions.
 if(studyHistory.isBreadthRound(active)&&!active.sentenceCyclePolicy)return;
 if(active.completionPolicy!==DAILY_POLICY||sessionUsageComplete(active))return;
 const pending=new Set(active.preparation.plans.slice(active.results.length).map(p=>p.w.w));
 const lastAttempt=w=>active.results.findLastIndex(r=>r.word===w.w);
 // Queue other unfinished targets before retrying the most recently attempted
 // word. With several targets this creates spacing without adding new words.
 const remaining=active.baseWords.slice().sort((a,b)=>lastAttempt(a)-lastAttempt(b));
 for(const w of remaining){
  if((active.gradingQueue||[]).some(j=>j.word===w.w&&['pending','ready','sending'].includes(j.status))||pending.has(w.w)||(studyHistory.isStudyRound(active)?!studyHistory.roundUnfinished(active).some(v=>v.w===w.w):usageCompleted(active.results).has(w.w))||!isLearningTarget(w.w,w.cat,w.band))continue;
  const original=active.preparation.plans.find(p=>p.w.w===w.w);
  const plan=nextUsagePlan({...original,...(active.sentenceCyclePolicy?{sentenceCyclePolicy:SENTENCE_CYCLE_POLICY}:{})},roundAttemptResults(active,w.w),active.preparation.plans.length,wordState(w.w));
  if(plan)active.preparation.append([plan]);
 }
 active.target=active.preparation.plans.length;
}
function prepareExtensions(active){
 const p=active.preparation;
 if((active.gradingQueue||[]).some(j=>j.status==='ready'))appendReadyGrades(active);
 ensureUsageContinuation(active);
 if(p.plans.length<active.target){
   const plans=assignScenarios(makeExtensionPlan(p.plans.length,active.target-p.plans.length));
   p.append(plans);
   if(checkpointSession()){localSave();cloudSave()}
 }
 p.pump();
 prefetchStudyTopups(active);
}
async function extendSessionQuestions(){
 const active=session;
 if(active.loadingQuestions)return active.loadingQuestions;
 if(active.queue.length>=active.target)return true;
 prepareExtensions(active);
 const index=active.queue.length;
 $('cloudPill').textContent='추가 문제 준비 중';
 active.loadingQuestions=active.preparation.waitFor(index,true).then(()=>session===active&&state.selected===active.profile);
 try{return await active.loadingQuestions}
 finally{active.loadingQuestions=null;$('cloudPill').textContent='클라우드 연결'}
}
function prefetchQuestions(){
 if(session?.preparation&&state.selected===session.profile)prepareExtensions(session);
}
async function nextQuestion(){
 if($('next').disabled||!session)return;
 if(stopAtDailyLimit())return;
 if(session.waitingForTopup){await waitForStudyTopup(session);return}
 const active=session,nextIndex=current+1,oldText=$('next').textContent;
 $('next').disabled=true;
 try{
   if(nextIndex>=active.queue.length&&nextIndex<active.target){
     $('next').textContent='다음 문제 준비 중…';
     active.waitingForQuestions=true;pauseLearningClock();
     prepareExtensions(active);
     await withDeadline(active.preparation.waitFor(nextIndex,true),QUESTION_WAIT_MS,'다음 문제 준비가 지연됐어요. 잠시 뒤 다시 눌러 주세요.');
   }
   if(session!==active||state.selected!==active.profile)return;
   active.waitingForQuestions=false;current=nextIndex;adaptPendingTargets(active);renderQuestion();
 }catch(e){
   if(session===active&&state.selected===active.profile)alert('다음 문제를 아직 준비하지 못했어요. 학습 기록은 유지됩니다. 잠시 뒤 다음 문제를 다시 눌러 주세요.');
 }finally{
   if(session===active){active.waitingForQuestions=false;$('next').disabled=false;$('next').textContent=oldText}
 }
}
// With the ability estimate running, the round only settles the slow long-term
// grade; older learners without it keep the previous rules.
function settleLevels(c,results,day,options){
 if(c.ability)return studyHistory.settleAbilityRound(c,results,day,options.lessonId);
 const adjustment=updateLearningLevels(c,results,day,options);studyHistory.calibrateTaskLevel(c,day);return adjustment;
}
function levelAdjustmentLabel(c){
 const a=c.lastLevelAdjustment;
 if(a?.policy==='parent-difficulty-adjustment-12.16.11')return '보호자 설정 · 출제 난이도 '+a.from.toFixed(1)+' → '+a.to.toFixed(1)+' · '+a.reason;
 if(a?.policy===studyHistory.ABILITY_POLICY)return '장기 등급 '+a.from.toFixed(1)+' → '+a.to.toFixed(1)+' · 출제 실력 추정 '+Number(a.taskLevelNext).toFixed(1)+(a.samples?' · 첫 시도 '+a.samples+'개, 정답 '+a.score+'% (예상 '+a.expected+'%)':'')+' · '+a.reason;
 if(![SESSION_LEVEL_POLICY,REALTIME_LEVEL_POLICY].includes(a?.policy))return '';
 const change=a.change>0?'+'+a.change.toFixed(1):a.change<0?a.change.toFixed(1):'유지';
 return '등급 '+a.from.toFixed(1)+' → '+a.to.toFixed(1)+' ('+change+')'+(a.score==null?'':' · 회차 평가 '+a.score+'%')+' · '+a.reason;
}

function roundRowsFor(learner=child()){
 return studyHistory.roundHistoryRows(learner,studyHistory.historyFor(learner));
}
function renderRoundStart(){
 if(preparingSession)return false;
 const c=child(),saved=savedLesson();
 studyHistory.organizeStudyRounds(c,studyHistory.historyFor(c),saved);
 const rows=roundRowsFor(c),next=Math.max(0,...rows.map(r=>r.number))+1;
 $('startDaily').disabled=false;
 $('startDaily').textContent=saved?(saved.roundNumber+'회차 이어서 하기'):(next+'회차 시작하기');
 if($('startReview'))$('startReview').textContent=saved?saved.roundNumber+'회차 이어서 하기':next+'회차 시작하기';
 if(typeof renderSaveStatus==='function')renderSaveStatus();
 return true;
}
function renderRoundSummary(){
 const c=child(),saved=savedLesson(),budget=guidedStudyBudget(c);
 if($('dailyTitle'))$('dailyTitle').textContent=saved?saved.roundNumber+'회차 진행 중':'새 어휘 최대 '+budget.newCount+'개 + 복습 '+Math.min(10,budget.due)+'개';
 if($('dailyDescription'))$('dailyDescription').textContent='회차마다 실제 학습 20분 · 예정 분량 뒤에는 배운 어휘를 복습해요.';
 if($('dailyBudget'))$('dailyBudget').textContent='오늘 총 '+studyHistory.formatStudyTime(studyHistory.dailyStudyTime(c,saved,Date.now()))+' · 어휘 복습 '+budget.due+'개 · 교과서 복습 '+budget.textbookDue+'개'+(budget.adjusted?' · 복습량과 최근 회상 결과를 반영했어요.':'');
 if($('textbookDue'))$('textbookDue').textContent=budget.textbookDue?'오늘 복습할 교과서 어휘 '+budget.textbookDue+'개':'초등·중학 어휘를 골라 뜻과 쓰임을 연습해요.';
 const summary=summarizeEvidence(c);
 if($('learningEvidenceHome'))$('learningEvidenceHome').textContent='장기 확인 '+summary.mastered+'개 · '+(summary.retention7.attempts?'7일 이상 회상 '+summary.retention7.percent+'%':'다른 날 다시 확인하며 기억을 점검해요.');
 renderRoundCompletion(c,'todayCompletion');renderRoundStart();
 // Archived legacy work stays accessible, but a new day never replaces the current round.
 if(typeof renderDayChoice==='function')renderDayChoice(saved);
 return true;
}
function renderRoundCompletion(learner,prefix){
 const box=$(prefix);if(!box)return false;
 const done=roundRowsFor(learner).filter(r=>r.completed&&r.date===today());
 box.classList.toggle('hidden',!done.length);
 if(!done.length){$(prefix+'Detail').textContent='';return true}
 const latest=done[0];
 $(prefix+'Title').textContent=latest.reason==='grading_pending'?'미채점 답안이 보관된 회차가 있어요':latest.reason==='time_limit'?'오늘 학습 25분 종료 · 미숙달 어휘는 다음 회차에서 복습':'오늘 학습을 완료 하였습니다';
 $(prefix+'Detail').textContent='오늘 끝낸 회차 '+done.length+'개 (최근: '+latest.number+'회차) · 오늘 총 '+studyHistory.formatStudyTime(studyHistory.dailyStudyTime(learner,learner.activeLesson))+' · 다음 회차도 시작할 수 있어요.';
 return true;
}

function currentReadingPractice(active){
 const extra=active.supplementalReadings?.at(-1);
 return extra&&!extra.completed?extra:active.readingPractice;
}
function renderReadingPractice(){
 const active=session;if(!active||active.completed||!studyHistory.isBreadthRound(active))return;
 const saved=currentReadingPractice(active);if(!saved)return;
 const passage=saved.passage||readingPassageById(saved.id);
 if(!passage||saved.policy!==READING_EXPOSURE_POLICY){saved.completed=true;checkpointSession();localSave();cloudSave();show('learn');finishStudyRoundBoundary();return}
 if(saved.completed){show('learn');finishStudyRoundBoundary();return}
 const c=state.users[active.profile],newExposure=saved.firstExposure&&!(c.readingSeen||[]).includes(saved.id);
 if(newExposure)c.readingSeen=[...(c.readingSeen||[]),saved.id];
 const step=Math.max(0,Math.min(passage.tasks.length-1,Number(saved.step)||0));
 const q=passage.tasks[step],answered=(saved.answers||[]).find(a=>a.index===step);
 beginLearningWindow('reading:'+active.lessonId+':'+saved.id+':'+step);
 $('readingCounter').textContent=(active.roundNumber?active.roundNumber+'회차 · ':'')+(saved!==active.readingPractice?'보충 독해 ':saved.firstExposure?'오늘 어휘와 연결한 새 글 ':'어휘 확장 ')+(step+1)+' / '+passage.tasks.length+'번째 문제';
 $('readingGuide').textContent='짧은 글을 읽고 답을 고르는 데 필요한 단서를 찾아보세요.';
 $('readingTopic').textContent=passage.topic;
 $('readingText').textContent=passage.passage;
 $('readingWords').classList.toggle('hidden',!passage.words.length);
 $('readingWords').textContent=passage.words.length?'글에서 만난 단어: '+passage.words.join(' · '):'';
 $('readingPrompt').textContent=q.prompt;$('readingOptions').innerHTML='';
 $('readingOptions').setAttribute?.('aria-label','어휘 이해 문제 선택지');
 $('readingReviewDraft')?.classList.add('hidden');
 $('readingPreviousReviewDraft')?.classList.add('hidden');
 for(let i=0;i<q.options.length;i++){
  const b=document.createElement('button');b.type='button';b.className='option';b.textContent=(i+1)+'번 · '+q.options[i];
  if(answered){b.disabled=true;if(i===q.correct)b.classList.add('correct');else if(i===answered.choice&&!answered.correct)b.classList.add('wrong')}
  else b.onclick=()=>answerReadingPractice(i);
  $('readingOptions').appendChild(b);
 }
 $('readingFeedback').className=answered?'feedback '+(answered.correct?'good':'bad'):'feedback hidden';
 $('readingFeedback').textContent=answered?(answered.correct?'○ 뜻을 이해했어요. ':'정답은 '+(q.correct+1)+'번이에요. ')+q.explanation:'';
 $('readingNext').classList.toggle('hidden',!answered);
 $('readingNext').textContent=step===passage.tasks.length-1?'어휘 학습 계속':'다음 독해 문제';
 checkpointSession();localSave();if(newExposure)cloudSave();
}
function answerReadingPractice(choice){
 const active=session;
 if(!studyHistory.isBreadthRound(active)||active.completed||active.minimumReview)return;
 const saved=currentReadingPractice(active);if(!saved||saved.completed)return;
 const passage=saved.passage||readingPassageById(saved.id),step=Number(saved.step)||0,q=passage?.tasks[step];
 if(!q||saved.answers?.some(a=>a.index===step)||!Number.isInteger(choice)||choice<0||choice>=q.options.length)return;
 saved.answers=saved.answers||[];
 saved.answers.push({index:step,word:q.word,choice,correct:choice===q.correct,answeredAt:Date.now()});
 if(saved.firstExposure){
  const c=state.users[active.profile];
  c.readingChecks=[...(c.readingChecks||[]),{id:saved.id,index:step,correct:choice===q.correct,day:today()}].slice(-120);
 }
 renderReadingPractice();checkpointSession();localSave();cloudSave();
}
function nextReadingPractice(){
 const active=session;
 if(!studyHistory.isBreadthRound(active)||active.completed)return;
 if(active.minimumReview){
  if(stopAtDailyLimit())return;
  const progress=active.minimumReviewProgress;
  if(progress.finalWord){
   if(progress.submitted)return;
   if(!progress.drafts[progress.finalWord.w]?.trim()){
    $('readingFeedback').className='feedback';$('readingFeedback').textContent='어휘를 넣어 문장 하나를 써 보세요.';
    $('readingReviewDraft').focus();return;
   }
   progress.submitted=true;
   if(stopAtDailyLimit())return;
  }else if(progress.revealed){
   progress.question=null;progress.revealed=false;
  }else progress.revealed=true;
  renderMinimumReview(active);window.scrollTo(0,0);return;
 }
 const saved=currentReadingPractice(active);if(!saved||saved.completed)return;
 const passage=saved.passage||readingPassageById(saved.id),step=Number(saved.step)||0;
 if(!passage||!saved.answers?.some(a=>a.index===step))return;
 if(step+1<passage.tasks.length){
  saved.step=step+1;checkpointSession();localSave();cloudSave();renderReadingPractice();return;
 }
 if(!saved.exposureRecorded){
  for(const word of passage.words)recordedExposure(state.users[active.profile],word,today());
  saved.exposureRecorded=true;
 }
 saved.completed=true;saved.step=passage.tasks.length;
 checkpointSession();localSave();cloudSave();
 show('learn');if(session===active&&!active.completed)renderQuestion();
}
function roundAttemptResults(active,word){
 if(!studyHistory.isStudyRound(active)||!studyHistory.roundUnfinished(active).some(w=>w.w===word))return active.results;
 const last=active.results.findLastIndex(r=>r.word===word&&usageCompleted([r]).has(word));
 return active.results.slice(last+1);
}
function appendBreadthReinforcement(active){
 if(active.sentenceCyclePolicy){ensureUsageContinuation(active);return active.preparation.plans.length>current}
 const p=active.preparation;
 const pending=new Set((active.gradingQueue||[]).filter(j=>['pending','ready','sending'].includes(j.status)).map(j=>j.word));
 const queued=new Set(p.plans.slice(current).map(plan=>plan.w.w));
 const unfinished=studyHistory.roundUnfinished(active);
 let candidates=unfinished.filter(w=>!pending.has(w.w)&&!queued.has(w.w)&&!wordOnCooldown(child(),w.w));
 let additional=false;
 if(!unfinished.length){
  // Already-correct targets are finished for this round, even if an earlier
  // attempt was wrong. Fill the remaining time with other learned vocabulary.
  const attempted=new Set([...active.baseWords.map(w=>w.w),...active.results.map(r=>r.word)]);
  const catalog=new Map([...WORDS,...(p.practicePool||[]).map(q=>q.w)].filter(Boolean).map(w=>[w.w,w]));
  candidates=[...catalog.values()].filter(w=>{
   const st=child().words[w.w];
   return !wordOnCooldown(child(),w.w)&&!attempted.has(w.w)&&!pending.has(w.w)&&!queued.has(w.w)&&isLearningTarget(w)&&inTargetBand(w,child().difficulty)&&(st?.seen>0||st?.introducedAt);
  }).sort((a,b)=>String(child().words[a.w]?.lastFeedbackDate||'').localeCompare(String(child().words[b.w]?.lastFeedbackDate||''))||a.w.localeCompare(b.w));
  additional=true;
 }
 if(!candidates.length)return false;
 candidates.sort((a,b)=>active.results.findLastIndex(r=>r.word===a.w)-active.results.findLastIndex(r=>r.word===b.w));
 const w=candidates[0],last=active.results.findLast(r=>r.word===w.w),index=p.plans.length;
 const original=additional?{}:p.plans.find(plan=>plan.w.w===w.w)||{};
 const type=additional?'subjective_recall':last?.type==='subjective_use'?'subjective_recall':last?.type?.startsWith('mc_')?'subjective_recall':'mc_usage';
 const plan={...original,id:String(index),w,type,stage:type==='subjective_recall'?'check':'bridge',taskDemand:original.taskDemand||'standard',supportLevel:wordState(w.w).supportLevel||0,roundReinforcement:true,review:true,practiceOnly:true,levelEligible:false,firstLearning:false,needsCard:false,remedial:!additional,allowBankTypeFallback:true};
 if(additional){active.baseWords.push(w);p.baseWords=active.baseWords}
 p.append([plan]);active.target=p.plans.length;p.pump();return true;
}
function appendRoundReinforcement(active){
 if(studyHistory.isBreadthRound(active))return appendBreadthReinforcement(active);
 const words=active.baseWords.filter(w=>isLearningTarget(w));if(!words.length)return false;
 const errors=new Set(active.results.filter(r=>!r.excludedFromVocabulary&&Number.isFinite(r.credit)&&r.credit<1).map(r=>r.word));
 const pool=errors.size?words.filter(w=>errors.has(w.w)):words;
 const ordered=(pool.length?pool:words).slice().sort((a,b)=>active.results.findLastIndex(r=>r.word===a.w)-active.results.findLastIndex(r=>r.word===b.w));
 const w=ordered[0],p=active.preparation,index=p.plans.length,original=p.plans.find(plan=>plan.w.w===w.w);
 const last=active.results.findLast(r=>r.word===w.w);
 const weak=wordState(w.w),earlier=(active.results||[]).filter(r=>r.word===w.w&&!r.excludedFromVocabulary);
 const written=p.plans.filter(x=>x.roundReinforcement&&x.type==='subjective_use').length;
 // Most new follow-ups are a one-word recall or a different-context choice;
 // only repeatedly confused vocabulary receives a bounded free sentence.
 const deep=studyHistory.isBreadthRound(active)&&earlier.length>=2&&Number(weak.wrong)>=2&&written<2;
 const type=studyHistory.isBreadthRound(active)
  ?(deep?'subjective_use':last?.type?.startsWith('mc_')?'subjective_recall':'mc_usage')
  :(last?.type==='subjective_use'?'mc_usage':'subjective_use');
 p.append([{...original,id:String(index),w,type,stage:type==='subjective_use'?'use':'bridge',roundReinforcement:true,review:true,practiceOnly:true,levelEligible:false,firstLearning:false,needsCard:false,remedial:true,allowBankTypeFallback:true}]);
 active.target=p.plans.length;p.pump();return true;
}
function continueWhileGrading(active){
 if(!active||active.completed||activeTime(active)>=studyHistory.ROUND_MAX_MS)return false;
 if(!(active.gradingQueue||[]).some(j=>['pending','sending'].includes(j.status)))return false;
 // A ready result keeps its existing feedback delivery priority.
 appendReadyGrades(active);
 if(current<active.preparation.plans.length)return true;
 if(active.guidedPolicy===GUIDED_LEARNING_POLICY)return false;
 if(appendStudyTopup(active))return true;
 const p=active.preparation;
 const waiting=(active.gradingQueue||[]).filter(j=>['pending','sending'].includes(j.status)).sort((a,b)=>
  p.plans.findLastIndex(plan=>plan.gradingBridge&&plan.w.w===a.word)-p.plans.findLastIndex(plan=>plan.gradingBridge&&plan.w.w===b.word));
 for(const job of waiting){
  // Waiting for one paid grade must never turn into hundreds of bank repeats.
  const bridges=p.plans.filter(plan=>plan.gradingBridge&&plan.w.w===job.word);
  if(bridges.length>=2)continue;
  const usedSignatures=new Set([...p.ready.values()].filter(q=>q.w?.w===job.word).map(q=>q.signature).filter(Boolean));
  const source=(p.practicePool||[]).filter(q=>q.w?.w===job.word&&q.type?.startsWith('mc_')&&q.opts?.length===5&&!usedSignatures.has(q.signature))
   .sort((a,b)=>[...p.ready.values()].filter(q=>q.signature===a.signature).length-[...p.ready.values()].filter(q=>q.signature===b.signature).length)[0];
  if(!source)continue;
  const original=p.plans[job.index];if(!original)continue;
  const index=p.plans.length,plan={...original,id:String(index),type:source.type,stage:'bridge',taskDemand:source.taskDemand,
   firstLearning:false,needsCard:false,review:true,practiceOnly:true,levelEligible:false,gradingBridge:true,roundReinforcement:true};
  const q={...source,w:plan.w,label:'채점 중 쓰임 연습',stage:'bridge',review:true,practiceOnly:true,needsCard:false,learningCard:null};
  if(!validPreparedQuestion(q,plan))continue;
  p.append([plan]);p.ready.set(index,q);active.target=p.plans.length;p.notify();return true;
 }
 return false;
}
function appendGuidedWriting(active){
 const p=active.preparation;
 for(const word of active.newWords||[]){
  if(p.plans.some(plan=>plan.w.w===word&&plan.type==='subjective_use'))continue;
  const initial=p.plans.find(plan=>plan.w.w===word);
  if(!initial)continue;
  const index=p.plans.length;
  const plan={...initial,id:String(index),type:'subjective_use',stage:'use',taskDemand:'standard',firstLearning:false,needsCard:false,review:true,practiceOnly:true,levelEligible:false};
  const question=localPracticeQuestion(plan,child());
  if(!question)continue;
  p.append([plan]);p.ready.set(index,question);
 }
 active.target=p.plans.length;p.notify();
 if(current>=active.target)return false;
 checkpointSession();localSave();cloudSave();
 return true;
}
function practiceContent(q){
 const text=s=>String(s||'').normalize('NFKC').replace(/\s+/g,' ').trim();
 return JSON.stringify([text(q.q),text(q.ctx),(q.opts||[]).map(o=>text(o.t)).sort()]);
}
const MASTERY_DUE_SENTENCES=3;
function masteryPlan(word,index,kind,extra={}){
 const writing=kind==='sentence';
 return {id:String(index),w:word,type:writing?'subjective_use':'mc_usage',stage:writing?'use':'bridge',
  taskDemand:'standard',needsCard:false,firstLearning:false,review:true,practiceOnly:false,levelEligible:false,
  answerSlot:index%5,masteryKind:kind,...extra};
}
function chooseMasteryChoice(p,plan,learner,contextOnly=false){
 const ready=[...p.ready.values()];
 const types=plan.remedial||plan.masteryExtra?['mc_context','mc_usage']:['mc_usage','mc_context'];
 for(const type of types){
  const trial={...plan,type};
  const question=localPracticeQuestion(trial,{...learner,difficulty:p.difficulty||learner.difficulty},p.practicePool||[],ready,p.account);
  if(question&&(!contextOnly||question.ctx?.trim())&&!ready.some(q=>practiceContent(q)===practiceContent(question)))return {plan:trial,question};
 }
 if(contextOnly)return null;
 const history=learner.words?.[plan.w.w]?.problemHistory||[];
 const question=masteryChoiceQuestion(plan,WORDS,[...history,...ready],learner.recentProblems||[]);
 return question?{plan,question}:null;
}
function dueMasteryWords(learner,day){
 return WORDS.filter(w=>isLearningTarget(w)&&w.d?.trim()&&sentenceMasteryDue(learner.words[w.w],day))
  .sort((a,b)=>sentenceMasterySchedule(learner.words[a.w]).due.localeCompare(sentenceMasterySchedule(learner.words[b.w]).due)||a.w.localeCompare(b.w));
}
function prepareMasteryRound(p,learner){
 if(p.plans.every(plan=>plan.masteryKind))return;
 const day=today(),assigned=new Set(p.plans.map(plan=>plan.w.w));
 const due=dueMasteryWords(learner,day).filter(w=>!assigned.has(w.w));
 const plans=p.plans.slice(),ready=new Map(p.ready);
 const practicePool=[...(p.practicePool||[]),...(p.supplementalChoices||[]),...(p.spareChoices||[])];
 const source={...p,ready,practicePool};
 const replacements=new Map(),additions=[];
 for(const [i,original] of p.plans.entries()){
  const oldQuestion=ready.get(i);
  if(original.review&&sentenceMasteryDue(learner.words[original.w.w],day)){
   const plan=masteryPlan(original.w,i,'sentence',{masteryDeferred:true,masteryRecheck:true});
   plans[i]=plan;ready.set(i,localPracticeQuestion(plan,learner));continue;
  }
  const word=original.review&&due[0]&&!original.carryoverPolicy&&!original.coveragePolicy?due.shift():null;
  if(word){
   const plan=masteryPlan(word,i,'sentence',{masteryDeferred:true,masteryRecheck:true});
   const question=localPracticeQuestion(plan,learner);
   plans[i]=plan;ready.set(i,question);replacements.set(original.w.w,word);
   continue;
  }
  if(oldQuestion?.opts?.length&&!oldQuestion.open){
   plans[i]={...original,masteryKind:'choice'};continue;
  }
  const candidate=chooseMasteryChoice(source,{...original,type:'mc_usage',needsCard:false,masteryKind:'choice',answerSlot:i%5},learner);
  if(!candidate)throw new Error('이 어휘의 객관식 문제를 준비하고 있어요.');
  plans[i]=candidate.plan;ready.set(i,candidate.question);
 }
 const dueSentences=plans.filter(plan=>plan.masteryKind==='sentence').length;
 for(const word of due.slice(0,Math.max(0,MASTERY_DUE_SENTENCES-dueSentences))){
  const plan=masteryPlan(word,plans.length+additions.length,'sentence',{masteryDeferred:true,masteryRecheck:true});
  ready.set(Number(plan.id),localPracticeQuestion(plan,learner));additions.push(plan);
 }
 // Daily order: short recall of recently finished words, due sentence reviews,
 // then today's choices. Sentences for today's words follow by mastery, not time.
 const taken=new Set([...plans,...additions].map(plan=>plan.w.w));
 const early=[];
 for(const word of earlyCheckWords(learner,day,taken)){
  const check=earlyCheckDue(learner.words[word.w],day);
  const base=masteryPlan(word,plans.length+additions.length+early.length,'early',{earlyCheck:check.kind,practiceOnly:true});
  const item=check.type==='subjective_recall'
   ?(()=>{const plan={...base,type:'subjective_recall',stage:'check'};const question=localPracticeQuestion(plan,learner,practicePool,[...ready.values()],p.account);return question?{plan:{...plan,type:question.type},question}:null})()
   :chooseMasteryChoice(source,base,learner,true)||chooseMasteryChoice(source,base,learner);
  if(item){early.push(item.plan);ready.set(Number(item.plan.id),item.question)}
 }
 const all=[...plans,...additions,...early].map((plan,index)=>({plan,question:ready.get(Number(plan.id??index))??ready.get(index)}));
 const rank=plan=>plan.masteryKind==='early'?0:plan.masteryKind==='sentence'?1:2;
 const ordered=all.filter(e=>e.question).sort((a,b)=>rank(a.plan)-rank(b.plan));
 p.plans=[];p.jobs=[];p.ready=new Map();
 const final=ordered.map(({plan},index)=>({...plan,id:String(index)}));
 ordered.forEach(({question},index)=>p.ready.set(index,question));
 p.practicePool=practicePool;p.append(final);p.baseCount=final.length;
 p.baseWords=[...p.baseWords.map(w=>replacements.get(w.w)||w),...additions.map(plan=>plan.w)];
 p.queue.length=0;
 p.notify();
}
const BACKLOG_RECALL_OFFSET=.3,BACKLOG_RECALL_MIN=.6,CHALLENGE_MIN=2,CHALLENGE_EVERY=4,CHALLENGE_MAX=6,CHALLENGE_ABOVE=[.5,1.5];
function earlyCheckWords(learner,day,taken=new Set()){
 return WORDS.filter(w=>isLearningTarget(w)&&w.d?.trim()&&!taken.has(w.w)&&earlyCheckDue(learner.words[w.w],day))
  .sort((a,b)=>(earlyCheckDue(learner.words[a.w],day).kind==='d1'?0:1)-(earlyCheckDue(learner.words[b.w],day).kind==='d1'?0:1)||
   String(learner.words[a.w].sentenceMastery.day).localeCompare(String(learner.words[b.w].sentenceMastery.day))||spreadTie(day,a)-spreadTie(day,b))
  .slice(0,EARLY_CHECK_LIMIT);
}
function appendMasteryStep(active,elapsed,whileGrading=false){
 const p=active.preparation,c=state.users[active.profile],work=masteryWork(active);
 const grading=new Set((active.gradingQueue||[]).filter(j=>j.status!=='applied').map(j=>j.word));
 const catalog=new Map([...WORDS,...active.baseWords].map(w=>[w.w,w]));
 const add=({plan,question})=>{
  p.append([plan]);p.ready.set(Number(plan.id),question);active.target=p.plans.length;p.notify();
 };
 const targeted=new Set(active.baseWords.map(w=>w.w));
 const retry=names=>{
  for(const name of names){
   const word=catalog.get(name);if(!word)continue;
   const plan=masteryPlan(word,p.plans.length,'choice',{remedial:true,masteryExtra:!targeted.has(name)});
   const candidate=chooseMasteryChoice(p,plan,c);
   if(candidate){add(candidate);return true}
  }
  return false;
 }
 const exposures=new Map();
 for(const plan of p.plans)exposures.set(plan.w.w,(exposures.get(plan.w.w)||0)+1);
 // Spare time goes to overdue reviews first, the longest-unseen words first.
 // Direct recall when it is likely to succeed, a choice question otherwise.
 const backlogStep=()=>{
  const used=new Set(p.plans.map(plan=>plan.w.w));
  for(const name of reviewBacklog(c,today(),24)){
   const word=catalog.get(name);
   if(!word?.d?.trim()||used.has(name)||grading.has(name))continue;
   const plan=masteryPlan(word,p.plans.length,'choice',{backlogReview:true,masteryExtra:!targeted.has(name)});
   const recall=predictedRecall(c.difficulty,wordDifficulty(c,word)+BACKLOG_RECALL_OFFSET)>=BACKLOG_RECALL_MIN;
   const question=recall?localPracticeQuestion({...plan,type:'subjective_recall',stage:'check'},c,p.practicePool||[],[...p.ready.values()],p.account):null;
   const candidate=question?{plan:{...plan,type:question.type,stage:'check',recallFormat:true},question}:chooseMasteryChoice(p,plan,c);
   if(candidate){add(candidate);return true}
  }
  return false;
 };
 // Challenge words: unseen vocabulary 0.5–1.2 above the current estimate, as
 // a choice, so the estimate can rise even on days of mostly review. Two per
 // round, then one in every four spare-time items, at most six.
 const fills=p.plans.filter(plan=>plan.backlogReview||plan.challenge||plan.practiceOnly&&plan.masteryKind==='choice').length;
 const challenges=p.plans.filter(plan=>plan.challenge).length;
 const challengeStep=()=>{
  if(challenges>=CHALLENGE_MAX||challenges>=CHALLENGE_MIN&&fills%CHALLENGE_EVERY!==CHALLENGE_EVERY-1)return false;
  const used=new Set(p.plans.map(plan=>plan.w.w)),level=Number(c.difficulty)||2;
  const eligible=WORDS.filter(word=>{
   const st=c.words[word.w],b=wordDifficulty(c,word);
   return !used.has(word.w)&&word.d?.trim()&&isLearningTarget(word)&&!st?.seen&&!st?.introducedAt&&b>=level+CHALLENGE_ABOVE[0]&&b<=level+CHALLENGE_ABOVE[1];
  });
  const preceding=p.plans.map(plan=>plan.w);
  const approved=new Set((p.practicePool||[]).filter(q=>q.opts?.length&&q.ctx?.trim()).map(q=>q.w.w));
  for(const word of diverseVocabulary(eligible.filter(w=>approved.has(w.w)),c,12,preceding,active.lessonId+':challenge')){
   const plan=masteryPlan(word,p.plans.length,'choice',{challenge:true,masteryExtra:true});
   const candidate=chooseMasteryChoice(p,plan,c,true);
   if(candidate){add(candidate);return true}
  }
  for(const word of diverseVocabulary(eligible,c,12,preceding,active.lessonId+':challenge')){
   const plan=masteryPlan(word,p.plans.length,'choice',{challenge:true,masteryExtra:true});
   const candidate=chooseMasteryChoice(p,plan,c);
   if(candidate){add(candidate);return true}
  }
  return false;
 };
 const differentChoice=()=>{
  if(challengeStep()||backlogStep())return true;
  const used=new Set(p.plans.map(plan=>plan.w.w));
  const unresolved=new Set(work.choice);
  const eligible=WORDS.filter(word=>{
   const st=c.words[word.w];
   return !used.has(word.w)&&!unresolved.has(word.w)&&isLearningTarget(word)&&inTargetBand(word,c.difficulty)&&
    (st?.seen||st?.introducedAt)&&(!st.sentenceMastery||st.sentenceMastery.stage==='learning');
  });
  const preceding=p.plans.filter(plan=>!plan.masteryDeferred).map(plan=>plan.w);
  const approved=new Set((p.practicePool||[]).filter(q=>q.opts?.length&&q.ctx?.trim()).map(q=>q.w.w));
  const prepared=diverseVocabulary(eligible.filter(w=>approved.has(w.w)),c,16,preceding,active.lessonId);
  for(const word of prepared){
   const plan=masteryPlan(word,p.plans.length,'choice',{masteryExtra:!targeted.has(word.w),practiceOnly:true});
   const candidate=chooseMasteryChoice(p,plan,c,true);
   if(candidate){add(candidate);return true}
  }
  for(const word of diverseVocabulary(eligible,c,32,preceding,active.lessonId)){
   const plan=masteryPlan(word,p.plans.length,'choice',{masteryExtra:!targeted.has(word.w),practiceOnly:true});
   const candidate=chooseMasteryChoice(p,plan,c);
   if(candidate){add(candidate);return true}
  }
  const attempts=new Map();
  for(const plan of p.plans)if(plan.masteryKind==='choice')attempts.set(plan.w.w,(attempts.get(plan.w.w)||0)+1);
  const recent=new Set(active.results.filter(r=>!r.excludedFromVocabulary).slice(-2).map(r=>r.word));
  const practiced=work.writing.filter(item=>!item.recheck&&!unresolved.has(item.word.w)&&!grading.has(item.word.w)&&(exposures.get(item.word.w)||0)<DAILY_EXPOSURE_CAP&&(!unresolved.size||!recent.has(item.word.w)))
   .sort((a,b)=>(attempts.get(a.word.w)||0)-(attempts.get(b.word.w)||0));
  for(const {word} of practiced){
   const plan=masteryPlan(word,p.plans.length,'choice',{practiceOnly:true});
   const candidate=chooseMasteryChoice(p,plan,c);
   if(candidate){add(candidate);return true}
  }
  return false;
 };
 // A slow sentence grade must not leave the learner on a waiting screen:
 // keep practising other learning-stage words until the result arrives.
 if(whileGrading)return elapsed<studyHistory.ROUND_MAX_MS&&differentChoice();
 if(work.choice.length){
  const spaced=spacedMasteryRetries(active,work.choice);
  return retry(spaced.ready)||(spaced.waiting.length>0&&differentChoice())||retry(spaced.waiting);
 }
 // Sentences start once a word passed its choice, not after a fixed time. Two
 // other items in between keep the sentence a real retrieval, not a copy.
 const spaced=work.writing.filter(item=>item.recheck||spacedMasteryRetries(active,[item.word.w]).ready.length);
 if(work.writing.length&&!spaced.length&&differentChoice())return true;
 const target=spaced.find(item=>item.recheck)||spaced[0]||work.writing.find(item=>item.recheck)||work.writing[0];
 // Everything finished before the 20-minute minimum: practise learning-stage
 // vocabulary instead of adding new words.
 if(!target)return elapsed<studyHistory.ROUND_MIN_MS&&differentChoice();
 const plan=masteryPlan(target.word,p.plans.length,'sentence',{masteryRecheck:target.recheck});
 const question=localPracticeQuestion(plan,c);
 if(!question)return false;
 add({plan,question});return true;
}
function renderMasterySummary(active){
 active.masterySummary=true;
 show('reading');if(active.completed)return;
 beginLearningWindow('review:'+active.lessonId+':sentence-summary');
 if(active.completed)return;
 $('readingCounter').textContent=active.roundNumber+'회차 · 문장 만들기 확인';
 $('readingGuide').textContent='통과한 문장을 다시 읽으며 실제 학습 20분을 채우면 마쳐요.';
 $('readingTopic').textContent='내가 만든 문장';
 $('readingText').textContent=active.results.filter(r=>r.masteryKind==='sentence'&&r.credit>=1&&r.contextSuccess&&!r.revealed&&!r.hintUsed&&!r.copiedExample).map(r=>r.rawAnswer).filter(Boolean).join('\n');
 for(const id of ['readingWords','readingPrompt','readingReviewDraft','readingPreviousReviewDraft','readingFeedback','readingNext'])$(id).classList.add('hidden');
 $('readingOptions').replaceChildren();
 checkpointSession();localSave();cloudSave();
}
function guidedReviewMisses(active){
 const latest=new Map(active.results.filter(r=>!r.minimumPractice&&!r.excludedFromVocabulary&&Number.isFinite(r.credit)).map(r=>[r.word,r]));
 return new Map([...latest].filter(([,r])=>r.credit<1||r.hintUsed||r.revealed||r.copiedExample));
}
function appendGuidedMinimumPractice(active){
 const p=active.preparation,index=p.plans.length,ready=[...p.ready.values()];
 const learner={...child(),difficulty:p.difficulty||child().difficulty};
 const practiced=new Set(p.plans.filter(plan=>plan.minimumPractice).map(plan=>plan.w.w));
 const pending=new Set((active.gradingQueue||[]).filter(job=>job.status!=='applied').map(job=>job.word));
 const misses=guidedReviewMisses(active);
 const displayed=new Set(ready.map(practiceContent));
 for(const w of active.baseWords){
  const miss=misses.get(w.w);
  if(!miss||practiced.has(w.w)||pending.has(w.w)||!isLearningTarget(w))continue;
  const pool=(p.practicePool||[]).filter(q=>q.w?.w===w.w&&q.type!==miss.type&&['mc_context','mc_usage'].includes(q.type));
  for(const source of pool){
   const plan={id:String(index),w,type:source.type,stage:'bridge',taskDemand:source.taskDemand,minimumPractice:true,
    review:true,practiceOnly:true,levelEligible:false,remedial:true,firstLearning:false,needsCard:false,answerSlot:index%5};
   // The bank may supply an approved fallback from an earlier round. The
   // current round's passage and question checks still apply to that item.
   const history=source.repeatedRemediation&&authoredQuestionValid(source,active.account)?{difficulty:learner.difficulty,words:{}}:learner;
   const item=localPracticeQuestion(plan,history,[source],ready,active.account);
   if(!item||displayed.has(practiceContent(item)))continue;
   p.append([plan]);p.ready.set(index,item);active.target=p.plans.length;p.notify();return true;
  }
 }
 return false;
}
function continueGuidedReading(active){
 const saved=active.supplementalReadings??=[];
 if(!saved.length||saved.at(-1).completed){
  const seen=Object.fromEntries([...(child().readingSeen||[]),active.readingPractice?.id,...saved.map(p=>p.id)].filter(Boolean).map(id=>[id,true]));
  const misses=guidedReviewMisses(active);
  const corrected=new Set(active.preparation.plans.filter(plan=>plan.minimumPractice).map(plan=>plan.w.w));
  const focus=active.baseWords.filter(w=>misses.has(w.w)&&!corrected.has(w.w));
  const passage=chooseGuidedReading(focus,seen,active.lessonId)||chooseSupplementalReading(active.baseWords,seen,active.lessonId);
  if(!passage)return false;
  saved.push(prepareGuidedReading(passage));
 }
 show('reading');renderReadingPractice();return true;
}
const FINAL_SENTENCE_START_MS=studyHistory.ROUND_MIN_MS-60*1000;
const MINIMUM_REVIEW_POLICY='distinct-review-then-final-sentence';
function minimumReviewWords(active){return active.baseWords.filter(w=>isLearningTarget(w)&&w.d?.trim())}
function needsFinalSentence(active){
 return !!(active.minimumReviewProgress&&!active.minimumReviewProgress.submitted&&minimumReviewWords(active).length);
}
function takeMinimumReviewWord(active,progress,targets){
 const learner=state.users[active.profile],used=new Set(progress.reviewed);
 const catalog=new Map([...WORDS,...targets].map(w=>[w.w,w]));
 const seenDefinitions=new Set(progress.reviewed.map(word=>catalog.get(word)?.d?.trim()));
 const assigned=new Set(targets.map(w=>w.w));
 for(const word of [...catalog.values()].sort((a,b)=>Number(assigned.has(a.w))-Number(assigned.has(b.w)))){
  const learned=learner.words[word.w],definition=word.d?.trim();
  if(!definition||definition.includes(word.w)||used.has(word.w)||seenDefinitions.has(definition)||!isLearningTarget(word))continue;
  if(!assigned.has(word.w)&&(!(learned?.seen>0||learned?.introducedAt)||!inTargetBand(word,learner.difficulty)))continue;
  progress.reviewed.push(word.w);
  return {w:word.w,d:definition};
 }
 return null;
}
function renderMinimumReview(active){
 active.minimumReview=true;
 if(!$('reading').classList.contains('active'))show('reading');
 if(active.completed||active.waitingForGradeResults)return;
 const words=minimumReviewWords(active),previous=active.minimumReviewProgress;
 if(previous?.policy!==MINIMUM_REVIEW_POLICY){
  active.minimumReviewProgress={policy:MINIMUM_REVIEW_POLICY,reviewed:[],drafts:{...previous?.drafts},draft:previous?.draft||''};
 }
 const progress=active.minimumReviewProgress;
 if(!progress.finalWord){
  if(activeTime(active)<FINAL_SENTENCE_START_MS)progress.question??=takeMinimumReviewWord(active,progress,words);
  if(!progress.question||activeTime(active)>=FINAL_SENTENCE_START_MS){
   const misses=guidedReviewMisses(active);
   const word=words.find(w=>misses.has(w.w)&&!progress.drafts[w.w]?.trim())
    ||words.find(w=>!progress.drafts[w.w]?.trim())||words[0];
   if(word)progress.finalWord={w:word.w};
  }
 }
 const writingWord=progress.finalWord,reviewWord=writingWord?null:progress.question;
 const key=writingWord?'sentence:'+writingWord.w:reviewWord?'recall:'+reviewWord.w:'idle';
 beginLearningWindow('review:'+active.lessonId+':'+key);
 if(active.completed||active.waitingForGradeResults)return;
 $('readingCounter').textContent=active.roundNumber+'회차 · '+(writingWord?'마지막 문장 만들기':'보충 복습');
 $('readingGuide').textContent=writingWord?'배운 어휘 하나로 만든 문장을 저장하면 학습을 마칠 수 있어요.':reviewWord?'아래 뜻에 맞는 어휘를 떠올린 뒤 정답을 확인하세요. 마지막 문제는 문장 만들기예요.':'복습할 어휘를 확인 중이에요.';
 $('readingTopic').textContent=writingWord?'마지막 문제':'뜻 보고 어휘 떠올리기';
 $('readingText').textContent=reviewWord?.d||'';
 $('readingPrompt').textContent=writingWord?sentenceWritingTask(writingWord.w).prompt:reviewWord?'이 뜻에 맞는 어휘는 무엇일까요?':'';
 $('readingWords').classList.add('hidden');
 $('readingWords').textContent='';
 const feedback=writingWord&&progress.submitted?'문장을 저장했어요. 읽고 다듬으며 실제 학습 20분을 채우면 마쳐요.':reviewWord&&progress.revealed?'정답은 ‘'+reviewWord.w+'’예요.':'';
 $('readingFeedback').className=feedback?'feedback good':'feedback hidden';
 $('readingFeedback').textContent=feedback;
 const next=$('readingNext');
 next.classList.toggle('hidden',(!writingWord&&!reviewWord)||!!progress.submitted);
 next.textContent=writingWord?'문장 저장하고 마무리':progress.revealed?'다음 문제':'정답 보기';
 const draft=$('readingReviewDraft');
 if(draft){
  draft.classList.toggle('hidden',!writingWord);
  draft.dataset.word=writingWord?.w||'';
  draft.value=writingWord?(progress.drafts?.[writingWord.w]||''):'';
 }
 const previousDraft=$('readingPreviousReviewDraft');
 if(previousDraft){
  const showPrevious=writingWord&&progress.draft?.trim();
  previousDraft.classList.toggle('hidden',!showPrevious);
  if(!showPrevious)previousDraft.open=false;
  $('readingPreviousReviewText').textContent=showPrevious?progress.draft:'';
 }
 $('readingOptions').replaceChildren();
 checkpointSession();localSave();cloudSave();
}
function finishStudyRoundBoundary(){
 const active=session;if(!active||active.completed)return;
 pauseLearningClock();
 active.minimumReview=false;
 active.masterySummary=false;
 if(!active.masteryPolicy&&active.guidedPolicy===GUIDED_LEARNING_POLICY&&current>=active.target&&activeTime(active)<studyHistory.ROUND_MAX_MS&&appendGuidedWriting(active)){
  show('learn');renderQuestion();return;
 }
 if(studyHistory.isBreadthRound(active)&&active.readingPractice&&!active.readingPractice.completed&&current>=active.target&&active.results.length>=active.preparation.baseCount&&activeTime(active)<studyHistory.ROUND_MAX_MS){
  show('reading');renderReadingPractice();return;
 }
 const elapsed=activeTime(active),status=studyHistory.roundState(active,elapsed);
 if(active.masteryPolicy&&current>=active.target&&!status.pending&&!status.shouldEnd){
  if(appendMasteryStep(active,elapsed)){show('learn');renderQuestion();return}
  if(status.complete){renderMasterySummary(active);return}
 }
 const finalSentence=status.shouldEnd?needsFinalSentence(active):active.minimumReviewProgress?.finalWord;
 if(finalSentence&&current>=active.target&&elapsed<studyHistory.ROUND_MAX_MS){
  renderMinimumReview(active);return;
 }
 if(status.shouldEnd){completeStudyRound(status.reason);return}
 if(!active.masteryPolicy&&active.guidedPolicy===GUIDED_LEARNING_POLICY&&current>=active.target&&activeTime(active)<studyHistory.ROUND_MIN_MS){
  if(active.supplementalReadings?.at(-1)?.completed!==false&&appendGuidedMinimumPractice(active)){
   show('learn');renderQuestion();return;
  }
  if(!continueGuidedReading(active))renderMinimumReview(active);
  return;
 }
 if(status.unfinished.length||status.pending){
  ensureUsageContinuation(active);active.preparation.pump();
  if(current<active.target&&current<active.queue.length){show('learn');renderQuestion();return}
  if(status.pending){
   if(continueWhileGrading(active)||active.masteryPolicy&&appendMasteryStep(active,elapsed,true)){show('learn');renderQuestion();return}
   // Reuse the existing recoverable pending-grade screen, without allowing a
   // partial round to be called complete or counting server wait as study time.
   active.waitingForGradeResults=true;pauseLearningClock();checkpointSession();localSave();cloudSave();show('learn');
   $('counter').textContent=active.roundNumber+'회차 · 채점 결과 확인';
   $('qWord').textContent='채점 결과를 확인하고 있어요';$('qWord').classList.remove('hidden');
   $('qText').textContent='제출한 답은 저장했어요. 채점이 끝나면 결과를 확인할 수 있어요.';
   $('qContext').textContent='';$('qContext').classList.add('hidden');$('options').innerHTML='';
   for(const id of ['answer','voiceRow','submit','hint','dontKnow','hintBox','next'])$(id).classList.add('hidden');
   $('feedback').className='feedback';$('feedback').textContent='미확정 답안은 정오답·난이도에 반영하지 않습니다.';
   $('finishEarly').classList.remove('hidden');renderGradingProgress(active);processGradingQueue(active);return;
  }
  if(studyHistory.isBreadthRound(active)&&appendRoundReinforcement(active)){show('learn');renderQuestion();return}
  checkpointSession();localSave();cloudSave();show('home');renderResumeButton();return;
 }
 if(studyHistory.isBreadthRound(active)){
  if(appendStudyTopup(active)){show('learn');renderQuestion();return}
  if(availableStudyTopups(active).length===0&&!active.studyTopups?.exhausted){waitForStudyTopup(active);return}
  if(appendRoundReinforcement(active)){show('learn');renderQuestion();return}
  checkpointSession();localSave();cloudSave();show('home');renderResumeButton();return;
 }
 if(!status.hadErrors&&appendStudyTopup(active)){show('learn');renderQuestion();return}
 if(!status.hadErrors&&availableStudyTopups(active).length===0&&!active.studyTopups?.exhausted){waitForStudyTopup(active);return}
 if(appendRoundReinforcement(active)){show('learn');renderQuestion();return}
 checkpointSession();localSave();cloudSave();show('home');renderResumeButton();
}
function completeStudyRound(reason='completed'){
 const active=session,c=state.users[active?.profile];if(!active||!c||active.completed)return;
 pauseLearningClock();
 // A stale tab, repeated click, or restored final cursor cannot award twice.
 if(studyHistory.historyFor(c).entries[active.lessonId]?.status==='completed'){
  active.completed=true;if(c.activeLesson?.id===active.lessonId)c.activeLesson=null;storeLearnerCheckpoint(active.profile);localSave();cloudSave();renderAll();show('home');return;
 }
 if(activeTime(active)<studyHistory.ROUND_MIN_MS||studyHistory.unresolvedRoundGrades(active).size)return;
 if(renderedAnswerAt?.id===active.lessonId&&renderedAnswerAt.index===current&&active.queue[current]?.open&&String($('answer').value||'').trim()&&!active.results[current]){
  c.roundDrafts=c.roundDrafts||{};c.roundDrafts[active.lessonId]={word:active.queue[current].w.w,type:active.queue[current].type,answer:String($('answer').value),index:current,endedAt:Date.now()};
 }
 const sentences=active.minimumReviewProgress?.drafts,previousNote=active.minimumReviewProgress?.draft?.trim();
 if((sentences&&Object.keys(sentences).length)||previousNote){
  c.roundDrafts??={};
  c.roundDrafts[active.lessonId]={...c.roundDrafts[active.lessonId],sentences,...(previousNote?{previousNote}:{})};
 }
 active.roundEndReason=reason;
 active.unfinishedWords=studyHistory.roundUnfinished(active).map(w=>w.w);
 syncUnfinishedUsage(c,active);
 // Closed rounds carry unresolved words even if they were assigned today.
 for(const w of studyHistory.roundUnfinished(active)){
  c.unfinishedUsage=c.unfinishedUsage||{};
  c.unfinishedUsage[w.w]={word:w,day:today(),assignedAt:Date.now(),lessonId:active.lessonId,carryNextRound:true};
 }
 studyHistory.organizeStudyRounds(c,studyHistory.historyFor(c),active);
 recordStudyCheckpoint(active,true);active.completed=true;
 const r=active.results.filter(isVocabularyResult),total=r.length,good=r.filter(x=>x.credit>=1).length,wrong=r.filter(x=>x.credit===0).length;
 if((c.lastStudyDate||c.lastDate)!==today()){c.learningDays++;c.lastStudyDate=today()}
 c.lastDate=today();settleLevels(c,r,today(),{lessonId:active.lessonId,active});
 const readingAnswers=[active.readingPractice,...(active.supplementalReadings||[])].flatMap(p=>p?.answers||[]);
 const contextual=r.filter(result=>result.freshChoiceContext);
 const freshReading=[active.readingPractice,...(active.supplementalReadings||[])].filter(p=>p?.firstExposure).flatMap(p=>p.answers||[]);
 c.sessions.unshift({lessonId:active.lessonId,roundNumber:active.roundNumber,roundPolicy:active.roundPolicy,roundEndReason:reason,status:'completed',date:today(),mode:active.mode,
  score:total?Math.round(r.reduce((sum,x)=>sum+(x.credit||0),0)/total*100):null,total,good,wrong,difficulty:c.difficulty,model:active.model,
  activeMinutes:Math.round(activeTime(active)/6000)/10,readingAnswered:readingAnswers.length,readingCorrect:readingAnswers.filter(x=>x.correct).length,readingPassage:active.readingPractice?.id||null,readingFirstExposure:active.readingPractice?.firstExposure===true,levelAdjustment:c.lastLevelAdjustment,
  ...(active.masteryPolicy?{freshContextAnswered:contextual.length+freshReading.length,freshContextCorrect:contextual.filter(r=>r.credit>=1&&r.contextSuccess&&!r.hintUsed&&!r.revealed).length+freshReading.filter(a=>a.correct).length}:{})});
 c.sessions=c.sessions.slice(0,60);
 if(reason!=='time_limit')rewardCompletion();
 c.activeLesson=null;c.preparationRevision=(c.preparationRevision||0)+1;
 storeLearnerCheckpoint(active.profile);localSave();
 cloudSave().then(ok=>{if(ok)warmDailyQuestions()});renderAll();show('home');
 alert(active.roundNumber+'회차 '+(reason==='time_limit'?'종료':'완료')+' · 실제 학습 '+studyHistory.formatStudyTime(activeTime(active))+
  (active.unfinishedWords.length?'\n미숙달 단어 '+active.unfinishedWords.length+'개는 다음 회차에서 자동 복습해요.':'\n핵심 어휘를 확인했고, 장기 기억은 다른 날 다시 점검해요.')+'\n원하면 다음 회차를 시작할 수 있어요.');
}

function finishSession(){
 if(studyHistory.isStudyRound(session)){finishStudyRoundBoundary();return}
 if(!session||session.completed)return;
 if(studyHistory.historyFor(child()).entries[session.lessonId]?.status==='completed'){session.completed=true;if(child().activeLesson?.id===session.lessonId)child().activeLesson=null;storeLearnerCheckpoint(session.profile);localSave();cloudSave();renderAll();show('home');return;}
 if(stopAtDailyLimit())return;
 if((session.gradingQueue||[]).some(j=>['pending','ready','sending'].includes(j.status))){
  appendReadyGrades(session);
  if(current<session.target&&current<session.queue.length){renderQuestion();return}
  if(continueWhileGrading(session)){renderQuestion();return}
  session.waitingForGradeResults=true;pauseLearningClock();checkpointSession();localSave();cloudSave();
  // A resumed final-cursor lesson must never display an old, already
  // answered card as if it were "1번째 문제". Show a dedicated waiting state.
  $('counter').textContent='채점 결과 확인';
  $('qTag').textContent='기록 보관';
  $('qWord').textContent='채점 결과를 찾지 못한 답안이 있어요';
  $('qWord').classList.remove('hidden');
  $('qText').textContent='이전에 제출한 답은 그대로 보관되어 있습니다. 아래에서 오래 걸린 답안을 미평가로 보관한 뒤 남은 단어를 계속 학습할 수 있어요.';
  $('qContext').textContent='';$('qContext').classList.add('hidden');
  $('options').innerHTML='';
  for(const id of ['answer','voiceRow','submit','hint','dontKnow','hintBox','next'])$(id).classList.add('hidden');
   renderSinoMeaning('wordRootHint',null);renderSinoMeaning('wordRootFeedback',null);
  $('feedback').className='feedback';$('feedback').textContent='채점 결과를 확인하고 있어요. 기록은 보존되며 미확정 답안은 정오답·난이도에 반영하지 않습니다.';
  $('finishEarly').classList.remove('hidden');
  renderGradingProgress(session);processGradingQueue(session);return;
 }
 if(session.completionPolicy===DAILY_POLICY&&!sessionUsageComplete(session)){checkpointSession();localSave();cloudSave();show('home');renderResumeButton();return}
 if(!minimumStudyReached(session,dailyPracticeTime())){
  if(appendStudyTopup(session)){show('learn');renderQuestion()}
  else waitForStudyTopup(session);
  return;
 }
 pauseLearningClock();recordStudyCheckpoint(session,true);
 session.completed=true;
 const c=child(),r=session.results.filter(isVocabularyResult),skipped=session.results.length-r.length,total=r.length,good=r.filter(x=>['◎','○'].includes(x.result)).length,ind=r.filter(x=>x.result==='◎').length,wrong=r.filter(x=>x.result==='×').length,score=Math.round(r.reduce((a,x)=>a+(x.credit??resultCredit(x.result)),0)/Math.max(1,total)*100);
 if(session.mode!=='level'){
   if((c.lastStudyDate||c.lastDate)!==today()){c.learningDays++;c.lastStudyDate=today()}
   if(session.mode==='daily'&&session.results.length>=session.target&&session.introDone)c.lastDate=today();
   settleLevels(c,r,today(),{lessonId:session.lessonId,active:session});
   c.sessions.unshift({lessonId:session.lessonId,date:today(),mode:session.mode,score,total,good,wrong,skipped,difficulty:c.difficulty,model:session.model,activeMinutes:Math.round(activeTime()/6000)/10,recognition:r.filter(x=>x.type.startsWith('mc_')).length,recall:r.filter(x=>x.evidence?.kind==='recall').length,use:r.filter(x=>x.evidence?.kind==='use').length,levelAdjustment:c.lastLevelAdjustment});
   c.sessions=c.sessions.slice(0,60);
 }else{
   const previousGrade=Number(c.leagueLevel??c.difficulty);
   const weighted=r.reduce((sum,x)=>sum+((x.credit??resultCredit(x.result))*(x.band||3)),0);
   const creditTotal=Math.max(.5,r.reduce((sum,x)=>sum+(x.credit??resultCredit(x.result)),0));
   const evidence=weighted/creditTotal;
   c.difficulty=clamp((session.ability*0.65+evidence*0.35),MIN_VOCABULARY_BAND,9);
   c.confidence=clamp(total/30,0,1);
   c.levelTestCompleted=true;
   c.leagueLevel=c.difficulty;
   // Starting-level diagnostic establishes a new long-term baseline.
   c.baselineDifficulty=c.difficulty;
   // A completed level check restarts the ability estimate at its result.
   if(c.ability)Object.assign(c.ability,{theta:Math.round(c.difficulty*10)/10,exact:c.difficulty,dayStart:c.difficulty,day:today(),closes:{[today()]:Math.round(c.difficulty*10)/10}});
   c.stableBaselineAnchor={day:today(),start:c.difficulty,gradeMarker:c.gradeBackfill?.id||null,policy:STABLE_BASELINE_POLICY};
   c.lastLevelAdjustment={policy:SESSION_LEVEL_POLICY,lessonId:session.lessonId,date:today(),samples:total,total,score:null,from:previousGrade,to:c.difficulty,change:Math.round((c.difficulty-previousGrade)*10)/10,reason:'시작 수준 확인 결과를 적용했어요.'};
 }
 const completionBonus=rewardCompletion();
 const earnedStars=r.reduce((n,x)=>n+(x.stars||0),0)+(completionBonus?20:0);
 c.activeLesson=null;
 c.preparationRevision=(c.preparationRevision||0)+1;
 storeLearnerCheckpoint(session.profile);localSave();
 cloudSave().then(()=>warmDailyQuestions()); renderAll(); show(state.selected==='guest'?'home':'report');
 alert(session.mode==='level'?'시작 수준 확인 완료 · 출제 난이도 '+c.difficulty.toFixed(1):'오늘 학습을 완료 하였습니다\n'+(session.roundNumber?session.roundNumber+'회차 완료 · ':'')+(session.mode==='review'?'추가 복습 완료':'기본 학습 완료')+' · '+total+'번의 활동을 기록했어요.'+(skipped?' 전문 지식·설명형 문항 '+skipped+'개는 어휘 평가에서 제외했어요.':'')+(earnedStars?' ✦ 별조각 '+earnedStars+'개 획득! 캐릭터 꾸미기에서 사용해요.':'')+'\n'+levelAdjustmentLabel(c)+' 배운 단어는 다른 날 다시 확인해요.');
}
function renderAll(){
 renderResumeButton();
 const c=child(); document.querySelectorAll('[data-profile]').forEach(x=>x.classList.toggle('active',x.dataset.profile===state.selected));
 $('ayoungLevel').textContent='현재 단계 '+bandLabel(state.users.ayoung.difficulty)+' · '+state.users.ayoung.difficulty.toFixed(1);
 $('inseongLevel').textContent='현재 단계 '+bandLabel(state.users.inseong.difficulty)+' · '+state.users.inseong.difficulty.toFixed(1);
 $('guestLevel').textContent='현재 단계 '+bandLabel(state.users.guest.difficulty)+' · '+state.users.guest.difficulty.toFixed(1);
 if($('testLevel'))$('testLevel').textContent='테스트 전용 · '+state.users.test.difficulty.toFixed(1);
 $('hello').textContent=c.name+'의 오늘 탐험'; $('subtitle').textContent=c.name+' · 기준 난이도 '+stableBaselineLevel(c).toFixed(1)+' · 지금 문제 '+c.difficulty.toFixed(1);
 $('statScore').textContent=(c.sessions.filter(row=>row.lessonId===(c.sessions.find(row=>row.mode!=='review')||c.sessions[0])?.lessonId).sort((a,b)=>(b.total||0)-(a.total||0))[0]||c.sessions[0])?.score??'-'; $('statWords').textContent=Object.entries(c.words).filter(([w,x])=>isLearningTarget(w)&&x.seen>0).length; $('statMaster').textContent=summarizeEvidence(c).mastered; $('statDay').textContent=Math.max(1,c.learningDays);
 renderStudySummary();renderWordbook();renderReport();renderExploration();
}
// Only finished daily/review sessions count as today's completion. A timed-out,
 // paused or grading-pending lesson must never trigger the success message.
 // Study-history entries keep the banner reliable after old session rows rotate.
function todayCompletionSummary(learner,day=today()){
 const finished=new Map();
 // An old history importer may treat any row in sessions as completed.
 // Explicit time-limit/paused/in-progress rows must veto that inference.
 const notCompleted=new Set((learner?.sessions||[])
  .filter(row=>row?.status&&row.status!=='completed')
  .map(row=>String(row.lessonId||'')));
 for(const row of learner?.sessions||[]){
  if(row?.date!==day||!['daily','review'].includes(row.mode)||row.status&&row.status!=='completed')continue;
  const id=String(row.lessonId||'');
  if(id&&!id.includes(':time-limit:'))finished.set(id,row.mode);
 }
 for(const [id,row] of Object.entries(studyHistory.historyFor(learner).entries||{})){
  if(!['daily','review'].includes(row.mode)||row.status!=='completed'||row.completedDay!==day||id.includes(':time-limit:')||notCompleted.has(id))continue;
  finished.set(id,row.mode);
 }
 const modes=[...finished.values()];
 return {daily:modes.filter(mode=>mode==='daily').length,review:modes.filter(mode=>mode==='review').length};
}
function renderTodayCompletion(learner=child(),prefix='todayCompletion'){
 if(renderRoundCompletion(learner,prefix))return;
 const box=$(prefix);if(!box)return;
 const {daily,review}=todayCompletionSummary(learner),done=daily+review>0;
 box.classList.toggle('hidden',!done);
 if(!done){$(prefix+'Detail').textContent='';return}
 $(prefix+'Title').textContent='오늘 학습을 완료 하였습니다';
 const parts=[];
 if(daily)parts.push('기본 학습 '+daily+'회 완료');
 if(review)parts.push('추가 복습 '+review+'회 완료');
 $(prefix+'Detail').textContent=parts.join(' · ')+' · 원하면 오늘 다시 학습할 수 있어요.';
}
function renderStudySummary(){
 if(renderRoundSummary())return;
 const c=child(),budget=studyBudget(c),saved=savedLesson(),summary=summarizeEvidence(c);
 renderTodayCompletion(c);
 if($('dailyTitle'))$('dailyTitle').textContent=budget.newCount?'새 단어 '+budget.newCount+'개 + 복습 최대 '+budget.reviewCount+'개':'오늘은 배운 단어를 단단하게';
 if($('dailyDescription'))$('dailyDescription').textContent='기본 새 단어 5개 + 복습 최대 10개 · 하루 20~25분 · 25분에 자동 종료';
 if($('dailyBudget'))$('dailyBudget').textContent=(officialDailyCapReached(c,saved)?'기본 학습 25분을 채웠습니다. 미완료 답안은 보관하고 추가 복습은 계속할 수 있어요. ':c.lastDate===today()&&!saved?'오늘 기본 학습 완료 · 아래 버튼으로 오늘도 추가 복습을 시작할 수 있어요. ':'')+'복습 예정 '+budget.due+'개 · 오늘 남은 새 단어 '+budget.newCount+'개 · 복습 시점이 된 단어부터 확인 · 부족하면 가능한 분량부터 학습';
 if($('learningEvidenceHome'))$('learningEvidenceHome').textContent='장기 확인 '+summary.mastered+'개 · '+(summary.retention7.attempts?'7일 이상 회상 '+summary.retention7.percent+'%':'7일 뒤 기억을 확인할 기록을 모으고 있어요.');
 if(saved?.mode==='review'&&saved.nextIndex<saved.target)$('startDaily').textContent='추가 복습 이어서 · '+((saved.results||[]).filter(isVocabularyResult).length+1)+'번째 문제';
 if(saved?.model===LEARNING_MODEL&&!saved.introDone&&saved.nextIndex>=saved.introAt)$('startDaily').textContent='이어서 새 단어 익히기';
}
function renderWordbook(){
 $('vocabularyOverview')?.classList.toggle('hidden',wordbookView!=='levels');
 $('learnedWordbook')?.classList.toggle('hidden',wordbookView!=='learned');
 document.querySelectorAll('[data-wordbook-view]').forEach(b=>{const selected=b.dataset.wordbookView===wordbookView;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))});
 if(wordbookView==='levels')renderVocabularyOverview();
 const c=child(),arr=WORDS.filter(w=>isLearningTarget(w.w,w.cat,w.band)&&(c.words[w.w]?.seen||0)>0).sort((a,b)=>((c.words[b.w]?.wrong||0)-(c.words[a.w]?.wrong||0))||((c.words[b.w]?.seen||0)-(c.words[a.w]?.seen||0)));
 $('wordList').innerHTML=arr.length?arr.map(w=>{const s=hydrateWordState(c.words[w.w]);return '<div class="item row between"><div><strong>'+w.w+'</strong><br><small>'+w.d+'</small><br><small>문맥 이해 '+(s.contextSuccess||0)+' · 목표어 직접 회상 '+(s.targetRecall||0)+' · 오답 '+(s.wrong||0)+'</small><br><small>도움 없이 '+(s.independentCorrect||0)+'회 · 직접 회상 '+(s.independentRecallDays?.length||0)+'일 · 다음 복습 '+(s.nextReviewAt||'미정')+'</small></div><span class="tag">Lv.'+s.level+(masteryConfirmed(s)?' 장기 확인':s.mastered?' 이전 숙달':' 연습 중')+'</span></div>'}).join(''):'<div class="card muted">아직 학습 기록이 없어요.</div>';
}
// Browsing uses a separate, read-only index: it never adds targets or learning evidence.
function normalizeVocabularyIndex(rows){
 const words=new Map();
 for(const row of rows){
  const w=calibratedWord({w:String(row.word||'').trim(),d:String(row.definition||'').trim(),band:Number(row.band),cat:String(row.domain||'')});
  if(row.quality_status==='rejected'||!w.d||!Number.isInteger(w.band)||w.band<MIN_VOCABULARY_BAND||w.band>9||!isLearningTarget(w.w,w.cat,w.band)||words.has(w.w))continue;
  words.set(w.w,w);
 }
 return [...words.values()].sort((a,b)=>a.band-b.band||a.w.localeCompare(b.w,'ko'));
}
async function loadVocabularyIndex(refresh=false){
 if(!canSaveLearning())return;
 const account=authUser.id;
 if(vocabularyIndex.account!==account)vocabularyIndex={account,rows:[],loaded:false,loading:false,error:'',task:null};
 const index=vocabularyIndex;
 if(index.task)return index.task;
 if(index.loaded&&!refresh)return;
 index.loading=true;index.error='';renderVocabularyOverview();
 const task=Promise.resolve().then(async()=>{
  try{
   const signal=AbortSignal.timeout(15000),pageSize=500;
   const page=(from,to,count)=>sb.from('curriculum_words').select('id,word,definition,band,domain',count?{count:'exact'}:{}).neq('quality_status','rejected').order('id',{ascending:true}).range(from,to).abortSignal(signal);
   const first=await page(0,pageSize-1,true);
   if(first.error)throw first.error;
   if(!Number.isInteger(first.count)||first.count<0)throw new Error('Missing vocabulary count');
   const pages=[];
   for(let from=pageSize;from<first.count;from+=pageSize)pages.push(page(from,Math.min(from+pageSize-1,first.count-1),false));
   const rest=await Promise.all(pages);
   const failed=rest.find(r=>r.error);if(failed)throw failed.error;
   const rows=[...(first.data||[]),...rest.flatMap(r=>r.data||[])];
   if(rows.length!==first.count||new Set(rows.map(r=>r.id)).size!==first.count)throw new Error('Vocabulary list changed during download');
   if(vocabularyIndex!==index||authUser?.id!==account||!canSaveLearning())return;
   index.rows=normalizeVocabularyIndex(rows);index.loaded=true;
  }catch{
   if(vocabularyIndex===index&&authUser?.id===account)index.error='어휘 목록을 불러오지 못했어요. 인터넷 연결을 확인하고 ‘목록 새로고침’을 눌러 주세요.';
  }finally{
   index.loading=false;index.task=null;
   if(vocabularyIndex===index&&authUser?.id===account){renderVocabularyOverview();if($('report')?.classList.contains('active'))renderReport()}
  }
 });
 index.task=task;return task;
}
function vocabularyProgress(word,learner){
 const status=vocabularyMasteryStatus(word,learner);
 const retained=status.mastered,used=status.used||vocabularyUsageConfirmed(learner,word.w),studied=status.seen||used;
 const labels={mastered:'장기 마스터',refresh:'기억 재확인 필요',used:'문장 사용 확인 · 장기 복습 중',learning:'학습 중',exposed:'지문에서 접함 · 아직 이해 미확인',unseen:'아직 학습 전'};
 return {studied,used,retained,refresh:status.status==='refresh',status:retained?'retained':status.status==='refresh'?'refresh':used?'use':studied?'studied':status.status==='exposed'?'exposed':'new',label:labels[status.status]};
}
function renderVocabularyOverview(){
 if(!$('vocabularyLevels'))return;
 const c=child(),index=vocabularyIndex,rows=index.account===authUser?.id?index.rows:[],ready=index.loaded&&index.account===authUser?.id;
 const groups=Array.from({length:10-MIN_VOCABULARY_BAND},(_,i)=>({band:i+MIN_VOCABULARY_BAND,words:rows.filter(w=>w.band===i+MIN_VOCABULARY_BAND)}));
 const target=groups.filter(g=>inTargetBand({band:g.band},c.difficulty)).map(g=>g.band);
 const range=target.length===1?target[0]+'단계':target[0]+'~'+target.at(-1)+'단계';
 $('vocabularyCurrent').textContent=c.name+' · 장기 기준 '+stableBaselineLevel(c).toFixed(1)+' · 현재 문제 '+Number(c.difficulty).toFixed(1)+' · 출제 범위 '+range;
 const mastery=curriculumMasterySummary(rows,c),{totals}=mastery;
 const studied=totals.total-totals.unseen-totals.exposed,used=totals.used+totals.mastered+totals.refresh;
 $('vocabularySummary').textContent=ready?'검수된 필수 어휘 '+totals.total.toLocaleString()+'개 중 장기 마스터 '+totals.mastered+'개 · 학습 중 '+(totals.learning+totals.used+totals.refresh)+'개 · 지문 노출 '+totals.exposed+'개 · 미학습 '+totals.unseen+'개 · 낮은 단계 미숙달 '+lowerVocabularyBacklog(rows,c).length+'개':'검수된 2~9단계 어휘 목록을 불러오면 전체 숙달 현황을 확인할 수 있어요.';
 $('vocabularyLoadStatus').textContent=index.error+(index.error&&ready?' 이전에 불러온 목록을 표시하고 있어요.':'')||(index.loading?'어휘 목록을 불러오는 중…':'각 단계의 단어 수와 학습한 단어 수예요. 파란 표시가 현재 출제 범위입니다.');
 $('vocabularyReload').disabled=index.loading;
 $('vocabularyLevels').innerHTML=groups.map(g=>{
  const count=g.words.length,learned=g.words.filter(w=>vocabularyProgress(w,c).studied).length,mastered=Number(mastery.byBand[String(g.band)]?.mastered||0),selected=vocabularyFilter.band===g.band,near=target.includes(g.band);
  return `<button class="vocabulary-level ${g.band<=3?'foundation':g.band<=6?'extension':'advanced'}${selected?' selected':''}" data-vocabulary-band="${g.band}" aria-pressed="${selected}" aria-label="${g.band}단계${ready?' 어휘 '+count+'개, 학습 '+learned+'개':''}${near?', 현재 출제 범위':''}"><span class="vocabulary-level-head"><strong>${g.band}<small>단계</small></strong><span>${g.band<=3?'기초':g.band<=6?'확장':'심화'}</span></span><b>${ready?count.toLocaleString()+'개':'—'}</b><small>${ready?'학습 '+learned+'개 · 마스터 '+mastered+'개':'목록 확인 중'}</small><p>${ready?(count?g.words.slice(0,3).map(w=>escapeHtml(w.w)).join(' · '):'등록된 어휘 없음'):'&nbsp;'}</p><span class="vocabulary-range${near?' current':''}">${near?'현재 출제 범위':'&nbsp;'}</span></button>`;
 }).join('');
 $('vocabularyListTitle').textContent=vocabularyFilter.band?vocabularyFilter.band+'단계 전체 어휘':'전체 어휘';
 $('vocabularyAll').setAttribute?.('aria-pressed',String(!vocabularyFilter.band));
 const query=vocabularyFilter.query.normalize('NFKC').trim().toLocaleLowerCase('ko'),status=vocabularyFilter.status;
 const filtered=rows.filter(w=>{
  const p=vocabularyProgress(w,c);
  return (!vocabularyFilter.band||w.band===vocabularyFilter.band)&&(!query||(w.w+' '+w.d).normalize('NFKC').toLocaleLowerCase('ko').includes(query))&&(status==='all'||status==='studied'&&p.studied||status==='new'&&!p.studied||status==='use'&&p.used||status==='retained'&&p.retained||status==='unfinished'&&p.studied&&!p.retained||status==='refresh'&&p.refresh);
 });
 const pageSize=60,pages=Math.max(1,Math.ceil(filtered.length/pageSize));vocabularyFilter.page=clamp(vocabularyFilter.page,0,pages-1);
 const start=vocabularyFilter.page*pageSize,visible=filtered.slice(start,start+pageSize);
 $('vocabularyResultCount').textContent=ready?(filtered.length?'조건에 맞는 '+filtered.length.toLocaleString()+'개 · '+(start+1)+'~'+(start+visible.length)+'번째':'조건에 맞는 단어가 없어요.'):(index.error?'목록을 다시 불러와 주세요.':'목록을 불러오면 단어가 표시됩니다.');
 $('vocabularyWords').innerHTML=visible.map(w=>{
  const p=vocabularyProgress(w,c),st=c.words?.[w.w]||{};
  return `<details class="vocabulary-entry"><summary><span class="vocabulary-word-name"><strong>${escapeHtml(w.w)}</strong><small>${w.band}단계</small></span><span class="vocabulary-progress ${p.status}">${p.label}</span></summary><div class="vocabulary-definition"><p>${escapeHtml(w.d)}</p><small>${escapeHtml(w.cat||'어휘')} · 난이도 ${w.band}단계</small>${p.studied&&st.nextReviewAt?`<small>다음 복습 ${escapeHtml(reviewDueLabel(st.nextReviewAt))}</small>`:''}</div></details>`;
 }).join('');
 $('vocabularyPages').innerHTML=ready&&filtered.length?`<button class="ghost" data-vocabulary-page="-1"${vocabularyFilter.page===0?' disabled':''}>이전</button><small>${vocabularyFilter.page+1} / ${pages}페이지</small><button class="ghost" data-vocabulary-page="1"${vocabularyFilter.page>=pages-1?' disabled':''}>다음</button>`:'';
}
function renderStudyHistory(profile){
 const host=$('studyHistory');if(!host)return;
 const learner=state.users[profile],rows=studyHistory.dailyStudyRows(learner,reportHistoryFilter),summary=studyHistory.studyRangeSummary(rows),pageSize=15,pages=Math.max(1,Math.ceil(rows.length/pageSize));
 reportHistoryPage=clamp(reportHistoryPage,0,pages-1);
 const percent=value=>value==null?'미평가':value+'%',time=row=>row.unknownTimes?(row.activeMs?studyHistory.formatStudyTime(row.activeMs)+' · 일부 미기록':'시간 미기록'):studyHistory.formatStudyTime(row.activeMs);
 const roundRows=studyHistory.roundHistoryRows(learner,studyHistory.historyFor(learner)).filter(r=>(!reportHistoryFilter.from||r.date>=reportHistoryFilter.from)&&(!reportHistoryFilter.to||r.date<=reportHistoryFilter.to));
 host.innerHTML=`<div class="row between"><div><div class="eyebrow">${escapeHtml(learner.name)}의 공부 기록</div><h3 id="studyHistoryTitle">일자별 학습 기록</h3></div><span class="tag">${rows.length}일</span></div>
 <div class="study-history-filters"><label>시작일<input id="studyHistoryFrom" type="date" value="${escapeHtml(reportHistoryFilter.from)}"></label><label>종료일<input id="studyHistoryTo" type="date" value="${escapeHtml(reportHistoryFilter.to)}"></label><label>학습 종류<select id="studyHistoryMode"><option value="study"${reportHistoryFilter.mode==='study'?' selected':''}>단어 학습·복습</option><option value="level"${reportHistoryFilter.mode==='level'?' selected':''}>레벨 확인</option><option value="all"${reportHistoryFilter.mode==='all'?' selected':''}>전체 학습</option></select></label></div>
 <div class="actions study-history-periods"><button id="studyHistoryAll" class="ghost">전체 기간</button><button id="studyHistoryWeek" class="ghost">최근 7일</button><button id="studyHistoryMonth" class="ghost">최근 30일</button></div>
 ${reportHistoryFilter.from&&reportHistoryFilter.to&&reportHistoryFilter.from>reportHistoryFilter.to?'<p class="study-history-warning" role="status">시작일을 종료일보다 앞선 날짜로 선택해 주세요.</p>':''}
 <div class="study-history-summary"><div><strong>${time(summary)}</strong><span>합계 학습시간</span></div><div><strong>${percent(summary.accuracy)}</strong><span>기간 정답률${summary.unknown?' · 일부 기록':''}</span></div><div><strong>${summary.total}문제</strong><span>채점된 풀이</span></div></div>
 <p class="muted study-history-note">정답률 = 완전정답 ÷ 채점된 문제. 반복 풀이도 포함하며, 힌트·부분정답은 완전정답에 넣지 않아요. 앱을 닫거나 다른 화면에 있는 시간은 제외합니다.</p>
 ${rows.length?`<div class="study-history-scroll"><table class="study-history-table"><caption class="sr-only">${escapeHtml(learner.name)}의 날짜별 학습시간과 정답률</caption><thead><tr><th scope="col">학습일</th><th scope="col">학습시간</th><th scope="col">정답률</th><th scope="col">풀이 기록</th><th scope="col">진행</th></tr></thead><tbody>${rows.slice(reportHistoryPage*pageSize,(reportHistoryPage+1)*pageSize).map(row=>`<tr><th scope="row">${row.date.replaceAll('-','.')}</th><td>${time(row)}</td><td><strong>${percent(row.accuracy)}</strong><small>정답 ${row.good} / ${row.total-row.unknown}문제${row.unknown?' · 일부 기록':''}</small></td><td>${row.total}문제<small>독립 확인 ${row.independentAttempts||0} · 도움·반복 연습 ${row.practiceAttempts||0}${row.activityUnknown?' · 이전 미분류 '+row.activityUnknown:''}</small>${row.assessmentAttempts?'<small>승급 평가 '+row.assessmentCorrect+'/'+row.assessmentAttempts+'개 ('+row.assessmentAccuracy+'%) · 상위 단계 '+row.upperCorrect+'/'+row.upperAttempts+'개</small>':''}<small>부분 ${row.partial} · 오답 ${row.wrong}${row.unknown?' · 미기록 '+row.unknown:''}</small></td><td>${row.completed?'완료 '+row.completed+'회':''}${row.ongoing?(row.completed?' · ':'')+'이어서 학습 가능':!row.completed?'연속 학습':''}</td></tr>`).join('')}</tbody></table></div>
 <div class="row between study-history-pages"><button id="studyHistoryPrev" class="ghost"${reportHistoryPage===0?' disabled':''}>이전</button><small>${reportHistoryPage+1} / ${pages}페이지</small><button id="studyHistoryNext" class="ghost"${reportHistoryPage>=pages-1?' disabled':''}>다음</button></div>`:'<p class="muted study-history-empty">선택한 기간에 학습 기록이 없어요.</p>'}
 <details class="round-history" open><summary>회차별 학습 기록</summary><div class="study-history-scroll"><table class="study-history-table"><thead><tr><th>회차</th><th>학습일</th><th>실제 학습시간</th><th>진행</th></tr></thead><tbody>${roundRows.map(r=>`<tr><th>${r.number}회차</th><td>${escapeHtml(r.date||"이전 기록")}</td><td>${r.timeKnown?studyHistory.formatStudyTime(r.activeMs):"시간 미기록"}</td><td>${r.completed?(r.reason==="time_limit"?"종료 · 미완료 단어 "+r.unfinished.length+"개":"완료"):r.active?"이어서 하기":"미완료 보관"}${r.legacy?" · 이전 방식":""}</td></tr>`).join("")}</tbody></table></div></details>
 <p class="muted study-history-note">학습을 마치지 않아도 시간과 채점된 답이 저장됩니다. 이전 학습은 남아 있는 기록을 가져왔으며, 당시 시간이 기록되지 않은 회차는 ‘시간 미기록’으로 표시합니다.</p>`;
 const update=()=>{reportHistoryFilter={from:$('studyHistoryFrom').value||'',to:$('studyHistoryTo').value||'',mode:$('studyHistoryMode').value||'study'};reportHistoryPage=0;renderStudyHistory(profile)};
 for(const id of ['studyHistoryFrom','studyHistoryTo','studyHistoryMode'])$(id).onchange=update;
 const period=days=>{reportHistoryFilter.from=days?dayOffset(-(days-1)):'';reportHistoryFilter.to=days?today():'';reportHistoryPage=0;renderStudyHistory(profile)};
 $('studyHistoryAll').onclick=()=>period(0);$('studyHistoryWeek').onclick=()=>period(7);$('studyHistoryMonth').onclick=()=>period(30);
 if($('studyHistoryPrev'))$('studyHistoryPrev').onclick=()=>{reportHistoryPage--;renderStudyHistory(profile)};
 if($('studyHistoryNext'))$('studyHistoryNext').onclick=()=>{reportHistoryPage++;renderStudyHistory(profile)};
}
// A due date on or before today means the word is waiting for review now;
// showing that past date as the "next" review reads like a missed schedule.
function reviewDueLabel(date){if(!date)return '곧 확인';return String(date)<=today()?'지금 복습할 차례':String(date)}
function renderReport(){
 const reportId=['ayoung','inseong','test'].includes(reportProfile)?reportProfile:(['ayoung','inseong','test'].includes(state.selected)?state.selected:'ayoung');reportProfile=reportId;
 const c=state.users[reportId],stats=summarizeEvidence(c),budget=guidedStudyBudget(c),studied=WORDS.filter(w=>isLearningTarget(w.w,w.cat,w.band)&&((c.words[w.w]?.seen||0)>0||c.words[w.w]?.introducedAt));
 const available=vocabularyIndex.account===authUser?.id&&vocabularyIndex.loaded;
 const mastery=available?curriculumMasterySummary(vocabularyIndex.rows,c):null,mt=mastery?.totals;
 const readingChecks=(c.readingChecks||[]).slice(-20);
 const readingAnswered=readingChecks.length,readingCorrect=readingChecks.filter(item=>item.correct).length;
 const freshContext=(c.sessions||[]).slice(0,5).reduce((total,round)=>({
  attempts:total.attempts+(Number(round.freshContextAnswered)||0),correct:total.correct+(Number(round.freshContextCorrect)||0)
 }),{attempts:0,correct:0});
 const textbookChecks=Object.values(c.textbookReview||{}).reduce((total,item)=>({
  attempts:total.attempts+(item.recallAttempts||0),success:total.success+(item.recallSuccess||0)}),{attempts:0,success:0});
 renderTodayCompletion(c,'reportTodayCompletion');
 const weak=studied.filter(w=>!masteryConfirmed(c.words[w.w])).sort((a,b)=>(c.words[b.w].wrong||0)-(c.words[a.w].wrong||0)).slice(0,5);
 const assessment=c.lastLevelAdjustment,hasPromotion=assessment?.policy===REALTIME_LEVEL_POLICY&&Number.isFinite(assessment.independentAccuracy);
 const lastDay=studyHistory.dailyStudyRows(c,{mode:'study'})[0],firstScore=hasPromotion?assessment.independentAccuracy:null;
 const nextPromotion=!hasPromotion?'새 규칙으로 한 회차를 완료하면 승급 근거가 표시돼요.':
  assessment.change>0?'이번 학습에서 장기 등급이 '+assessment.change.toFixed(1)+' 상승했어요.':
  assessment.samples<6?'서로 다른 어휘의 독립 평가 '+(6-assessment.samples)+'개가 더 필요해요.':
  assessment.productiveWords<1?'주관식으로 직접 답하는 데 성공해야 승급할 수 있어요.':
  assessment.upperAttempts<3?'상위 단계 어휘 '+(3-assessment.upperAttempts)+'개에 더 도전하면 승급을 판단할 수 있어요.':
  assessment.upperCorrect<2?'상위 단계 어휘를 2개 이상 정확히 이해하면 승급할 수 있어요.':
  firstScore<70?'독립 평가 정답률 70%부터 상위 단계 성과에 따라 승급해요.':
  assessment.taskLevelAfter<=assessment.from?'현재 난이도보다 어려운 문제에 도전해 볼 차례예요.':
  '이번 평가를 바탕으로 다음 회차에서 승급을 이어가요.';
 $('reportTitle').textContent=c.name+' 부모 리포트';document.querySelectorAll('[data-report-profile]').forEach(b=>b.classList.toggle('active',b.dataset.reportProfile===reportId));
 const metric=(label,x,description)=>`<div class="evidence-card"><span>${label}</span><strong>${x.percent==null?'기록 대기':x.percent+'%'}</strong><small>${x.attempts?x.success+'/'+x.attempts+'회 · ':''}${description}</small></div>`;
 renderStudyHistory(reportId);
 const recallWeeks=weeklyDelayedRecall(c,today()),backlog=reviewBacklog(c,today()).length,newWordCap=adaptiveNewCount(c,today());
 const recallTrend=`<div class="card recall-headline"><div class="eyebrow">가장 중요한 지표</div><h3>7일 이상 지나 떠올리기</h3>
 <div class="recall-trend">${recallWeeks.map(w=>`<div class="recall-week"><b>${w.percent==null?'-':w.percent+'%'}</b><i style="height:${w.percent==null?0:Math.max(4,Math.round(w.percent*.9))}px"></i><small>${escapeHtml(w.to.slice(5).replace('-','/'))}<br>${w.attempts}회</small></div>`).join('')}</div>
 <p class="muted">마지막으로 본 지 7일 이상 지난 어휘를 보기·힌트 없이 처음 떠올린 비율이에요(주 단위, 막대 아래는 그 주 마지막 날과 시도 수). 밀린 복습 ${backlog}개${backlog>=BACKLOG_LIGHT?' · 복습이 많이 밀려 있어 새 어휘를 줄이고 복습을 먼저 해요.':''}</p></div>`;
 $('reportBody').innerHTML=recallTrend+`<div class="grid4"><div class="stat"><strong>${studied.length}</strong><span>학습 단어</span></div><div class="stat"><strong>${stats.mastered}</strong><span>장기 확인 단어</span></div><div class="stat"><strong>${c.difficulty.toFixed(1)}</strong><span>현재 문제 난이도</span></div><div class="stat"><strong>${stableBaselineLevel(c).toFixed(1)}</strong><span>장기 등급</span></div></div>
 ${c.ability?`<div class="card"><h3>실력 추정 · 최근 학습</h3><div class="evidence-grid">
 <div class="evidence-card"><span>지금 출제 실력</span><strong>${Number(c.ability.theta).toFixed(1)}</strong><small>첫 시도 ${Math.max(0,c.ability.n-20)}개 반영</small></div>
 <div class="evidence-card"><span>최근 회차 첫 시도</span><strong>${c.lastLevelAdjustment?.policy===studyHistory.ABILITY_POLICY&&c.lastLevelAdjustment.samples?c.lastLevelAdjustment.score+'%':'기록 대기'}</strong><small>${c.lastLevelAdjustment?.policy===studyHistory.ABILITY_POLICY&&c.lastLevelAdjustment.samples?'예상 '+c.lastLevelAdjustment.expected+'% · '+c.lastLevelAdjustment.samples+'개':'회차를 마치면 표시돼요'}</small></div>
 <div class="evidence-card"><span>장기 등급</span><strong>${Number(c.leagueLevel??c.ability.theta).toFixed(1)}</strong><small>최근 5학습일 실력 평균</small></div>
 <div class="evidence-card"><span>전체 채점 정답률</span><strong>${lastDay?.accuracy==null?'기록 대기':lastDay.accuracy+'%'}</strong><small>반복·도움 학습 포함</small></div>
 </div>${c.ability.start?`<p class="muted">${escapeHtml(c.ability.start.day+' 새 실력 추정 시작: 그때 출제 난이도 '+Number(c.ability.start.from).toFixed(1)+(c.ability.start.evidence?', 누적 지연 첫 답·단어 기록 '+c.ability.start.evidence+'개'+(c.ability.start.cumulativeWords?'(이전 누적 단어 '+c.ability.start.cumulativeWords+'개 포함)':'')+'(정답 '+c.ability.start.evidenceSuccess+'%)':c.ability.start.accuracy==null?'':', 최근 정답률 '+c.ability.start.accuracy+'%')+'를 반영해 시작했어요.'+(c.ability.start.restartedFrom!=null?' (이전 시작값 '+Number(c.ability.start.restartedFrom).toFixed(1)+'에서 다시 맞춤)':''))}</p>`:''}
 <p class="muted">그날 각 어휘를 처음 푼 답마다 예상 정답률과 비교해 실력을 올리거나 같은 크기로 내려요. 출제는 예상 정답률이 약 78%인 어휘를 우선 골라요. 14일 뒤·한 달 뒤 문장 복습 일정은 실력 추정과 상관없이 유지합니다.</p></div>`:`<div class="card"><h3>승급 평가 · 최근 학습</h3><div class="evidence-grid">
 <div class="evidence-card"><span>전체 채점 정답률</span><strong>${lastDay?.accuracy==null?'기록 대기':lastDay.accuracy+'%'}</strong><small>반복·도움 학습 포함</small></div>
 <div class="evidence-card"><span>독립 평가 정답률</span><strong>${hasPromotion?firstScore+'%':'새 기록 대기'}</strong><small>${hasPromotion?assessment.independentlyCorrect+'/'+assessment.samples+'개 · 첫 평가 어휘':'이후 완료하는 학습부터 계산'}</small></div>
 <div class="evidence-card"><span>상위 단계 도전</span><strong>${hasPromotion?assessment.upperCorrect+'/'+assessment.upperAttempts+'개':'새 기록 대기'}</strong><small>3개 이상 도전 · 2개 이상 성공</small></div>
 <div class="evidence-card"><span>현재 장기 등급</span><strong>${stableBaselineLevel(c).toFixed(1)}</strong><small>하루 +0.3 · 특별 조건 최대 +0.4</small></div>
 </div><p class="muted">${escapeHtml(nextPromotion)} ${hasPromotion?'평가일 '+escapeHtml(assessment.date||'')+' · '+escapeHtml(assessment.reason||''):''}</p>
 <p class="muted">70%대부터 상위 단계 통과 시 승급을 고려하고, 80% 이상에서는 적극적으로 올려요. 상위 단계에서 몇 문제를 틀렸다고 바로 장기 등급을 낮추지 않으며 14일 뒤·한 달 뒤 문장 복습도 유지합니다.</p></div>`}
 <div class="card"><h3>처음 보는 연결 지문</h3><p class="muted">${readingAnswered?'최근 첫 풀이 '+readingCorrect+'/'+readingAnswered+'문제 · '+Math.round(readingCorrect/readingAnswered*100)+'%':'처음 보는 연결 지문을 풀면 결과가 여기에 표시돼요.'}</p></div>
 <div class="card"><h3>새 문맥 첫 시도 정답률</h3><p class="muted">${freshContext.attempts?Math.round(freshContext.correct/freshContext.attempts*100)+'% · 정답 '+freshContext.correct+' / '+freshContext.attempts+'문제 (최근 5회차)':'새 문맥 문제를 풀면 결과가 기록돼요.'}</p></div>
 <div class="card"><h3>교과서 어휘 지연 회상</h3><p class="muted">${textbookChecks.attempts?textbookChecks.success+'/'+textbookChecks.attempts+'회 · '+Math.round(textbookChecks.success/textbookChecks.attempts*100)+'%':'예정 복습에서 직접 답하면 결과가 여기에 표시돼요.'}</p></div>
  <div class="card"><h3>2~9단계 필수 어휘 전체 숙달</h3><p class="muted">${mt?'검수 단어 '+mt.total+'개 · 마스터 '+mt.mastered+'개 · 글에서 접함 '+mt.exposed+'개 · 미학습 '+mt.unseen+'개 · 기억 재확인 '+mt.refresh+'개':'검수된 어휘 목록을 확인 중입니다. 단어장을 열면 전체 숙달 현황이 표시됩니다.'}</p><p class="muted">난이도가 올라가도 미학습·미숙달 단어는 남습니다. 글로 쓸 수 있는지와 다른 날 직접 기억하는지, 7일·30일 뒤 기억까지 확인해 마스터로 분류합니다.</p></div>
  <div class="card"><div class="eyebrow">맞히는 방식과 기억을 따로 확인</div><h3>어휘 학습의 네 가지 모습</h3><div class="evidence-grid">${metric('보기로 알아보기',stats.recognition,'첫 답 기준')}${metric('다른 날 직접 회상',stats.recall,'보기·힌트 없이')}${metric('문맥에서 뜻 고르기',stats.transfer,'첫 답 기준')}${metric('내 문장에 사용',stats.use,'목표어를 보여준 사용 활동')}</div></div>
 <div class="card"><h3>시간이 지나도 기억하나요?</h3><div class="evidence-grid">${metric('7일 이상 뒤 회상',stats.retention7,'마지막 노출 후 7~29일')}${metric('30일 이상 뒤 회상',stats.retention30,'마지막 노출 후 30일 이상')}</div><p class="muted">장기 확인은 3일 이상 직접 회상, 7일 이상 뒤 성공, 내 문장 사용을 모두 확인한 단어예요. 지연 회상은 전날까지 본 단어를 보기 없이 직접 답한 성과예요.</p></div>
 <div class="card"><h3>오늘의 적정 분량</h3><p>새 어휘 회차당 ${newWordCap}개 · 밀린 복습 ${backlog}개 · 예정 복습 ${budget.due}개${budget.textbookDue?' · 교과서 복습 '+budget.textbookDue+'개':''}</p><p class="muted">1일·4일 짧은 확인과 14일·한 달 문장 복습을 먼저 풀고, 실제 학습 20분까지 밀린 복습과 도전 어휘를 함께 연습해요.</p><small class="muted">최근 학습 시간: ${c.sessions[0]?.activeMinutes!=null?c.sessions[0].activeMinutes+'분':'개편 후 기록 대기'}</small></div>
 <div class="card"><h3>다음 우선순위</h3><div class="list">${weak.length?weak.map(w=>`<div class="item"><strong>${escapeHtml(w.w)}</strong> <small>${escapeHtml(w.d)} · 다음 복습 ${escapeHtml(reviewDueLabel(c.words[w.w].nextReviewAt))}</small></div>`).join(''):'<p class="muted">학습 기록이 쌓이면 개인별 복습을 안내해요.</p>'}</div></div>
 <div class="card"><h3>학습 중 난이도 조정</h3><p>${escapeHtml(levelAdjustmentLabel(c)||(c.ability?'다음 학습을 마치면 이 회차의 실력 추정 변화를 보여 드려요.':'다음 학습을 마치면 이 회차의 등급 변화를 보여 드려요.'))}</p>${!c.ability&&c.taskLevelCalibration?`<p>${escapeHtml(c.taskLevelCalibration.day+' · 최근 '+c.taskLevelCalibration.days.length+'일 정답률 '+c.taskLevelCalibration.accuracy+'%('+c.taskLevelCalibration.graded+'문제)를 반영해 출제 난이도를 '+c.taskLevelCalibration.from+' → '+c.taskLevelCalibration.to+'(으)로 맞췄어요. 장기 등급과 복습 일정은 그대로예요.')}</p>`:''}<p class="muted">${c.ability?'그날 각 어휘의 첫 시도마다 예상 정답률과 비교해 실력 추정과 아이별 어휘 난이도를 같은 규칙으로 올리고 내립니다(하루 최대 +0.4 / −0.6, 객관식 찍기·힌트 보정 적용). 같은 날 해설을 본 뒤 반복한 답은 반영하지 않으며, 장기 등급은 최근 5학습일 실력 추정의 평균으로 천천히 따라갑니다. 14일·한 달 문장 복습 일정은 난이도 변화와 상관없이 유지하며, 이 수치는 학습용 추정값으로 공인 어휘력 점수나 실제 학년 점수가 아닙니다.':'출제 난이도는 70%대부터 상위 문제 도전을 늘리고, 80% 이상은 적극적으로 조정해요. 장기 등급은 서로 다른 어휘 6개 이상의 첫 시도 평가와 상위 단계 3개 중 2개 성공 등을 확인한 뒤 일반적으로 하루 최대 +0.3, 뛰어난 근거가 있으면 최대 +0.4 올립니다. 서로 다른 어휘 3개를 평가할 때마다 다음 출제 난이도를 조정해요. 객관식만 맞히거나 해설을 보고 반복한 정답은 승급 근거로 충분하지 않아요. 서로 다른 어휘 3개에서 뜻 이해의 어려움이 확인되면 0.2~0.3씩 낮추고, 문장 구성의 어려움은 그 단어의 연습을 보강합니다. 현재 문제와 이미 공부한 목표 단어는 유지하고, 아직 배우지 않은 다음 어휘부터 새 수준을 적용해요. 순위 등급은 학습을 마칠 때 확정하며 실시간 변화를 두 번 더하지 않습니다. 이 등급은 게임용 학습 추정값이며 공인 어휘력 점수나 실제 학년 점수가 아닙니다.'}</p></div>`;
}

function show(id){if(!['learn','intro','reading'].includes(id)){pauseLearningClock();if(checkpointSession()){localSave();cloudSave()}}else{resumeLearningClock();if(session?.completed)return}if(['home','characters','ranking'].includes(id))renderExploration();if(id==='home'){renderResumeButton();renderTodayCompletion();renderStudySummary()}if(id==='home')setTimeout(warmDailyQuestions,0);document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id===id));document.querySelectorAll('.nav').forEach(x=>x.classList.toggle('active',x.dataset.go===id));if(id==='wordbook'){renderWordbook();if(wordbookView==='levels')loadVocabularyIndex()}if(id==='report'){if(!['ayoung','inseong','test'].includes(reportProfile))reportProfile=['ayoung','inseong','test'].includes(state.selected)?state.selected:'ayoung';renderReport();if(!vocabularyIndex.loaded&&!vocabularyIndex.loading)void loadVocabularyIndex()}window.scrollTo({top:0,behavior:'smooth'})}
function authErrorMessage(error){
 const code=error?.code,status=Number(error?.status)||0;
 if(status>=500||status===408||code==='request_timeout')return '로그인 서버 연결이 지연됐어요. 잠시 뒤 다시 시도해 주세요.';
 if(status===429||code==='over_request_rate_limit')return '로그인 요청이 많아 잠시 기다려야 해요. 잠시 뒤 다시 시도해 주세요.';
 if(code==='email_not_confirmed')return '이메일 확인이 필요해요. 받은 확인 메일의 링크를 눌러 주세요.';
 if(code==='invalid_credentials')return '이메일 또는 비밀번호가 일치하지 않아요. 입력 내용을 확인해 주세요.';
 if(error?.name==='AuthRetryableFetchError'||error?.name==='AbortError'||/network|failed to fetch|fetch failed|timed?\s*out/i.test(error?.message||''))return '로그인 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 잠시 뒤 다시 시도해 주세요.';
 return '로그인을 완료하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
}
function syncAuthControls(){
 const busy=authSubmitPending||!!authLoadTask;
 for(const id of ['signIn','signUp','resendConfirm','email','password'])$(id).disabled=busy;
 $('signIn').textContent=authSubmitPending?'로그인 중…':authLoadTask?'기록 확인 중…':'로그인';
 const retry=$('retryRecords');
 if(retry){retry.classList.toggle('hidden',!authUser||canSaveLearning());retry.disabled=busy}
}
async function login(){
 if(authSubmitPending||authLoadTask)return;
 const email=$('email').value.trim(),password=$('password').value;
 if(!email||!password)return setMsg('이메일과 비밀번호를 입력해 주세요.',true);
 authSubmitPending=true;syncAuthControls();setMsg('로그인 중…');
 try{
  const {data,error}=await sb.auth.signInWithPassword({email,password});
  if(error)return setMsg(authErrorMessage(error),true);
  if(!data?.session?.user)return setMsg('로그인 상태를 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.',true);
  await applyAuth(data.session);
 }catch(error){setMsg(authErrorMessage(error),true)}
 finally{authSubmitPending=false;syncAuthControls()}
}
async function retryRecords(){
 if(authSubmitPending||authLoadTask||!authUser)return;
 await applyAuth({user:authUser});
}
async function signup(){const email=$('email').value.trim(),password=$('password').value;if(!email||password.length<6)return setMsg('이메일과 6자 이상의 비밀번호를 입력해 주세요.',true);setMsg('계정을 만드는 중…');const {data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin}});if(error)return setMsg(error.message,true);setMsg(data.session?'계정이 만들어졌어요.':'확인 메일을 보냈어요. 메일의 확인 링크를 눌러 주세요.')}
async function resendConfirm(){const email=$('email').value.trim();if(!email)return setMsg('먼저 이메일을 입력해 주세요.',true);setMsg('확인 메일을 다시 보내는 중…');const {error}=await sb.auth.resend({type:'signup',email,options:{emailRedirectTo:location.origin}});if(error)return setMsg(error.message,true);setMsg('새 확인 메일을 보냈어요. 가장 최근 메일의 링크를 눌러 주세요.')}
function setMsg(m,e=false){$('authMsg').textContent=m;$('authMsg').className='authmsg'+(e?' error':'')}
async function applyAuth(sessionObj){
 const nextUser=sessionObj?.user||null;
 if(nextUser?.id===authUser?.id){
  if(canSaveLearning())return;
  if(authLoadTask)return authLoadTask;
 }
 const previousAccount=authUser?.id;
 const epoch=++authEpoch;loadedAccount=null;cloudBaseline=null;cloudLoadSaveDelayed=false;authUser=nextUser;
 $('authGate').classList.remove('hidden');
 $('textbookHome')?.classList.add('hidden');
 $('textbookExercise')?.classList.add('hidden');
 textbookPractice?.reset();
 if(previousAccount!==nextUser?.id){
  setStudyStartStatus();
  vocabularyIndex={account:nextUser?.id||null,rows:[],loaded:false,loading:false,error:'',task:null};
  vocabularyFilter={band:0,query:'',status:'all',page:0};
  if($('vocabularySearch'))$('vocabularySearch').value='';if($('vocabularyStatus'))$('vocabularyStatus').value='all';
  for(const p of preparations.values())p.cancel();preparations.clear();
  if(session?.preparation)session.preparation.cancel();session=null;
  state=mergeState(initial());
 }
 if(!nextUser){authLoadTask=null;syncAuthControls();setMsg('로그인하면 저장된 기록을 불러옵니다.');renderAll();return}
 const account=nextUser.id;
 $('accountEmail').textContent=nextUser.email||'가족 계정';
 setMsg('저장된 학습 기록을 확인하고 있어요…');
 const task=(async()=>{
  try{
   if(cloudSaveTask)await withDeadline(cloudSaveTask,10000,'진행 중인 학습 기록 저장이 지연됐어요. 다시 시도해 주세요.');
   if(epoch!==authEpoch)return;
   const loaded=await cloudLoad(account,epoch);
   if(!loaded||epoch!==authEpoch||!canSaveLearning())return;
   $('authGate').classList.add('hidden');setMsg('');
   $('textbookHome')?.classList.toggle('hidden',account!==AUTHORED_OWNER);
   if($('wordbook').classList.contains('active')&&wordbookView==='levels')loadVocabularyIndex();
   $('cloudPill').textContent=cloudLoadSaveDelayed?'저장 지연 · 기기 기록 유지':'클라우드 연결';$('cloudPill').classList.toggle('on',!cloudLoadSaveDelayed);
   setTimeout(async()=>{
    if(epoch!==authEpoch||!canSaveLearning())return;
    try{
     await ensureCatalog(child().difficulty,'daily');
     if(epoch!==authEpoch||!canSaveLearning())return;
     warmDailyQuestions();const st=await curriculumStatus();
     if(epoch!==authEpoch||!canSaveLearning())return;
     if(st&&$('curriculumProgress')){
      const n=Object.values(st).reduce((a,b)=>a+Number(b||0),0),ready=n>=5000&&n<=7000;
      $('curriculumProgress').textContent=ready?'2차 선별 완료 · 사용 가능 '+n.toLocaleString()+'개 · 학년은 권장 단계':'사용 가능 '+n.toLocaleString()+'개 · 점검 필요';
      if($('buildCurriculum')){$('buildCurriculum').textContent=ready?'어휘 DB 확인 완료':'다시 확인';$('buildCurriculum').disabled=ready;}
     }
    }catch{}
   },700);
  }catch(e){
   if(epoch!==authEpoch)return;
   loadedAccount=null;++authEpoch;
   $('cloudPill').textContent='기록 불러오기 실패';$('cloudPill').classList.remove('on');
   setMsg('로그인은 확인됐지만 학습 기록을 불러오지 못했어요. 아래의 “기록 다시 불러오기”를 눌러 주세요.',true);
  }
 })();
 authLoadTask=task;
 syncAuthControls();
 try{return await task}finally{if(authLoadTask===task)authLoadTask=null;syncAuthControls()}
}

function startVoice(){
 const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)return alert('이 브라우저에서는 음성입력을 지원하지 않아요. Chrome/Edge에서 사용해 주세요.');
 const r=new R();r.lang='ko-KR';r.interimResults=false;$('mic').classList.add('recording');$('mic').textContent='듣는 중…';
 r.interimResults=true;r.onspeechstart=()=>markStudyActivity();r.onresult=e=>{$('answer').value=Array.from(e.results).map(x=>x[0].transcript).join(' ');answerSource='voice';markStudyActivity()};r.onend=()=>{$('mic').classList.remove('recording');$('mic').textContent='🎤 음성 입력'};r.onerror=()=>{$('mic').classList.remove('recording');$('mic').textContent='🎤 음성 입력'};r.start();
}
let textbookPractice;
if ($('textbookOpen')) $('textbookOpen').onclick=async()=>{
 if (authUser?.id!==AUTHORED_OWNER || !canSaveLearning()) return;
 show('textbook');
 try {
  const {mountTextbookPractice}=await import('./lib/textbook-practice.js');
  textbookPractice??=mountTextbookPractice({
   client:sb,identity:()=>({id:authUser?.id,profile:state.selected}),day:today,
   progress:()=>child().textbookReview||{},
   recordPractice:(id,outcome)=>{
    if(!canSaveLearning())return;
    const c=child();
    c.textbookReview={...(c.textbookReview||{}),[id]:outcome};
    storeLearnerCheckpoint(state.selected);localSave();
    cloudSave().then(ok=>{if(ok&&!savedLesson())warmDailyQuestions()});
    renderRoundSummary();renderReport();
   }
  });
  await textbookPractice.open();
 } catch { $('textbookStatus').textContent='연습 화면을 열지 못했어요. 홈으로 돌아가 다시 열어 주세요.'; }
};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;$('installHint').textContent='지금 바로 앱으로 설치할 수 있어요.'});
scheduleDailyLeague();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDailyLeague()});
$('evolutionGrid')?.addEventListener('click',e=>{const b=e.target.closest('[data-evolution]');if(b&&!b.disabled)equipEvolution(b.dataset.evolution)});
$('customizationShop')?.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.cosmeticTab){cosmeticTab=b.dataset.cosmeticTab;cosmeticPreview=null;renderCustomization()}else if(b.dataset.cosmeticPreview)previewCosmetic(b.dataset.cosmeticPreview);else if(b.dataset.cosmeticApply)applyCosmetic(b.dataset.cosmeticApply);else if(b.dataset.cosmeticReset)resetCosmetic(b.dataset.cosmeticReset)});
$('characterGrid')?.addEventListener('click',e=>{const button=e.target.closest('[data-character]');if(button)selectCharacter(button.dataset.character)});
$('installBtn').onclick=async()=>{if(deferredPrompt){deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null}else alert('브라우저 메뉴에서 “앱 설치” 또는 “홈 화면에 추가”를 눌러주세요.')};
document.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>{pauseLearningClock();checkpointSession();if(session?.preparation)session.preparation.cancel();session=null;state.selected=b.dataset.profile;setStudyStartStatus();localSave();cloudSave();renderAll();show('home');warmDailyQuestions()});
// The report follows the learner just chosen on the home screen.
document.querySelectorAll('[data-profile]').forEach(b=>b.addEventListener('click',()=>{reportProfile=null},true));
document.querySelectorAll('[data-report-profile]').forEach(b=>b.onclick=()=>{reportProfile=b.dataset.reportProfile;reportHistoryPage=0;renderReport()});
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>show(b.dataset.go));
document.querySelectorAll('[data-wordbook-view]').forEach(b=>b.onclick=()=>{wordbookView=b.dataset.wordbookView;renderWordbook();if(wordbookView==='levels')loadVocabularyIndex()});
$('vocabularyLevels')?.addEventListener('click',e=>{const b=e.target.closest('[data-vocabulary-band]');if(!b)return;vocabularyFilter.band=Number(b.dataset.vocabularyBand);vocabularyFilter.page=0;renderVocabularyOverview()});
if($('vocabularySearch'))$('vocabularySearch').oninput=()=>{vocabularyFilter.query=$('vocabularySearch').value;vocabularyFilter.page=0;renderVocabularyOverview()};
if($('vocabularyStatus'))$('vocabularyStatus').onchange=()=>{vocabularyFilter.status=$('vocabularyStatus').value;vocabularyFilter.page=0;renderVocabularyOverview()};
if($('vocabularyAll'))$('vocabularyAll').onclick=()=>{vocabularyFilter.band=0;vocabularyFilter.page=0;renderVocabularyOverview()};
if($('vocabularyReload'))$('vocabularyReload').onclick=()=>loadVocabularyIndex(true);
$('vocabularyPages')?.addEventListener('click',e=>{const b=e.target.closest('[data-vocabulary-page]');if(!b||b.disabled)return;vocabularyFilter.page+=Number(b.dataset.vocabularyPage);renderVocabularyOverview()});
$('startDaily').onclick=()=>buildSession('daily');$('startReview').onclick=()=>buildSession('review');$('levelTest').onclick=()=>buildSession('level');
let answerCheckpointTimer=null;
$('answer').addEventListener('input',e=>{markStudyActivity(e);clearTimeout(answerCheckpointTimer);answerCheckpointTimer=setTimeout(()=>{if(session&&canSaveLearning()){checkpointSession();localSave()}},500)});
$('readingReviewDraft')?.addEventListener('input',e=>{
 const word=e.target.dataset.word,progress=session?.minimumReviewProgress;
 if(!session?.minimumReview||!progress||!word)return;
 const drafts=progress.drafts??={};
 drafts[word]=e.target.value.slice(0,1000);markStudyActivity(e);
 clearTimeout(answerCheckpointTimer);answerCheckpointTimer=setTimeout(()=>{if(session&&canSaveLearning()&&checkpointSession()){localSave();cloudSave()}},500);
});
document.addEventListener('pointerdown',markStudyActivity,{passive:true});
document.addEventListener('wheel',markStudyActivity,{passive:true});
document.addEventListener('touchmove',markStudyActivity,{passive:true});
$('holdPendingGrades').onclick=()=>{void continuePendingLearning(true)};
 $('readingNext').onclick=nextReadingPractice;
 $('submit').onclick=()=>gradeCurrent(false);$('hint').onclick=showHint;$('dontKnow').onclick=()=>gradeCurrent(true);$('next').onclick=nextQuestion;$('introNext').onclick=nextIntro;
if($('finishEarly')){$('finishEarly').textContent='잠시 쉬기';$('finishEarly').onclick=()=>{if(!session)return;if(session.mode==='level'){finishSession();return}pauseLearningClock();checkpointSession();localSave();cloudSave();show('home');renderResumeButton()}};$('mic').onclick=startVoice;
$('signIn').onclick=login;$('signUp').onclick=signup;$('resendConfirm').onclick=resendConfirm;$('password').addEventListener('keydown',e=>{if(e.key==='Enter')login()});
if($('retryRecords'))$('retryRecords').onclick=retryRecords;
$('signOut').onclick=()=>sb.auth.signOut();$('syncNow').onclick=()=>cloudSave(false);if($('buildCurriculum'))$('buildCurriculum').onclick=buildFixedCurriculum;
let authSettled=false;
const authTimer=setTimeout(()=>{
  if(!authSettled){
    $('cloudPill').textContent='동기화 지연';
    $('cloudPill').classList.remove('on');
  }
},8000);
withDeadline(sb.auth.getSession(),12000,'자동 로그인 확인이 지연됐어요.')
  .then(({data,error})=>{
    authSettled=true; clearTimeout(authTimer);
    if(error){
      $('cloudPill').textContent='동기화 오류';
      $('authGate').classList.remove('hidden');
      setMsg(authErrorMessage(error),true);
      return;
    }
    if(!data.session){
      $('cloudPill').textContent='로그인 필요';
      $('authGate').classList.remove('hidden');
      return;
    }
    applyAuth(data.session);
  })
  .catch(error=>{
    authSettled=true; clearTimeout(authTimer);
    $('cloudPill').textContent='동기화 오류';
    $('authGate').classList.remove('hidden');
    setMsg(authErrorMessage(error),true);
  });
sb.auth.onAuthStateChange((_e,s)=>setTimeout(()=>applyAuth(s),0));

if('serviceWorker'in navigator){
  let reloading=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(reloading)return;
    reloading=true;
    location.reload();
  });
  navigator.serviceWorker.register('/service-worker.js',{updateViaCache:'none'})
    .then(reg=>reg.update())
    .catch(()=>{});
}
renderAll();
const hubBackOrigin=hubQueryParam('hub');
if(hubBackOrigin&&/^https:\/\/[a-z0-9.-]+$/i.test(hubBackOrigin)){
 const topHeader=document.querySelector('header.top');
 if(topHeader){
  const a=document.createElement('a');
  a.className='pill';
  a.style.textDecoration='none';
  a.style.cursor='pointer';
  a.href=hubBackOrigin+'/?profile='+encodeURIComponent(state.selected==='inseong'?'인성':'아영');
  a.textContent='← 오늘의 공부';
  topHeader.insertBefore(a,$('cloudPill'));
 }
}

document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseLearningClock();if(checkpointSession()){localSave();cloudSave()}}else if(session&&['learn','intro','reading'].some(id=>$(id)?.classList.contains('active')))resumeLearningClock()});
window.addEventListener('pagehide',()=>{pauseLearningClock();if(checkpointSession()){localSave();cloudSave()}});
setInterval(()=>{if(!document.hidden&&session&&!session.completed&&['learn','intro'].some(id=>$(id)?.classList.contains('active'))&&checkpointSession()){localSave();cloudSave()}},30000);



setInterval(()=>{
 if(document.hidden)return;
 if(session?.minimumReview&&$('reading').classList.contains('active')&&!stopAtDailyLimit()){
  if(activeTime()>=FINAL_SENTENCE_START_MS&&!session.minimumReviewProgress?.finalWord&&minimumReviewWords(session).length){
   renderMinimumReview(session);window.scrollTo(0,0);
  }else renderStudyClock();
 }
 if(session?.masterySummary&&$('reading').classList.contains('active')&&!stopAtDailyLimit())renderStudyClock();
 // Repaint recovery eligibility even when the grade poll is blocked or paused.
 if(session?.waitingForGradeResults)renderGradingProgress(session);
 processGradingQueue(session);
},2000);
window.addEventListener('online',()=>processGradingQueue(session,true));
