import express from 'express';
import {once} from 'node:events';
import {readFile,writeFile,mkdir,readdir,realpath,stat} from 'node:fs/promises';
import {resolve,relative,isAbsolute,join,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {validateJourney,investigateJourney} from './journey.mjs';
import {proposeExternalSourceRepair} from './external-source-repair.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const fail=m=>{throw Error(m)};
export function unifiedDiff(path,original,patched){
 if(!/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*\.js$/.test(path)||path.split('/').some(x=>x==='.'||x==='..'))fail('Unsupported source path');
 // Emit one contextual insertion/replacement hunk; preserve original line endings.
 const a=original.split('\n'),b=patched.split('\n');
 const aFinal=a.at(-1)==='',bFinal=b.at(-1)==='';
 if(aFinal)a.pop();if(bFinal)b.pop();
 const equal=(i,j)=>a[i]===b[j]&&(i!==a.length-1||aFinal)===(j!==b.length-1||bFinal);
 let prefix=0,suffix=0;
 while(prefix<a.length&&prefix<b.length&&equal(prefix,prefix))prefix++;
 while(suffix<a.length-prefix&&suffix<b.length-prefix&&equal(a.length-1-suffix,b.length-1-suffix))suffix++;
 const start=Math.max(0,prefix-3),endA=a.length-suffix,endB=b.length-suffix,tail=Math.min(3,suffix);
 const chunk=(lines,final,from,to,mark)=>lines.slice(from,to).flatMap((x,i)=>[mark+x,...(!final&&from+i===lines.length-1?['\\ No newline at end of file']:[])]);
 const body=[...chunk(a,aFinal,start,prefix,' '),...chunk(a,aFinal,prefix,endA,'-'),...chunk(b,bFinal,prefix,endB,'+'),...chunk(a,aFinal,endA,endA+tail,' ')];
 return ['diff --git a/'+path+' b/'+path,'--- a/'+path,'+++ b/'+path,'@@ -'+(start+1)+','+(endA+tail-start)+' +'+(start+1)+','+(endB+tail-start)+' @@',...body,''].join('\n');
}
async function serve(root,path,patched=null){
 const app=express();app.disable('x-powered-by');
 if(patched!==null)app.get('/'+path,(_req,res)=>res.type('application/javascript').send(patched));
 app.use(express.static(root,{dotfiles:'deny',index:'index.html'}));
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');
 return {url:'http://127.0.0.1:'+server.address().port+'/',close:()=>new Promise(r=>server.close(r))};
}
const keys=r=>new Set(r.staticAudit.violations.flatMap(v=>v.targets.map(t=>v.id+':'+JSON.stringify(t))));
const newRules=(before,after)=>{const old=keys(before);return [...keys(after)].filter(k=>!old.has(k));};
export async function auditSource({root,sourceFile,journey,controls=[]},output){
 const dir=await realpath(root);
 if(typeof sourceFile!=='string'||!/^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*\.js$/.test(sourceFile)||sourceFile.split('/').some(x=>x==='.'||x==='..'))fail('Use a relative JavaScript source file path');
 const sourcePath=await realpath(resolve(dir,sourceFile)),rel=relative(dir,sourcePath);
 if(rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel)||!(await stat(sourcePath)).isFile())fail('Source file outside authorized root');
 if(!Array.isArray(controls)||controls.length>10)fail('Provide at most ten control tasks');
 const original=await readFile(sourcePath,'utf8');
 if(original.length>2_000_000)fail('Source too large');
 const out=resolve(output),outRel=relative(dir,out);
 if(outRel===''||(!outRel.startsWith('..'+sep)&&outRel!=='..'&&!isAbsolute(outRel)))fail('Output must be outside the original application tree');
 await mkdir(out,{recursive:true});
 if((await readdir(out)).length)fail('Output directory must be empty');
 const baseline=await serve(dir,sourceFile);
 let comparison=null;
 try{
  // Only declared task contracts; no model is permitted to modify target or oracle.
  const validate=task=>validateJourney({...task,url:baseline.url,afterUrl:undefined,planning:'declared',probeRepair:false});
  const task=validate(journey),checks=controls.map(validate);
  if(task.steps.some(s=>!Object.hasOwn(s.expect,'before'))||checks.some(t=>t.steps.some(s=>!Object.hasOwn(s.expect,'before'))))fail('All repair and control steps require distinct explicit preconditions');
  const initial=await investigateJourney(task);
  const candidate=proposeExternalSourceRepair(original,initial.before);
  const summary={schemaVersion:1,sourceFile,originalSha256:sha(original),candidateSha256:null,status:candidate.status,operation:candidate.operation??null,reason:candidate.reason,gesture:candidate.gesture??null,target:initial.before.failedStep?.target??null,originalOutcome:initial.before.outcome,comparisonOutcome:null,repairVerified:false,mouseRegression:null,controlResults:[],newInitialAxeFindings:[],acceptedPatch:null,limitations:['Constrained literal JavaScript DOM creation and existing click/double-click handler mapping only. Not an arbitrary framework or production repair agent.','The application source is not overwritten. A separate loopback server serves only the candidate script in place of its original.','All selected task transitions and controls are browser-replayed, not full WCAG certification. The initial-page axe check is not a complete regression audit.','The existing handler must accept programmatic activation; rejected candidates are retained as evidence, never exported as verified patches.','No human productivity or deployment-impact study is claimed.']};
  const evidence={initial,candidate:{...candidate,patched:undefined},replay:null,controls:[]};
  if(candidate.status==='candidate'){
   summary.candidateSha256=sha(candidate.patched);
   const diff=unifiedDiff(sourceFile,original,candidate.patched);
   comparison=await serve(dir,sourceFile,candidate.patched);
   const replay=await investigateJourney({...task,afterUrl:comparison.url});
   evidence.replay=replay;summary.comparisonOutcome=replay.after?.outcome??null;
   summary.mouseRegression=replay.before.mouse.pass&&!replay.after?.mouse.pass;
   summary.newInitialAxeFindings=replay.after?newRules(replay.before,replay.after):[];
   for(const control of checks){
    const r=await investigateJourney({...control,afterUrl:comparison.url});
    const row={title:control.title,original:r.before.outcome,comparison:r.after?.outcome??null,passed:r.before.outcome==='both-pass'&&r.after?.outcome==='both-pass',newInitialAxeFindings:r.after?newRules(r.before,r.after):[]};
    summary.controlResults.push(row);evidence.controls.push(r);
   }
   summary.repairVerified=initial.before.barrier&&replay.before.barrier&&replay.repair.verified===true&&summary.mouseRegression===false&&summary.newInitialAxeFindings.length===0&&summary.controlResults.every(r=>r.passed&&r.newInitialAxeFindings.length===0);
   summary.status=summary.repairVerified?'verified':'rejected';
   summary.reason=summary.repairVerified?'Original barrier reproduced; candidate passed both paths, declared control replays and initial-page axe-delta gate':'Candidate failed an independent task, control, or initial-page axe-delta gate';
   if(summary.repairVerified){summary.acceptedPatch='verified.patch';await writeFile(join(out,'verified.patch'),diff,{flag:'wx'});}
   else await writeFile(join(out,'rejected-candidate.diff.txt'),diff,{flag:'wx'});
  }
  summary.originalUnchanged=sha(await readFile(sourcePath))===summary.originalSha256;
  if(!summary.originalUnchanged)fail('Original source changed during audit');
  await writeFile(join(out,'summary.json'),JSON.stringify(summary,null,2),{flag:'wx'});
  await writeFile(join(out,'evidence.json'),JSON.stringify(evidence,null,2),{flag:'wx'});
  return summary;
 }finally{if(comparison)await comparison.close();await baseline.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [input,out]=process.argv.slice(2);
  if(!input||!out)fail('Usage: npm run repair:source -- source-audit.json empty-output-directory');
  const r=await auditSource(JSON.parse(await readFile(input,'utf8')),out);
  console.log(JSON.stringify(r,null,2));process.exitCode=r.status==='verified'?0:1;
 }catch(e){console.error(e.message);process.exitCode=2;}
}
