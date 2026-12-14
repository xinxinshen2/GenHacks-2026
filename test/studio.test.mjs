import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createApp} from '../server.mjs';
import {validateJourney} from '../journey.mjs';
test('journey studio exports a valid editable contract in a real browser',{timeout:45000},async()=>{
 const server=createApp().listen(0,'127.0.0.1');await once(server,'listening');
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/studio.html');
  await page.getByRole('button',{name:'Preview contract'}).click();
  const raw=JSON.parse(await page.locator('#json').textContent());
  const validated=validateJourney(raw);
  assert.equal(validated.steps.length,3);
  await page.getByRole('checkbox',{name:'Enable adaptive local AI target selection'}).check();
  await page.getByRole('button',{name:'Add action'}).click();
  assert.equal(await page.locator('#steps fieldset').count(),4);
  await page.getByRole('button',{name:'Remove action 4'}).click();
  await page.getByRole('button',{name:'Preview contract'}).click();
  assert.equal(validateJourney(JSON.parse(await page.locator('#json').textContent())).planning,'adaptive');
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export journey.json'}).click();
  assert.equal((await download).suggestedFilename(),'journey.json');
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
});
