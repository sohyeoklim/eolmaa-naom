const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {expenseFavoriteIds,toggleExpenseFavorite,expenseShortcuts}=require('../src/features/expense/utils/expense-categories');
const {createAccountStore}=require('../src/features/account/utils/account-store');
const {component,all,text}=require('./component-harness.cjs');
const custom=[{id:'c_pet',kind:'expense',label:'반려동물',archived:false},{id:'c_hidden',kind:'expense',label:'숨김',archived:true}];
const clean=value=>JSON.parse(JSON.stringify(value));

test('별표는 기본 3개에서 지정·해제하며 중복·숨긴 항목과 최대 개수를 검증한다',()=>{
 assert.deepEqual(expenseFavoriteIds(undefined),['meal','drinks','cafe']);
 assert.deepEqual(expenseFavoriteIds([]),[]);
 assert.deepEqual(expenseFavoriteIds(['meal','meal','c_pet','c_hidden','salary'],custom),['meal','c_pet']);
 assert.deepEqual(toggleExpenseFavorite(undefined,'meal'),['drinks','cafe']);
 assert.deepEqual(toggleExpenseFavorite(['meal'],'c_pet',custom),['meal','c_pet']);
 assert.throws(()=>toggleExpenseFavorite(undefined,'transport'),/3개/);
 assert.throws(()=>toggleExpenseFavorite([],'c_hidden',custom),/사용 가능한/);
 assert.throws(()=>toggleExpenseFavorite([],'salary'),/사용 가능한/);
 const shortcuts=expenseShortcuts(['meal','drinks','cafe'],'c_pet',custom);
 assert.deepEqual(shortcuts.map(item=>item.id),['meal','drinks','c_pet']);
 assert.deepEqual(expenseShortcuts([],'c_pet',custom).map(item=>item.id),['c_pet']);
});

function provider(account){
 const slots=[];let cursor=0;
 const react={createContext:()=>({Provider:'Provider'}),createElement:(type,props,...children)=>({type,props:{...props,children}}),
  useState(initial){const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return [slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];},
  useRef(initial){const index=cursor++;return slots[index]??(slots[index]={current:initial});},useEffect(){},useCallback:fn=>fn};
 const imports={'react-native':{},'../../user/hooks/AuthProvider':{useAuth:()=>({session:{token:'account'},requestAccount(){}})},
  '../api/categories':{categoriesApi:()=>({})},'../../account/hooks/AccountProvider':{useAccount:()=>account()},
  '../utils/expense-categories':require('../src/features/expense/utils/expense-categories')};
 const file=require.resolve('../src/features/expense/hooks/CategoryProvider.tsx'),exports={};
 const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInNewContext(source,{exports,Error,require:name=>name==='react'?react:imports[name]});
 return ()=>{cursor=0;return exports.default({children:null}).props.value;};
}

test('별표는 계정 저장 성공 뒤에 반영하고 실패·다른 계정의 기록과 지출은 섞이지 않는다',async()=>{
 let db,remote={friends:[],groups:[],events:[{id:'group',expenses:[{id:'dinner'}]}]},fail=false;
 const store=createAccountStore({request:async body=>{
  if(!body)return {revision:1,data:remote};
  if(fail)throw Error('offline');remote=clean(body.data);return {revision:2};
 },onData:value=>{db=value;},onError(){},onSaving(){}});
 await store.load();const read=provider(()=>({db,ready:true,commitAccount:store.commit}));
 await read().toggleFavorite('meal');assert.deepEqual(clean(read().favorites),['drinks','cafe']);
 assert.deepEqual(remote.events,[{id:'group',expenses:[{id:'dinner'}]}]);
 await read().toggleFavorite('transport');assert.deepEqual(remote.favoriteExpenseCategoryIds,['drinks','cafe','transport']);
 fail=true;await assert.rejects(read().toggleFavorite('cafe'),/offline/);
 assert.deepEqual(clean(read().favorites),['drinks','cafe','transport']);
 assert.deepEqual(clean(provider(()=>({db:{favoriteExpenseCategoryIds:['meal']},ready:true,commitAccount(){}}))().favorites),['meal']);
 store.dispose();
});

function picker(state,value){
 const changes=[],favorites=[];
 const render=component(require.resolve('../src/features/expense/components/CategoryPicker.tsx'),{
  'react-native':{View:'View',Text:'Text',Pressable:'Pressable',Modal:'Modal',FlatList:'FlatList',StyleSheet:{create:value=>value}},
  'react-native-safe-area-context':{useSafeAreaInsets:()=>({bottom:0})},'@expo/vector-icons/Ionicons':'Icon',
  '../../../shared/theme/tokens':{colors:{},layout:{},radius:{},spacing:{},textStyles:{}},
  '../../../shared/components/ui/Button':'Button','./CategoryManager':'CategoryManager',
  '../../../shared/components/feedback':{Banner:'Banner'},'../hooks/CategoryProvider':{useCategories:()=>({items:custom,favorites:['meal','drinks','cafe'],favoritesReady:true,
   toggleFavorite:async id=>favorites.push(id),...state})},'../utils/expense-categories':require('../src/features/expense/utils/expense-categories'),
 });
 return {tree:()=>render({value,onChange:id=>changes.push(id)}),changes,favorites};
}

test('즐겨찾기는 팝업 없이 선택하고 별표를 눌러도 이번 지출의 선택은 바뀌지 않는다',async()=>{
 const h=picker({},'meal');
 const modal=all(h.tree(),'Modal')[0];assert.equal(modal.visible,false);
 const quick=all(h.tree(),'Pressable').find(button=>button.accessibilityLabel==='술자리, 자주 쓰는 카테고리');
 quick.onPress();assert.deepEqual(h.changes,['drinks']);assert.equal(all(h.tree(),'Modal')[0].visible,false);
 all(h.tree(),'Pressable').find(button=>button.accessibilityLabel.startsWith('전체 카테고리 선택')).onPress();
 const tree=h.tree();assert.equal(all(tree,'Modal')[0].visible,true);
 const cell=all(tree,'FlatList')[0].renderItem({item:{id:'meal',label:'식사',icon:'restaurant',description:'식사'}});
 await all(cell,'Pressable').find(button=>button.accessibilityRole==='checkbox').onPress();
 assert.deepEqual(h.favorites,['meal']);assert.deepEqual(h.changes,['drinks']);
 assert.match(text({props:all(tree,'Modal')[0]}),/술과 안주가 포함된 지출은 ‘술자리’를 선택하세요/);
 const outside={...tree,props:{...tree.props,children:tree.props.children.flat(Infinity).filter(child=>child?.type!=='Modal')}};
 assert.doesNotMatch(text(outside),/소비 분석|술과 안주/);
 const waiting=picker({favoritesReady:false},'meal'),waitingCell=all(waiting.tree(),'FlatList')[0].renderItem({item:{id:'meal',label:'식사'}});
 assert.equal(all(waitingCell,'Pressable').find(button=>button.accessibilityRole==='checkbox').disabled,true);
});
