import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cases,runCase} from '../custom-cases.mjs';
for(const c of cases)test('custom repair: '+c.id,{timeout:45000},async()=>{
 const r=await runCase(c);
 assert.equal(r.observedBarrier,r.expectedBarrier,JSON.stringify(r.report.before.keyboard.steps));
 assert.equal(r.observedProbe,r.expectedProbe);
 if(c.probe==='verified'){assert.equal(r.report.repairProbe.comparison.outcome,'both-pass');assert.equal(r.regression,false);}
 if(c.probe==='rejected')assert.equal(r.verified,false);
 assert.equal(r.report.repair.verified,null); // runtime probe never counts as a shipped fix
});
