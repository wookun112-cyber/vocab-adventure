import assert from 'node:assert/strict';
import {TEXTBOOK_ASSIGNMENT_PREFIX,TEXTBOOK_PREVIOUS_LEVELS,textbookWritingTask} from '../lib/textbook-contract.js';
import {authorizeGradeTask} from '../lib/server/grade-access.js';

const row={id:'SSAC-2-056',word:'힐끗힐끗',definition:'곁눈으로 잠깐씩 보다',level:3,
  questions:[null,null,null,null,null,{slot:6,type:'subjective_use',studentAnswerGrading:'app_ai_only',prompt:'‘힐끗힐끗’을 넣어 문장을 써 보세요.'}]};
const task=textbookWritingTask(row);
const removed={...row,word:'날개'};
assert.equal(textbookWritingTask(removed),null);
const rpc=async()=>{throw Error('Textbook assignment must not touch the regular lesson')};
const read=async(auth,id)=>{assert.equal(auth,'Bearer test');return id===row.id?row:null;};
await authorizeGradeTask('Bearer test',task,rpc,read);
const [changedId,previousLevel]=Object.entries(TEXTBOOK_PREVIOUS_LEVELS)[0];
const changed={...row,id:changedId,level:previousLevel===5?4:5};
await authorizeGradeTask('Bearer test',textbookWritingTask(changed),rpc,async()=>changed);
await authorizeGradeTask('Bearer test',{...textbookWritingTask(changed,previousLevel),pollOnly:true},rpc,async()=>changed);
await assert.rejects(authorizeGradeTask('Bearer test',textbookWritingTask(changed,10),rpc,async()=>changed),{code:'invalid_grade_task'});
await assert.rejects(authorizeGradeTask('Bearer test',{...task,targetWord:removed.word},rpc,async()=>removed),{code:'invalid_grade_task'});
for (const change of [
  {question:'다른 문제'}, {definition:'다른 뜻'}, {targetWord:'다른 단어'}, {readerLevel:9},
  {acceptedAnswers:[row.word]}, {previousExamples:['다른 예문']},
  {assignmentId:TEXTBOOK_ASSIGNMENT_PREFIX+'SSAC-2-015'}, {taskType:'definition_recall'}
]) {
  await assert.rejects(authorizeGradeTask('Bearer test',{...task,...change},rpc,read),{code:'invalid_grade_task'});
}
let oldCalls=0;
await authorizeGradeTask('Bearer test',{...task,assignmentId:'old-lesson:0'},async(_,name)=>{
  assert.equal(name,'get_vocab_grade_assignment');
  oldCalls++;
  return true;
},read);
assert.equal(oldCalls,1);
console.log('Textbook grading checks passed: canonical assignment, tampering rejected, regular grading unchanged.');
