import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const base=new URL(process.env.PAGE_URL||'https://xinxinshen2.github.io/GenHacks-2026/');
if(base.protocol!=='https:'||base.hostname!=='xinxinshen2.github.io')throw Error('Unexpected Pages origin');
const expected=process.env.GITHUB_SHA;
async function read(path,json=false){
 const url=new URL(path,base);
 if(expected)url.searchParams.set('revision',expected);
 const r=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{'Cache-Control':'no-cache'}});
 assert.equal(r.status,200,path+' HTTP status');
 return json?r.json():r.text();
}
let last;
for(let attempt=1;attempt<=15;attempt++){
 try{
  const manifest=await read('build.json',true);
  if(expected)assert.equal(manifest.revision,expected,'Published build must match workflow commit');
  assert.equal(manifest.schemaVersion,1);
  const [home,interaction,evidence,fixture,custom,historical,studio,viewer,realPage,realData,domainData,sourceRepair,sourcePatch,license]=await Promise.all([read(''),read('interaction.html'),read('evidence.html'),read('benchmark.json',true),read('custom-summary.json',true),read('verified-evaluations.json',true),read('studio.html'),read('report.html'),read('real-apps.html'),read('real-apps.json',true),read('cross-domain.json',true),read('external-source.json',true),read('kards-verified.patch'),read('kards-LICENSE.txt')]);
  assert.match(home,/Every journey matters/);
  assert.match(home,/One task\. Two input methods\. A verified patch\./);
  assert.match(home,/A wrong AI choice does not become a wrong action\./);
  assert.match(realPage,/id="verified-source-repair"/);
  assert.ok(home.includes('https://youtu.be/wuN4Oib62Ow'),'Published showcase must link to the current competition video');
  assert.ok(!home.includes('YcwBGM8wLw4'),'Previous competition video must not appear');
  assert.ok(!home.includes('T0jx_ISLHcM'),'Retired video must not be linked from the showcase');
  assert.match(home,/Independent evidence and reproducibility/);
  assert.match(interaction,/Experience the barrier yourself/);
  assert.match(evidence,/embedded-reports/);
  assert.match(studio,/Reopen an existing journey/);
  assert.match(viewer,/Open a custom journey JSON report/);
  assert.match(realPage,/2 \/ 2 verified comparison cases/);
  assert.equal(realData.summary.verified,2);
  assert.equal(realData.summary.caseCount,2);
  assert.match(realPage,/Cross-domain task study/);assert.equal(domainData.summary.expectationsMet,6);assert.equal(domainData.summary.applications,3);
  assert.match(realPage,/From a real barrier to a verified patch/);
  assert.equal(sourceRepair.summary.status,'verified');assert.equal(sourceRepair.summary.gitApplyCheck,true);
  assert.equal(createHash('sha256').update(sourcePatch).digest('hex'),sourceRepair.provenance.patchSha256);
  assert.match(license,/MIT License/);
  assert.equal(fixture.fixtureCount,manifest.fixtureCases);
  assert.equal(custom.caseCount,manifest.customCases);
  assert.ok(historical.evaluations.length>=3);
  console.log(JSON.stringify({publicUrl:base.href,revision:manifest.revision,verifiedAssets:15,fixtureCases:manifest.fixtureCases,customCases:manifest.customCases},null,2));
  process.exit(0);
 }catch(e){last=e;console.warn('Public check attempt '+attempt+': '+e.message);if(attempt<15)await new Promise(r=>setTimeout(r,4000));}
}
throw last;
