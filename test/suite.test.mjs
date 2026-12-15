import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from '../server.mjs';
import {runSuite,validateSuite,classifyGate,junit} from '../suite-audit.mjs';

test('CI batch suite distinguishes real keyboard failures, passing comparison and inconclusive states',{timeout:90000},async()=>{
 const server=createApp().listen(0,'127.0.0.1');await once(server,'listening');
 const dir=await mkdtemp(join(tmpdir(),'equalflow-suite-'));
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const steps=[
   {label:'Enter applicant name',selector:'#name',kind:'text',value:'Demo Student',expect:{type:'value',selector:'#name',before:'',equals:'Demo Student'}},
   {label:'Select programme',selector:'#course',kind:'activate',expect:{type:'text',selector:'#selection',before:'No programme selected',equals:'Software Engineering selected'}},
   {label:'Submit application',selector:'#submit',kind:'activate',expect:{type:'text',selector:'#result',before:'',equals:'Application submitted'}}
  ];
  const original={title:'Scholarship <review>',url:base+'/fixture/unfocusable',afterUrl:base+'/fixture/unfocusable?repaired=1',steps};
  const raw={schemaVersion:1,cases:[
   {id:'original',journey:original},
   {id:'repaired',gate:'comparison',journey:original},
   {id:'shared',journey:{...original,url:base+'/fixture/shared-failure',afterUrl:null}}
  ]};
  assert.throws(()=>validateSuite({...raw,cases:[raw.cases[0],raw.cases[0]]}),/unique/);
  assert.throws(()=>validateSuite({...raw,cases:[{...raw.cases[0],id:'../escape'}]}),/safe/);
  const summary=await runSuite(raw,dir);
  assert.deepEqual(summary.rows.map(r=>r.status),['failure','pass','error']);
  assert.equal(summary.exitCode,2);
  assert.equal(summary.passed,1);
  assert.equal(summary.failures,1);
  assert.equal(summary.errors,1);
  const first=JSON.parse(await readFile(join(dir,'reports/original.json'),'utf8'));
  assert.equal(first.before.barrier,true);
  assert.equal(first.after.outcome,'both-pass');
  assert.equal(classifyGate(first,'original').status,'failure');
  assert.equal(classifyGate(first,'comparison').status,'pass');
  const xml=await readFile(join(dir,'junit.xml'),'utf8');
  assert.match(xml,/tests="3" failures="1" errors="1"/);
  assert.match(xml,/<failure type="keyboard-barrier"/);
  assert.match(xml,/<error type="inconclusive-both-fail"/);
  assert.equal(xml,junit(summary));
  assert.match(junit({...summary,rows:[{...summary.rows[0],reason:'<wrong> & "quoted"'}]}),/&lt;wrong&gt; &amp; &quot;quoted&quot;/);
  await assert.rejects(runSuite(raw,dir),/empty/);
 }finally{await rm(dir,{recursive:true,force:true});await new Promise(r=>server.close(r));}
});
