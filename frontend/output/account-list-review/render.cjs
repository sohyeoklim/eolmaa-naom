const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const React=require('react'),server=require('react-dom/server'),native=require('react-native-web'),ts=require('typescript');
const root=path.resolve(__dirname,'../..'),cache=new Map();
function load(file){
 file=path.resolve(file);if(!path.extname(file))file=['.tsx','.ts','.js'].map(ext=>file+ext).find(fs.existsSync);
 if(cache.has(file))return cache.get(file).exports;
 const mod={exports:{}};cache.set(file,mod);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const req=id=>{
  if(id==='react')return React;
  if(id==='react-native')return native;
  if(id==='@expo/vector-icons/Ionicons')return ({name,size,color})=>React.createElement('span',{'aria-hidden':true,style:{fontSize:size,color,width:size,display:'inline-block',flexShrink:0,textAlign:'center'}},name.includes('chevron')?'›':name.includes('flag')?'⚑':'◇');
  if(id.endsWith('/service-ui'))return {Result:({state,children})=>children(state.data)};
  return id.startsWith('.')?load(path.resolve(path.dirname(file),id)):require(id);
 };
 vm.runInThisContext('(function(require,module,exports){'+code+'\n})',{filename:file})(req,mod,mod.exports);return mod.exports;
}
const component=(name)=>load(path.join(root,'src',name));
const Settlement=component('features/settlement/components/AccountSettlementList.tsx').default;
const Group=component('features/group/components/GroupManagementCard.tsx').default;
const Consent=component('features/user/components/ConsentList.tsx').default;
const Articles=component('features/support/components/ArticleList.tsx');
const Blocks=component('features/moderation/components/BlockReportList.tsx').default;
const h=React.createElement,noop=()=>{},event={id:'g',name:'주말 친구들과 저녁 모임',start:'2026-12-11',expenses:[{},{}],readOnly:true};
const blockProps={busy:false,onUnblock:noop,blocks:{data:[{id:'b',nickname:'차단한 사용자',created_at:'2026-12-11'}]},reports:{data:[{id:'r',targetName:'저녁 모임의 신고 대상',groupName:'저녁 모임',reason:'privacy',status:'resolved',resolution:'확인 후 조치했어요.',created_at:'2026-12-11'}]}};
function Section({title,children}){return h('section',null,h('h2',null,title),children)}
function Preview(){return h('main',null,
 h(Section,{title:'내 정산 내역'},h(Settlement,{data:{receive:153300,pay:12000,items:[{id:'g',name:'주말 친구들과 저녁 모임',valid:true,receive:153300,pay:0},{id:'d',name:'아주 긴 모임 이름을 입력한 여행 모임의 정산 내역',valid:true,receive:0,pay:123456789,completed:false}]},onOpen:noop})),
 h(Section,{title:'내 모임 관리'},h(Group,{event,onOpen:noop,onManage:noop}),h(Group,{event:{...event,id:'p',readOnly:false,name:'가족 여행',type:'여행',settlementFinalized:true},onOpen:noop})),
 h(Section,{title:'약관 동의 관리'},h(Consent,{data:{documents:[{id:'t',type:'terms',required:true,version:'2026.12.01'},{id:'p',type:'privacy',required:true,version:'2026.12.01'},{id:'o',type:'optional_profile',required:false,version:'2026.12.01'}],acceptedDocumentIds:['t','p'],history:[]},busy:false,onRead:noop,onToggle:noop})),
 h(Section,{title:'자주 묻는 질문'},h(Articles.FaqFilters,{search:'',category:'',onSearch:noop,onSearchChange:noop,onCategory:noop}),h(Articles.default,{faq:true,opened:'',onToggle:noop,items:[{id:'1',title:'정산은 어떻게 하나요?',category:'정산 방법'},{id:'2',title:'모임에 참여한 사람에게 정산 결과를 공유하려면 어떻게 하나요?',category:'모임 생성 및 참여'}]})),
 h(Section,{title:'차단 및 신고 · 차단'},h(Blocks,blockProps)),
 h(Section,{title:'차단 및 신고 · 내 신고'},h(Blocks,{...blockProps,initialTab:'reports'}))
 )}
native.AppRegistry.registerComponent('Preview',()=>Preview);
const {element,getStyleElement}=native.AppRegistry.getApplication('Preview');
const body=server.renderToStaticMarkup(element),styles=server.renderToStaticMarkup(getStyleElement());
// Mirror the constrained ScrollView content container used by ServicePage.
const previewCss='<style>body{width:'+Number(process.argv[2]||320)+'px;max-width:100%}main{width:100%;min-width:0;box-sizing:border-box}section{min-width:0}</style>';
fs.writeFileSync(path.join(__dirname,'preview.html'),'<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+styles+'<style>@font-face{font-family:Pretendard;src:url(../../assets/fonts/Pretendard-Regular.otf)}@font-face{font-family:Pretendard-SemiBold;src:url(../../assets/fonts/Pretendard-SemiBold.otf)}body{margin:0;background:#f7f8f7}main{max-width:448px;margin:auto;padding:16px;background:white}section{margin-bottom:24px}h2{font:600 20px Pretendard,sans-serif;color:#1f2421;margin:4px 0 12px}</style><body>'+body+'</body></html>');
const outputPath=path.join(__dirname,'preview.html');fs.appendFileSync(outputPath,previewCss);
console.log('Rendered actual account components into output/account-list-review/preview.html');
