const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');

function runtime(width=390){
 const states=[];let cursor=0;
 const react={Fragment:'Fragment',createElement:(type,props,...children)=>({type,props:{...props,children}}),
  useState(initial){const index=cursor++;if(!(index in states))states[index]=initial;return [states[index],value=>{states[index]=typeof value==='function'?value(states[index]):value;}];},
  useRef:initial=>({current:initial}),useEffect(){},
 };
 const native={View:'View',Text:'Text',ScrollView:'ScrollView',Pressable:'Pressable',StyleSheet:{create:value=>value},useWindowDimensions:()=>({width})};
 const theme=load('../src/shared/theme/tokens.ts');
 function load(relative,imports={}){
  const file=path.resolve(__dirname,relative),exports={};
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  vm.runInNewContext(code,{exports,require:name=>{
   if(name in imports)return imports[name];
   if(name==='react')return react;
   if(name==='react-native')return native;
   if(name==='@expo/vector-icons/Ionicons')return 'Icon';
   if(name.endsWith('/theme/tokens'))return theme;
   throw Error('Unexpected import: '+name);
  }});
  return exports;
 }
 return {load,render(Component,props){cursor=0;return Component(props);}};
}
function nodes(tree,type){
 if(!tree||typeof tree!=='object')return [];
 return [...(tree.type===type?[tree.props]:[]),...(tree.props?.children||[]).flat(Infinity).flatMap(child=>nodes(child,type))];
}
const text=tree=>typeof tree==='string'?tree:typeof tree==='number'?String(tree):(tree?.props?.children||[]).flat(Infinity).map(text).join('');
function welcome(runtime){
 return runtime.load('../src/features/user/components/WelcomeScreen.tsx',{
  'react-native-safe-area-context':{SafeAreaView:'SafeAreaView'},'./ServiceHero':'ServiceHero','./ServiceGuideCard':'ServiceGuideCard','./SettlementGuide':'SettlementGuide',
  '../../../shared/components/ui':{Button:'Button'},'../../../shared/components/ui/BrandTitle':'BrandTitle',
  '../utils/service-guide':runtime.load('../src/features/user/utils/service-guide.ts'),
 }).default;
}

test('비로그인 첫 화면은 결과 중심의 장점 3개를 보여주고 가입·로그인 동작을 연결한다',()=>{
 for(const width of [320,1040]){
  const r=runtime(width),actions=[],tree=r.render(welcome(r),{onSignup:()=>actions.push('signup'),onLogin:()=>actions.push('login')});
  const hero=nodes(tree,'ServiceHero')[0];
  assert.equal(hero.wide,width>=900);
  const heroButtons=nodes(hero.actions,'Button');
  assert.equal(text({props:heroButtons[0]}),'가입하고 정산 시작하기');
  assert.equal(text({props:heroButtons[1]}),'이미 계정이 있나요? 로그인');
  heroButtons[0].onPress();heroButtons[1].onPress();nodes(tree,'Button')[0].onPress();
  assert.deepEqual(actions,['signup','login','signup']);
  const {welcomeBenefits}=r.load('../src/features/user/utils/service-guide.ts');
  for(const benefit of welcomeBenefits){assert.ok(text(tree).includes(benefit.title));assert.ok(text(tree).includes(benefit.description));}
  assert.equal(nodes(tree,'ServiceGuideCard').length,0);
  assert.equal(nodes(tree,'SettlementGuide').length,0);
 }
});

test('마이페이지 기능 설명은 상세 기능 5개와 정산 흐름을 유지하며 가입·로그인 버튼을 제거한다',()=>{
 const r=runtime(),Page=r.load('../src/pages/user/FeatureGuidePage.tsx',{'../../features/user/components/WelcomeScreen':'WelcomeScreen'}).default;
 const props=r.render(Page).props;
 assert.equal(props.mode,'member');
 const tree=r.render(welcome(r),{...props,onSignup:()=>assert.fail('회원에게 가입 유도 금지'),onLogin:()=>assert.fail('회원에게 로그인 유도 금지')});
 assert.equal(nodes(tree,'ServiceHero')[0].actions,null);
 assert.equal(nodes(tree,'Button').length,0);
 assert.equal(nodes(tree,'ServiceGuideCard').length,5);
 assert.equal(nodes(tree,'SettlementGuide').length,1);
 assert.ok(!nodes(tree,'SafeAreaView')[0].edges.includes('top'),'상단 여백은 기존 내비게이션 헤더가 처리한다');
});

