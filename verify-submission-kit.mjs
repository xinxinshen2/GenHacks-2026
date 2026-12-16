import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=resolve('results/submission-kit');
const manifest=JSON.parse(await readFile(join(root,'manifest.json'),'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(manifest.schemaVersion,1);
assert.equal(manifest.revision,revision);
if(process.env.GITHUB_SHA)assert.equal(revision,process.env.GITHUB_SHA);
assert.ok(Array.isArray(manifest.files)&&manifest.files.length>0);
const entries=new Map();
for(const f of manifest.files){
 assert.ok(typeof f.path==='string'&&f.path.split('/').every(p=>p&&p!=='.'&&p!=='..'&&!p.includes('\\')));
 assert.ok(!entries.has(f.path),'Duplicate manifest entry: '+f.path);
 assert.ok(Number.isSafeInteger(f.bytes)&&f.bytes>=0);
 assert.match(f.sha256,/^[0-9a-f]{64}$/);
 entries.set(f.path,f);
}
const actual=[];
async function walk(dir,prefix=''){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const name=prefix+entry.name;
  if(entry.isDirectory())await walk(join(dir,entry.name),name+'/');
  else{
   assert.ok(entry.isFile(),'Unexpected non-file entry: '+name);
   if(name==='manifest.json')continue;
   actual.push(name);
   const f=entries.get(name);
   assert.ok(f,'Unlisted artifact: '+name);
   const bytes=await readFile(join(dir,entry.name));
   assert.equal(bytes.length,f.bytes,'Size mismatch: '+name);
   assert.equal(hash(bytes),f.sha256,'Hash mismatch: '+name);
  }
 }
}
await walk(root);
assert.deepEqual(actual.sort(),[...entries.keys()].sort());
for(const required of ['START-HERE.md','source.zip','submission-draft.md','devpost-final.md','fixture-benchmark.json','custom-summary.json','custom-evidence.json','showcase-quality.json','showcase/index.html','showcase/studio.html','showcase/report.html','showcase/real-apps.html','showcase/real-apps.json','showcase/cross-domain.json','showcase/external-source.json','showcase/kards-verified.patch','showcase/kards-LICENSE.txt','component-summary.json','component-evidence.json','ci-suite-summary.json','ci-suite-junit.xml','showcase/build.json','offline-evidence.html','historical-evidence-index.json'])assert.ok(entries.has(required),'Missing release item: '+required);
const expectedSource=execFileSync('git',['archive','--format=zip','--prefix=EqualFlow/',revision],{maxBuffer:64*1024*1024});
assert.equal(hash(expectedSource),entries.get('source.zip').sha256,'Source archive differs from exact Git revision');
const json=async name=>JSON.parse(await readFile(join(root,name),'utf8'));
const [build,fixture,custom,quality]=await Promise.all([json('showcase/build.json'),json('fixture-benchmark.json'),json('custom-summary.json'),json('showcase-quality.json')]);
assert.equal(build.revision,revision);
assert.equal(manifest.fixtureCases,fixture.fixtureCount);
assert.equal(manifest.customCases,custom.caseCount);
assert.equal(build.fixtureCases,fixture.fixtureCount);
assert.equal(build.customCases,custom.caseCount);
assert.equal(manifest.qualityChecks,quality.rows.length);
assert.equal(quality.rows.length,18);
const component=await json('component-summary.json');assert.equal(component.version,'2.20.1');assert.equal(component.cases.length,2);assert.ok(component.cases.every(c=>c.outcome==='both-pass'&&c.tabs===1));
const domain=await json('showcase/cross-domain.json');assert.equal(domain.summary.applications,3);assert.equal(domain.summary.expectationsMet,6);
const sourceRepair=await json('showcase/external-source.json');assert.equal(sourceRepair.summary.status,'verified');assert.equal(sourceRepair.summary.gitApplyCheck,true);assert.equal(sourceRepair.summary.originalUnchanged,true);assert.equal(sourceRepair.summary.mouseRegression,false);assert.equal(entries.get('showcase/kards-verified.patch').sha256,sourceRepair.provenance.patchSha256);
const suite=await json('ci-suite-summary.json');
assert.equal(suite.exitCode,0);assert.equal(suite.passed,2);assert.equal(suite.errors,0);assert.equal(suite.failures,0);
const real=await json('showcase/real-apps.json');assert.equal(real.summary.verified,2);assert.equal(real.summary.caseCount,2);
assert.ok(quality.rows.every(r=>!r.horizontalOverflow&&r.pageErrors.length===0&&!r.violations.some(v=>['serious','critical'].includes(v.impact))));
assert.equal(hash(await readFile(join(root,'historical-evidence-index.json'))),hash(await readFile(join(root,'showcase/verified-evaluations.json'))));
console.log(JSON.stringify({revision,verifiedFiles:actual.length,fixtureCases:manifest.fixtureCases,customCases:manifest.customCases,qualityChecks:manifest.qualityChecks,sourceArchiveVerified:true},null,2));
