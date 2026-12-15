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
