import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {investigateJourney} from '../journey.mjs';
import {classifyGate} from '../suite-audit.mjs';

const handler='onclick="document.querySelector(\'#status\').textContent=\'Saved\'"';
const button='<button id="save" '+handler+'>Save</button>';
const pages={
 '/long':Array.from({length:40},(_,i)=>'<button id="previous-'+i+'">Item '+i+'</button>').join('')+button,
 '/shadow':'<span id="host" style="display:inline-block"></span><script>document.querySelector("#host").attachShadow({mode:"open"}).innerHTML='+JSON.stringify(button)+'</script>',
 '/nested':'<span id="host"></span><script>const r=document.querySelector("#host").attachShadow({mode:"open"});r.innerHTML="<span id=inner></span>";r.querySelector("#inner").attachShadow({mode:"open"}).innerHTML='+JSON.stringify(button)+'</script>',
 '/box':'<label><input type="checkbox" id="save"> Subscribe</label>',
 '/radio':'<label><input type="radio" id="save"> Subscribe</label>',
 '/broken':'<span role="button" id="save" '+handler+'>Save</span>',
 '/stale':'<button id="save">Save</button>',
 '/working':button,
 '/trap':'<button id="trap" onkeydown="if(event.key===\'Tab\')event.preventDefault()">Trap</button>'+button
};
async function withServer(fn){
 const server=createServer((req,res)=>{
  if(!Object.hasOwn(pages,req.url)){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end('<!doctype html><html lang="en"><head><title>Task check</title></head><body><main><h1>Save preferences</h1>'+pages[req.url]+'<p id="status">'+(req.url==='/stale'?'Saved':'Pending')+'</p></main></body></html>');
 }).listen(0,'127.0.0.1');await once(server,'listening');
 try{await fn('http://127.0.0.1:'+server.address().port);}finally{await new Promise(r=>server.close(r));}
}
const step={label:'Save',selector:'#save',kind:'activate',expect:{type:'text',selector:'#status',before:'Pending',equals:'Saved'}};
const checked={...step,expect:{type:'checked',selector:'#save',before:false,equals:true}};
test('bounded Tab exhaustion is inconclusive, a longer budget passes, a genuine trap is not certified',{timeout:90000},()=>withServer(async base=>{
 const a=await investigateJourney({url:base+'/long',steps:[step],probeRepair:true});
 assert.equal(a.before.outcome,'inconclusive-tab-limit');assert.equal(a.before.barrier,false);assert.equal(a.before.mouse.pass,true);assert.equal(a.repairProbe.status,'inconclusive');assert.equal(classifyGate(a,'original').status,'error');
 const b=await investigateJourney({url:base+'/long',steps:[step],tabLimit:41});assert.equal(b.before.outcome,'both-pass');assert.equal(b.before.keyboard.trace.filter(x=>x.action==='Tab').length,41);
 const c=await investigateJourney({url:base+'/trap',steps:[step],tabLimit:5});assert.equal(c.before.outcome,'inconclusive-tab-limit');assert.equal(c.before.keyboard.pass,false);
}));
test('focus tracking traverses open and nested shadow roots and accepts the focused host',{timeout:90000},()=>withServer(async base=>{
 for(const [path,selector] of [['/shadow','#save'],['/shadow','#host'],['/nested','#save']]){
  const r=await investigateJourney({url:base+path,steps:[{...step,selector}]});assert.equal(r.before.outcome,'both-pass');assert.equal(r.before.keyboard.trace.filter(x=>x.action==='Tab').length,1);assert.equal(r.before.keyboard.trace.find(x=>x.action==='Tab').focus.id,'save');
 }
}));
test('automatic checkbox and radio activation uses Space; explicit key is preserved',{timeout:90000},()=>withServer(async base=>{
 for(const path of ['/box','/radio']){
  const r=await investigateJourney({url:base+path,steps:[checked]});assert.equal(r.before.outcome,'both-pass');assert.equal(r.before.frozenSteps[0].key,'Space');assert.equal(r.before.keyboard.steps[0].key,'Space');
 }
 const e=await investigateJourney({url:base+'/box',steps:[{...checked,key:'Enter'}]});assert.equal(e.before.frozenSteps[0].key,'Enter');assert.equal(e.before.keyboard.pass,false);assert.equal(e.before.outcome,'keyboard-barrier');
}));
test('stale comparison state cannot verify repair; a real transition still can',{timeout:90000},()=>withServer(async base=>{
 const noGuard={...step,expect:{type:'text',selector:'#status',equals:'Saved'}};
 const stale=await investigateJourney({url:base+'/broken',afterUrl:base+'/stale',steps:[noGuard]});
 assert.equal(stale.before.outcome,'keyboard-barrier');assert.equal(stale.after.outcome,'inconclusive-precondition');assert.equal(stale.repair.verified,false);assert.equal(classifyGate(stale,'comparison').status,'error');assert.equal(stale.after.mouse.trace.length,0);
 const corrected=await investigateJourney({url:base+'/broken',afterUrl:base+'/working',steps:[noGuard]});assert.equal(corrected.after.outcome,'both-pass');assert.equal(corrected.repair.verified,true);assert.equal(corrected.after.mouse.steps[0].precondition.source,'observed-repair-transition');
 const explicit=await investigateJourney({url:base+'/broken',afterUrl:base+'/stale',steps:[step]});assert.equal(explicit.after.outcome,'inconclusive-precondition');assert.equal(explicit.repair.verified,false);
}));
