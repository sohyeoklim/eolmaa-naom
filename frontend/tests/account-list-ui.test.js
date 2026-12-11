const test=require('node:test'),assert=require('node:assert/strict');
const {component,all,text}=require('./component-harness.cjs');
const native={View:'View',Text:'Text',Pressable:'Pressable',TextInput:'TextInput',StyleSheet:{create:value=>value}};
const theme={colors:{},layout:{},radius:{},spacing:{},textStyles:{},typography:{size:{},line:{}}};
const compact={CompactCard:'CompactCard',CompactLink:'CompactLink',EmptyMessage:'EmptyMessage',FilterChips:'FilterChips',StatusBadge:'StatusBadge',compactStyles:{}};
function expandStateless(tree){
 if(!tree||typeof tree!=='object')return tree;
 if(typeof tree.type==='function')return expandStateless(tree.type(tree.props));
 return {...tree,props:{...tree.props,children:(tree.props?.children||[]).flat(Infinity).map(expandStateless)}};
}
const imports={
 'react-native':native,'@expo/vector-icons/Ionicons':'Icon',
 '../../../shared/components/ui/CompactList':compact,'../../../shared/components/ui/Button':'Button','../../../shared/components/ui/Avatar':'Avatar','../../../shared/components/ui/AmountText':'AmountText',
 '../../../shared/theme/tokens':theme,'../../../shared/utils/display-date':require('../src/shared/utils/display-date'),'../../../shared/utils/won':require('../src/shared/utils/won'),
 '../../../shared/components/service-ui':{Result:'Result'},'../utils/group-status':require('../src/features/group/utils/group-status')};

test('내 정산 목록은 필터별 빈 상태와 상세 이동을 유지하고 금액을 설명 문장으로 나열하지 않는다',()=>{
 const routes=[],render=component(require.resolve('../src/features/settlement/components/AccountSettlementList.tsx'),imports);
 const data={receive:15000,pay:0,items:[{id:'open',name:'진행 모임',valid:true,receive:15000,pay:0,completed:false},{id:'done',name:'완료 모임',valid:true,receive:0,pay:0,completed:true}]};
 const props={data,onOpen:id=>routes.push(id)};let tree=expandStateless(render(props));assert.equal(all(tree,'CompactCard').length,3);
 all(tree,'Pressable')[0].onPress();assert.deepEqual(routes,['open']);
 assert.ok(all(tree,'AmountText').some(amount=>amount.formattedValue==='15,000원'));
 const large=expandStateless(render({...props,data:{...data,items:[{...data.items[0],pay:123456789}]}}));assert.ok(all(large,'AmountText').some(amount=>amount.formattedValue==='123,456,789원'));
 all(tree,'FilterChips')[0].onChange('complete');tree=render(props);assert.equal(all(tree,'Pressable').length,1);assert.match(text(tree),/완료 모임/);assert.doesNotMatch(text(tree),/진행 모임/);
 tree=render({...props,data:{...data,items:[]}});assert.equal(all(tree,'EmptyMessage')[0].title,'완료된 정산이 없어요.');
});

test('모임 관리 카드는 조회와 권한 이전·나가기 동작을 구분하고 개인 모임에는 관리 버튼을 숨긴다',()=>{
 const calls=[],render=component(require.resolve('../src/features/group/components/GroupManagementCard.tsx'),imports);
 const event={id:'g',name:'모임',closed:false,expenses:[],start:'2026-12-11'};
 let tree=render({event,onOpen:()=>calls.push('open')});assert.equal(all(tree,'Button').length,0);all(tree,'Pressable')[0].onPress();
 tree=render({event:{...event,readOnly:true,closed:true},onOpen(){},onManage:()=>calls.push('leave'),busy:true});
 const leave=all(tree,'Button')[0];assert.equal(text({props:leave}),'나가기');assert.equal(leave.busy,true);assert.match(leave.accessibilityLabel,/모임 나가기/);leave.onPress();assert.deepEqual(calls,['open','leave']);
 assert.equal(all(tree,'StatusBadge')[0].label,'정산 중');
});

