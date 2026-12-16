import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {proposeExternalSourceRepair} from '../external-source-repair.mjs';
import {auditSource} from '../external-source-audit.mjs';
const source='const label = document.createElement("span");\nlabel.classList.add("edit-control");\nlabel.textContent="Save";\nlabel.addEventListener("click", (event) => { document.querySelector("#state").textContent="Saved"; });\ndocument.querySelector("main").append(label);\n';
const before={barrier:true,outcome:'keyboard-barrier',mouse:{pass:true},failedStep:{kind:'activate',target:'span.edit-control',reason:'Target not reached within 40 forward Tab presses',control:{tag:'SPAN',tabIndex:-1,disabled:false}}};
test('source candidate requires a uniquely matched literal creation site and real barrier evidence',()=>{
 const r=proposeExternalSourceRepair(source,before);
 assert.equal(r.status,'candidate');assert.equal(r.variable,'label');assert.match(r.patched,/label\.tabIndex = 0/);assert.match(r.patched,/label\.click\(\)/);
 assert.equal(proposeExternalSourceRepair(source,{...before,barrier:false}).status,'unsupported');
 assert.equal(proposeExternalSourceRepair(source,{...before,failedStep:{...before.failedStep,target:'#unknown'}}).status,'unsupported');
 assert.equal(proposeExternalSourceRepair(source.replace('label.classList.add','label.tabIndex=0;\nlabel.classList.add'),before).status,'unsupported');
 assert.equal(proposeExternalSourceRepair(source+'\n{\n'+source+'\n}',before).status,'unsupported');
 assert.equal(proposeExternalSourceRepair(source.replace('label.classList.add("edit-control");','label.classList.add("other");'),before).status,'unsupported');
 assert.equal(proposeExternalSourceRepair(source.replace('label.classList.add','label.addEventListener("keydown",()=>{});\nlabel.classList.add'),before).status,'unsupported');
});
test('actual browser accepts a source diff only after replay and rejects trusted-only activation',{timeout:120000},async()=>{
 const temp=await mkdtemp(join(tmpdir(),'equalflow-source-'));
 try{
  const root=join(temp,'site');await mkdir(root);
  const html='<!doctype html><html lang="en"><head><title>Save</title></head><body><main><h1>Preferences</h1><p id="state">Pending</p><button id="control" onclick="document.querySelector(\'#control-state\').textContent=\'Done\'">Control</button><p id="control-state">Ready</p></main><script src="/app.js"></script></body></html>';
  await writeFile(join(root,'index.html'),html);await writeFile(join(root,'app.js'),source);
  const journey={title:'Save task',steps:[{label:'Save',selector:'span.edit-control',kind:'activate',expect:{type:'text',selector:'#state',before:'Pending',equals:'Saved'}}]};
  const controls=[{title:'Unrelated control',steps:[{label:'Control',selector:'#control',kind:'activate',expect:{type:'text',selector:'#control-state',before:'Ready',equals:'Done'}}]}];
  const out=join(temp,'verified');
  const accepted=await auditSource({root,sourceFile:'app.js',journey,controls},out);
  assert.equal(accepted.status,'verified');assert.equal(accepted.repairVerified,true);assert.equal(accepted.originalUnchanged,true);assert.equal(accepted.mouseRegression,false);assert.ok(accepted.controlResults[0].passed);
  execFileSync('git',['apply','--check',join(out,'verified.patch')],{cwd:root});
  assert.equal(await readFile(join(root,'app.js'),'utf8'),source);
  const trusted=source.replace('=> { document.querySelector','=> { if (!event.isTrusted) return; document.querySelector');
  await writeFile(join(root,'app.js'),trusted);
  const negative=join(temp,'negative');
  const rejected=await auditSource({root,sourceFile:'app.js',journey,controls},negative);
  assert.equal(rejected.status,'rejected');assert.equal(rejected.repairVerified,false);assert.equal(rejected.acceptedPatch,null);assert.equal(rejected.mouseRegression,false);
  assert.ok(!(await readdir(negative)).includes('verified.patch'));
  assert.equal(await readFile(join(root,'app.js'),'utf8'),trusted);
 }finally{await rm(temp,{recursive:true,force:true});}
});