test('기능 카드는 핵심 설명을 항상 보여주고 상세 설명을 펼쳤다가 접을 수 있다',()=>{
 const r=runtime(),feature=r.load('../src/features/user/utils/service-guide.ts').guideFeatures[0];
 const Card=r.load('../src/features/user/components/ServiceGuideCard.tsx',{'./ServiceGuidePreview':'Preview'}).default;
 let tree=r.render(Card,{feature,wide:false});
 assert.ok(text(tree).includes(feature.description));
 assert.ok(!text(tree).includes(feature.details[0][1]));
 assert.equal(nodes(tree,'Pressable')[0].accessibilityState.expanded,false);
 nodes(tree,'Pressable')[0].onPress();tree=r.render(Card,{feature,wide:false});
 assert.equal(nodes(tree,'Pressable')[0].accessibilityState.expanded,true);
 for(const [,description]of feature.details)assert.ok(text(tree).includes(description));
 nodes(tree,'Pressable')[0].onPress();tree=r.render(Card,{feature,wide:false});
 assert.ok(!text(tree).includes(feature.details[0][1]));
});

test('정산 안내는 정산 시작과 내역 조회를 합친 흐름으로 종료·확정·실제 송금을 구분한다',()=>{
 const r=runtime(),data=r.load('../src/features/user/utils/service-guide.ts');
 const Guide=r.load('../src/features/user/components/SettlementGuide.tsx',{'../utils/service-guide':data}).default;
 const content=text(r.render(Guide,{wide:false}));
 const steps=['모임 만들기','지출 등록','중간 정산 보기','정산하기','입금 확인','정산 완료'];
 let previous=-1;for(const step of steps){const next=content.indexOf(step,previous+1);assert.ok(next>previous,step);previous=next;}
 assert.match(content,/종료 후에는 지출과 멤버를 변경할 수 없어요/);
 assert.match(content,/확정 후에는 입금 확인을 취소할 수 없어요/);
 assert.match(content,/입금 확인 버튼으로 돈이 송금되지는 않아요/);
});

test('시작 화면은 기존 가입·로그인 경로를 유지하고 마이페이지는 기능 설명으로 연결한다',()=>{
 const r=runtime(),routes=[];
 const WelcomePage=r.load('../src/pages/user/WelcomePage.tsx',{'expo-router':{useRouter:()=>({push:value=>routes.push(value)}),useLocalSearchParams:()=>({})},'../../features/user/components/WelcomeScreen':'WelcomeScreen','../../features/user/utils/auth-return':require('../src/features/user/utils/auth-return')}).default;
 const props=r.render(WelcomePage).props;props.onSignup();props.onLogin();
 assert.deepEqual(routes.map(route=>[route.pathname,route.params.mode]),[['/sign-in','signup'],['/sign-in','login']]);
 const Account=r.load('../src/pages/user/AccountScreen.js',{
  'expo-application':{},'expo-constants':{expoConfig:{version:'1'}},'../../features/user/hooks/AuthProvider':{useAuth:()=>({session:{user:{}},endSession(){}})},
  '../../features/account/hooks/AccountProvider':{useAccount:()=>({pendingSaves:0})},'../../shared/components/workspace-ui':{s:{}},'../../shared/utils/workspace':{},
  '../../shared/components/ui/ToastProvider':{useToast:()=>()=>{}},'../../shared/components/service-ui':{ProfileAvatar:'ProfileAvatar',Result:'Result',Row:'Row'},
  '../../features/user/hooks/useService':{useService:()=>({})},
  '../../features/support/components/UserTestFeedback':'UserTestFeedback',
 }).default;
 const link=nodes(r.render(Account),'Row').find(row=>row.title==='기능 설명');
 assert.equal(link.route,'/feature-guide');
});

