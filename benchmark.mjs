import {once} from 'node:events';
import {mkdir,writeFile} from 'node:fs/promises';
import {createApp} from './server.mjs';
import {investigate} from './engine.mjs';
import {scenarios} from './fixtures.mjs';
const server=createApp().listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const rows=[];
const raw=[];
const repeats=Number(process.env.REPEATS||1);
if(!Number.isInteger(repeats)||repeats<1||repeats>20){server.close();throw new Error('REPEATS must be 1–20');}
try{
 for(let repeat=1;repeat<=repeats;repeat++){
  for(const s of scenarios){
   const r=await investigate(base,s.id);
   raw.push(r);
   rows.push({repeat,scenario:s.id,holdout:!!s.holdout,expectedBarrier:s.fault,staticFlag:r.before.staticAudit.violationCount>0,journeyFlag:r.before.barrier,mousePass:r.before.mouse.pass,keyboardPass:r.before.keyboard.pass,verified:r.repair.verified,candidateVerified:r.repair.candidateVerified,sourceVerified:r.repair.sourceVerified,repairStrategy:r.repair.strategy,regression:r.repair.regression,mouseMs:r.before.mouse.durationMs,keyboardMs:r.before.keyboard.durationMs});
  }
 }
 function metrics(key,subset=rows){
  const tp=subset.filter(r=>r.expectedBarrier&&r[key]).length;
  const fp=subset.filter(r=>!r.expectedBarrier&&r[key]).length;
  const fn=subset.filter(r=>r.expectedBarrier&&!r[key]).length;
  const tn=subset.filter(r=>!r.expectedBarrier&&!r[key]).length;
  return {tp,fp,fn,tn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null};
 }
 const report={generatedAt:new Date().toISOString(),repeats,fixtureCount:scenarios.length,staticProxy:metrics('staticFlag'),differential:metrics('journeyFlag'),holdoutDifferential:metrics('journeyFlag',rows.filter(r=>r.holdout)),developmentDifferential:metrics('journeyFlag',rows.filter(r=>!r.holdout)),repairRate:rows.filter(r=>r.expectedBarrier&&r.verified).length/rows.filter(r=>r.expectedBarrier).length,runtimeCandidates:rows.filter(r=>r.candidateVerified!==null).length,runtimeVerified:rows.filter(r=>r.candidateVerified===true).length,sourceCandidates:rows.filter(r=>r.sourceVerified!==null).length,sourceVerified:rows.filter(r=>r.sourceVerified===true).length,regressions:rows.filter(r=>r.regression).length,rows,limitations:'Synthetic seeded defects across five form templates and three additional workflow structures; holdout results are separately reported but not a blind external test. Static flag is any axe violation, not a category-matched detector; comparison is exploratory. Repeats are not independent scenarios.'};
 await mkdir('results',{recursive:true});
 await writeFile('results/benchmark.json',JSON.stringify(report,null,2));
 await writeFile('results/evidence.json',JSON.stringify(raw));
 console.log(JSON.stringify(report,null,2));
}finally{await new Promise(resolve=>server.close(resolve));}