test('FAQ는 선택한 답변만 펼치고 카테고리·중요 상태를 짧게 표시한다',()=>{
 const changes=[],render=component(require.resolve('../src/features/support/components/ArticleList.tsx'),imports);
 const items=[{id:'q',title:'정산은 어떻게 하나요?',category:'정산 방법',body:'자세한 답변',pinned:true}];
 let tree=render({items,faq:true,opened:'',onToggle:id=>changes.push(id)});assert.doesNotMatch(text(tree),/자세한 답변/);
 const row=all(tree,'CompactLink')[0];assert.equal(row.expanded,false);row.onPress();assert.deepEqual(changes,['q']);
 tree=render({items,faq:true,opened:'q',onToggle:id=>changes.push(id)});assert.match(text(tree),/자세한 답변/);all(tree,'CompactLink')[0].onPress();assert.deepEqual(changes,['q','']);
});

test('약관 카드의 동의·철회와 문서 보기를 유지하고 동의 이력은 펼쳤을 때 실제 API 필드를 읽는다',()=>{
 const calls=[],render=component(require.resolve('../src/features/user/components/ConsentList.tsx'),imports);
 const doc={id:'terms',type:'terms',title:'약관',required:true,version:'v2',reconfirm:true};
 const props={data:{documents:[doc],acceptedDocumentIds:[],history:[{document_type:'terms',version:'v1',accepted_at:'2026-12-10T10:00:00Z',withdrawn_at:'2026-12-11T10:00:00Z'}]},busy:false,onRead:value=>calls.push(['read',value.id]),onToggle:(value,accepted)=>calls.push(['consent',value.id,accepted])};
 let tree=render(props);assert.ok(all(tree,'StatusBadge').some(badge=>badge.label==='재동의 필요'));assert.doesNotMatch(text(tree),/v1/);
 all(tree,'CompactLink')[0].onPress();all(tree,'Button')[0].onPress();assert.deepEqual(calls,[['read','terms'],['consent','terms',true]]);
 all(tree,'CompactLink').at(-1).onPress();tree=render(props);assert.match(text(tree),/v1/);assert.ok(all(tree,'StatusBadge').some(badge=>badge.label==='철회'));
 tree=render({...props,data:{...props.data,acceptedDocumentIds:['terms']}});all(tree,'Button')[0].onPress();assert.deepEqual(calls.at(-1),['consent','terms',false]);
});

test('차단·신고는 탭을 구분하고 대상·한글 사유·상태를 표시하며 처리 내용은 기본 접힘이다',()=>{
 const calls=[],render=component(require.resolve('../src/features/moderation/components/BlockReportList.tsx'),imports);
 const props={blocks:{data:[{id:'b',nickname:'차단 회원',created_at:'2026-12-11'}]},reports:{data:[{id:'r',targetName:'신고 대상',groupName:'저녁 모임',reason:'privacy',status:'resolved',resolution:'처리를 완료했어요.',created_at:'2026-12-11'}]},busy:false,onUnblock:id=>calls.push(id)};
 let tree=render(props);let result=all(tree,'Result')[0];let contents=result.children[0](props.blocks.data);
 all(contents,'Button')[0].onPress();assert.deepEqual(calls,['b']);assert.match(text(contents),/차단 회원/);
 all(tree,'FilterChips')[0].onChange('reports');tree=render(props);result=all(tree,'Result')[0];contents=result.children[0](props.reports.data);
 const report=all(contents,'CompactLink')[0];assert.equal(report.title,'신고 대상');assert.match(report.meta,/개인정보 노출/);assert.doesNotMatch(text(contents),/처리를 완료했어요/);
 report.onPress();tree=render(props);contents=all(tree,'Result')[0].children[0](props.reports.data);assert.match(text(contents),/처리를 완료했어요/);assert.match(text(contents),/저녁 모임/);
});
