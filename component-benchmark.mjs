import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {investigateJourney} from './journey.mjs';
import assert from 'node:assert/strict';
const pkg=resolve('node_modules/@shoelace-style/shoelace');
const {version}=JSON.parse(await readFile(resolve(pkg,'package.json'),'utf8'));
assert.equal(version,'2.20.1');
const {outputFiles}=await build({entryPoints:[resolve(pkg,'dist/components/button/button.js')],platform:'browser',format:'esm',bundle:true,write:false});
const bundle=outputFiles[0].contents;
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Component control</title></head><body><main><h1>Save preferences</h1><sl-button id="save">Save</sl-button><p id="state">Loading</p></main><script type="module">import "/components/button.js";const target=document.querySelector("#save"),state=document.querySelector("#state");await customElements.whenDefined("sl-button");await target.updateComplete;target.addEventListener("click",()=>state.textContent="Saved");state.textContent="Pending";</script></body></html>';
const server=createServer((req,res)=>{
 if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html);}
 if(req.url==='/components/button.js'){res.setHeader('Content-Type','text/javascript');return res.end(bundle);}
 res.writeHead(404);res.end();
}).listen(0,'127.0.0.1');await once(server,'listening');
const cases=[],reports=[];
try{
 for(const selector of ['#save button','#save']){
  const step={label:'Save',kind:'activate',selector,key:'Enter',expect:{type:'text',selector:'#state',before:'Pending',equals:'Saved'}};
  const report=await investigateJourney({title:'Shoelace focus regression / '+selector,url:'http://127.0.0.1:'+server.address().port,steps:[step]});
  const r=report.before;
  cases.push({selector,outcome:r.outcome,mouse:r.mouse.pass,keyboard:r.keyboard.pass,mouseObserved:r.mouse.steps[0].observed,keyboardObserved:r.keyboard.steps[0].observed,tabs:r.keyboard.trace.filter(t=>t.action==='Tab').length,firstFocus:r.keyboard.trace[0]?.focus,reason:r.failedStep?.reason??null});
  reports.push(report);
 }
 const summary={component:'@shoelace-style/shoelace',version,bundleSha256:createHash('sha256').update(bundle).digest('hex'),journeySha256:createHash('sha256').update(await readFile('journey.mjs')).digest('hex'),scope:'Locally authored wrapper around an unmodified third-party button. Both selectors exercise one component. No Shoelace defect or production deployment is implied.',cases};
 await mkdir('results',{recursive:true});
 await writeFile('results/component-summary.json',JSON.stringify(summary,null,2));
 await writeFile('results/component-evidence.json',JSON.stringify(reports,null,2));
 console.log(JSON.stringify(summary,null,2));
 for(const c of cases){assert.equal(c.outcome,'both-pass');assert.equal(c.tabs,1);assert.equal(c.mouseObserved,'Saved');assert.equal(c.keyboardObserved,'Saved');}
}finally{await new Promise(r=>server.close(r));}
