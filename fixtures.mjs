import {holdoutScenarios,holdoutFixture,holdoutTask} from './holdouts.mjs';
export const scenarios = [
  {id:'unfocusable',name:'Unreachable course selector',description:'A custom course selector is not in the tab order.',fault:true,repair:'Use a native button so it participates in the tab order.'},
  {id:'activation',name:'Mouse-only activation',description:'A focusable custom selector responds to click but not keyboard activation.',fault:true,repair:'Use a native button with built-in Enter and Space activation.'},
  {id:'trap',name:'Keyboard focus trap',description:'The name field cancels forward Tab navigation.',fault:true,repair:'Remove the Tab interception so focus can advance naturally.'},
  {id:'submit',name:'Mouse-only submission',description:'The final submit control is excluded from keyboard navigation.',fault:true,repair:'Replace the custom submit control with a native button.'},
  {id:'shared-failure',name:'Shared application failure',description:'Both users encounter the same application logic failure.',fault:false,mouseExpected:false,repair:'Investigate shared application failure separately.'},
  {id:'clean',name:'Accessible control',description:'A working control case with native controls.',fault:false,repair:'No repair required.'}
];
export const getScenario = id => scenarios.find(s=>s.id===id);
export function fixture(id, repaired=false){
  if(!getScenario(id)) throw new Error('Unknown scenario');
  if(getScenario(id).holdout)return holdoutFixture(getScenario(id),repaired);
  if(getScenario(id).domain)return domainFixture(getScenario(id),repaired);
  const defect = repaired ? 'clean' : id;
  const course = defect==='unfocusable' ? '<div id="course" role="button" class="action">Select Software Engineering</div>' : defect==='activation' ? '<div id="course" role="button" tabindex="0" class="action">Select Software Engineering</div>' : '<button id="course" type="button">Select Software Engineering</button>';
  const submit = defect==='submit' ? '<div role="button" id="submit" class="action">Submit application</div>' : '<button id="submit" type="button">Submit application</button>';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Scholarship application</title><style>body{font:18px system-ui;background:#edf4f5;color:#182e36;margin:0;padding:48px}main{max-width:520px;margin:auto;background:white;padding:30px;border-radius:16px}label,input,button,.action{display:block;margin:12px 0}input,button,.action{font:inherit;padding:12px;border:1px solid #42606a;border-radius:6px}button,.action{background:#12634f;color:white;cursor:pointer}*:focus-visible{outline:3px solid #9a4d00;outline-offset:4px}#result{min-height:28px}</style></head><body><main><h1>Scholarship application</h1><p>Complete the form to apply.</p><label for="name">Full name</label><input id="name" autocomplete="name">'+course+'<p id="selection" role="status">No programme selected</p>'+submit+'<p id="result" role="status"></p></main><script>const nameField=document.getElementById("name");let selected=false;document.getElementById("course").addEventListener("click",()=>{selected=true;document.getElementById("selection").textContent="Software Engineering selected"});document.getElementById("submit").addEventListener("click",()=>{document.getElementById("result").textContent=nameField.value.trim()&&selected&&'+(defect==='shared-failure'?'false':'true')+'?"Application submitted":"Application incomplete"});'+(defect==='trap'?'nameField.addEventListener("keydown",e=>{if(e.key==="Tab"&&!e.shiftKey)e.preventDefault()});':'')+'</script></body></html>';
}
export const task = [
  {id:'name',label:'Enter full name',kind:'text',value:'Demo Student',assert:{selector:'#name',property:'value',equals:'Demo Student'}},
  {id:'course',label:'Select programme',kind:'activate',assert:{selector:'#selection',property:'textContent',equals:'Software Engineering selected'}},
  {id:'submit',label:'Submit application',kind:'activate',assert:{selector:'#result',property:'textContent',equals:'Application submitted'}}
];

const domains=[
 {id:'clinic',title:'Clinic appointment',field:'Patient name',choice:'Morning appointment',action:'Confirm booking',done:'Appointment confirmed',value:'Alex Patient'},
 {id:'checkout',title:'Accessible checkout',field:'Recipient name',choice:'Standard delivery',action:'Place order',done:'Order placed',value:'Alex Shopper'},
 {id:'service',title:'Public service request',field:'Applicant name',choice:'Road maintenance',action:'Send request',done:'Request submitted',value:'Alex Citizen'},
 {id:'career',title:'Job application',field:'Candidate name',choice:'Software internship',action:'Send application',done:'Application received',value:'Alex Candidate'}
];
const variants=[
 {id:'unfocusable',name:'Unreachable choice',fault:true,repair:'Restore keyboard focus and activation to the custom choice control.'},
 {id:'activation',name:'Mouse-only choice',fault:true,repair:'Provide native-equivalent keyboard activation.'},
 {id:'trap',name:'Focus trap',fault:true,repair:'Remove the blocking Tab handler.'},
 {id:'submit',name:'Unreachable submit',fault:true,repair:'Restore keyboard access to the submit control.'},
 {id:'clean',name:'Accessible control',fault:false,repair:'No repair required.'}
];
for(const d of domains)for(const v of variants)scenarios.push({id:d.id+'-'+v.id,name:d.title+' · '+v.name,description:'Complete '+d.title.toLowerCase()+' with the same task contract in both interaction modes.',fault:v.fault,repair:v.repair,domain:d.id,variant:v.id});
scenarios.push(...holdoutScenarios);
export function getTask(id){
 const s=getScenario(id);if(s?.holdout)return holdoutTask(s);
 const d=domains.find(x=>id.startsWith(x.id+'-'));
 if(!d)return task;
 return [
  {id:'identity',label:'Enter '+d.field.toLowerCase(),kind:'text',value:d.value,assert:{selector:'#identity',property:'value',equals:d.value}},
  {id:'option',label:'Choose '+d.choice,kind:'activate',assert:{selector:'#selection',property:'textContent',equals:d.choice+' selected'}},
  {id:'review',label:'Review details',kind:'activate',assert:{selector:'#review-status',property:'textContent',equals:'Details reviewed'}},
  {id:'confirm',label:d.action,kind:'activate',assert:{selector:'#result',property:'textContent',equals:d.done}}
 ];
}
function domainFixture(s,repaired){
 const d=domains.find(x=>x.id===s.domain),v=repaired?'clean':s.variant;
 const choice=v==='unfocusable'||v==='activation'?'<div id="option" role="button" '+(v==='activation'?'tabindex="0"':'')+' class="action">'+d.choice+'</div>':'<button id="option" type="button">'+d.choice+'</button>';
 const confirm=v==='submit'?'<div id="confirm" role="button" class="action">'+d.action+'</div>':'<button id="confirm" type="button">'+d.action+'</button>';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+d.title+'</title><style>body{font:17px system-ui;background:#eef3f6;padding:32px;color:#19323f}main{max-width:500px;margin:auto;background:white;border-radius:14px;padding:24px}label,input,button,.action{display:block;margin:10px 0}input,button,.action{font:inherit;padding:10px;border-radius:6px;border:1px solid #536b77}button,.action{background:#164f70;color:white;cursor:pointer}*:focus-visible{outline:3px solid #a55000;outline-offset:4px}</style></head><body><main><h1>'+d.title+'</h1><label for="identity">'+d.field+'</label><input id="identity">'+choice+'<button id="alternate" type="button">Choose another option</button><p id="selection" role="status">No option selected</p><button id="review" type="button">Review details</button><p id="review-status" role="status">Not reviewed</p>'+confirm+'<p id="result" role="status"></p></main><script>const q=id=>document.getElementById(id);let selected=false,reviewed=false;q("option").addEventListener("click",()=>{selected=true;q("selection").textContent='+JSON.stringify(d.choice+' selected')+'});q("alternate").addEventListener("click",()=>{selected=false;q("selection").textContent="Alternative selected"});q("review").addEventListener("click",()=>{reviewed=Boolean(q("identity").value.trim()&&selected);q("review-status").textContent=reviewed?"Details reviewed":"Missing details"});q("confirm").addEventListener("click",()=>{q("result").textContent=reviewed?'+JSON.stringify(d.done)+':"Incomplete"});'+(v==='trap'?'q("identity").addEventListener("keydown",e=>{if(e.key==="Tab"&&!e.shiftKey)e.preventDefault()});':'')+'</script></body></html>';
}
