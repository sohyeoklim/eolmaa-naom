const test=require('node:test'),assert=require('node:assert/strict');
const {component,all,text}=require('./component-harness.cjs');
function page(section,params={}) {
 const requests=[],routes=[],paths=[],reloads=[];
 const states={};
 const account={db:{events:[{id:'owner',name:'총무 모임',sharing:{id:'shared-owner'},people:[],expenses:[]},{id:'member',name:'참여 모임',readOnly:true,sharing:{id:'shared-member'},people:[],expenses:[]}]},flush:async()=>reloads.push('flush'),refreshAccount:async()=>reloads.push('account'),refreshSharing:async()=>reloads.push('sharing')};
 const imports={
  'react-native':{Text:'Text',View:'View',Image:'Image',Switch:'Switch',TextInput:'TextInput',Platform:{OS:'web'}},
  'expo-router':{useLocalSearchParams:()=>params,useRouter:()=>({push:route=>routes.push(route),replace:route=>routes.push(route)})},
  '../../features/user/hooks/AuthProvider':{useAuth:()=>({requestAccount:async(path,body)=>requests.push({path,body}),refreshUser:async()=>reloads.push('user')})},
  '../../features/account/hooks/AccountProvider':{useAccount:()=>account,useAccountRefreshBlock(){}},
  '../../shared/components/ui/ToastProvider':{useToast:()=>()=>{}},
  '../../shared/components/workspace-ui':{Button:'Button',Field:'Field',s:{}},
  '../../shared/components/service-ui':{Body:'Body',Result:'Result',Row:'Row'},
  '../../features/user/hooks/useService':{useService:path=>{paths.push(path);return states[path]||{data:[],reload:async()=>reloads.push(path)};}},
  '../../shared/utils/workspace':{confirm:(_title,_message,action)=>action()},
  '../../shared/utils/won':require('../src/shared/utils/won'),'../../shared/utils/display-date':require('../src/shared/utils/display-date'),
  '../../features/settlement/utils/settlement':require('../src/features/settlement/utils/settlement'),'../../features/group/utils/group-status':require('../src/features/group/utils/group-status'),
  '../../features/user/utils/account-page-titles':require('../src/features/user/utils/account-page-titles'),
  '../../features/support/components/ArticleList':{__esModule:true,default:'ArticleList',FaqFilters:'FaqFilters'},
  '../../shared/components/ui/CompactList':{CompactCard:'CompactCard',CompactLink:'CompactLink',EmptyMessage:'EmptyMessage',FilterChips:'FilterChips',compactStyles:{}},
 };
 const mocked=new Proxy(imports,{has:()=>true,get:(object,name)=>name in object?object[name]:String(name).split('/').at(-1)});
 const renderRoot=component(require.resolve('../src/pages/user/AccountPages.js'),mocked);
 return {requests,routes,paths,reloads,account,states,render(){const node=renderRoot({section});return node.type(node.props);}};
}
test('내 정산 상세 연결은 유지하고 사용하지 않는 과거 모임 조회를 요청하지 않는다',()=>{
 const h=page('settlements'),tree=h.render();const child=all(tree,'Result')[0].children[0]({items:[],receive:0,pay:0});
 child.props.onOpen('dinner');assert.equal(h.routes[0].pathname,'/settle/[id]');assert.equal(h.routes[0].params.id,'dinner');
 assert.deepEqual(h.paths,['/api/service/settlements']);
});
test('약관 읽기와 동의 변경은 기존 문서·API 계약과 계정 갱신을 유지한다',async()=>{
 const h=page('consents'),tree=h.render(),child=all(tree,'Result')[0].children[0]({documents:[],history:[],acceptedDocumentIds:[]});
 const doc={id:'terms',type:'terms',version:'v2'};child.props.onRead(doc);assert.equal(h.routes[0].params.version,'v2');
 await child.props.onToggle(doc,true);assert.equal(h.requests[0].path,'/api/service/consents');assert.equal(h.requests[0].body.consents[0].documentId,'terms');assert.equal(h.requests[0].body.consents[0].accepted,true);assert.ok(h.reloads.includes('user'));
});
test('모임 조회와 나가기는 올바른 공유 모임을 대상으로 하며 새로고침 전에 저장을 마친다',async()=>{
 const h=page('groups'),tree=h.render(),cards=all(tree,'GroupManagementCard');
 cards[0].onOpen();assert.equal(h.routes[0].params.id,'owner');await cards[1].onManage();
 assert.equal(h.requests[0].path,'/api/service/groups/shared-member/leave');assert.equal(h.reloads[0],'flush');assert.ok(h.reloads.includes('sharing'));
});
test('FAQ 검색과 분류 선택은 서버 검색어를 바꾸고 열린 답변을 초기화한다',()=>{
 const h=page('faq',{articleId:'q'});let tree=h.render();all(tree,'FaqFilters')[0].onSearchChange('  정산 방법  ');
 tree=h.render();all(tree,'FaqFilters')[0].onSearch();tree=h.render();assert.ok(h.paths.at(-1).includes('search='+encodeURIComponent('정산 방법')));
 all(tree,'FaqFilters')[0].onCategory('정산 방법');tree=h.render();assert.ok(h.paths.at(-1).includes('category='+encodeURIComponent('정산 방법')));
 const child=all(tree,'Result')[0].children[0]([]);assert.equal(child.props.opened,'');
});
test('신고 접수 후 내 신고 탭으로 이동하고 차단 해제는 해당 사용자만 처리한다',async()=>{
 const report=page('report',{groupId:'g'});let tree=report.render();all(tree,'Field')[0].onChangeText('신고 상세 내용');tree=report.render();
 const submit=all(tree,'Button').find(button=>text({props:button})==='신고 접수');await submit.onPress();
 assert.equal(report.routes[0].pathname,'/account/blocks');assert.equal(report.routes[0].params.tab,'reports');
 const h=page('blocks',{tab:'reports'}),view=h.render();assert.equal(view.props.initialTab,'reports');await view.props.onUnblock('target');
 assert.equal(h.requests[0].body.targetId,'target');assert.equal(h.requests[0].body.remove,true);assert.ok(h.reloads.includes('/api/service/blocks'));
});
