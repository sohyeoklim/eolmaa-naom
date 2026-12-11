const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {component,all,text}=require('./component-harness.cjs');
const {displayDate,relativeDate}=require('../src/shared/utils/display-date');
const {pageTitle}=require('../src/pages/layouts/page-metadata');
const native={View:'View',Text:'Text',Pressable:'Pressable',StyleSheet:{create:value=>value}};
const theme={colors:{positive:'green',negative:'orange',textPrimary:'neutral',error:'red',primary:'green'},typography:{size:{},line:{}},layout:{avatarSmall:28},radius:{},spacing:{}};
test('날짜 전용 값은 시차 없이 표시하고 날짜·시각·알림 상대시간은 같은 규칙을 쓴다',()=>{
 assert.equal(displayDate('2026-12-09'),'2026.12.09');assert.equal(displayDate('2026-12-09',{short:true}),'12월 9일');
 assert.equal(displayDate('2026-02-30'),'');assert.equal(displayDate('invalid'),'');
 const date=new Date(2026,11,10,9,5,59);assert.equal(displayDate(date,{time:true}),'2026.12.10 09:05');
 assert.equal(relativeDate(date,date.getTime()+180000),'3분 전');assert.equal(relativeDate(date,date.getTime()+7200000),'2시간 전');
});
test('화면마다 제목을 구분하고 인증·지출 수정과 마이페이지 하위 화면도 구별한다',()=>{
 assert.equal(pageTitle('/groups'),'모임');assert.equal(pageTitle('/sign-in',{mode:'signup'}),'회원가입');
 assert.equal(pageTitle('/expense/new',{expenseId:'e'}),'지출 수정');assert.equal(pageTitle('/account/security'),'로그인 및 보안');
 assert.equal(require('../app.json').expo.web.lang,'ko');
});
test('원화는 원으로 통일하고 0원은 중립색, 실제 받을 돈은 초록으로 표시한다',()=>{
 const render=component(require.resolve('../src/shared/components/ui/AmountText.tsx'),{'react-native':native,'../../theme/tokens':theme,'../../utils/won':require('../src/shared/utils/won')});
 let tree=render({value:30000});assert.equal(text(tree),'30,000원');
 tree=render({value:0,tone:'negative'});assert.equal(all(tree,'Text')[0].style[2].color,'neutral');
 tree=render({value:0,formattedValue:'15,000원',tone:'positive'});assert.equal(all(tree,'Text')[0].style[2].color,'green');
});
test('아바타를 제한해도 전체 멤버 수를 설명하고 생략한 수를 +N으로 표시한다',()=>{
 const file=require.resolve('../src/shared/components/ui/Avatar.tsx'),exports={};
 const react={createElement:(type,props,...children)=>({type,props:{...props,children}})};
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
 vm.runInNewContext(code,{exports,require:name=>name==='react'?react:name==='react-native'?native:theme});
 const people=['가람','나래','다온'].map((name,i)=>({id:String(i),name}));
 const tree=exports.AvatarStack({people,maxVisible:2});assert.match(text(tree),/\+1/);assert.match(tree.props.accessibilityLabel,/멤버 3명/);
 assert.ok(tree.props.accessibilityLabel.includes('다온'));
});
