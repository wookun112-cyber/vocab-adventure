// A protected save must not strand a learner on the sign-in gate when the
// ordinary "기록 다시 불러오기" reload would recover. Run it once automatically.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {reliableSaveSource} from './patch-daily-recovery.mjs';

function fixture({loadResult=true,saveError={data:{conflict:true,path:['users','test','activeLesson','results','17']},error:null}}={}){
 let gateShown=0,loads=0,clock=1_000_000;const warnings=[],checkpoints=[],pill={textContent:'',classList:{add(){},remove(){},toggle(){}}};
 const ctx=vm.createContext({
  console:{warn:message=>warnings.push(JSON.parse(message))},AbortSignal,JSON,Math,Promise,setTimeout,clearTimeout,
  Date:{now:()=>clock},document:{hidden:false},navigator:{onLine:true},
  authUser:{id:'family'},authEpoch:1,loadedAccount:'family',cloudSavePending:false,cloudSaveTask:null,saving:false,cloudLoadSaveDelayed:false,
  state:{selected:'test',users:{test:{lessonCheckpointAt:1}}},cloudBaseline:{selected:'test',users:{test:{}}},
  session:{profile:'test'},
  canSaveLearning:()=>ctx.loadedAccount===ctx.authUser?.id,
  $:id=>id==='authGate'?{classList:{remove(){gateShown++},add(){}}}:pill,
  localSave(){},alert(){},setMsg(){},syncAuthControls(){},withDeadline:p=>p,
  learningPatch:()=>[{path:['users','test','activeLesson'],value:{},exists:true,before:{}}],
  checkpointSession(){checkpoints.push('session:'+ctx.loadedAccount)},
  storeLearnerCheckpoint(profile){checkpoints.push(profile+':'+ctx.loadedAccount)},
  cloudLoad:async(account,epoch,options)=>{
   loads++;assert.equal(ctx.cloudSaveTask,null,'reload starts only after the rejected save finished');
   assert.equal(options?.skipArchivedGradeRecovery,true);
   if(loadResult instanceof Error)throw loadResult;
   if(loadResult)ctx.loadedAccount=account;
   return loadResult;
  },
  sb:{rpc:async()=>saveError,from:()=>({upsert:async()=>saveError})}
 });
 vm.runInContext(reliableSaveSource,ctx);
 return {ctx,run:code=>vm.runInContext(code,ctx),warnings,checkpoints,pill,
  get gateShown(){return gateShown},get loads(){return loads},advance(ms){clock+=ms}};
}
const settle=f=>f.run('conflictRecoveryTask||Promise.resolve()');

// 1. Same-device conflict: device copy stored, cloud reloaded once, no sign-in gate.
const ok=fixture();
assert.equal(await ok.run('cloudSave()'),false,'the rejected save itself still reports failure');
assert.equal(await settle(ok),true);
assert.equal(ok.loads,1);assert.equal(ok.gateShown,0,'learner never sees the sign-in gate');
assert.equal(ok.run('loadedAccount'),'family','saving is allowed again after the merge');
assert.deepEqual(ok.checkpoints,['session:family','test:family'],'device checkpoint written before saving is paused');
assert.equal(ok.run('cloudSaveError'),null);assert.equal(ok.pill.textContent,'클라우드 저장됨');
const failed=ok.warnings.find(w=>w.event==='learning_save_failed');
assert.deepEqual(failed.path,['users','test','activeLesson','results','17'],'conflict path is logged for diagnosis');
assert.ok(ok.warnings.some(w=>w.event==='learning_conflict_recovered'));

// 2. Reload fails: fall back to the existing protective gate, answers stay on the device.
const down=fixture({loadResult:new Error('offline')});
await down.run('cloudSave()');assert.equal(await settle(down),false);
assert.equal(down.gateShown,1);assert.equal(down.run('loadedAccount'),null);
const refused=fixture({loadResult:false});
await refused.run('cloudSave()');assert.equal(await settle(refused),false);assert.equal(refused.gateShown,1);

// 3. A second conflict within a minute is not looped: show the gate.
const repeat=fixture();
await repeat.run('cloudSave()');await settle(repeat);assert.equal(repeat.loads,1);
await repeat.run('cloudSave()');await settle(repeat);
assert.equal(repeat.loads,1,'no automatic reload loop');assert.equal(repeat.gateShown,1);
// After the window it may try once more.
const later=fixture();
await later.run('cloudSave()');await settle(later);later.advance(61000);
await later.run('cloudSave()');await settle(later);assert.equal(later.loads,2);assert.equal(later.gateShown,0);

// 4. Server-side regression guard (trigger error) uses the same recovery.
const trigger=fixture({saveError:{data:null,error:{code:'P0001',message:'LEARNING_STATE_REGRESSION: reload cloud records before saving'}}});
await trigger.run('cloudSave()');assert.equal(await settle(trigger),true);assert.equal(trigger.gateShown,0);

// 5. Account switched while waiting: never reload into the new account.
const switched=fixture();
await switched.run('cloudSave()');switched.run("authUser={id:'other'};authEpoch=2");
assert.equal(await settle(switched),false);assert.equal(switched.loads,0);assert.equal(switched.gateShown,0);

// 6. Ordinary network errors are unchanged: retry later, no reload, no gate.
const timeout=fixture({saveError:{data:null,error:{code:'57014',message:'timeout'}}});
await timeout.run('cloudSave()');await settle(timeout);assert.equal(timeout.loads,0);assert.equal(timeout.gateShown,0);
timeout.run('clearCloudSaveRetry(true)');

console.log('Save conflict recovery verified: same-device conflicts reload and merge automatically without the sign-in gate, device checkpoints are stored first, failures and repeats fall back to the protective gate, account switches are isolated, conflict paths are logged.');
