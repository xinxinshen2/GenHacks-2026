import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(resolve('results/equalflow-judge-demo.html')).href);
 await page.locator('#embedded-panel').waitFor({state:'visible'});
 assert.equal(await page.locator('#embedded-select option').count(),6);
 await page.locator('#embedded-select').selectOption('4');
 await page.getByText('Status: rejected',{exact:true}).waitFor();
 await page.locator('#embedded-select').selectOption('1');
 await page.getByText('Status: verified',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('Offline measured evidence demo passed Chromium smoke test.');
}finally{await browser.close()}
