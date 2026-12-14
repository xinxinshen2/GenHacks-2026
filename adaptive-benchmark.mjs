import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdir,writeFile} from 'node:fs/promises';
import {investigateJourney} from './journey.mjs';
if(!process.env.OLLAMA_MODEL)throw Error('OLLAMA_MODEL required');
async function build(fixed){
 const server=createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  const html=req.url==='/review'?
   '<h1>Review booking</h1><button data-test="back" onclick="location.href=\'/\'">Go back</button>'+(fixed?'<button data-test="confirm">Confirm booking</button>':'<div role="button" data-test="confirm">Confirm booking</div>')+'<p id="status">Awaiting confirmation</p><script>document.querySelector("[data-test=confirm]").onclick=()=>document.getElementById("status").textContent="Booking confirmed"</script>':
   '<h1>Reserve a study room</h1><button data-test="help">Read help</button><button data-test="next" onclick="location.href=\'/review\'">Review booking</button>';
  res.end('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Study room booking</title></head><body><main>'+html+'</main></body></html>');
 }).listen(0,'127.0.0.1');
 await once(server,'listening');return {server,url:'http://127.0.0.1:'+server.address().port};
}
const original=await build(false),fixed=await build(true);
try{
 const steps=[
  {label:'Review booking',selector:'[data-test=next]',kind:'activate',expect:{type:'path',equals:'/review'}},
  {label:'Confirm booking',selector:'[data-test=confirm]',kind:'activate',expect:{type:'text',selector:'#status',equals:'Booking confirmed'}}
 ];
 const report=await investigateJourney({title:'Adaptive two-page booking with competing controls',url:original.url,afterUrl:fixed.url,steps,planning:'adaptive'});
 await mkdir('results',{recursive:true});await writeFile('results/adaptive-evidence.json',JSON.stringify(report,null,2));
 const summary={model:process.env.OLLAMA_MODEL,planning:report.planning,before:report.before.outcome,after:report.after.outcome,repair:report.repair,expected:'One keyboard-only barrier, followed by successful replay on comparison build'};
 await writeFile('results/adaptive-summary.json',JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
 if(!report.planning.completedWithoutFallback||!report.repair.verified)process.exitCode=1;
}finally{await Promise.all([original,fixed].map(b=>new Promise(r=>b.server.close(r))));}
