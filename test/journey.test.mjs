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
