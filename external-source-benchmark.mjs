import {auditSource} from './external-source-audit.mjs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root=resolve('third-party/kanban');
const revision='790b31b83b1de6a60d266ade7927e55f65006ee4';
const sourceFile='js/main.js';
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),revision);
assert.equal(git('status','--porcelain','--untracked-files=no'),'');
const heading='h2.card-title:text-is("EqualFlow validation")',renamed='h2.card-title:text-is("EqualFlow reviewed")';
const expect=(type,selector,before,equals)=>({type,selector,before,equals});
const create={label:'Create card',selector:'#add-card-text',kind:'text',value:'EqualFlow validation',commitKey:'Enter',expect:expect('visible',heading,false,true)};
const open={label:'Open card rename field',selector:heading,kind:'activate',key:'Enter',expect:expect('visible','input.card-title',false,true)};
const rename={label:'Change card title',selector:'input.card-title',kind:'text',value:'EqualFlow reviewed',expect:expect('value','input.card-title','EqualFlow validation','EqualFlow reviewed')};
const commit={label:'Leave editor and save title',selector:'#add-card-text',kind:'text',value:'',expect:expect('visible',renamed,false,true)};
const journey={title:'Kards / rename existing card',steps:[create,open,rename,commit],tabLimit:100};
const controls=[{title:'Kards / create card',steps:[create],tabLimit:100}];
const out=resolve('results/external-source');
const summary=await auditSource({root,sourceFile,journey,controls},out);
const provenance={upstream:'https://github.com/waterrmalann/kards',revision,license:'MIT',...summary,gitApplyCheck:false,trackedFilesUnchanged:git('status','--porcelain','--untracked-files=no')===''};
if(summary.status==='verified'){
 git('apply','--check',resolve(out,'verified.patch'));provenance.gitApplyCheck=true;
}
await writeFile(resolve(out,'upstream-summary.json'),JSON.stringify(provenance,null,2));
console.log(JSON.stringify(provenance,null,2));
assert.equal(summary.status,'verified');assert.equal(provenance.gitApplyCheck,true);assert.equal(provenance.trackedFilesUnchanged,true);
