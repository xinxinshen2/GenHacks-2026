import { chromium } from 'playwright';
import axe from 'axe-core';
import {getTask,getScenario,fixture} from './fixtures.mjs';
import {planJourney} from './planner.mjs';
import {proposeSourceRepair} from './source-repair.mjs';
import {performance} from 'node:perf_hooks';

async function active(page){
  return page.evaluate(()=>{const e=document.activeElement;return {id:e?.id||'',tag:e?.tagName||'',label:(e?.getAttribute('aria-label')||e?.textContent||'').trim().slice(0,100)}});
}
async function reach(page,id,trace){
  for(let i=0;i<=16;i++){
    const focus=await active(page);
    if(focus.id===id)return true;
    if(i===16)break;
    await page.keyboard.press('Tab');
    trace.push({action:'Tab',focus:await active(page)});
  }
  return false;
}
async function navigate(page,url,patch){
 if(patch?.html)await page.route(url,route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:patch.html}));
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:10000});
 if(patch&&!patch.html)await applyPatch(page,patch);
}
async function runPath(browser,url,mode,task,patch=null){
  const context=await browser.newContext({viewport:{width:900,height:680}});
  const page=await context.newPage();
  const start=performance.now(),steps=[],trace=[];
  let screenshot=null;
  try{
    await navigate(page,url,patch);
    for(const step of task){
      const t=performance.now();
      let reason=null,observed=null;
      try{
        if(mode==='mouse'){
          const locator=page.locator('#'+step.id);
          await locator.click({timeout:3000});
          if(step.kind==='text')await locator.fill(step.value,{timeout:3000});
          trace.push({action:'Mouse click'+(step.kind==='text'?' and fill':''),target:step.id,focus:await active(page)});
        }else{
          if(!await reach(page,step.id,trace))throw new Error('Control not reached after 16 Tab presses');
          if(step.kind==='text'){await page.keyboard.type(step.value);trace.push({action:'Type text',target:step.id});}
          else{await page.keyboard.press('Enter');trace.push({action:'Enter',target:step.id,focus:await active(page)});}
        }
        observed=await page.locator(step.assert.selector).evaluate((el,prop)=>el[prop],step.assert.property);
        if(observed!==step.assert.equals&&mode==='keyboard'&&step.kind==='activate'){
          await page.keyboard.press('Space');trace.push({action:'Space',target:step.id,focus:await active(page)});
          observed=await page.locator(step.assert.selector).evaluate((el,prop)=>el[prop],step.assert.property);
        }
        if(observed!==step.assert.equals)reason='Expected state was not reached after interaction';
      }catch(e){reason=e.message;}
      steps.push({id:step.id,label:step.label,pass:reason===null,expected:step.assert.equals,observed,reason,durationMs:Math.round(performance.now()-t),focus:await active(page)});
      if(reason)break;
    }
    screenshot=(await page.screenshot({type:'jpeg',quality:70})).toString('base64');
    return {mode,pass:steps.length===task.length&&steps.every(s=>s.pass),steps,trace,durationMs:Math.round(performance.now()-start),screenshot};
  }finally{await context.close();}
}
async function audit(browser,url,patch=null){
  const page=await browser.newPage();
  try{
    await navigate(page,url,patch);
    await page.evaluate(axe.source);
    const result=await page.evaluate(async()=>await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));
    return {violationCount:result.violations.length,violations:result.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,helpUrl:v.helpUrl,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))};
  }finally{await page.close();}
}
async function compare(browser,url,task,patch=null){
  const mouse=await runPath(browser,url,'mouse',task,patch);
  const keyboard=await runPath(browser,url,'keyboard',task,patch);
  const staticAudit=await audit(browser,url,patch);
  return {mouse,keyboard,staticAudit,outcome:mouse.pass?(keyboard.pass?'both-pass':'keyboard-barrier'):(keyboard.pass?'mouse-failure':'inconclusive-both-fail'),barrier:mouse.pass&&!keyboard.pass,failedStep:keyboard.steps.find(s=>!s.pass)||null};
}
// Runtime candidate only; never execute model-supplied JavaScript.
async function applyPatch(page,patch){
 await page.evaluate(({id})=>{
  const e=document.getElementById(id);
  if(!e||e.getAttribute('role')!=='button'||e.tagName==='BUTTON')throw Error('Unsupported patch target');
  e.tabIndex=0;
  e.addEventListener('keydown',event=>{
   if(event.key==='Enter'&&!event.repeat){event.preventDefault();e.click();}
   if(event.key===' ')event.preventDefault();
  });
  e.addEventListener('keyup',event=>{if(event.key===' '){event.preventDefault();e.click();}});
 },patch);
}
function proposePatch(before,controls){
 if(!before.barrier||!before.failedStep)return null;
 const target=controls.find(c=>c.id===before.failedStep.id);
 if(target?.role==='button'&&target.tag!=='button'){
  return {id:target.id,operation:'restore-button-keyboard-semantics',rationale:'Observed keyboard failure on a non-native button; restore tab access and Enter/Space activation.'};
 }
 return null;
}
export async function investigate(base,id,{useAI=false}={}){
 const scenario=getScenario(id);
 if(!scenario)throw new Error('Unknown scenario');
 const browser=await chromium.launch({headless:true});
 const url=base+'/fixture/'+id;
 try{
  const contract=getTask(id);
  const planningPage=await browser.newPage();
  let plan;
  try{
   await planningPage.goto(url,{waitUntil:'domcontentloaded'});
   plan=await planJourney(planningPage,contract,contract.map(s=>s.label).join('; '),{useAI});
  }finally{await planningPage.close();}
  const before=await compare(browser,url,plan.steps);
  const candidate=proposePatch(before,plan.controls);
  let attempt=null,sourceAttempt=null;
  if(candidate){
   const replay=await compare(browser,url,plan.steps,candidate);
   attempt={candidate,replay,verified:replay.mouse.pass&&replay.keyboard.pass};
  }
  if(candidate){
   const source=proposeSourceRepair(fixture(id),candidate);
   if(source){
    const replay=await compare(browser,url,plan.steps,source);
    const {html,...change}=source;
    sourceAttempt={change,replay,verified:replay.mouse.pass&&replay.keyboard.pass};
   }
  }
  // A known fixture replacement remains an explicitly labelled reference repair.
  const after=!before.barrier?before:sourceAttempt?.verified?sourceAttempt.replay:attempt?.verified?attempt.replay:await compare(browser,url+'?repaired=1',plan.steps);
  const strategy=!before.barrier?'Not attempted':sourceAttempt?.verified?'Verified source patch':attempt?.verified?'Evidence-selected runtime patch':'Controlled fixture repair';
  return {schemaVersion:3,scenario:id,generatedAt:new Date().toISOString(),plan,before,after,repair:{strategy,description:!before.barrier?'No isolated keyboard barrier established.':attempt?.verified?candidate.rationale:scenario.repair,candidate,sourcePatch:sourceAttempt?.change??null,sourceVerified:sourceAttempt?.verified??null,sourceAttempt:sourceAttempt?.verified?null:sourceAttempt,candidateVerified:attempt?.verified??null,candidateAttempt:attempt?.verified?null:attempt,verified:before.barrier&&after.mouse.pass&&after.keyboard.pass,regression:before.mouse.pass&&!after.mouse.pass},limitations:['Controlled local fixtures only','This task checks keyboard completion, not full WCAG compliance','Source patches are deterministic, restricted to fixture HTML, and never written back automatically; runtime and reference repairs are separately identified','Fixture AI choices must match the declared control IDs; invalid or mismatched selections fall back transparently to the reference contract. Independent task assertions and input values remain fixed']};
 }finally{await browser.close();}
}
