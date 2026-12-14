// Bounded in-memory repair experiments. Never edit application files.
export function chooseRepair(comparison){
 if(!comparison.barrier)return null;
 const step=comparison.failedStep, target=step?.control;
 if(!target||step.kind!=='activate'||!['DIV','SPAN'].includes(target.tag)||!['button','checkbox'].includes(target.role)||target.disabled)return null;
 return {operation:'restore-keyboard-activation',selector:step.target,path:step.startPath,stepIndex:step.index,role:target.role,original:target,description:'Restore sequential focus and native-like keyboard activation to the observed custom '+target.role+'. Runtime experiment only.'};
}
export async function applyRepair(locator,candidate){
 return locator.evaluate((e,c)=>{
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
