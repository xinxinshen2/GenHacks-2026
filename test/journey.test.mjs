import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {investigateJourney,validateJourney} from '../journey.mjs';
const steps=[
 {label:'Continue',selector:'[data-test=next]',kind:'activate',expect:{type:'path',equals:'/confirm'}},
 {label:'Confirm',selector:'[data-test=confirm]',kind:'activate',expect:{type:'text',selector:'[data-test=status]',equals:'Confirmed'}}
];
test('external local application: cross-page journey and comparison build', {timeout:90000},async()=>{
 const build=async fixed=>{
 const server=createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  const content=req.url==='/confirm'?(fixed?'<button data-test="confirm">Confirm</button>':'<div role="button" data-test="confirm">Confirm</div>')+'<p data-test="status">Pending</p><script>document.querySelector("[data-test=confirm]").onclick=()=>document.querySelector("[data-test=status]").textContent="Confirmed"</script>':'<button data-test="next" onclick="location.href=\'/confirm\'">Continue</button>';
  res.end('<!doctype html><html lang="en"><head><title>Independent test app</title></head><body><main><h1>Test checkout</h1>'+content+'</main></body></html>');
 }).listen(0,'127.0.0.1');await once(server,'listening');
 return {server,url:'http://127.0.0.1:'+server.address().port};
 };
 const original=await build(false),fixed=await build(true);
 try{
  const report=await investigateJourney({url:original.url,afterUrl:fixed.url,steps});
  assert.equal(report.before.outcome,'keyboard-barrier',JSON.stringify(report.before.keyboard.steps));
  assert.equal(report.before.failedStep.label,'Confirm',JSON.stringify(report.before.keyboard.steps));
  assert.equal(report.before.mouse.steps[0].observed,'/confirm');
  assert.equal(report.before.keyboard.steps[0].observed,'/confirm');
  assert.equal(report.after.outcome,'both-pass',JSON.stringify(report.after.keyboard.steps));
  assert.equal(report.after.keyboard.steps.length,2);
  assert.equal(report.repair.verified,true);
  assert.equal(report.repair.regression,false);
  const observations=[];
  const fetcher=async (_url,options)=>{
   const body=JSON.parse(options.body);const candidates=JSON.parse(body.prompt.split('Observed controls: ')[1]);
   observations.push(candidates.map(c=>c.label));
   const index=candidates.find(c=>c.label=== (observations.length===1?'Continue':'Confirm')).index;
   return {ok:true,json:async()=>({response:JSON.stringify({index})})};
  };
  const adaptive=await investigateJourney({url:original.url,afterUrl:fixed.url,steps,planning:'adaptive'},{model:'test-double',fetcher});
  assert.equal(observations.length,2);
  assert.ok(observations[0].includes('Continue')&&!observations[0].includes('Confirm'));
  assert.ok(observations[1].includes('Confirm'));
  assert.equal(adaptive.planning.completedWithoutFallback,true);
  assert.deepEqual(adaptive.before.mouse.selections.map(s=>s.matchesReference),[true,true]);
  assert.equal(adaptive.before.failedStep.label,'Confirm');
  assert.equal(adaptive.after.outcome,'both-pass');
  assert.equal(adaptive.repair.verified,true);
  assert.deepEqual(adaptive.before.frozenSteps,adaptive.after.frozenSteps);
 }finally{await Promise.all([original,fixed].map(b=>new Promise(r=>b.server.close(r))));}
});
test('reject non-loopback targets and invalid or missing assertions',()=>{
 assert.throws(()=>validateJourney({url:'https://example.com',steps}),/loopback/);
 assert.throws(()=>validateJourney({url:'http://localhost:3000',steps:[{label:'Click',kind:'activate',selector:'button'}]}),/expectation/);
 assert.throws(()=>validateJourney({url:'http://localhost:3000',steps,tabLimit:1000}),/tabLimit/);
});

