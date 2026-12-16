// Deliberately constrained JavaScript source transformation, not arbitrary code generation.
import {parse} from 'acorn';
const lit=(n,v)=>n?.type==='Literal'&&n.value===v;
const ident=(n,v)=>n?.type==='Identifier'&&n.name===v;
const member=(n,o,p)=>n?.type==='MemberExpression'&&!n.computed&&ident(n.object,o)&&ident(n.property,p);
const call=(n,o,p)=>n?.type==='CallExpression'&&member(n.callee,o,p);
const expression=n=>n?.type==='ExpressionStatement'?n.expression:null;
const nonNative=new Set(['h1','h2','h3','h4','h5','h6','div','span','label','p','li','i']);
function walk(node,visit){
 if(!node||typeof node.type!=='string')return;
 visit(node);
 for(const [k,v] of Object.entries(node)){
  if(k==='start'||k==='end'||k==='loc')continue;
  if(Array.isArray(v))v.forEach(x=>walk(x,visit));else if(v&&typeof v==='object')walk(v,visit);
 }
}
export function proposeExternalSourceRepair(source,evidence){
 if(typeof source!=='string'||source.length>2_000_000||!evidence?.barrier||evidence.outcome!=='keyboard-barrier'||evidence.mouse?.pass!==true)return {status:'unsupported',reason:'Requires a measured mouse-success keyboard-barrier report'};
 const s=evidence.failedStep,c=s?.control;
 if(!c||s.kind!=='activate'||c.disabled||c.tabIndex>=0||!nonNative.has(c.tag?.toLowerCase())||!String(s.reason).includes('Target not reached within'))return {status:'unsupported',reason:'Only non-native sequential-focus exclusion with an observed activation step is supported'};
 // The DOM selector must identify a literal tag/class creation site. No arbitrary selector-to-code inference.
 const match=/^([a-z][a-z0-9]*)\.([A-Za-z_][\w-]*)(?::text-is\("(?:[^"\\]|\\.)*"\))?$/.exec(s.target);
 if(!match||match[1]!==c.tag.toLowerCase())return {status:'unsupported',reason:'No supported literal tag/class mapping'};
 let ast;try{ast=parse(source,{ecmaVersion:'latest',sourceType:'script'});}catch{return {status:'unsupported',reason:'Source is not a supported classic JavaScript script'};}
 const tag=match[1],className=match[2],gesture=s.mouseAction==='double-click'?'dblclick':'click';
 const candidates=[];
 walk(ast,block=>{
  if(!['BlockStatement','Program'].includes(block.type))return;
  const statements=block.body;
  for(let i=0;i<statements.length;i++){
   const d=statements[i];
   if(d.type!=='VariableDeclaration'||d.kind==='var'||d.declarations.length!==1)continue;
   const decl=d.declarations[0],v=decl.id?.name;
   if(!v||!call(decl.init,'document','createElement')||!lit(decl.init.arguments[0],tag))continue;
   // Require the same local binding, a matching classList.add, and one existing handler.
   let classFound=false,unsafe=false;const handlers=[];
   for(const st of statements.slice(i+1)){
    const e=expression(st);
    if(!e)continue;
    if(e.type==='AssignmentExpression'&&member(e.left,v,'tabIndex'))unsafe=true;
    if(e.type!=='CallExpression'||e.callee.type!=='MemberExpression')continue;
    const m=e.callee;
    if(!m.computed&&ident(m.property,'add')&&member(m.object,v,'classList')&&e.arguments.some(a=>lit(a,className)))classFound=true;
    if(call(e,v,'setAttribute')&&['role','tabindex','aria-disabled','aria-hidden'].some(k=>lit(e.arguments[0],k)))unsafe=true;
    if(call(e,v,'addEventListener')){
     if(['keydown','keyup','keypress'].some(k=>lit(e.arguments[0],k)))unsafe=true;
     if(lit(e.arguments[0],gesture)&&['ArrowFunctionExpression','FunctionExpression'].includes(e.arguments[1]?.type)&&!e.arguments[1].async&&!e.arguments[1].generator)handlers.push(st);
    }
   }
   if(classFound&&!unsafe&&handlers.length===1)candidates.push({v,at:handlers[0].end});
  }
 });
 if(candidates.length!==1)return {status:'unsupported',reason:'Expected one unambiguous matching local source creation site',matches:candidates.length};
 const {v,at}=candidates[0];
 const indent=/^[ \t]*/.exec(source.slice(source.lastIndexOf('\n',at-1)+1,at))[0];
 const activation=gesture==='click'?v+'.click();':v+'.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, view: window }));';
 const lines=[
 '// EqualFlow candidate: expose the existing activation handler to keyboard users.',
 v+'.tabIndex = 0;',
 v+'.setAttribute("role", "button");',
 v+'.addEventListener("keydown", (event) => {',
 '    if (event.defaultPrevented || event.repeat || event.target !== '+v+') return;',
 '    if (event.key === "Enter" || event.key === " ") {',
 '        event.preventDefault();',
 '        '+activation,
 '    }',
 '});'
 ];
 const addition='\n'+lines.map(l=>indent+l).join('\n');
 const patched=source.slice(0,at)+addition+source.slice(at);
 try{parse(patched,{ecmaVersion:'latest',sourceType:'script'});}catch{return {status:'unsupported',reason:'Generated source did not parse'};}
 return {status:'candidate',operation:'literal-dom-activation-source-bridge',gesture,tag,className,variable:v,offset:at,addition,patched,reason:'Unique literal creation site and existing mouse activation handler; must independently replay before acceptance'};
}
