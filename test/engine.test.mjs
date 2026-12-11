import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createApp} from '../server.mjs';
import {investigate} from '../engine.mjs';
import {scenarios} from '../fixtures.mjs';
test('real browser detects seeded barriers and verifies repairs', {timeout:300000},async()=>{
 const server=createApp().listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 try{
  for(const s of scenarios){
   const r=await investigate(base,s.id);
   assert.equal(r.before.mouse.pass,true,s.id+' mouse');
   assert.equal(r.before.keyboard.pass,!s.fault,s.id+' keyboard');
   assert.equal(r.before.barrier,s.fault,s.id+' detection');
   assert.equal(r.after.mouse.pass,true,s.id+' repaired mouse');
   assert.equal(r.after.keyboard.pass,true,s.id+' repaired keyboard');
   assert.equal(r.repair.verified,s.fault,s.id+' verification');
   assert.equal(r.repair.regression,false,s.id+' regression');
   assert.ok(r.before.keyboard.trace.length>0);
   assert.equal(r.plan.source,'contract');
   if(s.fault&&!s.id.endsWith('trap'))assert.equal(r.repair.candidateVerified,true,s.id+' runtime patch');
   if(s.id.endsWith('trap'))assert.equal(r.repair.candidateVerified,null);
  }
  const bad=await fetch(base+'/api/investigate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scenario:'unknown'})});
  assert.equal(bad.status,400);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
