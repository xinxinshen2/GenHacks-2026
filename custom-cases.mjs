import {createServer} from 'node:http';
import {once} from 'node:events';
import {investigateJourney} from './journey.mjs';
// These are authored synthetic applications, not third-party blind holdouts.
export const cases=[
 {id:'custom-button',control:'<span role="button" data-testid="target">Save preferences</span>',script:'target.onclick=()=>status.textContent="Saved"',key:'Enter',barrier:true,probe:'verified'},
 {id:'checkbox',control:'<div role="checkbox" aria-checked="false" data-testid="target">Enable alerts</div>',script:'target.onclick=()=>{target.setAttribute("aria-checked","true");status.textContent="Saved"}',key:'Space',barrier:true,probe:'verified'},
 {id:'native-control',control:'<button data-testid="target">Save preferences</button>',script:'target.onclick=()=>status.textContent="Saved"',key:'Enter',barrier:false,probe:'not-needed'},
 {id:'native-key-block',control:'<button data-testid="target">Save preferences</button>',script:'target.onclick=()=>status.textContent="Saved";target.onkeydown=e=>e.preventDefault()',key:'Enter',barrier:true,probe:'unsupported'},
 {id:'trusted-click-only',control:'<span role="button" data-testid="target">Save preferences</span>',script:'target.onclick=e=>{if(e.isTrusted)status.textContent="Saved"}',key:'Enter',barrier:true,probe:'rejected'},
 {id:'shared-failure',control:'<button data-testid="target">Save preferences</button>',script:'target.onclick=()=>status.textContent="Failed"',key:'Enter',barrier:false,probe:'not-needed'}
];
export async function runCase(c){
 const server=createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Preferences</title></head><body><main><h1>Preferences</h1><button>Help</button>'+c.control+'<p id="status" role="status">Pending</p></main><script>const target=document.querySelector("[data-testid=target]"),status=document.querySelector("#status");'+c.script+'</script></body></html>');
 }).listen(0,'127.0.0.1');
 await once(server,'listening');
 try{
  const report=await investigateJourney({title:c.id,url:'http://127.0.0.1:'+server.address().port,tabLimit:12,probeRepair:true,steps:[{label:'Save settings',selector:'[data-testid=target]',kind:'activate',key:c.key,expect:{type:'text',selector:'#status',equals:'Saved'}}]});
  return {id:c.id,expectedBarrier:c.barrier,expectedProbe:c.probe,observedBarrier:report.before.barrier,outcome:report.before.outcome,observedProbe:report.repairProbe.status,verified:report.repairProbe.verified,regression:report.repairProbe.regression,report};
 }finally{await new Promise(r=>server.close(r))}
}
