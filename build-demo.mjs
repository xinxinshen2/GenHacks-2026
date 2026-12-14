import {readFile,writeFile,mkdir} from 'node:fs/promises';
const cases=JSON.parse(await readFile('results/custom-evidence.json','utf8'));
const template=await readFile('public/report.html','utf8');
if(!Array.isArray(cases)||!cases.length||cases.some(c=>!c.report||c.expectedBarrier!==c.observedBarrier||c.expectedProbe!==c.observedProbe))throw Error('Cannot build judge demo without successful measured cases');
const reports=cases.map(c=>c.report);
// Escape HTML-significant characters so evidence is data, never executable markup.
const data=JSON.stringify(reports).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
const html=template.replace('<script type="module">',()=>'<script id="embedded-reports" type="application/json">'+data+'</script><script type="module">');
if(html===template)throw Error('Report viewer embedding anchor missing');
await mkdir('results',{recursive:true});await writeFile('results/equalflow-judge-demo.html',html);
console.log('Built self-contained judge demo from '+reports.length+' measured custom-app reports.');
