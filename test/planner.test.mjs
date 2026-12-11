import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planJourney,validatePlan} from '../planner.mjs';
const controls=[{id:'name',label:'Name',tag:'input'},{id:'send',label:'Submit',tag:'button'},{id:'cancel',label:'Cancel',tag:'button'}];
const contract=[{id:'name',kind:'text',value:'Sample',assert:{selector:'#name',property:'value',equals:'Sample'}},{id:'send',kind:'activate',assert:{selector:'#status',property:'textContent',equals:'Sent'}}];
const page={evaluate:async()=>controls};
const reply=steps=>async()=>({ok:true,json:async()=>({response:JSON.stringify({steps})})});
test('model cannot replace input values or expected outcomes',async()=>{
 const plan=await planJourney(page,contract,'Submit',{useAI:true,model:'mock',fetcher:reply([{id:'name',kind:'text',value:'Injected'},{id:'send',kind:'activate',assert:{equals:'Wrong'}}])});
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
 const plan=await planJourney(page,contract,'Submit',{useAI:true,model:'mock',fetcher:reply([{id:'fake',kind:'text'},{id:'send',kind:'activate'}])});
 assert.equal(plan.source,'contract-fallback');
 assert.equal(plan.steps[0].id,'name');
});
test('missing model does not pretend to be AI',async()=>{
 const plan=await planJourney(page,contract,'Submit',{useAI:true,model:''});
 assert.equal(plan.source,'contract');
});
