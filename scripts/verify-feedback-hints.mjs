import assert from 'node:assert/strict';
import {enrichBankWideReasons} from '../lib/server/bank-wide-feedback.js';
import {choiceHints} from '../api/authored-bank.js';

// Wrong-option explanations name what the chosen scene actually does.
const scene=(text)=>({word:'가열',definition:'물체에 열을 주어 따뜻하게 하거나 뜨겁게 하는 일입니다.',band:3,domain:'과학',
 questions:[{type:'mc_usage',prompt:'‘가열’의 뜻에 맞는 상황은 무엇인가요?',context:'',options:[
  {text:'물에 열을 주어 온도를 높인다.',correct:true},{text,correct:false},{text:'상품의 무게를 잰다.',correct:false},
  {text:'운동장 돌의 개수를 세었어요.',correct:false},{text:'미술관에서 그림을 감상했다.',correct:false}]}]});
const reasonFor=(text)=>{const row=scene(text);enrichBankWideReasons([row]);return row.questions[0].options[1].reason};
assert.match(reasonFor('물에 얼음을 넣어 온도를 낮춘다.'),/온도를 낮추는 일/,'cooling is not described as measuring temperature');
assert.doesNotMatch(reasonFor('물에 얼음을 넣어 온도를 낮춘다.'),/재거나 확인/);
assert.match(reasonFor('현재 기온을 온도계로 잰다.'),/재거나 확인/);
assert.match(reasonFor('빌린 물건을 돌려줘야 할 때까지의 기간이에요.'),/날짜나 기간/,'a return deadline is a deadline, not returning');
assert.doesNotMatch(reasonFor('꽃씨를 몇 개 심고 기다린다.'),/수나 횟수를 세는/,'planting a few seeds is not counting');
assert.match(reasonFor('운동장 돌의 개수를 세었어요.'),/수나 횟수를 세는/);
assert.doesNotMatch(reasonFor('미술관에서 그림을 감상했다.'),/내놓는 행동/,'viewing a picture is not exhibiting it');
assert.doesNotMatch(reasonFor('목소리를 높이며 노래했다.'),/높이를 알아보는/,'raising a voice is not measuring height');

// Hints point at what the learner can see.
const row={word:'가설',definition:'문제를 설명하기 위해 잠정적으로 세운 생각이다.',domain:'과학'};
const usage=choiceHints('mc_usage',row,'');
assert.equal(usage.length,2);assert.ok(usage.every(h=>!h.includes('지문')),'scene questions have no passage to point at');
assert.match(usage[0],/‘가설’은 과학 분야/);assert.match(usage[1],/잠정적으로 세운 생각/);
const context=choiceHints('mc_context',row,'실험 전에 이유를 짐작해 적었다.');
assert.match(context[0],/지문/);assert.match(context[1],/잠정적으로 세운 생각/);
assert.match(choiceHints('mc_usage',{word:'가치',definition:'d.',domain:'사회'},'')[0],/‘가치’는/);

console.log('Feedback and hints verified: cooling, deadline, counting, viewing and voice scenes explained correctly; scene hints never mention a missing passage.');
