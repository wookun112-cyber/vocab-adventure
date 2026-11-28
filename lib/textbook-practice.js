import {AUTHORED_OWNER} from './authored-policy.js';
import {isEditoriallyRetired} from './learning-model.js';
import {TEXTBOOK_TABLE, TEXTBOOK_COUNT, TEXTBOOK_FIELDS, TEXTBOOK_PREVIOUS_LEVELS, textbookWritingTask} from './textbook-contract.js';

const types = ['뜻 고르기','상황 고르기','빈칸 채우기','문맥 속 뜻','어휘 떠올리기','내 문장 쓰기'];
const grades = new Set([0,.5,1]);

export function mountTextbookPractice({client, identity, request = fetch}) {
  const byId = id => document.getElementById(id);
  const start = byId('textbookStart'), words = byId('textbookWords');
  const filter = byId('textbookFilter'), status = byId('textbookStatus'), exercise = byId('textbookExercise');
  const prompt = byId('textbookPrompt'), context = byId('textbookContext');
  const answers = byId('textbookAnswers'), feedback = byId('textbookFeedback');
  const next = byId('textbookNext'), submit = byId('textbookSubmit'), answer = byId('textbookAnswer');
  const writing = byId('textbookWriting');
  let catalog = [], row = null, slot = 0, generation = 0, active = null, job = null, sending = false;
  const error = message => { status.textContent = message; };
  const same = (stamp, account = active) => {
    const {id,profile} = identity();
    return stamp === generation && !!account && id === account.id && profile === account.profile;
  };
  const draftKey = (scope, id) => 'vocab-textbook-20261125:' + scope.id + ':' + scope.profile + ':' + id;
  function loadDraft() {
    try { return JSON.parse(localStorage.getItem(draftKey(active,row.id)) || 'null'); }
    catch { return null; }
  }
  function saveDraft() {
    try {
      localStorage.setItem(draftKey(active,row.id), JSON.stringify({answer:answer.value,job}));
    } catch { /* Keep the current answer visible when local storage is unavailable. */ }
  }
  function updateList() {
    const level = filter.value;
    const available = catalog.filter(item => level === 'all' || String(item.level) === level);
    const selected = words.value;
    words.replaceChildren(...available.map(item => new Option(item.word, item.id)));
    if (available.some(item => item.id === selected)) words.value = selected;
    start.disabled = !available.length;
    error(available.length ? available.length.toLocaleString('ko')+'어휘' : '해당 단계에 어휘가 없어요.');
  }
  function resetExercise() {
    row = null;
    slot = 0;
    job = null;
    sending = false;
    answer.value = '';
    exercise.classList.add('hidden');
  }
  async function open() {
    const who = identity();
    if (who.id !== AUTHORED_OWNER) return;
    if (active?.id === who.id && active?.profile === who.profile && catalog.length) return;
    active = who;
    const stamp = ++generation;
    resetExercise();
    catalog = [];
    start.disabled = true;
    error('교과서 어휘를 불러오는 중이에요.');
    try {
      const {data, count, error: failure} = await client.from(TEXTBOOK_TABLE).select('id,word,level',{count:'exact'}).order('word').limit(TEXTBOOK_COUNT);
      if (!same(stamp)) return;
      if (failure || !Array.isArray(data) || data.length !== count) throw Error('Bank unavailable');
      catalog = data.filter(item => !isEditoriallyRetired(item.word));
      filter.value = 'all';
      updateList();
    } catch { if(same(stamp)) error('목록을 불러오지 못했어요. 다시 시도해 주세요.'); }
  }
  function render() {
    const q = row.questions[slot];
    const isWriting = q.type === 'subjective_use';
    byId('textbookCounter').textContent = (slot+1)+' / 6 · '+types[slot];
    prompt.textContent = q.prompt;
    context.textContent = q.context;
    context.classList.toggle('hidden', !q.context);
    answers.replaceChildren();
    feedback.className = 'feedback hidden';
    writing.classList.toggle('hidden', !isWriting);
    next.classList.add('hidden');
    next.textContent = '다음 문제';
    if (isWriting) {
      const saved = loadDraft();
      answer.value = saved?.answer || '';
      job = saved?.job || null;
      answer.readOnly = !!job && !job.result;
      submit.textContent = job && !job.result ? '채점 결과 확인' : '채점하기';
      submit.disabled = false;
      if (job?.result) showGrade(job.result);
      return;
    }
    for (const [i,option] of q.options.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'option';
      button.textContent = (i+1)+'. '+option.text;
      button.onclick = () => {
        if (!same(generation)) return;
        for (const [index,node] of [...answers.children].entries()) {
          node.disabled = true;
          if (q.options[index].correct) node.classList.add('correct');
          else if (node === button) node.classList.add('wrong');
        }
        feedback.textContent = (option.correct ? '정답이에요. ' : '다시 생각해 봐요. ')+(q.explanation || '');
        feedback.className = 'feedback';
        next.classList.remove('hidden');
      };
      answers.append(button);
    }
  }
  start.onclick = async () => {
    if (!same(generation) || !catalog.some(item => item.id === words.value)) return;
    const stamp = ++generation, id = words.value;
    resetExercise();
    start.disabled = true;
    error('문항을 불러오는 중이에요.');
    try {
      const {data, error: failure} = await client.from(TEXTBOOK_TABLE).select(TEXTBOOK_FIELDS).eq('id',id).single();
      if (!same(stamp)) return;
      if (failure || data?.id !== id || data.questions?.length !== 6 || !textbookWritingTask(data)) throw Error('Invalid bank row');
      row = data;
      error('');
      exercise.classList.remove('hidden');
      render();
    } catch { if (same(stamp)) error('문항을 열지 못했어요. 다시 시도해 주세요.'); }
    finally { if (same(stamp)) start.disabled = false; }
  };
  words.onchange = filter.onchange = () => {
    if (!same(generation)) return;
    ++generation;
    resetExercise();
    updateList();
  };
  next.onclick = () => {
    if (!row || !same(generation)) return;
    if (slot < 5) { slot++; render(); }
    else { resetExercise(); error('여섯 문항을 마쳤어요. 다음 어휘를 골라 보세요.'); start.focus(); }
  };
  answer.oninput = () => { if (row && same(generation)) saveDraft(); };
  function showGrade(result) {
    feedback.textContent = result.result+' '+result.feedback;
    feedback.className = 'feedback';
    next.textContent = '마치기';
    next.classList.remove('hidden');
  }
  submit.onclick = async () => {
    if (!row || !same(generation) || sending || slot !== 5) return;
    const typed = answer.value.trim();
    if (!typed) { error('목표 어휘를 넣어 한 문장을 써 주세요.'); return; }
    if (job?.result && job.answer === typed) { showGrade(job.result); return; }
    const stamp = generation, scope = active, target = row;
    const activeJob = job?.answer === typed ? job : {answer:typed};
    const previousLevel = activeJob.pending || activeJob.providerReceipt ? TEXTBOOK_PREVIOUS_LEVELS[target.id] : undefined;
    activeJob.level ??= previousLevel ?? target.level;
    job = activeJob;
    saveDraft();
    sending = true;
    submit.disabled = true;
    answer.readOnly = true;
    error('문장을 확인하고 있어요.');
    try {
      const {data} = await client.auth.getSession();
      const token = data.session?.access_token;
      if (!token || data.session.user?.id !== scope.id || !same(stamp,scope)) return;
      const retry = activeJob.pending && !activeJob.retryable;
      const response = await request('/api/grade',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify({...textbookWritingTask(target,activeJob.level),answer:activeJob.answer,pollOnly:!!retry,
          ...(activeJob.providerReceipt ? {providerReceipt:activeJob.providerReceipt} : {})}),signal:AbortSignal.timeout(25000)});
      const result = await response.json();
      if (!same(stamp,scope)) return;
      if (result.providerReceipt) activeJob.providerReceipt = result.providerReceipt;
      activeJob.pending = response.status === 202;
      activeJob.retryable = result.code === 'grading_retryable';
      if (response.ok && grades.has(result.score)) {
        activeJob.result = {result:result.result,feedback:result.feedback};
        error('');
        showGrade(activeJob.result);
      } else if (activeJob.pending) {
        error(activeJob.retryable ? '채점을 다시 시도할 수 있어요.' : '채점 중이에요. 잠시 뒤 결과를 확인해 주세요.');
      } else { error(result.error || '답안은 보관했어요. 채점을 다시 시도해 주세요.'); }
    } catch { if (same(stamp,scope)) error('답안은 보관했어요. 연결이 되면 다시 시도해 주세요.'); }
    finally {
      if (same(stamp,scope)) {
        saveDraft();
        sending = false;
        answer.readOnly = !!activeJob.pending && !activeJob.result;
        submit.textContent = activeJob.pending && !activeJob.retryable ? '채점 결과 확인' : '채점하기';
        submit.disabled = false;
      }
    }
  };
  byId('textbookRetry').onclick = open;
  function reset() { ++generation; active=null; catalog=[]; resetExercise(); words.replaceChildren(); }
  return {open,reset};
}
