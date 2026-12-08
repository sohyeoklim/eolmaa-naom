const test=require('node:test'),assert=require('node:assert/strict');
const {component,all}=require('./component-harness.cjs');
const settings={invitation:true,group_change:false,settlement_request:true,settlement_complete:true,reminder:false,service_notice:true};
function form(){
 return component(require.resolve('../src/features/notification/components/NotificationSettingsForm.tsx'),{
  'react-native':{Switch:'Switch',Text:'Text',View:'View'},
  '../../../shared/components/workspace-ui':{Button:'Button',s:{}},
 });
}

test('알림 설정을 표시하고 변경한 항목만 반영해 서버 계약대로 저장한다',()=>{
 const render=form();let saved;
 const props={value:settings,onSave:value=>{saved=value;},busy:false};
 let tree=render(props),switches=all(tree,'Switch');
 assert.equal(switches.length,6);
 assert.deepEqual(switches.map(item=>item.value),Object.values(settings));
 switches.find(item=>item.accessibilityLabel==='모임 변경').onValueChange(true);
 tree=render(props);all(tree,'Button')[0].onPress();
 assert.deepEqual(JSON.parse(JSON.stringify(saved)),{...settings,group_change:true});
 assert.equal(settings.group_change,false);
});

test('저장 중에는 모든 알림 설정 변경을 비활성화한다',()=>{
 const tree=form()({value:settings,onSave:()=>{},busy:true});
 assert.ok(all(tree,'Switch').every(item=>item.disabled));
 assert.equal(all(tree,'Button')[0].busy,true);
});
