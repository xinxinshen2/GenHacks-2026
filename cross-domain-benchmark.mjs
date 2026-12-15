import express from 'express';
import {once} from 'node:events';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {investigateJourney} from './journey.mjs';
import assert from 'node:assert/strict';

const apps=[
 {id:'commerce',source:'https://github.com/iSev7n/ecommerce-template',revision:'13eb3481883ddd5e9356b1b01af6fa99b81a7d9e',file:'js/main.js',root:resolve('third-party/commerce')},
 {id:'calendar',source:'https://github.com/Mauricegitech/Calendar-with-events',revision:'acc79700f0f9fd09fdfee9f325b76b660c042004',file:'script.js',root:resolve('third-party/calendar')},
 {id:'kanban',source:'https://github.com/waterrmalann/kards',revision:'790b31b83b1de6a60d266ade7927e55f65006ee4',file:'js/main.js',root:resolve('third-party/kanban')}
];
const hash=b=>createHash('sha256').update(b).digest('hex');
async function serve(root,html){
 const app=express();app.disable('x-powered-by');
 if(html)app.get('/',(_req,res)=>res.type('html').send(html));
 app.use(express.static(root,{dotfiles:'deny'}));
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');
 return {url:'http://127.0.0.1:'+server.address().port+'/',close:()=>new Promise(r=>server.close(r))};
}
const state=(type,selector,before,equals)=>({type,selector,before,equals});
const activate=(label,selector,expect)=>({label,selector,kind:'activate',key:'Enter',expect});
const text=(label,selector,value,expect,commitKey)=>({label,selector,kind:'text',value,expect,...(commitKey?{commitKey}:{})});
const overlay='<style>h2.card-title[tabindex="0"]:focus-visible{outline:3px solid #784009;outline-offset:2px}</style><script>function decorateCardHeadings(){document.querySelectorAll("h2.card-title:not([data-equalflow-entry])").forEach(e=>{e.dataset.equalflowEntry="true";e.tabIndex=0;e.setAttribute("role","button");e.setAttribute("aria-label","Rename card: "+e.textContent.trim());e.addEventListener("keydown",event=>{if((event.key==="Enter"||event.key===" ")&&!event.repeat){event.preventDefault();e.click()}})})}new MutationObserver(decorateCardHeadings).observe(document.documentElement,{subtree:true,childList:true});decorateCardHeadings();</script>';
const rows=[],evidence=[];
await mkdir('results',{recursive:true});
for(const app of apps){
 const revision=execFileSync('git',['-C',app.root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
 assert.equal(revision,app.revision);
 assert.equal(execFileSync('git',['-C',app.root,'status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim(),'');
 const html=await readFile(resolve(app.root,'index.html'),'utf8');
 const source=await readFile(resolve(app.root,app.file));
 const original=await serve(app.root);
 let comparison=null;
 try{
  const tasks=[];
  if(app.id==='commerce'){
   const catalog=JSON.parse(await readFile(resolve(app.root,'data/items.json'),'utf8')).items;
   assert.ok(catalog.length>0&&Number.isInteger(catalog[0].id));const id=catalog[0].id;
   const add=activate('Add first catalog product to cart','#product-list button[data-add="'+id+'"]',state('text','#cart-count','0','1'));
   const cart={label:'Open shopping cart',selector:'a[href="pages/cart.html"]',kind:'activate',key:'Enter',expect:{type:'path',before:'/',equals:'/pages/cart.html'}};
   const quantity=activate('Increase quantity','[data-inc="'+id+'"]',state('text','#cart-count','1','2'));
   tasks.push({id:'commerce-add',steps:[add],expected:'both-pass'});
   tasks.push({id:'commerce-quantity',steps:[add,cart,quantity],expected:'both-pass'});
  }
  if(app.id==='calendar'){
   const open=activate('Open event editor','#openAddEvent',state('visible','#eventTitle',false,true));
   const fill=text('Enter event title','#eventTitle','EqualFlow review',state('value','#eventTitle','','EqualFlow review'));
   const save=activate('Save event','#eventForm button[type="submit"]',state('visible','.current-day .event-dot',false,true));
   tasks.push({id:'calendar-open',steps:[open],expected:'both-pass'});
   tasks.push({id:'calendar-create-event',steps:[open,fill,save],expected:'both-pass'});
  }
  if(app.id==='kanban'){
   const heading='h2.card-title:text-is("EqualFlow validation")',renamed='h2.card-title:text-is("EqualFlow reviewed")';
   const create=text('Create card','#add-card-text','EqualFlow validation',state('visible',heading,false,true),'Enter');
   const open=activate('Open card rename field',heading,state('visible','input.card-title',false,true));
   const rename=text('Change card title','input.card-title','EqualFlow reviewed',state('value','input.card-title','EqualFlow validation','EqualFlow reviewed'));
   const commit=text('Leave editor and save title','#add-card-text','',state('visible',renamed,false,true));
   assert.ok(html.includes('</body>'));
   comparison=await serve(app.root,html.replace('</body>',overlay+'</body>'));
   tasks.push({id:'kanban-create-card',steps:[create],expected:'both-pass',compare:true});
   tasks.push({id:'kanban-rename-card',steps:[create,open,rename,commit],expected:'keyboard-barrier',compare:true});
  }
  for(const task of tasks){
   const r=await investigateJourney({title:task.id,url:original.url,steps:task.steps,tabLimit:100,...(task.compare?{afterUrl:comparison.url}:{}),probeRepair:task.expected==='keyboard-barrier'});
   const row={id:task.id,application:app.id,source:app.source,revision,sourceFile:app.file,sourceSha256:hash(source),indexSha256:hash(html),originalTrackedFilesUnchanged:true,expectedOutcome:task.expected,originalOutcome:r.before.outcome,mousePass:r.before.mouse.pass,keyboardPass:r.before.keyboard.pass,failedStep:r.before.failedStep?.label??null,reason:r.before.failedStep?.reason??null,comparisonOutcome:r.after?.outcome??null,repairVerified:r.repair.verified,automaticProbe:r.repairProbe.status,initialAxeRuleIds:r.before.staticAudit.violations.map(x=>x.id)};
   row.expectationMet=row.originalOutcome===task.expected&&(!task.compare||row.comparisonOutcome==='both-pass')&&(task.expected!=='keyboard-barrier'||row.repairVerified===true);
   rows.push(row);evidence.push({id:task.id,report:r});console.log(JSON.stringify(row));
  }
 }finally{await original.close();if(comparison)await comparison.close();}
}
const summary={applications:apps.length,taskCount:rows.length,expectationsMet:rows.filter(r=>r.expectationMet).length,rows,limitations:['Three independent static demonstration applications, not production systems or a representative sample. Source revisions were fixed before execution. No defects injected into original applications.','Tasks and expected states are authored by EqualFlow; a mismatched expectation is retained rather than treated as a success.','Only declared forward-Tab route, activation and text input. Alternate navigation and assistive technologies not exhaustively tested. External network requests are blocked, including fonts and decorative CDN CSS.','Calendar uses the current local date in fresh browser storage; commerce uses a demo catalog and no payment.','Kanban comparison overlay is developer-authored and separately served; not a deployed or automatically generated source patch.']};
await writeFile('results/cross-domain-summary.json',JSON.stringify(summary,null,2));
await writeFile('results/cross-domain-evidence.json',JSON.stringify(evidence,null,2));
await writeFile('results/cross-domain-kanban-overlay.html',overlay);
console.log(JSON.stringify(summary,null,2));
if(rows.some(r=>!r.expectationMet))process.exitCode=1;
