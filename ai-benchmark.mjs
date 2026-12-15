import {once} from 'node:events';
import {mkdir,writeFile} from 'node:fs/promises';
import {createApp} from './server.mjs';
import {investigate} from './engine.mjs';
import {getScenario} from './fixtures.mjs';
const model=process.env.OLLAMA_MODEL;
if(!model)throw Error('OLLAMA_MODEL is required');
const server=createApp().listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const scenarios=['unfocusable','clinic-activation','checkout-clean','service-trap','career-submit','shared-failure'];
const rows=[],evidence=[];
try{
 for(const id of scenarios){
  const r=await investigate(base,id,{useAI:true});
  const s=getScenario(id);
  const row={id,source:r.plan.source,model:r.plan.model,planNote:r.plan.note,selectedTargets:r.plan.selectedTargets??null,referenceMatches:r.plan.referenceMatches??null,mousePass:r.before.mouse.pass,keyboardPass:r.before.keyboard.pass,expectedBarrier:s.fault,detected:r.before.barrier,outcome:r.before.outcome,repairVerified:r.repair.verified};
  rows.push(row);evidence.push(r);console.log(JSON.stringify(row));
 }
 const accepted=rows.filter(r=>r.source==='ollama-validated');
 const completed=accepted.filter(r=>r.mousePass);
 const report={model,generatedAt:new Date().toISOString(),caseCount:rows.length,modelAccepted:accepted.length,fallbackOrDisabled:rows.length-accepted.length,mouseCompletionOnAccepted:completed.length,barrierCorrectOnAccepted:accepted.filter(r=>r.expectedBarrier===r.detected).length,rows,limitations:'Small synthetic sample; model accepted in this version requires exact declared fixture target IDs; older runs used syntax validation only. No model fallback counted as successful AI planning.'};
 await mkdir('results',{recursive:true});await writeFile('results/ai-benchmark.json',JSON.stringify(report,null,2));await writeFile('results/ai-evidence.json',JSON.stringify(evidence));console.log(JSON.stringify(report,null,2));
 if(!accepted.length)process.exitCode=1;
}finally{await new Promise(resolve=>server.close(resolve));}