test('text submission and checked-state oracle work on both user paths',{timeout:45000},async()=>{
 const server=createServer((_req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end('<!doctype html><html lang="en"><head><title>Native controls</title></head><body><main><h1>Tasks</h1><form><label for="task">Task</label><input id="task" required><button type="submit">Add</button></form><p id="result" role="status"></p><label><input id="done" type="checkbox">Complete task</label></main><script>document.querySelector("form").onsubmit=e=>{e.preventDefault();document.querySelector("#result").textContent=document.querySelector("#task").value}</script></body></html>');
 }).listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const steps=[{label:'Add task',selector:'#task',kind:'text',value:'Test task',commitKey:'Enter',expect:{type:'text',selector:'#result',equals:'Test task'}},{label:'Complete task',selector:'#done',kind:'activate',key:'Space',expect:{type:'checked',selector:'#done',equals:true}}];
  const report=await investigateJourney({url:'http://127.0.0.1:'+server.address().port,steps});
  assert.equal(report.before.outcome,'both-pass',JSON.stringify(report.before.keyboard.steps));
  assert.equal(report.before.keyboard.steps[1].observed,true);
  assert.throws(()=>validateJourney({url:'http://127.0.0.1:3000',steps:[{...steps[0],commitKey:'Escape'}]}),/commit key/);
  assert.throws(()=>validateJourney({url:'http://127.0.0.1:3000',steps:[{...steps[1],expect:{...steps[1].expect,equals:'true'}}]}),/boolean/);
 }finally{await new Promise(r=>server.close(r));}
});

test('explicit initial-state assertion prevents stale success and supports a real transition',{timeout:45000},async()=>{
 const server=createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  const initial=req.url==='/stale'?'Saved':'Pending';
  res.end('<!doctype html><html lang="en"><head><title>State transition</title></head><body><main><h1>Save settings</h1><button id="save">Save</button><p id="status" role="status">'+initial+'</p></main><script>document.querySelector("#save").onclick=()=>document.querySelector("#status").textContent="Saved"</script></body></html>');
 }).listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const url='http://127.0.0.1:'+server.address().port;
  const steps=[{label:'Save settings',selector:'#save',kind:'activate',expect:{type:'text',selector:'#status',before:'Pending',equals:'Saved'}}];
  const genuine=await investigateJourney({url,steps});
  assert.equal(genuine.before.outcome,'both-pass');
  assert.equal(genuine.before.keyboard.steps[0].precondition.observed,'Pending');
  const stale=await investigateJourney({url:url+'/stale',steps,probeRepair:true});
  assert.equal(stale.before.outcome,'inconclusive-precondition');
  assert.equal(stale.before.barrier,false);
  assert.equal(stale.before.mouse.steps[0].precondition.observed,'Saved');
  assert.equal(stale.before.mouse.trace.length,0);
  assert.equal(stale.before.keyboard.trace.length,0);
  assert.equal(stale.repairProbe.verified,null);
  assert.throws(()=>validateJourney({url,steps:[{...steps[0],expect:{...steps[0].expect,before:'Saved'}}]}),/must differ/);
 }finally{await new Promise(r=>server.close(r));}
});


test('wrong AI target is blocked before action or replay and cannot trigger repair',{timeout:45000},async()=>{
 const server=createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  const decoy=req.url==='/broken'?'<div role="button" id="bulk">Apply to all</div>':'<button id="bulk">Apply to all</button>';
  res.end('<!doctype html><html lang="en"><head><title>Target identity negative control</title></head><body><main><h1>Test settings</h1><button id="single">Apply to one</button>'+decoy+'<p id="status">Pending</p></main><script>for(const id of ["single","bulk"])document.getElementById(id).onclick=()=>document.getElementById("status").textContent="Saved"</script></body></html>');
 }).listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const url='http://127.0.0.1:'+server.address().port;
  const steps=[{label:'Apply to one',selector:'#single',kind:'activate',expect:{type:'text',selector:'#status',before:'Pending',equals:'Saved'}}];
  const fetcher=async (_url,options)=>{
   const candidates=JSON.parse(JSON.parse(options.body).prompt.split('Observed controls: ')[1]);
   return {ok:true,json:async()=>({response:JSON.stringify({index:candidates.find(c=>c.label==='Apply to all').index})})};
  };
  for(const path of ['/','/broken']){
   const r=await investigateJourney({url:url+path,afterUrl:url,steps,planning:'adaptive',probeRepair:true},{model:'test-double',fetcher});
   assert.equal(r.before.mouse.selections[0].matchesReference,false);
   assert.equal(r.before.rawOutcome,'not-compared');
   assert.equal(r.before.mouse.trace.length,0);
   assert.equal(r.before.mouse.steps[0].observed,null);
   assert.match(r.before.mouse.steps[0].reason,/blocked before execution/);
   assert.equal(r.before.keyboard.skipped,true);
   assert.equal(r.before.keyboard.trace.length,0);
   assert.equal(r.before.outcome,'inconclusive-planning-target');
   assert.equal(r.before.barrier,false);
   assert.equal(r.planning.strictCompletedWithoutFallback,false);
   assert.equal(r.repairProbe.status,'invalid-plan');
   assert.equal(r.repairProbe.candidate,null);
   assert.equal(r.after,null);
   assert.equal(r.repair.verified,null);
  }
 }finally{await new Promise(r=>server.close(r));}
});


