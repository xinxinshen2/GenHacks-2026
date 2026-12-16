import express from 'express';
import {once} from 'node:events';
import {readFile,mkdir,writeFile,copyFile,cp} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const out=resolve('results/source-demo'),original=resolve('third-party/kanban'),corrected=resolve('results/source-demo/patched');
await mkdir(out,{recursive:true});
const summary=JSON.parse(await readFile('results/external-source/upstream-summary.json','utf8'));
const proof=JSON.parse(await readFile('results/external-source/evidence.json','utf8'));
const diff=await readFile('results/external-source/verified.patch','utf8');
assert.equal(summary.status,'verified');assert.equal(summary.gitApplyCheck,true);
execFileSync('git',['clone','--no-hardlinks',original,corrected],{stdio:'inherit'});
execFileSync('git',['-C',corrected,'checkout','--detach',summary.revision],{stdio:'inherit'});
execFileSync('git',['-C',corrected,'apply','--check',resolve('results/external-source/verified.patch')]);
execFileSync('git',['-C',corrected,'apply',resolve('results/external-source/verified.patch')]);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(hash(await readFile(resolve(corrected,summary.sourceFile))),summary.candidateSha256);
async function serve(root){
 const app=express();app.use(express.static(root,{dotfiles:'deny'}));
 const s=app.listen(0,'127.0.0.1');await once(s,'listening');
 return {url:'http://127.0.0.1:'+s.address().port,close:()=>new Promise(r=>s.close(r))};
}
const a=await serve(original),b=await serve(corrected),show=await serve(resolve('results/showcase'));
const browser=await chromium.launch({headless:true});
let context;
const timeline=[];
const started=Date.now();
try{
 context=await browser.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}},reducedMotion:'reduce',serviceWorkers:'block'});
 const allowed=[a.url,b.url,show.url];
 await context.route('**/*',route=>allowed.includes(new URL(route.request().url()).origin)?route.continue():route.abort());
 const p=await context.newPage();const video=p.video();
 // The caption overlay is explanatory only. It is not a tested application control.
 async function say(text,ms=6000){
  timeline.push({elapsedMs:Date.now()-started,text,durationMs:ms});
  await p.evaluate(message=>{
   let n=document.getElementById('equalflow-recording-caption');
   if(!n){n=document.createElement('div');n.id='equalflow-recording-caption';n.setAttribute('aria-hidden','true');Object.assign(n.style,{position:'fixed',bottom:'0',left:'0',right:'0',zIndex:'2147483647',padding:'16px 42px',background:'rgba(10,30,34,.96)',color:'white',font:'600 23px/1.35 system-ui',textAlign:'center',pointerEvents:'none'});document.body.append(n);}
   n.textContent=message;
  },text);
  await p.waitForTimeout(ms);
 }
 async function fresh(url){
  await p.goto(url);await p.evaluate(()=>localStorage.clear());await p.reload();
 }
 const title='EqualFlow validation',updated='EqualFlow reviewed';
 const heading=()=>p.locator('h2.card-title').filter({hasText:title});
 async function create(keyboard=false){
  const input=p.locator('#add-card-text');await input.waitFor();
  if(keyboard){assert.ok(await reach(input,100)>=0);await p.keyboard.type(title);await p.keyboard.press('Enter');}
  else{await input.click();await input.fill(title);await input.press('Enter');}
  await heading().waitFor({state:'visible'});
 }
 async function reach(locator,max){
  for(let i=0;i<=max;i++){
   if(await locator.evaluate(e=>document.activeElement===e))return i;
   if(i<max)await p.keyboard.press('Tab');
  }return -1;
 }
 await p.goto(show.url);
 await say('EqualFlow turns an accessibility problem into reproducible task evidence. One task, two input methods, and an independent expected state.',8000);
 await p.getByRole('link',{name:'Try a keyboard barrier yourself'}).click();
 await p.getByRole('button',{name:'Reset and focus name'}).click();await p.keyboard.press('Tab');await p.keyboard.press('Enter');
 assert.match(await p.locator('#result').textContent(),/incomplete/);
 await say('In this teaching example, a keyboard user skips the required programme selector and cannot submit the scholarship application.',8000);
 await fresh(a.url);await create();
 await say('Now a real open-source Kanban application, Kards. This is the pinned original source, with no injected fault.',6500);
 await heading().click();await p.locator('input.card-title').waitFor();
 await p.locator('input.card-title').fill(updated);await p.locator('#add-card-text').click();
 await p.locator('h2.card-title').filter({hasText:updated}).waitFor();
 await say('A mouse user can open the card title editor, rename the card, and save the new title.',6500);
 await fresh(a.url);await create(true);
 const originalTabs=await reach(heading(),100);assert.equal(originalTabs,-1);
 await say('The original keyboard path cannot reach the title within one hundred forward Tab presses. The same task fails.',7500);
 await p.goto(show.url+'/report.html');
 await p.locator('#file').setInputFiles({name:'source-repair-original.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(proof.initial))});
 await p.getByRole('status').filter({hasText:'Report loaded locally'}).waitFor();
 await p.getByRole('heading',{name:'Before / original application'}).evaluate(e=>e.scrollIntoView({block:'start'}));
 await say('EqualFlow records the original mouse success, keyboard failure, exact failed action, and the observed state. No AI verdict replaces the task assertion.',8500);
 await p.goto(show.url);
 // Present actual generated bytes and measured results, not an imagined repair.
 await p.evaluate(({diff,summary})=>{
  const section=document.createElement('main');section.style.cssText='max-width:1120px;margin:auto;padding:24px;font:18px/1.4 system-ui';
  const h=document.createElement('h1');h.style.fontSize='38px';h.textContent='Generated source candidate';
  const desc=document.createElement('p');desc.textContent='Acorn AST mapping • '+summary.sourceFile+' • '+summary.operation;
  const pre=document.createElement('pre');pre.style.cssText='white-space:pre-wrap;font:16px/1.3 monospace;background:#162f32;padding:16px;border-radius:10px';pre.textContent=diff;
  section.append(h,desc,pre);document.body.replaceChildren(section);
 },{diff,summary});
 await say('A constrained JavaScript parser finds the unique control creation site and existing activation handler. EqualFlow generates this source difference automatically.',9000);
 await fresh(b.url);await create(true);
 const patchedTabs=await reach(heading(),100);assert.ok(patchedTabs>=0);
 await p.keyboard.press('Enter');await p.locator('input.card-title').waitFor();
 await say('The separate build now exposes the title to the keyboard. Enter opens the same real editor.',6500);
 await p.keyboard.press('ControlOrMeta+a');await p.keyboard.type(updated);assert.ok(await reach(p.locator('#add-card-text'),100)>=0);
 await p.locator('h2.card-title').filter({hasText:updated}).waitFor();
 await say('The keyboard user completes the rename. The source candidate is accepted only after independent mouse and keyboard replay and a passing create-card control.',8500);
 await p.goto(show.url+'/report.html');
 await p.locator('#file').setInputFiles({name:'source-repair-replay.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(proof.replay))});
 await p.getByRole('status').filter({hasText:'Report loaded locally'}).waitFor();
 await p.getByRole('heading',{name:'After / developer-provided comparison build'}).evaluate(e=>e.scrollIntoView({block:'start'}));
 await say('Both paths pass on the generated comparison build. Original files remain unchanged. The exported patch passes Git apply check.',7500);
 await p.goto(show.url);
 const fixture=JSON.parse(await readFile('results/benchmark.json','utf8'));
 const custom=JSON.parse(await readFile('results/custom-summary.json','utf8'));
 const cross=JSON.parse(await readFile('docs/cross-domain-evidence.json','utf8')).summary;
 await p.evaluate(({fixture,custom,cross})=>{
  const main=document.createElement('main');main.style.cssText='max-width:1120px;margin:50px auto;padding:28px';
  const h=document.createElement('h1');h.textContent='Measured evidence, not claims';h.style.fontSize='48px';main.append(h);
  const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:18px';
  for(const [number,label] of [[fixture.differential.tp+'/'+(fixture.differential.tp+fixture.differential.fn),'Seeded barriers detected'],[fixture.differential.fp+'/'+(fixture.differential.fp+fixture.differential.tn),'Non-barrier false positives'],[cross.expectationsMet+'/'+cross.taskCount,'Cross-domain task expectations matched'],['Verified','Generated Kards source patch']]){
   const panel=document.createElement('div');panel.style.cssText='background:#173b38;border:1px solid #3b5d57;border-radius:14px;padding:22px';const n=document.createElement('strong');n.style.cssText='display:block;color:#a6ebcf;font-size:42px';n.textContent=number;panel.append(n,document.createTextNode(label));grid.append(panel);
  }
  const p=document.createElement('p');p.textContent='Controlled and exploratory task tests, not population accuracy or human productivity data. Source candidates remain constrained.';main.append(grid,p);document.body.replaceChildren(main);
 },{fixture,custom,cross});
 await say('Twenty-three seeded barriers detected, zero false positives in nine controls, six cross-domain task expectations met. We also preserve rejected and unsupported repairs.',9000);
 await p.goto(show.url);
 await say('Detect. Diagnose. Generate. Verify. Reject ineffective repairs. Every journey matters. EqualFlow.',6000);
 await context.close();context=null;await copyFile(await video.path(),resolve(out,'demo.webm'));
 await writeFile(resolve(out,'timeline.json'),JSON.stringify(timeline,null,2));
 await writeFile(resolve(out,'transcript.txt'),timeline.map(x=>x.text).join('\n\n')+'\n');
 const time=ms=>{const n=Math.round(ms);return [Math.floor(n/3600000),Math.floor(n/60000)%60,Math.floor(n/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')+','+String(n%1000).padStart(3,'0')};
 await writeFile(resolve(out,'captions.srt'),timeline.map((x,i)=>(i+1)+'\n'+time(x.elapsedMs)+' --> '+time(x.elapsedMs+x.durationMs)+'\n'+x.text+'\n').join('\n'));
 console.log(JSON.stringify({scenes:timeline.length,originalTabs,patchedTabs,sourcePatchHash:summary.candidateSha256}));
}finally{if(context)await context.close();await browser.close();await Promise.all([a,b,show].map(s=>s.close()));}
