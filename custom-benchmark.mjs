import {mkdir,writeFile} from 'node:fs/promises';
import {cases,runCase} from './custom-cases.mjs';
const results=[];
for(const c of cases)results.push(await runCase(c));
const rows=results.map(({report,...row})=>row);
const summary={caseCount:rows.length,expectedBarriers:rows.filter(r=>r.expectedBarrier).length,detectedBarriers:rows.filter(r=>r.observedBarrier&&r.expectedBarrier).length,falsePositives:rows.filter(r=>!r.expectedBarrier&&r.observedBarrier).length,verified:rows.filter(r=>r.observedProbe==='verified').length,rejected:rows.filter(r=>r.observedProbe==='rejected').length,unsupported:rows.filter(r=>r.observedProbe==='unsupported').length,regressions:rows.filter(r=>r.regression).length,rows,limitations:'Authored synthetic custom local applications; runtime probes do not alter source files; not an external benchmark.'};
await mkdir('results',{recursive:true});await writeFile('results/custom-summary.json',JSON.stringify(summary,null,2));await writeFile('results/custom-evidence.json',JSON.stringify(results));console.log(JSON.stringify(summary,null,2));
if(rows.some(r=>r.expectedBarrier!==r.observedBarrier||r.expectedProbe!==r.observedProbe))process.exitCode=1;
