import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {renderContext} from './build-level-five-six-bank.mjs';
import {structureIssues} from '../lib/server/editorial-validation.js';
import {sentenceWritingTask,isRecordedVocabulary} from '../lib/learning-model.js';

export const CONCEPT_BANK_REVISION='vocab-bank-20261210-concept-v1';

export function compileConceptBank(jobs){
 assert.equal(new Set(jobs.map(j=>j.word)).size,jobs.length);
 return jobs.map(({word,word_data:d,seed})=>{
  assert.deepEqual(structureIssues(seed,word),[],word+' editorial structure');
  assert.ok(isRecordedVocabulary(word,d.domain,d.band),word+' must pass isRecordedVocabulary');
  assert.ok(d.band>=3&&d.band<=6,word+' band 3..6');
  assert.equal(d.word,word);
  const review={status:'authored_draft',author:'concept-editorial-20261210',independentlyVerified:false,aiEditorialReviewComplete:true,deterministicStructureChecked:true,automaticallyPublish:false};
  const row={...d,revision:CONCEPT_BANK_REVISION,sourceKind:'concept_bank',example:renderContext(seed.contexts[3],false),confusion:seed.nearby[0],contrast:`${word}: ${seed.choices[0]}. ${seed.nearby[0]}: ${seed.choices[1]}.`,acceptedAlternatives:seed.acceptedAlternatives||[],questions:[]};
  const accepted=[...new Set([word,word.replace(/\s+/gu,''),...(seed.acceptedAlternatives||[])])];
  for(let slot=1;slot<=10;slot++){
   const type=slot<=3?'mc_context':slot<=6?'mc_usage':slot<=9?'subjective_recall':'subjective_use';
   const q={slot,type,word,band:d.band,showTarget:slot>=4&&slot<=6||slot===10,options:[],review:{...review},doesNotCompleteWord:slot!==10};
   if(slot<=3){
    q.context=renderContext(seed.contexts[slot-1],true);
    q.prompt='지문의 빈칸에 가장 알맞은 개념어를 고르세요.';
    q.options=[word,...seed.nearby].map((text,i)=>({text,correct:i===0}));
    q.explanation=`정답은 ‘${word}’입니다. ${d.definition} ${renderContext(seed.contexts[slot-1],false)}`;
   }else if(slot<=6){
    q.context=renderContext(seed.contexts[slot-1],false);
    q.prompt=`이 글에서 ‘${word}’의 뜻으로 가장 알맞은 설명을 고르세요.`;
    q.options=seed.choices.map((text,i)=>({text,correct:i===0}));
    q.explanation=`‘${word}’은 여기서 ‘${seed.choices[0]}’의 뜻으로 쓰였습니다. ${d.definition}`;
   }else if(slot<=9){
    q.context=renderContext(seed.contexts[slot-1],true);
    q.prompt=`${d.definition} 뜻과 예문을 보고 빈칸에 들어갈 어휘를 쓰세요.`;
    q.answer=word;
    q.acceptedAnswers=accepted;
    q.allowNaturalInflections=false;
    q.minorSpacingAndSpellingErrors='meaning_preserving_only';
    q.explanation=`목표 어휘는 ‘${word}’입니다. ${renderContext(seed.contexts[slot-1],false)} ${d.definition}`;
   }else{
    q.context='';
    q.prompt=sentenceWritingTask(word).prompt;
    q.acceptedAnswers=[];
    q.examples=[];
    q.grading={targetMeaning:d.definition,semanticGraderRequired:true,targetPresenceAloneIsInsufficient:true,fullCreditRequires:['목표 개념어를 정확하게 쓴다.','문장 전체에서 개념어의 뜻과 쓰임이 자연스럽게 드러난다.','어휘 나열이나 질문 복사만으로 완료하지 않는다.'],allowMinorSpellingErrors:true,allowNaturalDerivations:[]};
    q.explanation='개념어의 뜻이 문장 전체에서 정확하게 드러나는지 확인해요.';
   }
   assert.ok(!/[{}]/.test(q.context));
   row.questions.push(q);
  }
  return row;
 });
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const jobs=JSON.parse(fs.readFileSync(new URL('../database/concept-seeds.json',import.meta.url),'utf8'));
 const rows=compileConceptBank(jobs);
 const archive=gzipSync(Buffer.from(JSON.stringify(rows)),{level:9}).toString('base64');
 fs.writeFileSync(new URL('../lib/server/concept-bank-data.js',import.meta.url),'// Server-only reviewed textbook concept bank; never included in public assets.\nexport const conceptArchive='+JSON.stringify(archive)+';\n');
 const wordList=rows.map(r=>`'${r.word.replaceAll("'","''")}'`).join(', ');
 const sql=`-- Optional additive sync for restored textbook concept terms (no learner state changes).\nupdate public.curriculum_words\n set quality_status = 'approved',\n     review_flags = array_remove(coalesce(review_flags, '{}'), 'context_only_expression'),\n     review_reason = '2026-12-10 초4~초6 및 중등 기초 교과 핵심 개념어 복원',\n     reviewed_at = now(),\n     updated_at = now()\n where word in (${wordList});\n`;
 fs.writeFileSync(new URL('../database/restore-concept-words-20261210.sql',import.meta.url),sql);
 console.log(JSON.stringify({words:rows.length,questions:rows.length*10,revision:CONCEPT_BANK_REVISION}));
}
