import express from 'express';
import {once} from 'node:events';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {investigateJourney} from './journey.mjs';
import {chromium} from 'playwright';
import axe from 'axe-core';

const root=resolve(process.argv[2]||'third-party/todomvc');
const revision=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const original=await readFile(resolve(root,'index.html'),'utf8');
function removeFromTabOrder(html,anchor){
 if(html.split(anchor).length!==2)throw Error('Mutation anchor must match exactly once: '+anchor);
 return html.replace(anchor,anchor.replace('<a ','<a tabindex="-1" ').replace('<button ','<button tabindex="-1" '));
}
const variants=[
 {id:'filter-native-focus',title:'Completed filter removed from sequential focus',html:removeFromTabOrder(original,'<a href="#/completed"'),action:{label:'Show completed tasks',selector:'a[href="#/completed"]',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:false,equals:true}},filterFirst:true,expectedProbe:'verified'},
 {id:'clear-native-focus',title:'Clear completed button removed from sequential focus',html:removeFromTabOrder(original,'<button class="clear-completed"'),action:{label:'Clear completed tasks',selector:'.clear-completed',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:true,equals:false}},expectedProbe:'verified'},
 {id:'filter-key-suppression',title:'Completed filter keyboard activation suppressed',html:original.replace('</body>', '<script>document.querySelector(\'a[href="#/completed"]\').addEventListener("keydown",e=>{if(e.key==="Enter")e.preventDefault()})</script></body>'),action:{label:'Show completed tasks',selector:'a[href="#/completed"]',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:false,equals:true}},filterFirst:true,expectedProbe:'unsupported'}
];
const create={label:'Create a task',selector:'.new-todo',kind:'text',value:'EqualFlow mutation test',commitKey:'Enter',expect:{type:'text',selector:'.todo-list li label',equals:'EqualFlow mutation test'}};
const complete={label:'Mark complete',selector:'.todo-list li .toggle',kind:'activate',key:'Space',expect:{type:'checked',selector:'.todo-list li .toggle',before:false,equals:true}};
const filter={label:'Show active tasks',selector:'a[href="#/active"]',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:true,equals:false}};
async function serve(html){
 const app=express();app.get('/',(_req,res)=>res.type('html').send(html));app.use(express.static(root,{dotfiles:'deny'}));
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');
 return {url:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(r=>server.close(r))};
}
// Match the state immediately before the mutated action, not only the initial page.
async function auditAtTarget(url,steps){
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  const origin=new URL(url).origin;
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.goto(url);
  for(const s of steps.slice(0,-1)){
   const l=page.locator(s.selector);await l.click();
   if(s.kind==='text'){await l.fill(s.value);if(s.commitKey)await l.press(s.commitKey);}
   const deadline=Date.now()+2500;let observed;
   do{
    const target=page.locator(s.expect.selector);
    observed=s.expect.type==='visible'?await target.isVisible():s.expect.type==='checked'?await target.isChecked().catch(()=>null):(await target.textContent().catch(()=>null))?.trim();
    if(observed===s.expect.equals)break;
    await new Promise(r=>setTimeout(r,75));
   }while(Date.now()<deadline);
   if(observed!==s.expect.equals)throw Error('Static checkpoint prefix assertion failed: '+s.label);
  }
  const target=steps.at(-1);
  const visible=await page.locator(target.expect.selector).isVisible();
  if(visible!==target.expect.before)throw Error('Static checkpoint initial-state assertion failed');
  await page.locator(target.selector).waitFor({state:'visible'});
  await page.evaluate(axe.source);
  return await page.evaluate(async()=>{const a=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return a.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)}));});
 }finally{await browser.close();}
}
const baseline=await serve(original);
const reports=[],rows=[];
try{
 for(const v of variants){
  const mutated=await serve(v.html);
  try{
   const steps=[create,complete,...(v.filterFirst?[filter]:[]),v.action];
   const control=await investigateJourney({title:v.title+' / unmodified control',url:baseline.url,steps});
   const report=await investigateJourney({title:v.title+' / deliberately mutated',url:mutated.url,steps,probeRepair:true});
   const row={id:v.id,mutation:v.title,baselineOutcome:control.before.outcome,mutatedOutcome:report.before.outcome,mousePass:report.before.mouse.pass,keyboardPass:report.before.keyboard.pass,failedStep:report.before.failedStep?.label??null,expectedFailedStep:v.action.label,staticControlRules:control.before.staticAudit.violations.map(x=>x.id),staticMutatedRules:report.before.staticAudit.violations.map(x=>x.id),expectedProbe:v.expectedProbe,observedProbe:report.repairProbe.status,regression:report.repairProbe.regression};
   row.staticControlAtTarget=await auditAtTarget(baseline.url,steps);
   row.staticMutatedAtTarget=await auditAtTarget(mutated.url,steps);
   row.newStaticRuleIdsAtTarget=row.staticMutatedAtTarget.map(v=>v.id).filter(id=>!row.staticControlAtTarget.some(v=>v.id===id));
   row.pass=control.before.outcome==='both-pass'&&report.before.barrier&&row.failedStep===row.expectedFailedStep&&row.observedProbe===row.expectedProbe&&row.regression!==true;
   rows.push(row);reports.push({id:v.id,control,mutated:report});
  }finally{await mutated.close();}
 }
 const summary={source:'https://github.com/percy/example-todomvc',revision,caseCount:rows.length,passed:rows.filter(r=>r.pass).length,rows,limitations:['Deliberate, known mutations of an independently authored application; not real upstream defects or a blind evaluation.','Each variant is compared with the unmodified app on the identical task. The task contract and injected mutation are authored by the project.','A separate axe checkpoint replays and verifies the same mouse prefix immediately before the mutated action. Rule IDs and targets are preserved for comparison; a lack of new rule IDs is not proof that all static accessibility tools miss a defect.','Native focus-only candidates change isolated browser DOM, not application source.']};
 await mkdir('results',{recursive:true});await writeFile('results/upstream-mutation-summary.json',JSON.stringify(summary,null,2));await writeFile('results/upstream-mutation-evidence.json',JSON.stringify(reports));console.log(JSON.stringify(summary,null,2));
 if(rows.some(r=>!r.pass))process.exitCode=1;
}finally{await baseline.close();}
