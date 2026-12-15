import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {validateJourney,investigateJourney} from './journey.mjs';

export function validateSuite(raw){
 if(!raw||raw.schemaVersion!==1||!Array.isArray(raw.cases)||raw.cases.length<1||raw.cases.length>30)throw Error('Suite schemaVersion 1 with 1–30 cases required');
 const seen=new Set();
 return raw.cases.map(c=>{
  if(!c||typeof c.id!=='string'||!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(c.id)||seen.has(c.id))throw Error('Each case requires a unique safe lowercase ID');
  seen.add(c.id);
  const gate=c.gate??'original';
  if(!['original','comparison'].includes(gate))throw Error('Gate must be original or comparison');
  const journey=validateJourney(c.journey);
  if(gate==='comparison'&&!journey.afterUrl)throw Error('Comparison gate requires afterUrl');
  return {id:c.id,gate,journey};
 });
}
export function classifyGate(report,gate){
 const path=gate==='comparison'?report.after:report.before;
 if(!path||report.before.planningTargetValid===false||path.planningTargetValid===false)return {status:'error',outcome:path?.outcome??'comparison-not-run',reason:'No independently validated comparison'};
 if(path.outcome==='both-pass')return {status:'pass',outcome:path.outcome,reason:null};
 if(path.outcome==='keyboard-barrier')return {status:'failure',outcome:path.outcome,reason:path.failedStep?.reason??'Keyboard task failed after mouse task succeeded'};
 return {status:'error',outcome:path.outcome,reason:path.failedStep?.reason??'Task outcome is inconclusive or a non-keyboard failure'};
}
const escapeXml=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'\uFFFD').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function junit(summary){
 const rows=summary.rows.map(r=>{
  const issue=r.status==='pass'?'':r.status==='failure'?'<failure type="keyboard-barrier" message="'+escapeXml(r.reason)+'">'+escapeXml(r.outcome)+'</failure>':'<error type="'+escapeXml(r.outcome)+'" message="'+escapeXml(r.reason)+'"/>';
  return '<testcase classname="EqualFlow.'+escapeXml(r.gate)+'" name="'+escapeXml(r.id)+'" time="'+(r.durationMs/1000).toFixed(3)+'">'+issue+'<system-out>'+escapeXml(r.report??'No browser report produced')+'</system-out></testcase>';
 }).join('\n');
 return '<?xml version="1.0" encoding="UTF-8"?>\n<testsuite name="EqualFlow task accessibility" tests="'+summary.rows.length+'" failures="'+summary.failures+'" errors="'+summary.errors+'" time="'+(summary.durationMs/1000).toFixed(3)+'">\n'+rows+'\n</testsuite>\n';
}
export async function runSuite(raw,output,{investigate=investigateJourney}={}){
 const cases=validateSuite(raw),dir=resolve(output);
 await mkdir(dir,{recursive:true});
 if((await readdir(dir)).length)throw Error('Suite output directory must be empty; choose a new directory to avoid stale evidence');
 await mkdir(join(dir,'reports'));
 const rows=[],start=performance.now();
 for(const c of cases){
  const t=performance.now();
  let result,reportPath=null;
  try{
   const report=await investigate(c.journey);
   reportPath='reports/'+c.id+'.json';
   await writeFile(join(dir,reportPath),JSON.stringify(report,null,2),{flag:'wx'});
   result=classifyGate(report,c.gate);
  }catch(e){result={status:'error',outcome:'execution-error',reason:String(e?.message??e)};reportPath=null;}
  rows.push({id:c.id,gate:c.gate,title:c.journey.title,...result,report:reportPath,durationMs:Math.round(performance.now()-t)});
 }
 const failures=rows.filter(r=>r.status==='failure').length,errors=rows.filter(r=>r.status==='error').length;
 const summary={schemaVersion:1,generatedAt:new Date().toISOString(),durationMs:Math.round(performance.now()-start),passed:rows.filter(r=>r.status==='pass').length,failures,errors,exitCode:errors?2:failures?1:0,rows,limitations:'Only declared task contracts on authorized local test environments. An inconclusive result never counts as a pass. A runtime repair probe never overrides the selected original/comparison gate.'};
 await writeFile(join(dir,'summary.json'),JSON.stringify(summary,null,2),{flag:'wx'});
 await writeFile(join(dir,'junit.xml'),junit(summary),{flag:'wx'});
 return summary;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [input,output='results/suite']=process.argv.slice(2);
  if(!input)throw Error('Usage: npm run audit:suite -- suite.json [empty output directory]');
  const summary=await runSuite(JSON.parse(await readFile(input,'utf8')),output);
  console.log(JSON.stringify(summary,null,2));process.exitCode=summary.exitCode;
 }catch(e){console.error(e.message);process.exitCode=2;}
}
