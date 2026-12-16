const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {all}=require('./component-harness.cjs');
const {createConfirmationStore}=require('../src/shared/utils/confirmation-store');

function host(defaultStore){
 const slots=[],effects=[];let cursor=0;
 const react={Fragment:'Fragment',createElement:(type,props,...children)=>({type,props:{...props,children}}),
  useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],value=>{slots[i]=value;}];},
  useEffect(effect,deps){const i=cursor++,previous=slots[i];if(!previous||deps.some((value,j)=>value!==previous.deps[j])){
   effects.push(()=>{previous?.cleanup?.();slots[i]={deps,cleanup:effect()};});
  }}};
 const imports={'react':react,
  'react-native':{Modal:'Modal',Pressable:'Pressable',ScrollView:'ScrollView',Text:'Text',View:'View',StyleSheet:{create:styles=>styles}},
  '../../theme/tokens':{colors:{},layout:{},radius:{},spacing:{},textStyles:{}},'./Button':'Button','./ToastProvider':{ToastHost:'ToastHost'},
  '../../utils/confirmation-store':{confirmationStore:defaultStore}};
 const file=require.resolve('../src/shared/components/ui/ConfirmationProvider.tsx'),exports={};
 const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInNewContext(source,{exports,require:name=>{if(name in imports)return imports[name];throw Error('Unexpected import: '+name);}});
 return {render(props){cursor=0;const tree=exports.default(props);while(effects.length)effects.shift()();return tree;},
  unmount(){for(const slot of slots)slot?.cleanup?.();}};
}

test('지출 모달의 로컬 확인창만 열리고 확인·기기 뒤로 가기는 해당 요청만 처리한다',async()=>{
 const root=createConfirmationStore(),local=createConfirmationStore(),rootHost=host(root),localHost=host(root);
 const rootProps={scope:'account:expense'},localProps={scope:'group',store:local};
 rootHost.render(rootProps);localHost.render(localProps);let calls=0;
 const canceled=local.request('균등으로 다시 나눌까요?','메뉴 입력을 초기화해요.',()=>{calls++;});
 assert.equal(all(rootHost.render(rootProps),'Modal')[0].visible,false);
 let tree=localHost.render(localProps);assert.equal(all(tree,'Modal')[0].visible,true);
 all(tree,'Modal')[0].onRequestClose();assert.equal(await canceled,false);assert.equal(calls,0);
 const accepted=local.request('비율로 나눌까요?','분배 항목을 하나로 합쳐요.',()=>{calls++;});
 tree=localHost.render(localProps);await all(tree,'Button')[1].onPress();assert.equal(await accepted,true);assert.equal(calls,1);
 assert.equal(all(localHost.render(localProps),'Modal')[0].visible,false);
 rootHost.unmount();localHost.unmount();
});

test('로컬 확인창은 화면을 떠날 때 취소되며 이전 지출의 작업을 나중에 실행하지 않는다',async()=>{
 const root=createConfirmationStore(),local=createConfirmationStore(),view=host(root);let calls=0;
 view.render({scope:'first',store:local});
 const result=local.request('삭제','설명',()=>{calls++;});view.unmount();
 assert.equal(await result,false);await local.accept();assert.equal(calls,0);
});
