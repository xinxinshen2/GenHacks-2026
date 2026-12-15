import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {investigateJourney} from './journey.mjs';
const [input,output='results/custom-journey.json']=process.argv.slice(2);
if(!input){console.error('Usage: npm run audit -- journey.json [report.json]');process.exitCode=2;}
else{
 try{
  const report=await investigateJourney(JSON.parse(await readFile(input,'utf8')));
  await mkdir(dirname(output),{recursive:true});await writeFile(output,JSON.stringify(report,null,2));
  console.log(JSON.stringify({outcome:report.before.outcome,failedStep:report.before.failedStep?.label??null,repair:report.repair,report:output},null,2));
  if(report.before.planningTargetValid===false||(report.after?report.after.outcome!=='both-pass':report.before.outcome!=='both-pass'))process.exitCode=1;
 }catch(e){console.error(e.message);process.exitCode=2;}
}
