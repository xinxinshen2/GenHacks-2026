import express from 'express';
import {once} from 'node:events';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {investigateJourney} from './journey.mjs';
if(!process.env.OLLAMA_MODEL)throw Error('OLLAMA_MODEL required');
const root=resolve(process.argv[2]||'third-party/todomvc');
const revision=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const app=express();app.use(express.static(root,{dotfiles:'deny'}));
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port;
const create={label:'Enter a new to-do item',selector:'.new-todo',kind:'text',value:'EqualFlow study task',commitKey:'Enter',expect:{type:'text',selector:'.todo-list li label',equals:'EqualFlow study task'}};
const done={label:'Mark the individual to-do item complete (not all tasks)',selector:'.todo-list li .toggle',kind:'activate',key:'Space',expect:{type:'checked',selector:'.todo-list li .toggle',before:false,equals:true}};
const active={label:'Show only active tasks',selector:'a[href="#/active"]',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:true,equals:false}};
const completed={label:'Show only completed tasks',selector:'a[href="#/completed"]',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:false,equals:true}};
const clear={label:'Clear completed tasks',selector:'.clear-completed',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:true,equals:false}};
const cases=[{title:'Create task and complete it',steps:[create,done]},{title:'Filter tasks and remove completed task',steps:[create,done,active,completed,clear]}];
try{
 const reports=[];
 for(const c of cases)reports.push(await investigateJourney({...c,url,planning:'adaptive'}));
 const rows=reports.map((r,i)=>({title:r.title,steps:cases[i].steps.length,modelSelections:r.planning.modelSelections,fallbacks:r.planning.fallbacks,referenceMatches:r.before.mouse.selections.filter(s=>s.source==='ollama-selected'&&s.matchesReference===true).length,referenceMismatches:r.before.mouse.selections.filter(s=>s.source==='ollama-selected'&&s.matchesReference===false).length,referenceUnknown:r.before.mouse.selections.filter(s=>s.source==='ollama-selected'&&s.matchesReference==null).length,completedWithoutFallback:r.planning.completedWithoutFallback,outcome:r.before.outcome,mousePass:r.before.mouse.pass,keyboardPass:r.before.keyboard.pass,failedStep:r.before.failedStep?.label??null,decisions:r.before.mouse.selections.map(s=>({intent:s.label,source:s.source,selectedLabel:s.index===undefined?null:s.controls?.[s.index]?.label??null,selectedRole:s.index===undefined?null:s.controls?.[s.index]?.role??null,selectedScope:s.index===undefined?null:s.controls?.[s.index]?.scope??null,matchesReference:s.matchesReference??null}))}));
 const summary={model:process.env.OLLAMA_MODEL,source:'https://github.com/percy/example-todomvc',revision,caseCount:rows.length,fullyModelPlannedPassing:rows.filter(r=>r.completedWithoutFallback&&r.mousePass&&r.keyboardPass).length,strictModelPlannedPassing:rows.filter(r=>r.completedWithoutFallback&&r.mousePass&&r.keyboardPass&&r.referenceMatches===r.steps).length,rows,limitations:['Unmodified independently authored application with two authored journeys sharing a prefix; no general accuracy claim.','Task completion is checked through independent expected-state transitions. Fallback-assisted passing does not count as a model-planned passing journey.','Strict model-planned passing also requires every selected element to match the independent reference element. State-only and strict metrics are reported separately; unknown identity is not a strict pass.']};
 await mkdir('results',{recursive:true});await writeFile('results/upstream-ai-summary.json',JSON.stringify(summary,null,2));await writeFile('results/upstream-ai-evidence.json',JSON.stringify(reports));console.log(JSON.stringify(summary,null,2));
}finally{await new Promise(r=>server.close(r));}
