import express from 'express';
import {once} from 'node:events';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {investigateJourney} from './journey.mjs';
const root=resolve(process.argv[2]||'third-party/todomvc');
const revision=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const app=express();app.use(express.static(root,{dotfiles:'deny'}));
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port;
const create={label:'Add a task',selector:'.new-todo',kind:'text',value:'EqualFlow test task',commitKey:'Enter',expect:{type:'text',selector:'.todo-list li label',equals:'EqualFlow test task'}};
const toggle=(label,before,equals)=>({label,selector:'.todo-list li .toggle',kind:'activate',key:'Space',expect:{type:'checked',selector:'.todo-list li .toggle',before,equals}});
const complete=toggle('Mark task complete',false,true);
const filter=(name,before,equals)=>({label:'Show '+name+' tasks',selector:'a[href="#/'+name+'"]',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before,equals}});
const cases=[
 {title:'TodoMVC / create task',steps:[create]},
 {title:'TodoMVC / complete task',steps:[create,complete]},
 {title:'TodoMVC / reopen task',steps:[create,complete,toggle('Reopen task',true,false)]},
 {title:'TodoMVC / switch active and completed filters',steps:[create,complete,filter('active',true,false),filter('completed',false,true)]},
 {title:'TodoMVC / clear completed task',steps:[create,complete,{label:'Clear completed tasks',selector:'.clear-completed',kind:'activate',expect:{type:'visible',selector:'.todo-list li label',before:true,equals:false}}]}
];
try{
 const reports=[];
 for(const c of cases)reports.push(await investigateJourney({...c,url,probeRepair:false}));
 const summary={source:'https://github.com/percy/example-todomvc',revision,license:'MIT',unmodifiedApplication:true,caseCount:reports.length,rows:reports.map(r=>({title:r.title,outcome:r.before.outcome,mousePass:r.before.mouse.pass,keyboardPass:r.before.keyboard.pass,failedStep:r.before.failedStep,staticViolations:r.before.staticAudit.violationCount})),limitations:['Five narrow task sequences on one independently authored example app, not a representative sample or a labelled accuracy benchmark.','No defect is assumed; results reflect observed behavior under declared tasks and forward Tab limits. State-transition guards are used for completion, reopening, filtering and removal.','App is served locally from the recorded upstream revision, with isolated browser storage.']};
 await mkdir('results',{recursive:true});await writeFile('results/upstream-summary.json',JSON.stringify(summary,null,2));await writeFile('results/upstream-evidence.json',JSON.stringify(reports));console.log(JSON.stringify(summary,null,2));
 if(reports.some(r=>!r.before.mouse.pass))process.exitCode=1; // baseline failure prevents a valid comparison, never hide it
}finally{await new Promise(r=>server.close(r))}
