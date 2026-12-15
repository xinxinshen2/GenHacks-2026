import express from 'express';
import {once} from 'node:events';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import axe from 'axe-core';
import {investigateJourney} from './journey.mjs';

const apps=[
 {id:'percy-es6',source:'https://github.com/percy/example-todomvc',revision:'4a2344b2207a72c680e5c559c72617498fb5b75b',root:resolve('third-party/todomvc'),sourceFile:'dist/bundle.js',sourceNeedle:'"dblclick"'},
 {id:'cypress-react',source:'https://github.com/cypress-io/cypress-example-todomvc',revision:'40006623c2d5ed80bddafa6f16e50d6922936e27',root:resolve('third-party/cypress-todomvc'),sourceFile:'js/todoItem.tsx',sourceNeedle:'onDoubleClick'}
];
const title='Prepare project report',updated='Review project report';
const selector='.todo-list li .view label',edit='.todo-list li .edit';
const create={label:'Create a task',selector:'.new-todo',kind:'text',value:title,commitKey:'Enter',expect:{type:'text',selector,equals:title}};
const rename={label:'Open the task editor',selector,kind:'activate',mouseAction:'double-click',key:'Enter',expect:{type:'visible',selector:edit,before:false,equals:true}};
const save={label:'Rename and save the task',selector:edit,kind:'text',value:updated,commitKey:'Enter',expect:{type:'text',selector,before:title,equals:updated}};
const complete={label:'Complete the existing task',selector:'.todo-list li .toggle',kind:'activate',key:'Space',expect:{type:'checked',selector:'.todo-list li .toggle',before:false,equals:true}};
// Developer-authored comparison overlay. It adds a keyboard route to the original edit handler;
// no defects are injected into the original application. This is not a deployed upstream fix.
const overlay=String.raw`<style>.todo-list li .view label[role=button]:focus-visible{outline:3px solid #7b2700;outline-offset:2px}</style><script>
(function(){
 const selector='.todo-list li .view label';
 function decorate(){
  document.querySelectorAll(selector).forEach(label=>{
   if(label.dataset.equalflowEdit==='1')return;
   label.dataset.equalflowEdit='1';
   label.setAttribute('tabindex','0');
   label.setAttribute('role','button');
   label.setAttribute('aria-label','Edit task: '+label.textContent.trim());
   label.addEventListener('keydown',e=>{
    if((e.key==='Enter'||e.key===' ')&&!e.repeat){
     e.preventDefault();
     label.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true,view:window}));
    }
   });
  });
 }
 new MutationObserver(decorate).observe(document.documentElement,{subtree:true,childList:true});
 decorate();
})();
</script>`;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function serve(root,html=null){
 const app=express();app.disable('x-powered-by');
 if(html!==null)app.get('/',(_req,res)=>res.type('html').send(html));
 app.use(express.static(root,{dotfiles:'deny'}));
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');
 return {url:'http://127.0.0.1:'+server.address().port+'/',close:()=>new Promise(r=>server.close(r))};
}
async function checkpoint(url){
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({serviceWorkers:'block'});
  const origin=new URL(url).origin;
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await context.newPage();await page.goto(url);
  const input=page.locator(create.selector);await input.fill(title);await input.press('Enter');
  await page.locator(selector).waitFor({state:'visible'});
  if((await page.locator(selector).textContent()).trim()!==title||await page.locator(edit).isVisible())throw Error('Invalid matched checkpoint');
  const target=await page.locator(selector).evaluate(e=>({tag:e.tagName,role:e.getAttribute('role'),tabIndex:e.tabIndex,html:e.outerHTML}));
  await page.evaluate(axe.source);
  const audit=await page.evaluate(async()=>{const a=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return a.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)}));});
  // Inspect actual sequential focus without clicking unrelated controls.
  const focus=[];let targetReached=false;
  for(let i=0;i<=40;i++){
   const item=await page.evaluate(sel=>{const e=document.activeElement;return {tag:e?.tagName,id:e?.id,className:String(e?.className||''),label:(e?.getAttribute('aria-label')||e?.textContent||'').trim().slice(0,100),target:e===document.querySelector(sel)}},selector);
   focus.push(item);if(item.target){targetReached=true;break;}
   if(i<40)await page.keyboard.press('Tab');
  }
  return {target,violations:audit,targetReached,focus};
 }finally{await browser.close();}
}
const rows=[],reports=[];
await mkdir('results',{recursive:true});
for(const a of apps){
 const revision=execFileSync('git',['-C',a.root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
 if(revision!==a.revision)throw Error('Unexpected upstream revision for '+a.id);
 // Check tracked source before testing; generated dependencies/build artifacts are not tracked.
 const trackedChanges=execFileSync('git',['-C',a.root,'status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim();
 if(trackedChanges)throw Error('Upstream tracked files changed: '+a.id+' '+trackedChanges);
 const html=await readFile(resolve(a.root,'index.html'),'utf8');
 const source=await readFile(resolve(a.root,a.sourceFile),'utf8');
 if(!source.includes(a.sourceNeedle)||!html.includes('</body>'))throw Error('Upstream source contract changed');
 const original=await serve(a.root),fixed=await serve(a.root,html.replace('</body>',overlay+'</body>'));
 try{
  const control=await investigateJourney({title:a.id+' / unmodified completion control',url:original.url,steps:[create,complete]});
  const contract={title:a.id+' / naturally occurring rename entry',url:original.url,afterUrl:fixed.url,steps:[create,rename,save],probeRepair:true};
  const report=await investigateJourney(contract);
  const correctedControl=await investigateJourney({title:a.id+' / comparison completion control',url:fixed.url,steps:[create,complete]});
  const beforeCheckpoint=await checkpoint(original.url),afterCheckpoint=await checkpoint(fixed.url);
  const row={app:a.id,source:a.source,revision,indexSha256:hash(html),sourceFile:a.sourceFile,sourceSha256:hash(source),originalTrackedFilesUnchanged:true,
   originalControl:control.before.outcome,comparisonControl:correctedControl.before.outcome,
   originalRename:report.before.outcome,mousePass:report.before.mouse.pass,keyboardPass:report.before.keyboard.pass,failedStep:report.before.failedStep?.label??null,failedReason:report.before.failedStep?.reason??null,
   comparisonRename:report.after?.outcome??null,comparisonVerified:report.repair.verified,automaticProbe:report.repairProbe.status,
   originalCheckpoint:beforeCheckpoint,comparisonCheckpoint:afterCheckpoint};
  row.pass=control.before.outcome==='both-pass'&&correctedControl.before.outcome==='both-pass'&&report.before.barrier&&report.before.failedStep?.label===rename.label&&report.after?.outcome==='both-pass'&&report.repair.verified===true&&!beforeCheckpoint.targetReached&&afterCheckpoint.targetReached;
  rows.push(row);reports.push({app:a.id,contract,control,report,correctedControl});
  console.log(JSON.stringify({app:row.app,originalControl:row.originalControl,originalRename:row.originalRename,comparisonRename:row.comparisonRename,comparisonVerified:row.comparisonVerified,automaticProbe:row.automaticProbe,originalAxe:row.originalCheckpoint.violations.map(v=>v.id),comparisonAxe:row.comparisonCheckpoint.violations.map(v=>v.id),pass:row.pass}));
 }finally{await Promise.all([original.close(),fixed.close()]);}
}
const summary={caseCount:rows.length,verified:rows.filter(r=>r.pass).length,rows,limitations:[
 'Two independently maintained implementations of TodoMVC, a demonstration task-management application, not two independent domains or a production deployment.',
 'Original tracked source is pinned and unmodified; the existing double-click editing behavior is a known class of limitation, not claimed as a novel discovery.',
 'The keyboard contract uses forward Tab and Enter, with a 40-press bound. Source inspection corroborates the double-click-only entry; alternate assistive technologies or every possible key sequence were not tested.',
 'The developer-provided local comparison overlay adds a keyboard entry and visible focus indication; the original application is not altered. This is not a production-ready or automatic source fix.',
 'Axe runs at the equivalent state after creating one item, before edit activation. All rule IDs and targets are retained. This comparison does not establish superiority to all accessibility tools or complete WCAG conformance.'
]};
await writeFile('results/real-application-summary.json',JSON.stringify(summary,null,2));
await writeFile('results/real-application-evidence.json',JSON.stringify(reports));
await writeFile('results/real-application-comparison-overlay.html',overlay);
console.log(JSON.stringify(summary,null,2));
if(rows.some(r=>!r.pass))process.exitCode=1;
