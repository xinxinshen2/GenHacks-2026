// Bounded in-memory repair experiments. Never edit application files.
export function chooseRepair(comparison){
 if(!comparison.barrier)return null;
 const step=comparison.failedStep, target=step?.control;
 if(!target||step.kind!=='activate'||target.disabled)return null;
 // Do not synthesize clicks for native elements. A negative tab index is a separate, focus-only candidate.
 if(['A','BUTTON','INPUT','SELECT','TEXTAREA'].includes(target.tag)&&target.tabIndex<0&&String(step.reason).includes('Target not reached within'))return {operation:'restore-sequential-focus',selector:step.target,path:step.startPath,stepIndex:step.index,role:target.role,original:target,description:'Restore a negative native control tab index to zero without replacing its native activation. Runtime experiment only.'};
 if(!['DIV','SPAN'].includes(target.tag)||!['button','checkbox'].includes(target.role))return null;
 return {operation:'restore-keyboard-activation',selector:step.target,path:step.startPath,stepIndex:step.index,role:target.role,original:target,description:'Restore sequential focus and native-like keyboard activation to the observed custom '+target.role+'. Runtime experiment only.'};
}
export async function applyRepair(locator,candidate){
 return locator.evaluate((e,c)=>{
  if(c.operation==='restore-sequential-focus'){
   if(e.tagName!==c.original.tag||e.tabIndex>=0||e.disabled||e.getAttribute('aria-disabled')==='true'||(e.tagName==='A'&&!e.hasAttribute('href')))throw Error('Native focus repair target no longer matches observed control');
   e.tabIndex=0;return;
  }
  if(e.getAttribute('role')!==c.role||!['DIV','SPAN'].includes(e.tagName)||e.getAttribute('aria-disabled')==='true')throw Error('Repair target no longer matches observed control');
  if(e.hasAttribute('data-equalflow-probe'))return;
  e.setAttribute('data-equalflow-probe','1');
  if(e.tabIndex<0)e.tabIndex=0;
  // The application still owns its click behavior and state updates.
  e.addEventListener('keydown',event=>{
   if(event.defaultPrevented)return;
   if(c.role==='button'&&event.key==='Enter'&&!event.repeat){event.preventDefault();e.click();}
   else if(event.key===' ')event.preventDefault();
  });
  e.addEventListener('keyup',event=>{
   if(!event.defaultPrevented&&event.key===' '){event.preventDefault();e.click();}
  });
 },candidate);
}