test('frozen model selector is revalidated across independent replay sessions',{timeout:60000},async()=>{
 for(const mutation of ['swap','missing']){
  let visits=0,wrongActions=0;
  const server=createServer((req,res)=>{
   if(req.url==='/wrong'){wrongActions++;res.end('recorded');return;}
   if(req.url!=='/'){res.writeHead(404);res.end();return;}
   const initial=++visits===1;
   const targetId=initial?'candidate':'moved';
   const decoyId=initial||mutation==='missing'?'other':'candidate';
   res.setHeader('Content-Type','text/html; charset=utf-8');
   res.end('<!doctype html><html lang="en"><head><title>Changing control identity</title></head><body><main><h1>Replay identity</h1><button id="'+targetId+'" data-test="trusted">Save one</button><button id="'+decoyId+'" data-test="decoy">Save all</button><p id="status">Pending</p></main><script>document.querySelector("[data-test=trusted]").onclick=()=>document.getElementById("status").textContent="Saved";document.querySelector("[data-test=decoy]").onclick=()=>{fetch("/wrong");document.getElementById("status").textContent="Saved"}</script></body></html>');
  }).listen(0,'127.0.0.1');await once(server,'listening');
  try{
   const url='http://127.0.0.1:'+server.address().port;
   const steps=[{label:'Save one',selector:'[data-test=trusted]',kind:'activate',expect:{type:'text',selector:'#status',before:'Pending',equals:'Saved'}}];
   const fetcher=async(_url,options)=>{
    const candidates=JSON.parse(JSON.parse(options.body).prompt.split('Observed controls: ')[1]);
    return {ok:true,json:async()=>({response:JSON.stringify({index:candidates.find(c=>c.label==='Save one').index})})};
   };
   const r=await investigateJourney({url,steps,planning:'adaptive',probeRepair:true},{model:'test-double',fetcher});
   assert.equal(r.before.mouse.pass,true);
   assert.equal(r.before.mouse.selections[0].matchesReference,true);
   assert.equal(r.before.keyboard.steps[0].targetIdentity.valid,false);
   assert.equal(r.before.keyboard.steps[0].targetIdentity.phase,'replay');
   assert.equal(r.before.keyboard.trace.length,0);
   assert.equal(r.before.outcome,'inconclusive-planning-target');
   assert.equal(r.before.barrier,false);
   assert.equal(r.repairProbe.status,'invalid-plan');
   assert.equal(wrongActions,0);
  }finally{await new Promise(r=>server.close(r));}
 }
});


test('double-click task contracts compare actual mouse gesture with keyboard activation',{timeout:45000},async()=>{
 const server=createServer((req,res)=>{
  const fixed=req.url==='/fixed';
  res.end('<!doctype html><html lang="en"><head><title>Rename</title></head><body><main><h1>Rename</h1><span id="rename" '+(fixed?'role="button" tabindex="0"':'')+'>Rename item</span><p id="status">Pending</p></main><script>const r=document.querySelector("#rename"),s=document.querySelector("#status");r.ondblclick=()=>s.textContent="Renamed";'+(fixed?'r.onkeydown=e=>{if(e.key==="Enter")s.textContent="Renamed"};':'')+'</script></body></html>');
 }).listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const url='http://127.0.0.1:'+server.address().port;
  const steps=[{label:'Rename item',selector:'#rename',kind:'activate',mouseAction:'double-click',key:'Enter',expect:{type:'text',selector:'#status',before:'Pending',equals:'Renamed'}}];
  const r=await investigateJourney({url,afterUrl:url+'/fixed',steps});
  assert.equal(r.before.outcome,'keyboard-barrier');
  assert.equal(r.before.mouse.trace[0].action,'Mouse double-click');
  assert.equal(r.after.outcome,'both-pass');
  assert.equal(r.repair.verified,true);
  assert.throws(()=>validateJourney({url,steps:[{...steps[0],mouseAction:'triple-click'}]}),/Mouse activation/);
 }finally{await new Promise(r=>server.close(r));}
});
