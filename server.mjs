import express from 'express';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {scenarios,fixture,getScenario} from './fixtures.mjs';
import {investigate} from './engine.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url));
async function explain(report){
  const model=process.env.OLLAMA_MODEL;
  if(!model)return {status:'disabled',text:null};
  try{
    const evidence={scenario:report.scenario,mousePassed:report.before.mouse.pass,keyboardPassed:report.before.keyboard.pass,failedStep:report.before.failedStep,axe:report.before.staticAudit.violations,repair:report.repair,after:{mouse:report.after.mouse.pass,keyboard:report.after.keyboard.pass}};
    const response=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,stream:false,prompt:'You are an accessibility QA assistant. Explain the evidence below in at most 120 words. Distinguish observed results from hypotheses. Do not claim full WCAG compliance or invent evidence. Suggest next tests. Evidence: '+JSON.stringify(evidence),...(/^qwen3(?::|$)/i.test(model)?{think:false}:{}),options:{temperature:0.2,num_ctx:4096,num_predict:256}}),signal:AbortSignal.timeout(60000)});
    if(!response.ok)throw new Error('Ollama HTTP '+response.status);
    const result=await response.json();
    if(typeof result.response!=='string'||!result.response.trim())throw new Error('Missing model response');
    return {status:'generated',model,text:result.response};
  }catch(e){return {status:'unavailable',text:null,error:e.message};}
}
export function createApp(){
  const app=express();
  app.disable('x-powered-by');
  app.use(express.json({limit:'8kb'}));
  app.use((_req,res,next)=>{res.set('X-Content-Type-Options','nosniff');res.set('Referrer-Policy','no-referrer');next();});
  app.get('/healthz',(_req,res)=>res.json({status:'ok',mode:'fixture-lab'}));
  let busy=false;
  app.get('/api/scenarios',(_req,res)=>res.json(scenarios.map(({fault,repair,...s})=>s)));
  app.get('/fixture/:id',(req,res)=>{
    if(!getScenario(req.params.id))return res.status(404).send('Unknown fixture');
    res.set('Cache-Control','no-store').type('html').send(fixture(req.params.id,req.query.repaired==='1'));
  });
  app.post('/api/investigate',async(req,res)=>{
    const id=req.body?.scenario;
    if(!getScenario(id))return res.status(400).json({error:'Unknown scenario'});
    if(busy)return res.status(429).json({error:'Another investigation is running. Retry shortly.'});
    busy=true;
    try{
      const base='http://127.0.0.1:'+req.socket.localPort;
      const result=await investigate(base,id,{useAI:req.body?.useAI===true});
      result.ai=req.body?.useAI===true?await explain(result):{status:'disabled',text:null};
      res.json(result);
    }catch(e){console.error(e);res.status(500).json({error:'Investigation failed. Check the server log and Playwright installation.'});}
    finally{busy=false;}
  });
  app.use(express.static(root));
  return app;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.PORT||3000);
  createApp().listen(port,process.env.HOST||'127.0.0.1',()=>console.log('EqualFlow: http://127.0.0.1:'+port));
}
