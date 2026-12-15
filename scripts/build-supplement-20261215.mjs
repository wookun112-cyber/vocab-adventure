import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {renderContext} from './build-level-four-bank.mjs';
import {structureIssues} from '../lib/server/editorial-validation.js';
import {sentenceWritingTask,isLearningTarget,isRetiredVocabulary,calibratedWord} from '../lib/learning-model.js';
import {AUTHORED_OWNER} from '../lib/authored-policy.js';
import {authoredCurriculum} from '../api/authored-bank.js';
import {OFFLINE_ROWS} from '../lib/server/offline-bank-runtime.js';
import {batch1} from '../database/supplement-20261215-batch1.mjs';
import {batch2} from '../database/supplement-20261215-batch2.mjs';
import {batch3} from '../database/supplement-20261215-batch3.mjs';

export const revisions=[
 'vocab-bank-20261215-supplement-1-v1',
 'vocab-bank-20261215-supplement-2-v1',
 'vocab-bank-20261215-supplement-3-v1',
];

const leads={
 국어:['국어 시간에 글을 읽던 학생들은','독서 모둠에서 내용을 정리하던 친구들은','글쓰기 활동을 하던 모둠은','토론 시간에 발표를 준비하던 학생들은','교과서를 함께 읽던 친구들은','문학 모둠에서 작품을 살피던 학생들은','글의 짜임을 확인하던 모둠은','친구들과 짧은 글을 고치던 학생들은','수업을 마치고 복습하던 학생들은'],
 사회:['사회 시간에 자료를 조사하던 모둠은','신문 기사를 함께 읽던 학생들은','지역 문제를 토론하던 주민 모임은','역사 자료를 살피던 친구들은','경제 활동을 조사하던 모둠은','지도를 펼쳐 놓고 토론하던 학생들은','발표 자료를 준비하던 친구들은','사회 문제를 정리하던 모둠은','수업 내용을 복습하던 학생들은'],
 과학:['과학실에서 실험을 준비하던 모둠은','탐구 보고서를 쓰던 학생들은','자연 현상을 관찰하던 동아리는','실험 결과를 정리하던 친구들은','과학 자료를 읽던 모둠은','모형을 만들며 탐구하던 학생들은','관찰 기록을 비교하던 친구들은','실험 안전을 확인하던 모둠은','배운 내용을 복습하던 학생들은'],
 '수학·논리':['수학 시간에 풀이를 비교하던 학생들은','자료를 정리하던 모둠은','논리 퍼즐을 풀던 친구들은','표와 그래프를 살피던 모둠은','규칙을 찾아 설명하던 학생들은','추론 문제를 풀던 친구들은','근거를 정리하던 모둠은','생각을 비교하던 학생들은','배운 내용을 복습하던 학생들은'],
};
const idiomLeads=['친구들과 이야기를 나누던 중','모둠 활동을 하던 학생들은','가족과 대화를 하던 중','동화를 읽던 친구들은','학교에서 있었던 일을 이야기하던 친구들은','발표를 준비하던 학생들은','친구의 고민을 들어 주던 중','생활 속 상황을 정리하던 모둠은','배운 내용을 복습하던 친구들은'];
const cleanClue=(definition,word)=>definition.replace(/[.]$/u,'').replaceAll(word,'이 대상');
function labelFor(definition){return definition.replace(/[.]$/u,'').trim();}
function hash(text){let h=2166136261;for(const ch of text){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0;}return h;}
function buildSeed(meta,allMeta,existingPool){
 const [word,band,domain,definition,family]=meta,clue=cleanClue(definition,word),leadList=(family==='idiom'||family==='hanja')?idiomLeads:(leads[domain]||leads.국어);
 const contexts=[
  `${leadList[0]} ‘${clue}’라는 설명에 해당하는 말로 ‘{${word}}’를 배웠다.`,
  `${leadList[1]} ‘${clue}’는 뜻을 가진 ‘{${word}}’를 찾아 기억해 두었다.`,
  `${leadList[2]} ‘${clue}’라는 뜻과 관련해 ‘{${word}}’를 사용하여 짧게 설명했다.`,
  `${leadList[3]} ‘{${word}}’라는 말이 ‘${clue}’는 상황에서 왜 어울리는지 친구들과 이야기했다.`,
  `${leadList[4]} ‘{${word}}’를 활용해 ‘${clue}’는 내용을 한 문장으로 정리했다.`,
  `${leadList[5]} ‘{${word}}’의 쓰임이 ‘${clue}’는 뜻과 맞는지 서로 확인했다.`,
  `${leadList[6]} ‘${clue}’는 설명과 어울리도록 ‘{${word}}’를 문장에 넣었다.`,
  `${leadList[7]} ‘${clue}’는 뜻이 드러나게 ‘{${word}}’를 사용해 짧게 적었다.`,
  `${leadList[8]} ‘${clue}’는 내용을 바탕으로 ‘{${word}}’가 들어간 예를 만들었다.`,
 ].map(text=>text.length<30?text+' 오늘 배운 내용을 다시 정리하며 뜻을 확인했다.':text);
 const sameFamily=allMeta.filter(x=>x[0]!==word&&x[4]===family&&(family!=='tool'||x[2]===domain)).map(x=>({word:x[0],band:x[1],definition:x[3],domain:x[2]}));
 const sameDomain=sameFamily.filter(x=>x[2]===domain);
 const pickPool=sameDomain.length>=4?sameDomain:sameFamily.length>=4?sameFamily:existingPool.filter(x=>x.word!==word&&x.domain===domain);
 const nearby=[...new Map(pickPool.map(x=>[x.word,x])).values()]
  .sort((a,b)=>hash(word+'|'+a.word)-hash(word+'|'+b.word)||a.word.localeCompare(b.word))
  .slice(0,4);
 assert.equal(nearby.length,4,`${word}: fewer than four nearby words`);
 const choiceWords=[...nearby.map(x=>x.word),word];
 const choices=[labelFor(definition),...nearby.map(x=>labelFor(x.definition))];
 assert.equal(new Set(choices).size,5,`${word}: duplicate choice labels`);
 return {word,band,domain,definition,family,contexts,choices,nearby:choiceWords.slice(0,4)};
}
function compileBatch(meta,batchName,revision,existingPool){
 const seedMap=new Map(meta.map(m=>[m[0],m]));
 const rows=meta.map((m,index)=>{
  const seed=buildSeed(m,meta,existingPool),{word,band,domain,definition,contexts,choices,nearby}=seed;
  assert.deepEqual(structureIssues(seed,word),[],`${word}: editorial structure`);
  const c=calibratedWord({w:word,d:definition,band,cat:domain});assert.equal(c.band,band,`${word}: calibrated band`);assert.equal(c.cat,domain,`${word}: calibrated domain`);
  assert.equal(isLearningTarget(word,domain,band),true,`${word}: learning target`);
  const review={status:'authored_draft',author:'supplement-editorial-20261215',independentlyVerified:false,deterministicStructureChecked:true,automaticallyPublish:false};
  const row={word,definition,band,domain,example:renderContext(contexts[3],false),confusion:nearby[0],contrast:`${word}: ${choices[0]}. ${nearby[0]}: ${choices[1]}.`,grade_basis:'supplement_editorial_estimate_20261215',revision,acceptedAlternatives:[],questions:[]};
  const forms=[...new Set(contexts.flatMap(t=>[...t.matchAll(/\{([^{}]+)\}/gu)].map(x=>x[1])))];
  const accepted=[...new Set([word,word.replace(/\s+/gu,''),...(forms.filter(f=>f!==word&&f.startsWith(word)))] )];
  for(let slot=1;slot<=10;slot++){
   const type=slot<=3?'mc_context':slot<=6?'mc_usage':slot<=9?'subjective_recall':'subjective_use';
   const q={slot,type,word,band,showTarget:slot>=4&&slot<=6||slot===10,options:[],review:{...review},doesNotCompleteWord:slot!==10};
   if(slot<=3){
    q.context=renderContext(contexts[slot-1],true);q.prompt='지문의 빈칸에 가장 알맞은 어휘를 고르세요.';
    q.options=[word,...nearby].map((text,i)=>({text,correct:i===0}));
    q.explanation=`정답은 ‘${word}’입니다. ${definition} ${renderContext(contexts[slot-1],false)}`;
   }else if(slot<=6){
    q.context=renderContext(contexts[slot-1],false);q.prompt=`이 글에서 ‘${word}’의 쓰임에 맞는 설명을 고르세요.`;
    q.options=choices.map((text,i)=>({text,correct:i===0}));
    q.explanation=`‘${word}’의 쓰임은 여기서 ‘${choices[0]}’의 뜻입니다. ${definition}`;
   }else if(slot<=9){
    q.context=renderContext(contexts[slot-1],true);q.prompt=`${definition} 뜻과 예문을 보고 빈칸에 들어갈 어휘를 쓰세요.`;
    q.answer=word;q.acceptedAnswers=accepted;q.allowNaturalInflections=false;q.minorSpacingAndSpellingErrors='meaning_preserving_only';
    q.explanation=`목표 어휘는 ‘${word}’입니다. ${renderContext(contexts[slot-1],false)} ${definition}`;
   }else{
    q.context='';q.prompt=sentenceWritingTask(word).prompt;q.acceptedAnswers=[];q.examples=[];
    q.grading={targetMeaning:definition,semanticGraderRequired:true,targetPresenceAloneIsInsufficient:true,fullCreditRequires:['목표 어휘를 정확하게 쓴다.','문장 전체에서 목표 어휘의 뜻과 쓰임이 자연스럽게 드러난다.','어휘 나열이나 질문 복사만으로 완료하지 않는다.'],allowMinorSpellingErrors:true,allowNaturalDerivations:[]};
    q.explanation='목표 어휘의 뜻이 문장 전체에서 정확하게 드러나는지 확인해요.';
   }
   assert.ok(!/[{}]/.test(q.context));assert.ok(q.prompt?.trim());assert.ok(q.explanation?.trim());
   row.questions.push(q);
  }
  assert.equal(row.questions.length,10);
  assert.equal(seedMap.size,meta.length);
  return row;
 });
 return rows;
}
function writeBatch(index,batchName,meta,revision,existingPool){
 const rows=compileBatch(meta,batchName,revision,existingPool);
 const archive=gzipSync(Buffer.from(JSON.stringify(rows))).toString('base64');
 const exportName=`supplementBatch${index}Archive`;
 fs.writeFileSync(new URL(`../lib/server/supplement-batch${index}-data.js`,import.meta.url),`// Server-only 2026-12-15 supplement batch ${index}; structure checked, not human-certified.\nexport const ${exportName}=${JSON.stringify(archive)};\n`);
 const tag=`$sup${index}$`;
 const sql=`begin;\ninsert into vocab_private.bank_authoring_batches(user_id,batch_key,specification) values('${AUTHORED_OWNER}','${revision}','${JSON.stringify({words:rows.length,questionsPerWord:10,recall:3,ownSentence:1,source:'supplement-editorial-20261215',batch:batchName})}'::jsonb) on conflict(user_id,batch_key) do nothing;\nwith rows as(select value row from jsonb_array_elements(${tag}${JSON.stringify(rows)}${tag}::jsonb)),\nwp as(insert into vocab_private.bank_authoring_items(user_id,batch_key,word,band,slot,task_type,status,word_snapshot,question)\nselect '${AUTHORED_OWNER}','${revision}',row->>'word',(row->>'band')::smallint,(q->>'slot')::smallint,q->>'type','authored_draft',row-'questions',q from rows cross join lateral jsonb_array_elements(row->'questions') q\non conflict(user_id,batch_key,word,slot) do update set band=excluded.band,task_type=excluded.task_type,word_snapshot=excluded.word_snapshot,question=excluded.question,updated_at=now() returning word)\ninsert into public.curriculum_words(word,definition,band,domain,example,confusion,contrast,source,quality_status,review_flags,review_reason,reviewed_at,updated_at)\nselect distinct on (row->>'word') row->>'word',row->>'definition',(row->>'band')::smallint,row->>'domain',row->>'example',row->>'confusion',row->>'contrast','supplement_20261215_batch${index}','reviewed',array['supplement_20261215'],'2026-12-15 초·중등 부족 어휘 보충 배치${index}',now(),now() from rows\non conflict(word) do update set definition=excluded.definition,band=excluded.band,domain=excluded.domain,example=excluded.example,confusion=excluded.confusion,contrast=excluded.contrast,quality_status=excluded.quality_status,review_flags=excluded.review_flags,review_reason=excluded.review_reason,reviewed_at=now(),updated_at=now();\ncommit;\n`;
 fs.writeFileSync(new URL(`../database/supplement-20261215-batch${index}.sql`,import.meta.url),sql);
 return {batch:batchName,words:rows.length,questions:rows.length*10,revision};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const existing=[...authoredCurriculum(AUTHORED_OWNER).map(r=>{const c=calibratedWord({w:r.word,d:r.definition,band:r.band,cat:r.domain});return {word:r.word,definition:r.definition,band:c.band,domain:c.cat||r.domain}}),...OFFLINE_ROWS.filter(r=>isLearningTarget(r.word,r.domain,r.band)&&!isRetiredVocabulary(r)).map(r=>{const c=calibratedWord({w:r.word,d:r.definition,band:r.band,cat:r.domain});return {word:r.word,definition:r.definition,band:c.band,domain:c.cat||r.domain}})];
 const batches=[[batch1,'idioms-hanja-tools'],[batch2,'elementary-core-concepts'],[batch3,'middle-core-concepts']];
 const result=[];for(let i=0;i<batches.length;i++)result.push(writeBatch(i+1,batches[i][1],batches[i][0],revisions[i],existing));
 console.log(JSON.stringify(result));
}
