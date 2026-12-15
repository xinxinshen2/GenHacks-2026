import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const active=()=>page.evaluate(()=>document.activeElement.id);
 await page.goto(pathToFileURL(resolve('results/showcase/index.html')).href);
 await page.getByRole('heading',{name:'Independent evidence and reproducibility'}).waitFor();
 const index=JSON.parse(await readFile('docs/verified-evaluations.json','utf8'));
 assert.ok(index.evaluations.length>=3);
 assert.equal(await page.getByRole('link',{name:'Original CI run and evidence'}).count(),index.evaluations.length);
 for(const e of index.evaluations){await page.getByRole('heading',{name:e.title,exact:true}).waitFor();assert.ok(await page.locator('a[href="'+e.run+'"]').count());}
 await page.getByRole('link',{name:'Try a keyboard barrier yourself'}).click();
 await page.getByRole('button',{name:'Reset and focus name'}).click();
 assert.equal(await active(),'name');
 await page.keyboard.press('Tab');
 assert.equal(await active(),'submit');
 await page.keyboard.press('Enter');
 assert.match(await page.locator('#result').textContent(),/incomplete/);
 await page.locator('#programme').click();
 await page.locator('#submit').click();
 assert.equal(await page.locator('#result').textContent(),'Application submitted.');
 await page.getByRole('button',{name:'Corrected: native control'}).click();
 await page.getByRole('button',{name:'Reset and focus name'}).click();
 await page.keyboard.press('Tab');
 assert.equal(await active(),'programme');
 await page.keyboard.press('Enter');
 await page.keyboard.press('Tab');
 assert.equal(await active(),'submit');
 await page.keyboard.press('Enter');
 assert.equal(await page.locator('#result').textContent(),'Application submitted.');
 assert.match(await page.locator('#trace').textContent(),/Task assertion: PASS/);
 assert.deepEqual(errors,[]);
 console.log('Static showcase interaction passed actual mouse and keyboard browser checks.');
}finally{await browser.close();}
