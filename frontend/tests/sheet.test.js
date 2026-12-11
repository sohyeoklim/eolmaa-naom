const test=require('node:test'),assert=require('node:assert/strict');
const {component,all}=require('./component-harness.cjs');
test('긴 모달 본문과 닫기 헤더는 별도 영역이며 닫기·배경·기기 뒤로 가기가 같은 동작을 실행한다',()=>{
 let closed=0;const render=component(require.resolve('../src/shared/components/ui/Sheet.tsx'),{
  'react-native':{View:'View',Text:'Text',Modal:'Modal',KeyboardAvoidingView:'KeyboardAvoidingView',Pressable:'Pressable',Platform:{OS:'web'},StyleSheet:{create:value=>value,absoluteFill:{position:'absolute'}}},
  'react-native-safe-area-context':{useSafeAreaInsets:()=>({bottom:0})},'../../theme/tokens':{colors:{},layout:{},radius:{},spacing:{},textStyles:{}},'./Button':'Button','./ToastProvider':{ToastHost:'ToastHost'}});
 const tree=render({visible:true,title:'멤버 관리',onClose:()=>closed++,children:'멤버 목록'});
 const close=all(tree,'Button')[0];assert.equal(close.accessibilityLabel,'멤버 관리 닫기');close.onPress();
 all(tree,'Pressable')[0].onPress();all(tree,'Modal')[0].onRequestClose();assert.equal(closed,3);
 const views=all(tree,'View'),heading=views.find(value=>value.style?.zIndex===1),body=views.find(value=>Array.isArray(value.style)&&value.style[0]?.minHeight===0);
 assert.equal(heading.style.flexShrink,0);assert.equal(body.style[0].flexShrink,1);
 assert.ok(!heading.children.includes('멤버 목록'));assert.ok(body.children.includes('멤버 목록'));
});
