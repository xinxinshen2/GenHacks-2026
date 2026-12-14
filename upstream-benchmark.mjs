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
const cases=[
 {title:'TodoMVC / create task',steps:[create]},
 {title:'TodoMVC / complete task',steps:[create,{label:'Mark task complete',selector:'.todo-list li .toggle',kind:'activate',key:'Space',expect:{type:'checked',selector:'.todo-list li .toggle',equals:true}}]}
];
try{
 const reports=[];
 for(const c of cases)reports.push(await investigateJourney({...c,url,probeRepair:false}));
 const summary={source:'https://github.com/percy/example-todomvc',revision,license:'MIT',unmodifiedApplication:true,caseCount:reports.length,rows:reports.map(r=>({title:r.title,outcome:r.before.outcome,mousePass:r.before.mouse.pass,keyboardPass:r.before.keyboard.pass,failedStep:r.before.failedStep,staticViolations:r.before.staticAudit.violationCount})),limitations:['Two narrow tasks on one independently authored example app, not a representative sample or a labelled accuracy benchmark.','No defect is assumed; results reflect observed behavior under the declared task and forward Tab limit.','App is served locally from the recorded upstream revision, with isolated browser storage.']};
 await mkdir('results',{recursive:true});await writeFile('results/upstream-summary.json',JSON.stringify(summary,null,2));await writeFile('results/upstream-evidence.json',JSON.stringify(reports));console.log(JSON.stringify(summary,null,2));
 if(reports.some(r=>!r.before.mouse.pass))process.exitCode=1; // baseline failure prevents a valid comparison, never hide it
}finally{await new Promise(r=>server.close(r))}
