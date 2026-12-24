const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const routerRoot=path.dirname(require.resolve('expo-router/package.json'));

function evaluate(file,imports,transpile=false){
 let source=fs.readFileSync(file,'utf8');
 if(transpile)source=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true},fileName:file}).outputText;
 const exports={};
 vm.runInNewContext(source,{exports,module:{exports},__DEV__:false,require:name=>{if(name in imports)return imports[name];throw Error('Unexpected dependency: '+name);}});
 return exports;
}

function appScreens(){
 const Tabs=Object.assign(()=>null,{Screen:'TabScreen'});
 const react={createElement:(type,props,...children)=>({type,props:{...props,children}}),Fragment:'Fragment',useState:value=>[value,()=>{}],useEffect:()=>{}};
 const module=evaluate(path.join(__dirname,'../src/pages/layouts/BottomTabs.js'),{
  react,'expo-router':{Tabs,useRouter:()=>({}),usePathname:()=>'/groups'},
  '../../features/group/components/CreateGroupSheet':'CreateGroupSheet','../../features/group/components/CreateGroupButton':'CreateGroupButton','../../features/friend/components/MemberFriendRequests':'MemberFriendRequests',
  'react-native':{Keyboard:{},Platform:{OS:'android'},Pressable:'Pressable',StyleSheet:{create:value=>value,flatten:styles=>Object.assign({},...styles)},Text:'Text',View:'View'},
  'react-native-safe-area-context':{useSafeAreaInsets:()=>({bottom:0})},'@expo/vector-icons/Ionicons':'Ionicons',
  '../../shared/components/ui/ScreenHeader':'ScreenHeader','../../shared/theme/tokens':{colors:{},layout:{},radius:{},spacing:{},typography:{size:{}}},
  '../../features/account/hooks/AccountProvider':{useAccountRefreshBlock:()=>{}},
  '../../features/notification/hooks/NotificationProvider':{useNotifications:()=>({notifications:{unread:0}})},
  '../../features/notification/api/device-notifications':{},
  '../../features/notification/utils/ledger-notification':require('../src/features/notification/utils/ledger-notification'),
 },true);
 const tree=module.default(),tabs=tree.props.children.find(child=>child?.type===Tabs);
 return tabs.props.children.map(child=>child.props);
}

// Use the installed Router's real screen processor and redirect hook, with navigation effects captured.
function sdkScreens(screens){
 let processScreens;
 evaluate(path.join(routerRoot,'build/layouts/TabsClient.js'),{
  '../link/Link':{},'../react-navigation/bottom-tabs/navigators/createBottomTabNavigator':{},'../react-navigation/native':{},
  '../standard-navigation':{integrateWithRouter:(_navigator,_router,options)=>{processScreens=options.processScreens;return {}; }},
  '../standard-navigation/appendMissingPlaceholderTabRoutes':{},'./createBaseTabProps':{},'../react-navigation/bottom-tabs':{},
 });
 return processScreens(screens);
}

function focusedResult(screens,name){
 const redirects=[],routes=screens.map(screen=>({name:screen.name,key:screen.name}));
 const descriptors=Object.fromEntries(screens.map(screen=>[screen.name,{routeSource:'layout',options:screen.options}]));
 const module=evaluate(path.join(routerRoot,'build/standard-navigation/useVisibleTabsWithRedirect.js'),{
  react:{use:()=>null,useMemo:fn=>fn(),useEffect:fn=>fn()},'../Route':{useRouteNode:()=>({contextKey:'/(tabs)/_layout'})},
  '../constants':{NOT_FOUND_ROUTE_NAME:'+not-found'},'../global-state/routingQueueContext':{useEnqueueRoutingIntent:()=>intent=>redirects.push(intent)},
  '../global-state/useRouterActions':{useRouterActions:()=>({})},'../layouts/GuardContext':{useResolvedGuard:()=>undefined},
  '../layouts/blockedRoutes':{useBlockedReplacements:()=>undefined},
  '../link/preview/PreviewRouteContext':{useIsPreview:()=>false},'../matchers':{},'../react-navigation/core/useNavigationState':{},
  '../react-navigation/native':{useIsFocused:()=>true},'../react-navigation/routers/TabRouter':{TabActions:{replace:name=>({type:'REPLACE',payload:{name}})}},
  '../routeNode':{getValidInitialRouteName:()=>undefined},'../utils/orderRoutesByRouteNames':{orderRoutesByRouteNames:routes=>routes},
 });
 const result=module.useVisibleTabsWithRedirect({routes,routeNames:routes.map(route=>route.name),focusedRouteKey:name,descriptors,navigatorKey:'tabs'});
 return {result,redirects};
}

test('installed Router redirects an explicitly hidden friends route to groups',()=>{
 const screens=appScreens().map(screen=>screen.name==='friends'?{...screen,options:{hidden:true}}:screen);
 const {redirects}=focusedResult(sdkScreens(screens),'friends');
 assert.equal(redirects.length,1);assert.equal(redirects[0].payload.action.payload.name,'groups');
});

test('supported Router hides an href:null tab button while keeping its route reachable',()=>{
 const screens=sdkScreens(appScreens().map(screen=>screen.name==='friends'?{...screen,options:{href:null}}:screen));
 const {result,redirects}=focusedResult(screens,'friends');
 assert.equal(redirects.length,0);
 assert.equal(result.visibleRoutes[result.focusedIndex].name,'friends');
 assert.equal(screens.find(screen=>screen.name==='friends').options.tabBarButton(),null);
});

test('friends, entry and legacy activity routes remain reachable without redirecting to groups',()=>{
 const screens=sdkScreens(appScreens());
 for(const name of ['friends','register','activity']){
  const {result,redirects}=focusedResult(screens,name);
  assert.equal(redirects.length,0,name);assert.equal(result.visibleRoutes[result.focusedIndex].name,name);
 }
});

test('friends replaces home in the center while secondary routes add no blank buttons',()=>{
 const screens=sdkScreens(appScreens());
 const buttons=screens.filter(screen=>screen.options.tabBarItemStyle?.display!=='none').map(screen=>screen.name);
 assert.deepEqual(Array.from(buttons),['groups','ledger','friends','spending','account']);
 for(const name of ['index','register','activity'])assert.equal(screens.find(screen=>screen.name===name).options.tabBarButton(),null);
});
