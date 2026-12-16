import {mkdir,readFile,writeFile,copyFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const destination=resolve('results/submission-kit');
await mkdir(destination,{recursive:true});
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(process.env.GITHUB_SHA&&process.env.GITHUB_SHA!==revision)throw Error('Source checkout does not match workflow revision');
const baseline=JSON.parse(await readFile('results/benchmark.json','utf8'));
const custom=JSON.parse(await readFile('results/custom-summary.json','utf8'));
const quality=JSON.parse(await readFile('results/showcase-quality.json','utf8'));
const build=JSON.parse(await readFile('results/showcase/build.json','utf8'));
const component=JSON.parse(await readFile('results/component-summary.json','utf8'));
if(component.version!=='2.20.1'||component.cases.length!==2||component.cases.some(c=>c.outcome!=='both-pass'||c.tabs!==1))throw Error('Shoelace component verification required');
const suite=JSON.parse(await readFile('results/ci-suite/summary.json','utf8'));
if(suite.exitCode!==0||suite.passed!==2||suite.failures!==0||suite.errors!==0)throw Error('Passing example CI suite required');
if(baseline.differential.fn!==0||baseline.differential.fp!==0||!Array.isArray(custom.rows)||custom.rows.length!==custom.caseCount||custom.rows.length<6||custom.rows.some(r=>typeof r.expectedBarrier!=='boolean'||typeof r.observedBarrier!=='boolean'||typeof r.expectedProbe!=='string'||typeof r.observedProbe!=='string'||r.expectedBarrier!==r.observedBarrier||r.expectedProbe!==r.observedProbe||r.regression===true))throw Error('Measured fixture or custom benchmark mismatch');
if(quality.rows.length!==18||quality.rows.some(r=>r.horizontalOverflow||r.pageErrors.length||r.violations.some(v=>['serious','critical'].includes(v.impact))))throw Error('Showcase quality gate not satisfied');
if(process.env.GITHUB_SHA&&build.revision!==revision)throw Error('Showcase revision mismatch');
execFileSync('git',['archive','--format=zip','--prefix=EqualFlow/','-o',join(destination,'source.zip'),revision]);
const copies=[
 ['results/benchmark.json','fixture-benchmark.json'],
 ['results/custom-summary.json','custom-summary.json'],
 ['results/custom-evidence.json','custom-evidence.json'],
 ['results/showcase-quality.json','showcase-quality.json'],
 ['results/equalflow-judge-demo.html','offline-evidence.html'],
 ['docs/submission-draft.md','submission-draft.md'],
 ['docs/devpost-final.md','devpost-final.md'],
 ['docs/demo-storyboard.md','demo-storyboard.md'],
 ['docs/model-selection.md','model-selection.md'],
 ['docs/competitive-validation.md','competitive-validation.md'],
 ['docs/final-submission-checklist.md','final-submission-checklist.md'],
 ['docs/verified-evaluations.json','historical-evidence-index.json'],
 ['results/ci-suite/summary.json','ci-suite-summary.json'],
 ['results/ci-suite/junit.xml','ci-suite-junit.xml'],
 ['results/component-summary.json','component-summary.json'],
 ['results/component-evidence.json','component-evidence.json']
];
for(const [from,to] of copies)await copyFile(from,join(destination,to));
await mkdir(join(destination,'showcase'),{recursive:true});
for(const entry of await readdir('results/showcase',{withFileTypes:true})){
 if(!entry.isFile())throw Error('Unexpected showcase directory entry');
 await copyFile(join('results/showcase',entry.name),join(destination,'showcase',entry.name));
}
const notes=[
 '# EqualFlow review package',
 '',
 'Source revision: '+revision,
 'This package is a competition review candidate, not a submitted entry.',
 'The source archive and current fixture/custom/quality evidence were built from the same checkout.',
 'Historical AI/upstream/container evidence links are separate measured runs and are not claimed to use this exact checkout.',
 'Open showcase/index.html locally; the interactive teaching example and recorded browser evidence work without a server.',
 'The complete live testing application is in source.zip. See its README for installation.',
 '',
 'Public showcase: https://xinxinshen2.github.io/GenHacks-2026/',
 'Recommended final video (99.12 seconds, scene-aligned synthetic English voice; download MP4 and captions): https://github.com/xinxinshen2/GenHacks-2026/actions/runs/49756688575/artifacts/16979482297',
 'Previous published video reported by entrant (replace after final upload): https://youtu.be/YcwBGM8wLw4 ; verify signed-out playback and embedding before submission.',
 'Paste devpost-final.md into the submission form; retain submission-draft.md as detailed evidence.',
 'Verify official rules, eligibility and AI disclosure before final submission.',
 '',
 'SHA256 checksums and byte counts for every packaged file are in manifest.json.'
].join('\n');
await writeFile(join(destination,'START-HERE.md'),notes+'\n');
const files=[];
async function scan(dir,prefix=''){
 for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const rel=prefix+entry.name;
  if(entry.isDirectory())await scan(join(dir,entry.name),rel+'/');
  else if(entry.isFile()&&rel!=='manifest.json'){
   const bytes=await readFile(join(dir,entry.name));files.push({path:rel,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
  }else if(!entry.isFile())throw Error('Unexpected package entry');
 }
}
await scan(destination);
await writeFile(join(destination,'manifest.json'),JSON.stringify({schemaVersion:1,revision,generatedAt:new Date().toISOString(),workflowRun:process.env.GITHUB_RUN_ID||null,fixtureCases:baseline.fixtureCount,customCases:custom.caseCount,qualityChecks:quality.rows.length,files},null,2)+'\n');
console.log('Submission review package assembled with '+files.length+' SHA256-verified file entries.');
