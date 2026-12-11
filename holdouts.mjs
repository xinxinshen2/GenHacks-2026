// Independent workflow structures, deliberately separated from form-template development fixtures.
const workflows=[
 {key:'dialog',title:'Consent dialog',description:'Open a consent dialog, acknowledge the notice and confirm the choice.'},
 {key:'preferences',title:'Notification preferences',description:'Toggle a custom checkbox and save the settings.'},
 {key:'wizard',title:'Two-step onboarding',description:'Advance to the second step and finish the onboarding wizard.'}
];
export const holdoutScenarios=workflows.flatMap(w=>[true,false].map(fault=>({id:'holdout-'+w.key+'-'+(fault?'fault':'clean'),name:w.title+' · '+(fault?'Barrier':'Control'),description:w.description,fault,holdout:true,workflow:w.key,repair:'Reference correction of the independently seeded workflow defect.'})));
const assertion=(id,label,selector,equals)=>({id,label,kind:'activate',assert:{selector,property:'textContent',equals}});
export function holdoutTask(s){
 if(s.workflow==='dialog')return [assertion('open-dialog','Open consent dialog','#status','Dialog opened'),assertion('accept-consent','Acknowledge notice','#status','Notice acknowledged'),assertion('save-consent','Confirm choice','#status','Consent saved')];
 if(s.workflow==='preferences')return [assertion('toggle-notification','Enable notifications','#status','Notifications enabled'),assertion('save-preferences','Save settings','#status','Preferences saved')];
 return [assertion('next-step','Continue to step two','#status','Step two'),assertion('finish-wizard','Finish onboarding','#status','Onboarding complete')];
}
export function holdoutFixture(s,repaired=false){
 const bad=s.fault&&!repaired;
 const shell=(title,body,script)=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>'+title+'</title><style>body{font:18px system-ui;background:#f5f3ee;color:#24313b;padding:35px}main{max-width:580px;margin:auto;background:white;border:1px solid #c5cdd2;padding:28px;border-radius:14px}button,[role=checkbox]{display:block;padding:12px;margin:12px 0;font:inherit;border:2px solid #42606a;border-radius:6px;background:#f8fbfc;color:#24313b;cursor:pointer}*:focus-visible{outline:4px solid #b45100;outline-offset:3px}[hidden]{display:none!important}</style></head><body><main><h1>'+title+'</h1>'+body+'<p id="status" role="status">Ready</p></main><script>'+script+'</script></body></html>';
 if(s.workflow==='dialog'){
  return shell('Consent dialog','<button id="open-dialog">Open consent dialog</button><section id="dialog-panel" role="dialog" aria-label="Consent preferences" hidden><p>Read the notice before continuing.</p><button id="accept-consent">Acknowledge notice</button><button id="save-consent">Confirm choice</button></section>', 'const q=id=>document.getElementById(id);let accepted=false;q("open-dialog").onclick=()=>{q("dialog-panel").hidden=false;q("status").textContent="Dialog opened";'+(bad?'q("open-dialog").focus();':'q("accept-consent").focus();')+'};q("accept-consent").onclick=()=>{accepted=true;q("status").textContent="Notice acknowledged"};q("save-consent").onclick=()=>{q("status").textContent=accepted?"Consent saved":"Notice required"};'+(bad?'q("open-dialog").addEventListener("keydown",e=>{if(e.key==="Tab"&&!q("dialog-panel").hidden)e.preventDefault()});':''));
 }
 if(s.workflow==='preferences'){
  const control=bad?'<div id="toggle-notification" role="checkbox" aria-checked="false" tabindex="0">Enable notifications</div>':'<button id="toggle-notification" type="button" aria-pressed="false">Enable notifications</button>';
  return shell('Notification preferences',control+'<button id="save-preferences">Save settings</button>','const q=id=>document.getElementById(id);let enabled=false;q("toggle-notification").onclick=()=>{enabled=!enabled;q("toggle-notification").setAttribute("'+(bad?'aria-checked':'aria-pressed')+'",String(enabled));q("status").textContent=enabled?"Notifications enabled":"Notifications disabled"};q("save-preferences").onclick=()=>{q("status").textContent=enabled?"Preferences saved":"Enable notifications first"};');
 }
 return shell('Two-step onboarding','<button id="next-step">Continue</button><section id="second" hidden><h2>Final confirmation</h2><button id="finish-wizard">Finish onboarding</button></section>','const q=id=>document.getElementById(id);q("next-step").onclick=()=>{q("second").hidden=false;q("status").textContent="Step two"};q("finish-wizard").onclick=()=>{q("status").textContent="Onboarding complete"};'+(bad?'q("finish-wizard").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" ")e.preventDefault()});':''));
}
