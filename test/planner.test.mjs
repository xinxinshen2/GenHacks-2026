import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planJourney,validatePlan} from '../planner.mjs';
const controls=[{id:'name',label:'Name',tag:'input'},{id:'send',label:'Submit',tag:'button'},{id:'cancel',label:'Cancel',tag:'button'}];
const contract=[{id:'name',kind:'text',value:'Sample',assert:{selector:'#name',property:'value',equals:'Sample'}},{id:'send',kind:'activate',assert:{selector:'#status',property:'textContent',equals:'Sent'}}];
const page={evaluate:async()=>controls};
const reply=targets=>async()=>({ok:true,json:async()=>({response:JSON.stringify({targets,steps:[{value:'Injected',assert:{equals:'Wrong'}}]})})});
test('model cannot replace input values or expected outcomes',async()=>{
 const plan=await planJourney(page,contract,'Submit',{useAI:true,model:'mock',fetcher:reply(['name','send'])});
 assert.equal(plan.source,'ollama-validated');
 assert.equal(plan.steps[0].value,'Sample');
 assert.equal(plan.steps[1].assert.equals,'Sent');
});
test('wrong but observed control is retained and independent oracle is preserved',()=>{
 const steps=validatePlan([{id:'name',kind:'text'},{id:'cancel',kind:'activate'}],contract,controls);
 assert.equal(steps[1].id,'cancel');
 assert.equal(steps[1].assert.equals,'Sent');
});
test('unknown controls trigger transparent fallback',async()=>{
 const plan=await planJourney(page,contract,'Submit',{useAI:true,model:'mock',fetcher:reply(['fake','send'])});
 assert.equal(plan.source,'contract-fallback');
 assert.equal(plan.steps[0].id,'name');
});
test('missing model does not pretend to be AI',async()=>{
 const plan=await planJourney(page,contract,'Submit',{useAI:true,model:''});
 assert.equal(plan.source,'contract');
});


test('wrong observed model targets are recorded but never executed in fixture lab',async()=>{
 const plan=await planJourney(page,contract,'Submit',{useAI:true,model:'mock',fetcher:reply(['name','cancel'])});
 assert.equal(plan.source,'contract-fallback');
 assert.deepEqual(plan.selectedTargets,['name','cancel']);
 assert.deepEqual(plan.referenceMatches,[true,false]);
 assert.equal(plan.steps[1].id,'send');
 assert.match(plan.note,/no model-selected action executed/);
});
test('recommended Qwen3 model uses bounded structured non-thinking inference',async()=>{
 const fetcher=async(_url,options)=>{
  const body=JSON.parse(options.body);
  assert.equal(body.think,false);
  assert.equal(body.options.num_ctx,4096);
  assert.equal(body.format.type,'object');
  return reply(['name','send'])();
 };
 const plan=await planJourney(page,contract,'Submit',{useAI:true,model:'qwen3:8b',fetcher});
 assert.equal(plan.source,'ollama-validated');
 assert.deepEqual(plan.referenceMatches,[true,true]);
});
