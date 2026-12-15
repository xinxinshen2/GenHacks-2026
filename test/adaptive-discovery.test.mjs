import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {observeControls,chooseTarget} from '../adaptive-planner.mjs';

test('discover legacy controls without test IDs but reject ambiguous and disabled controls',{timeout:30000},async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  await page.setContent('<main><input placeholder="Search catalogue"><button class="save">Save</button><a href="#/completed">Completed</a><button aria-label="Show details">+</button><button class="repeat">A</button><button class="repeat">B</button><button id="blocked" aria-disabled="true">Disabled</button><button id="hidden" hidden>Hidden</button></main>');
  const controls=await observeControls(page);
  assert.deepEqual(controls.map(c=>c.label),['Search catalogue','Save','Completed','Show details']);
  for(const c of controls)assert.equal(await page.locator(c.selector).count(),1);
  const choice=await chooseTarget(page,{label:'See completed items',kind:'activate',selector:'#fallback'},{model:'test-double',fetcher:async(_,options)=>{
   const prompt=JSON.parse(options.body).prompt;
   assert.ok(!prompt.includes('#fallback'));
   const optionsList=JSON.parse(prompt.split('Observed controls: ')[1]);
   assert.ok(optionsList.every(c=>!('selector' in c)));
   return {ok:true,json:async()=>({response:JSON.stringify({index:optionsList.find(c=>c.label==='Completed').index})})};
  }});
  assert.equal(choice.source,'ollama-selected');
  assert.equal(await page.locator(choice.selector).textContent(),'Completed');
 }finally{await browser.close();}
});


test('native item checkbox context is distinct from bulk action without inventing accessible names',{timeout:30000},async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  await page.setContent('<main><input id="bulk" type="checkbox"><label for="bulk">Complete all</label><ul><li><input class="item-toggle" type="checkbox"><span>Send invoice</span></li></ul><span id="action-label">Apply changes</span><button id="apply" aria-labelledby="action-label">+</button></main>');
  const controls=await observeControls(page);
  const bulk=controls.find(c=>c.label==='Complete all');
  const item=controls.find(c=>c.scope==='item-context');
  assert.equal(bulk.role,'checkbox');
  assert.equal(bulk.scope,'outside-item-context');
  assert.equal(item.label,'');
  assert.equal(item.role,'checkbox');
  assert.equal(item.context,'Send invoice');
  assert.equal(item.description,'checkbox within item: Send invoice');
  assert.equal(controls.find(c=>c.tag==='button').label,'Apply changes');
  const choice=await chooseTarget(page,{label:'Mark Send invoice complete',kind:'activate',key:'Space',selector:'#reference'},{model:'test-double',fetcher:async(_,options)=>{
   const prompt=JSON.parse(options.body).prompt;
   const candidates=JSON.parse(prompt.split('Observed controls: ')[1]);
   assert.ok(!prompt.includes('#reference'));
   const selected=candidates.find(c=>c.role==='checkbox'&&c.scope==='item-context');
   assert.ok(selected);
   return {ok:true,json:async()=>({response:JSON.stringify({index:selected.index})})};
  }});
  assert.equal(await page.locator(choice.selector).getAttribute('class'),'item-toggle');
 }finally{await browser.close();}
});
