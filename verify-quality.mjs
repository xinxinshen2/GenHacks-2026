import {chromium} from 'playwright';
import axe from 'axe-core';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({headless:true});
const rows=[];
const captured=JSON.parse(await readFile('results/custom-evidence.json','utf8'));
const capturedReport=captured.find(r=>r.report?.before?.barrier)?.report;
if(!capturedReport)throw Error('Measured failing report required for viewer quality checks');
try{
 for(const width of [375,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   for(const file of ['index.html','interaction.html','evidence.html','studio.html','report.html','real-apps.html']){
    await page.goto(pathToFileURL(resolve('results/showcase',file)).href);
    if(file==='interaction.html')await page.getByRole('button',{name:'Corrected: native control'}).click();
    if(file==='evidence.html'){await page.locator('#embedded-panel').waitFor({state:'visible'});await page.locator('#embedded-select').selectOption('4');}
    if(file==='real-apps.html')await page.getByText('Actual sequential focus evidence',{exact:true}).first().click();
    if(file==='studio.html')await page.getByRole('button',{name:'Preview contract'}).click();
    if(file==='report.html'){
     await page.locator('#file').setInputFiles({name:'actual-evidence.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(capturedReport))});
     await page.getByRole('status').filter({hasText:'Report loaded locally'}).waitFor();
     await page.getByText('Preview issue text',{exact:true}).click();
    }
    await page.evaluate(axe.source);
    const audit=await page.evaluate(async()=>{const a=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return a.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)}));});
    const dimensions=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,content:document.documentElement.scrollWidth}));
    rows.push({file,width,correctedExample:file==='interaction.html',horizontalOverflow:dimensions.content>dimensions.viewport+1,dimensions,violations:audit,pageErrors:errors.splice(0)});
   }
  }finally{await page.close();}
 }
}finally{await browser.close();}
const report={caseCount:rows.length,rows,limitations:'Automated WCAG-tagged axe checks, document overflow checks and page-error checks only. The intentionally broken teaching state is excluded; this is not WCAG certification or manual assistive-technology testing.'};
await mkdir('results',{recursive:true});await writeFile('results/showcase-quality.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
if(rows.some(r=>r.horizontalOverflow||r.pageErrors.length||r.violations.some(v=>['serious','critical'].includes(v.impact))))process.exitCode=1;
