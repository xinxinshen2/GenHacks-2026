export const scenarios = [
  {id:'unfocusable',name:'Unreachable course selector',description:'A custom course selector is not in the tab order.',fault:true,repair:'Use a native button so it participates in the tab order.'},
  {id:'activation',name:'Mouse-only activation',description:'A focusable custom selector responds to click but not keyboard activation.',fault:true,repair:'Use a native button with built-in Enter and Space activation.'},
  {id:'trap',name:'Keyboard focus trap',description:'The name field cancels forward Tab navigation.',fault:true,repair:'Remove the Tab interception so focus can advance naturally.'},
  {id:'submit',name:'Mouse-only submission',description:'The final submit control is excluded from keyboard navigation.',fault:true,repair:'Replace the custom submit control with a native button.'},
  {id:'clean',name:'Accessible control',description:'A working control case with native controls.',fault:false,repair:'No repair required.'}
];
export const getScenario = id => scenarios.find(s=>s.id===id);
export function fixture(id, repaired=false){
  if(!getScenario(id)) throw new Error('Unknown scenario');
  const defect = repaired ? 'clean' : id;
  const course = defect==='unfocusable' ? '<div id="course" role="button" class="action">Select Software Engineering</div>' : defect==='activation' ? '<div id="course" role="button" tabindex="0" class="action">Select Software Engineering</div>' : '<button id="course" type="button">Select Software Engineering</button>';
  const submit = defect==='submit' ? '<div role="button" id="submit" class="action">Submit application</div>' : '<button id="submit" type="button">Submit application</button>';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Scholarship application</title><style>body{font:18px system-ui;background:#edf4f5;color:#182e36;margin:0;padding:48px}main{max-width:520px;margin:auto;background:white;padding:30px;border-radius:16px}label,input,button,.action{display:block;margin:12px 0}input,button,.action{font:inherit;padding:12px;border:1px solid #42606a;border-radius:6px}button,.action{background:#12634f;color:white;cursor:pointer}*:focus-visible{outline:3px solid #9a4d00;outline-offset:4px}#result{min-height:28px}</style></head><body><main><h1>Scholarship application</h1><p>Complete the form to apply.</p><label for="name">Full name</label><input id="name" autocomplete="name">'+course+'<p id="selection" role="status">No programme selected</p>'+submit+'<p id="result" role="status"></p></main><script>const nameField=document.getElementById("name");let selected=false;document.getElementById("course").addEventListener("click",()=>{selected=true;document.getElementById("selection").textContent="Software Engineering selected"});document.getElementById("submit").addEventListener("click",()=>{document.getElementById("result").textContent=nameField.value.trim()&&selected?"Application submitted":"Application incomplete"});'+(defect==='trap'?'nameField.addEventListener("keydown",e=>{if(e.key==="Tab"&&!e.shiftKey)e.preventDefault()});':'')+'</script></body></html>';
}
export const task = [
  {id:'name',label:'Enter full name',kind:'text',value:'Demo Student',assert:{selector:'#name',property:'value',equals:'Demo Student'}},
  {id:'course',label:'Select programme',kind:'activate',assert:{selector:'#selection',property:'textContent',equals:'Software Engineering selected'}},
  {id:'submit',label:'Submit application',kind:'activate',assert:{selector:'#result',property:'textContent',equals:'Application submitted'}}
];
