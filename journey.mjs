import {chromium} from 'playwright';
import axe from 'axe-core';
import {performance} from 'node:perf_hooks';
import {chooseTarget} from './adaptive-planner.mjs';
import {chooseRepair,applyRepair} from './journey-repair.mjs';

const fail=m=>{throw new Error(m)};
function localUrl(value){
  let u;try{u=new URL(value)}catch{fail('A valid local HTTP(S) URL is required')}
  if(!['http:','https:'].includes(u.protocol)||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.username||u.password)fail('Only explicitly authorized loopback development servers are supported');
  return u.href;
}
const str=(v,name,max=500)=>typeof v==='string'&&v.length>0&&v.length<=max?v:fail('Invalid '+name);
export function validateJourney(raw){
 if(!raw||typeof raw!=='object')fail('Journey object required');
 const url=localUrl(raw.url), afterUrl=raw.afterUrl?localUrl(raw.afterUrl):null;
 if(!Array.isArray(raw.steps)||!raw.steps.length||raw.steps.length>30)fail('Provide 1–30 steps');
 const tabLimit=raw.tabLimit??40;
 if(!Number.isInteger(tabLimit)||tabLimit<1||tabLimit>100)fail('tabLimit must be 1–100');
 const steps=raw.steps.map((s,i)=>{
  if(!s||!['activate','text'].includes(s.kind))fail('Unsupported action at step '+(i+1));
  const assertion=s.expect;
  if(!assertion||!['text','value','path','visible','checked'].includes(assertion.type))fail('Independent expectation required at step '+(i+1));
  const expect={type:assertion.type};
  if(expect.type!=='path')expect.selector=str(assertion.selector,'expect.selector');
  if(['visible','checked'].includes(expect.type)){
   if(typeof assertion.equals!=='boolean')fail('Visibility/checked expectation must be boolean');
  }else if(typeof assertion.equals!=='string'||assertion.equals.length>2000)fail('Expected value must be text');
  expect.equals=assertion.equals;
  if(Object.hasOwn(assertion,'before')){
   const value=assertion.before;
   if(['visible','checked'].includes(expect.type)?typeof value!=='boolean':typeof value!=='string'||value.length>2000)fail('Invalid assertion before value');
   if(value===expect.equals)fail('Assertion before and equals must differ');
   expect.before=value;
  }
  const step={label:str(s.label,'label',160),selector:str(s.selector,'selector'),kind:s.kind,expect};
  if(s.kind==='text'){if(typeof s.value!=='string'||s.value.length>500)fail('Text value required');step.value=s.value;if(s.commitKey!==undefined){if(s.commitKey!=='Enter')fail('Text commit key must be Enter');step.commitKey=s.commitKey;}}
  if(s.kind==='activate'){if(s.key!==undefined)step.key=s.key;if(step.key!==undefined&&!['Enter','Space'].includes(step.key))fail('Activation key must be Enter or Space');if(s.mouseAction!==undefined){if(!['click','double-click'].includes(s.mouseAction))fail('Mouse activation must be click or double-click');step.mouseAction=s.mouseAction;}}
  return step;
 });
 if(raw.planning!==undefined&&!['declared','adaptive'].includes(raw.planning))fail('planning must be declared or adaptive');
 if(raw.probeRepair!==undefined&&typeof raw.probeRepair!=='boolean')fail('probeRepair must be boolean');
 return {probeRepair:raw.probeRepair===true,title:str(raw.title??'Custom journey','title',160),url,afterUrl,tabLimit,steps,planning:raw.planning??'declared'};
}
async function contextFor(browser,url){
 const context=await browser.newContext({viewport:{width:1100,height:800},serviceWorkers:'block',acceptDownloads:false});
 const origin=new URL(url).origin;
 await context.route('**/*',route=>{
  const u=new URL(route.request().url());
  return u.origin===origin||['data:','blob:','about:'].includes(u.protocol)?route.continue():route.abort();
 });
 if(typeof context.routeWebSocket==='function')await context.routeWebSocket('**/*',ws=>{
  const u=new URL(ws.url());
  const expected=new URL(origin);expected.protocol=expected.protocol==='https:'?'wss:':'ws:';
  if(u.origin===expected.origin)ws.connectToServer();else ws.close();
 });
 return context;
}
async function focusInfo(page){
 return page.evaluate(()=>{let e=document.activeElement;while(e?.shadowRoot?.activeElement)e=e.shadowRoot.activeElement;return {tag:e?.tagName||'',id:e?.id||'',label:(e?.getAttribute('aria-label')||e?.textContent||'').trim().slice(0,100)}});
}
async function keyboardReach(page,locator,limit,trace){
 for(let i=0;i<=limit;i++){
  if(await locator.evaluate(target=>{let active=document.activeElement;while(active){if(active===target)return true;active=active.shadowRoot?.activeElement;}return false;},undefined,{timeout:1000}))return;
  if(i===limit)break;
  await page.keyboard.press('Tab');
  trace.push({action:'Tab',focus:await focusInfo(page)});
 }
 const error=Error('Target not reached within '+limit+' forward Tab presses');
 // A negative index is evidence of exclusion, not proof of every possible keyboard route.
 error.tabBudgetExhausted=await locator.evaluate(e=>e.tabIndex>=0||e.localName.includes('-')||!!e.shadowRoot,undefined,{timeout:1000});
 throw error;
}
async function observed(page,e){
 if(e.type==='path')return new URL(page.url()).pathname+new URL(page.url()).search;
 const l=page.locator(e.selector);
 const count=await l.count();
 if(e.type==='visible')return count===0?false:count===1?l.isVisible():null;
 if(count!==1)return null;
 if(e.type==='value')return l.inputValue({timeout:500});
 if(e.type==='checked')return l.isChecked({timeout:500});
 return (await l.textContent({timeout:500}))?.trim()??null;
}
async function verify(page,e){
 const deadline=Date.now()+2500;let value=null;
 do{
  try{value=await observed(page,e)}catch{value=null}
  if(value===e.equals)return {pass:true,observed:value};
  await new Promise(r=>setTimeout(r,75));
 }while(Date.now()<deadline);
 return {pass:false,observed:value};
}
async function matchReference(page,referenceSelector,selectedSelector){
 try{
  const ref=page.locator(referenceSelector),selected=page.locator(selectedSelector);
  if(await ref.count()!==1||await selected.count()!==1)return null;
  const handle=await ref.elementHandle();
  try{return await selected.evaluate((e,reference)=>e===reference,handle);}
  finally{await handle.dispose();}
 }catch{return null;}
}
async function run(browser,url,journey,mode,planner=null,candidate=null){
 const context=await contextFor(browser,url);const page=await context.newPage();
 const start=performance.now(),steps=[],trace=[],selections=[],resolvedSteps=[];
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:12000});
  for(const [index,original] of journey.steps.entries()){
   let step=original,selection=null;
   if(planner){
    let choice;
    try{choice=await chooseTarget(page,original,planner)}catch(e){choice={selector:original.selector,source:'contract-fallback',note:e.message};}
    // Measure reference identity independently after selection; never include it in the model prompt.
    const matchesReference=await matchReference(page,original.selector,choice.selector);
    selection={label:original.label,...choice,matchesReference};
    selections.push(selection);
    step={...original,selector:choice.selector,referenceSelector:original.referenceSelector??original.selector};
   }
   resolvedSteps.push(step);
   const t=performance.now();let result={pass:false,observed:null},reason=null,control=null,precondition=null,targetIdentity=null,tabBudgetExhausted=false;
   const startPath=new URL(page.url()).pathname+new URL(page.url()).search;
   try{
    if(selection&&selection.matchesReference!==true){targetIdentity={valid:false,phase:'selection'};throw Error('Selected target identity invalid or unknown; action blocked before execution');}
    if(Object.hasOwn(step.expect,'before')){
     precondition=await verify(page,{...step.expect,equals:step.expect.before});
     if(!precondition.pass)throw Error('Required initial state not reached; action not attempted');
    }
    const l=page.locator(step.selector);
    if(step.referenceSelector){
     targetIdentity={valid:(await matchReference(page,step.referenceSelector,step.selector))===true,phase:mode==='mouse'&&planner?'execution':'replay'};
     if(!targetIdentity.valid)throw Error('Reference identity changed or unknown; action blocked before execution');
    }
    await l.waitFor({state:'visible',timeout:4000});
    if(await l.count()!==1)throw Error('Target selector must match one element');
    control=await l.evaluate(e=>({tag:e.tagName,role:e.getAttribute('role'),tabIndex:e.tabIndex,disabled:e.getAttribute('aria-disabled')==='true'||!!e.disabled}));
    if(candidate&&candidate.stepIndex===index&&candidate.path===startPath&&candidate.selector===step.selector)await applyRepair(l,candidate);
    if(step.kind==='activate'&&step.key===undefined){
     const key=await l.evaluate(e=>e.matches('input[type=checkbox],input[type=radio]')||e.getAttribute('role')==='checkbox'?'Space':'Enter');
     step={...step,key};resolvedSteps[index]=step;
    }
    if(index===journey.repairStep&&!Object.hasOwn(step.expect,'before')){
     let initial;
     try{initial=await observed(page,step.expect);}catch{initial=null;}
     if(initial===null&&step.expect.type!=='visible'||initial===step.expect.equals){
      precondition={pass:false,observed:initial,source:'repair-transition-unproven'};
      throw Error('Repair transition not demonstrated: initial state unavailable or already satisfied. Declare a distinct initial state.');
     }
     precondition={pass:true,observed:initial,source:'observed-repair-transition'};
    }
    if(mode==='mouse'){
     if(step.kind==='activate'&&step.mouseAction==='double-click')await l.dblclick({timeout:3000});else await l.click({timeout:3000});
     if(step.kind==='text'){await l.fill(step.value,{timeout:3000});if(step.commitKey)await l.press(step.commitKey,{timeout:3000});}
     trace.push({action:step.mouseAction==='double-click'?'Mouse double-click':'Mouse '+step.kind,target:step.selector,focus:await focusInfo(page).catch(()=>null)});
    }else{
     await keyboardReach(page,l,journey.tabLimit,trace);
     const focusBefore=await focusInfo(page);
     if(step.kind==='text'){await page.keyboard.press('ControlOrMeta+a');await page.keyboard.press('Backspace');await page.keyboard.type(step.value);if(step.commitKey)await page.keyboard.press(step.commitKey);}
     else await page.keyboard.press(step.key);
     trace.push({action:step.kind==='text'?'Keyboard type':step.key,target:step.selector,focusBefore});
    }
    result=await verify(page,step.expect);
    if(!result.pass)reason='Independent expected state not reached';
   }catch(e){reason=e.message;tabBudgetExhausted=e.tabBudgetExhausted===true;}
   steps.push({index,kind:step.kind,key:step.key??null,tabBudgetExhausted,mouseAction:step.mouseAction??'click',startPath,control,label:step.label,target:step.selector,pass:result.pass,expected:step.expect,observed:result.observed,precondition,targetIdentity,reason,location:page.url(),durationMs:Math.round(performance.now()-t)});
   if(!result.pass)break;
  }
  return {mode,pass:steps.length===journey.steps.length&&steps.every(s=>s.pass),steps,trace,selections,resolvedSteps,durationMs:Math.round(performance.now()-start),screenshot:(await page.screenshot({type:'jpeg',quality:70})).toString('base64')};
 }finally{await context.close();}
}
async function audit(browser,url){
 const context=await contextFor(browser,url);
 try{
  const page=await context.newPage();await page.goto(url,{waitUntil:'domcontentloaded',timeout:12000});await page.evaluate(axe.source);
  const result=await page.evaluate(()=>window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));
  return {scope:'Initial page only',violationCount:result.violations.length,violations:result.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,targets:v.nodes.map(n=>n.target)}))};
 }finally{await context.close()}
}
async function compare(browser,url,journey,planner=null,candidate=null){
 const mouse=await run(browser,url,journey,'mouse',planner,candidate);
 const frozenSteps=journey.steps.map((s,i)=>mouse.resolvedSteps[i]??s);
 const mouseInvalidTarget=mouse.selections.some(s=>s.matchesReference!==true)||mouse.steps.some(s=>s.targetIdentity?.valid===false);
 const keyboard=mouseInvalidTarget?{mode:'keyboard',pass:false,skipped:true,reason:'Unvalidated model target; replay blocked',steps:[],trace:[],selections:[],resolvedSteps:[],durationMs:0,screenshot:null}:await run(browser,url,{...journey,steps:frozenSteps},'keyboard',null,candidate);
 const invalidTarget=mouseInvalidTarget||keyboard.steps.some(s=>s.targetIdentity?.valid===false);
 const hasIdentityChecks=!!planner||journey.steps.some(s=>s.referenceSelector);
 const invalidPrecondition=[mouse,keyboard].some(path=>path.steps.some(s=>s.precondition?.pass===false));
 const rawOutcome=invalidTarget?'not-compared':invalidPrecondition?'inconclusive-precondition':keyboard.steps.some(s=>s.tabBudgetExhausted)?'inconclusive-tab-limit':mouse.pass?(keyboard.pass?'both-pass':'keyboard-barrier'):(keyboard.pass?'mouse-failure':'inconclusive-both-fail');
 const outcome=invalidTarget?'inconclusive-planning-target':rawOutcome;
 const barrier=outcome==='keyboard-barrier';
 return {mouse,keyboard,frozenSteps,staticAudit:await audit(browser,url),barrier,outcome,rawOutcome,planningTargetValid:hasIdentityChecks?!invalidTarget:null,failedStep:keyboard.steps.find(s=>!s.pass)||mouse.steps.find(s=>!s.pass)||null};
}
export async function investigateJourney(raw,{model=process.env.OLLAMA_MODEL,fetcher=fetch}={}){
 const journey=validateJourney(raw),browser=await chromium.launch({headless:true});
 try{
  const planner=journey.planning==='adaptive'?{model,fetcher}:null;
  const before=await compare(browser,journey.url,journey,planner);
  const replay={...journey,steps:before.frozenSteps,repairStep:before.barrier?before.failedStep.index:null};
  const after=journey.afterUrl&&before.planningTargetValid!==false?await compare(browser,journey.afterUrl,replay):null;
  const candidate=journey.probeRepair?chooseRepair(before):null;
  let repairProbe={status:journey.probeRepair?(before.planningTargetValid===false?'invalid-plan':before.barrier?'unsupported':before.outcome==='inconclusive-tab-limit'?'inconclusive':'not-needed'):'disabled',candidate:null,comparison:null,verified:null,regression:null};
  if(candidate){
   const comparison=await compare(browser,journey.url,replay,null,candidate);
   const verified=comparison.outcome==='both-pass';
   repairProbe={status:verified?'verified':'rejected',candidate,comparison,verified,regression:before.mouse.pass&&!comparison.mouse.pass};
  }
  const modelSelections=before.mouse.selections.filter(s=>s.source==='ollama-selected').length;
  const planning={mode:journey.planning,model:planner?model??null:null,modelSelections,fallbacks:before.mouse.selections.length-modelSelections,plannedSteps:before.mouse.selections.length,totalSteps:journey.steps.length,completedWithoutFallback:!!planner&&before.mouse.pass&&modelSelections===journey.steps.length,referenceValidated:planner?before.planningTargetValid:null,strictCompletedWithoutFallback:!!planner&&before.planningTargetValid===true&&before.mouse.pass&&before.keyboard.pass&&modelSelections===journey.steps.length};
  return {schemaVersion:4,title:journey.title,url:journey.url,afterUrl:journey.afterUrl,generatedAt:new Date().toISOString(),planning,before,after,repairProbe,repair:{strategy:after?'Developer-provided comparison build':'Not attempted',verified:after?before.barrier&&after.outcome==='both-pass':null,regression:after?before.mouse.pass&&!after.mouse.pass:null},limitations:['Only authorized loopback test servers; cross-origin requests blocked','Use disposable test data; both journeys may modify application state','Keyboard exploration is bounded to forward Tab, with open-shadow focus tracking. Exhaustion for potentially focusable targets is inconclusive. Omitted keys resolve once on the original path: Space for native checkboxes, radios and role=checkbox; Enter otherwise. Closed shadow roots, frames and composite arrow-key navigation are not covered','Repair replay checks the failed step for a distinct observed initial state if no explicit precondition was provided; this cannot prove causality. Prefer expect.before and disposable reset state','Adaptive planning, when enabled, maps declared intents to observed controls; it cannot change assertions or discover arbitrary tasks. Keyboard and comparison builds replay the frozen selections. Reference identity is checked before executing each selected target and again before replay. Mismatch or unknown identity blocks the affected action, makes the result inconclusive, and prevents a verified repair claim. Evidence of earlier validated actions is retained','Runtime repair probes modify isolated browser DOM only; no source files or deployed applications are repaired. Axe audits the unmodified initial page even during a probe','Initial-page axe audit and task completion are not WCAG certification','Separate browser sessions do not reset shared server-side state']};
 }finally{await browser.close()}
}