test('모든 미리보기는 예시임을 표시하고 실제 계정 데이터나 동작을 사용하지 않는다',()=>{
 const r=runtime(),data=r.load('../src/features/user/utils/service-guide.ts');
 const Preview=r.load('../src/features/user/components/ServiceGuidePreview.tsx',{
  '../utils/service-guide':data,'../../settlement/utils/settlement':require('../src/features/settlement/utils/settlement'),
 }).default;
 function expand(tree){
  if(Array.isArray(tree))return tree.map(expand);
  if(!tree||typeof tree!=='object')return tree;
  if(typeof tree.type==='function')return expand(tree.type(tree.props));
  return {...tree,props:{...tree.props,children:(tree.props.children||[]).flat(Infinity).map(expand)}};
 }
 for(const feature of ['hero','group','travel','ledger','friends','spending']){
  const tree=r.render(Preview,{feature});
  assert.match(text(tree),/예시 화면/);
  assert.equal(nodes(tree,'Pressable').length,0);
 }
 const hero=text(expand(r.render(Preview,{feature:'hero'})));
 for(const amount of ['60,000원','18,000원','12,000원','14,000원','20,000원'])assert.ok(hero.includes(amount),amount);
 assert.match(hero,/가람 → 나/);assert.match(hero,/나래 → 나/);assert.match(hero,/카톡/);
 const {people,expenses}=data.welcomeSettlementExample;
 const result=require('../src/features/settlement/utils/settlement').settle(people,expenses);
 assert.deepEqual(JSON.parse(JSON.stringify(result.transfers)),[{from:'garam',to:'me',amount:14000},{from:'narae',to:'me',amount:20000}]);
 assert.deepEqual(Array.from(people,person=>result.totals[person.id].owed),[26000,32000,32000]);
});

test('인증 경로·복귀 주소·모바일 폭과 가운데 제목을 루트 내비게이션에 연결한다',()=>{
 const r=runtime();let session=null,pathname='/groups',params={};
 const Stack=Object.assign(()=>null,{Screen:'StackScreen',Protected:'Protected'});
 const App=r.load('../src/App.tsx',{
  'expo-router':{Stack,usePathname:()=>pathname,useGlobalSearchParams:()=>params},'expo-font':{useFonts:()=>[true]},'expo-splash-screen':{preventAutoHideAsync:()=>Promise.resolve()},
  './shared/components/ui/ConfirmationProvider':'ConfirmationProvider','./features/user/utils/auth-return':require('../src/features/user/utils/auth-return'),
  './pages/layouts/page-metadata':require('../src/pages/layouts/page-metadata'),
  './shared/theme/branding':{APP_DISPLAY_NAME:'얼마 나옴'},'react-native-safe-area-context':{SafeAreaProvider:'SafeAreaProvider',SafeAreaView:'SafeAreaView'},
  'expo-status-bar':{StatusBar:'StatusBar'},'./features/user/hooks/AuthProvider':{AuthProvider:'AuthProvider',useAuth:()=>({session,restoring:false})},
  './features/account/hooks/AccountProvider':'AccountProvider','./features/notification/hooks/NotificationProvider':'NotificationProvider','./shared/components/feedback':{Loading:'Loading'},
  './shared/components/ui/ToastProvider':'ToastProvider','./features/user/components/AppVersionNotice':'AppVersionNotice',
  './features/expense/hooks/CategoryProvider':'CategoryProvider','./features/support/components/UserTestFeedback':'UserTestFeedback',
  '../assets/fonts/Pretendard-Regular.otf':{},'../assets/fonts/Pretendard-SemiBold.otf':{},'../assets/fonts/Pretendard-Bold.otf':{},
 }).default;
 let Root;
 for(const signedIn of [false,true]){
  session=signedIn?{token:'example'}:null;
  const appTree=r.render(App),auth=nodes(appTree,'AuthProvider')[0];
  const rootElement=auth.children[0].props.children.find(child=>typeof child?.type==='function');
  Root=rootElement.type;
  const protectedGroups=nodes(r.render(rootElement.type),'Protected');
  const memberGroup=protectedGroups.find(group=>nodes({props:group},'StackScreen').some(screen=>screen.name==='feature-guide'));
  const guestGroup=protectedGroups.find(group=>nodes({props:group},'StackScreen').some(screen=>screen.name==='welcome'));
  assert.equal(memberGroup.guard,signedIn);assert.equal(guestGroup.guard,!signedIn);
  assert.equal(nodes({props:memberGroup},'StackScreen').find(screen=>screen.name==='feature-guide').options.title,'기능 설명');
  const root=r.render(Root);
  assert.equal(nodes(root,Stack)[0].screenOptions.headerTitleAlign,'center');
  assert.ok(nodes(root,'View').some(view=>view.style?.maxWidth===(signedIn?480:undefined)));
 }
 session=null;pathname='/expense/meal';params={id:'meal',groupId:'dinner'};
 let guards=nodes(r.render(Root),'Protected');
 assert.equal(guards.find(group=>!group.guard).redirectTo.params.returnTo,'/expense/meal?groupId=dinner');
 session={token:'example'};pathname='/sign-in';params={returnTo:'/expense/meal?groupId=dinner'};
 guards=nodes(r.render(Root),'Protected');assert.equal(guards.find(group=>!group.guard).redirectTo,'/expense/meal?groupId=dinner');
});
