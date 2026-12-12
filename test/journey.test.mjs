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
 let fixed=false;
 const server=createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  const content=req.url==='/confirm'?(fixed?'<button data-test="confirm">Confirm</button>':'<div role="button" data-test="confirm">Confirm</div>')+'<p data-test="status">Pending</p><script>document.querySelector("[data-test=confirm]").onclick=()=>document.querySelector("[data-test=status]").textContent="Confirmed"</script>':'<button data-test="next" onclick="location.href=\'/confirm\'">Continue</button>';
  res.end('<!doctype html><html lang="en"><head><title>Independent test app</title></head><body><main><h1>Test checkout</h1>'+content+'</main></body></html>');
 }).listen(0,'127.0.0.1');await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port;
 try{
  const before=await investigateJourney({url,steps});
  assert.equal(before.before.outcome,'keyboard-barrier');
  assert.equal(before.before.failedStep.label,'Confirm');
  assert.equal(before.before.mouse.steps[0].observed,'/confirm');
  fixed=true;
  const after=await investigateJourney({url,steps});
  assert.equal(after.before.outcome,'both-pass');
  assert.equal(after.before.keyboard.steps.length,2);
 }finally{await new Promise(r=>server.close(r));}
});
test('reject non-loopback targets and invalid or missing assertions',()=>{
 assert.throws(()=>validateJourney({url:'https://example.com',steps}),/loopback/);
 assert.throws(()=>validateJourney({url:'http://localhost:3000',steps:[{label:'Click',kind:'activate',selector:'button'}]}),/expectation/);
 assert.throws(()=>validateJourney({url:'http://localhost:3000',steps,tabLimit:1000}),/tabLimit/);
});
