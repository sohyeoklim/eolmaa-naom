const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');

function component(file,imports,globals={}){
  const slots=[];let cursor=0;
  const react={Fragment:'Fragment',createElement:(type,props,...children)=>({type,props:{...props,children}}),
    useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],next=>{slots[i]=typeof next==='function'?next(slots[i]):next;}];},
    useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});},useEffect(){},useCallback:fn=>fn};
  const exports={},source=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  vm.runInNewContext(source,{exports,Error,...globals,require(name){if(name==='react')return react;if(name in imports)return imports[name];throw Error('Unexpected import: '+name);}});
  return props=>{cursor=0;return exports.default(props);};
}
function all(tree,type){
  if(!tree||typeof tree!=='object')return [];
  return [...(tree.type===type?[tree.props]:[]),...(tree.props?.children||[]).flat(Infinity).flatMap(child=>all(child,type))];
}
function text(tree){
  if(tree===null||tree===undefined||typeof tree==='boolean')return '';
  if(typeof tree==='string'||typeof tree==='number')return String(tree);
  return (tree.props?.children||[]).flat(Infinity).map(text).join('');
}
module.exports={component,all,text};
