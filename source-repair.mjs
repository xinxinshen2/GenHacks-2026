// A deliberately narrow HTML transformation for controlled fixtures.
// No arbitrary code generation, eval, or user-provided source execution.
export function proposeSourceRepair(html,target){
 if(typeof html!=='string'||!target||!['course','submit','option','confirm'].includes(target.id))return null;
 const matches=[...html.matchAll(/<div\b([^<>]*)>([^<>]*)<\/div>/gi)].filter(m=>{
  const attrs=m[1];
  return new RegExp('(?:^|\\s)id="'+target.id+'"(?:\\s|$)').test(attrs)&&/(?:^|\s)role="button"(?:\s|$)/.test(attrs);
 });
 if(matches.length!==1)return null;
 const m=matches[0];
 const attrs=m[1].replace(/\s+role="button"/g,'').replace(/\s+tabindex="[^"]*"/g,'');
 const replacement='<button'+attrs+' type="button">'+m[2]+'</button>';
 const patched=html.slice(0,m.index)+replacement+html.slice(m.index+m[0].length);
 return {operation:'replace-custom-button-with-native',target:target.id,original:m[0],replacement,html:patched};
}
