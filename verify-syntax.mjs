import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
let modules=0,scripts=0;
const check=(args,input,label)=>{
 const result=spawnSync(process.execPath,args,{input,encoding:'utf8'});
 assert.equal(result.status,0,label+'\n'+(result.stderr||result.error||''));
};
for(const path of files){
 if(path.endsWith('.mjs')){check(['--check',path],undefined,path);modules++;}
 if(path.startsWith('public/')&&path.endsWith('.html')){
  const html=await readFile(path,'utf8');
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){
   if(/\bsrc\s*=/.test(match[1])||/type\s*=\s*["']application\/json["']/i.test(match[1]))continue;
   if(!match[2].trim())continue;
   const mode=/type\s*=\s*["']module["']/i.test(match[1])?'module':'commonjs';
   check(['--input-type='+mode,'--check'],match[2],path+' inline script');scripts++;
  }
 }
}
console.log(JSON.stringify({modules,inlineScripts:scripts,status:'pass'}));
