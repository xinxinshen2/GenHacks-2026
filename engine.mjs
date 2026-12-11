import { chromium } from 'playwright';
import axe from 'axe-core';
import {task,getScenario} from './fixtures.mjs';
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
async function runPath(browser,url,mode){
  const context=await browser.newContext({viewport:{width:900,height:680}});
  const page=await context.newPage();
  const start=performance.now(),steps=[],trace=[];
  let screenshot=null;
  try{
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:10000});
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
async function audit(browser,url){
  const page=await browser.newPage();
  try{
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:10000});
    await page.evaluate(axe.source);
    const result=await page.evaluate(async()=>await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));
    return {violationCount:result.violations.length,violations:result.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,helpUrl:v.helpUrl,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))};
  }finally{await page.close();}
}
async function compare(browser,url){
  const mouse=await runPath(browser,url,'mouse');
  const keyboard=await runPath(browser,url,'keyboard');
  const staticAudit=await audit(browser,url);
  return {mouse,keyboard,staticAudit,barrier:mouse.pass&&!keyboard.pass,failedStep:keyboard.steps.find(s=>!s.pass)||null};
}
export async function investigate(base,id){
  const scenario=getScenario(id);
  if(!scenario)throw new Error('Unknown scenario');
  const browser=await chromium.launch({headless:true});
  try{
    const before=await compare(browser,base+'/fixture/'+id);
    const after=await compare(browser,base+'/fixture/'+id+'?repaired=1');
    return {schemaVersion:1,scenario:id,generatedAt:new Date().toISOString(),before,after,repair:{strategy:'Controlled fixture repair',description:scenario.repair,verified:before.barrier&&after.mouse.pass&&after.keyboard.pass,regression:before.mouse.pass&&!after.mouse.pass},limitations:['Controlled local fixtures only','This task checks keyboard completion, not full WCAG compliance','Repair is a known fixture replacement, not an AI-generated patch']};
  }finally{await browser.close();}
}
