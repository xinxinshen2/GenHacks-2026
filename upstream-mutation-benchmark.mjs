import express from 'express';
import {once} from 'node:events';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {investigateJourney} from './journey.mjs';

const root=resolve(process.argv[2]||'third-party/todomvc');
const revision=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const original=await readFile(resolve(root,'index.html'),'utf8');
function removeFromTabOrder(html,anchor){
 if(html.split(anchor).length!==2)throw Error('Mutation anchor must match exactly once: '+anchor);
 return html.replace(anchor,anchor.replace('<a ','<a tabindex="-1" ').replace('<button ','<button tabindex="-1" '));
}
const variants=[
 {id:'filter-native-focus',title:'Completed filter removed from sequential focus',html:removeFromTabOrder(original,'<a href="#/completed"'),action:{label:'Show completed tasks',selector:'a[href="#/completed"]',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:false,equals:true}},filterFirst:true,expectedProbe:'verified'},
 {id:'clear-native-focus',title:'Clear completed button removed from sequential focus',html:removeFromTabOrder(original,'<button class="clear-completed"'),action:{label:'Clear completed tasks',selector:'.clear-completed',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:true,equals:false}},expectedProbe:'verified'},
 {id:'filter-key-suppression',title:'Completed filter keyboard activation suppressed',html:original.replace('</body>', '<script>document.querySelector(\'a[href="#/completed"]\').addEventListener("keydown",e=>{if(e.key==="Enter")e.preventDefault()})</script></body>'),action:{label:'Show completed tasks',selector:'a[href="#/completed"]',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:false,equals:true}},filterFirst:true,expectedProbe:'unsupported'}
];
const create={label:'Create a task',selector:'.new-todo',kind:'text',value:'EqualFlow mutation test',commitKey:'Enter',expect:{type:'text',selector:'.todo-list li label',equals:'EqualFlow mutation test'}};
const complete={label:'Mark complete',selector:'.todo-list li .toggle',kind:'activate',key:'Space',expect:{type:'checked',selector:'.todo-list li .toggle',before:false,equals:true}};
const filter={label:'Show active tasks',selector:'a[href="#/active"]',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:true,equals:false}};
async function serve(html){
 const app=express();app.get('/',(_req,res)=>res.type('html').send(html));app.use(express.static(root,{dotfiles:'deny'}));
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');
 return {url:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(r=>server.close(r))};
}
const baseline=await serve(original);
const reports=[],rows=[];
try{
 for(const v of variants){
  const mutated=await serve(v.html);
  try{
   const steps=[create,complete,...(v.filterFirst?[filter]:[]),v.action];
   const control=await investigateJourney({title:v.title+' / unmodified control',url:baseline.url,steps});
   const report=await investigateJourney({title:v.title+' / deliberately mutated',url:mutated.url,steps,probeRepair:true});
   const row={id:v.id,mutation:v.title,baselineOutcome:control.before.outcome,mutatedOutcome:report.before.outcome,mousePass:report.before.mouse.pass,keyboardPass:report.before.keyboard.pass,failedStep:report.before.failedStep?.label??null,expectedFailedStep:v.action.label,staticControlRules:control.before.staticAudit.violations.map(x=>x.id),staticMutatedRules:report.before.staticAudit.violations.map(x=>x.id),expectedProbe:v.expectedProbe,observedProbe:report.repairProbe.status,regression:report.repairProbe.regression};
   row.pass=control.before.outcome==='both-pass'&&report.before.barrier&&row.failedStep===row.expectedFailedStep&&row.observedProbe===row.expectedProbe&&row.regression!==true;
   rows.push(row);reports.push({id:v.id,control,mutated:report});
  }finally{await mutated.close();}
 }
 const summary={source:'https://github.com/percy/example-todomvc',revision,caseCount:rows.length,passed:rows.filter(r=>r.pass).length,rows,limitations:['Deliberate, known mutations of an independently authored application; not real upstream defects or a blind evaluation.','Each variant is compared with the unmodified app on the identical task. The task contract and injected mutation are authored by the project.','Initial-page static rules may not observe later task-specific behavior. Rule-ID comparison is descriptive, not a universal accuracy comparison.','Native focus-only candidates change isolated browser DOM, not application source.']};
 await mkdir('results',{recursive:true});await writeFile('results/upstream-mutation-summary.json',JSON.stringify(summary,null,2));await writeFile('results/upstream-mutation-evidence.json',JSON.stringify(reports));console.log(JSON.stringify(summary,null,2));
 if(rows.some(r=>!r.pass))process.exitCode=1;
}finally{await baseline.close();}
