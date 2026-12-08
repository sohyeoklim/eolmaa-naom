const test=require('node:test'),assert=require('node:assert/strict');
const {component,all,text}=require('./component-harness.cjs');
const {formatWonAmount:won}=require('../src/shared/utils/won');
function card(){return component(require.resolve('../src/features/spending/components/SpendingSummaryCard.tsx'),{
  'react-native':{Pressable:'Pressable',View:'View',Text:'Text',StyleSheet:{create:value=>value}},
  '@expo/vector-icons/Ionicons':'Icon','../../../shared/components/ui':{AmountText:'Amount'},
  '../../../shared/theme/tokens':{colors:{},layout:{},radius:{},spacing:{},textStyles:{},typography:{}},
  '../../../shared/utils/won':{formatWonAmount:won},
});}
const props={source:'all',summary:{amount:1240000n,personalExpense:840000n,groupExpense:400000n,paid:1500000n,count:23,groupCount:3},
  range:{label:'이번 달',start:'2026-12-01',end:'2026-12-08',comparison:{label:'지난달 같은 기간',start:'2026-11-01',end:'2026-11-08'}},previous:{amount:1120000n}};

test('소비 요약은 총액·출처·증감·건수를 표시하고 집계 상세는 기본 접힘이다',()=>{
  const render=card(),tree=render(props),label=text(tree);
  assert.match(label,/전체 소비 금액/);assert.match(label,/개인 소비/);assert.match(label,/모임 내 부담/);assert.match(label,/120,000원 더 썼어요/);assert.match(label,/지출 23건 · 모임 3개/);
  assert.deepEqual(all(tree,'Amount').map(amount=>amount.formattedValue),['1,240,000원','840,000원','400,000원']);
  assert.doesNotMatch(label,/조회 기간|내가 결제한 금액|2026-11-01/);assert.equal(all(tree,'Pressable')[0].accessibilityState.expanded,false);
  all(tree,'Pressable')[0].onPress();const expanded=render(props);
  assert.match(text(expanded),/2026-12-01 ~ 2026-12-08/);assert.match(text(expanded),/2026-11-01 ~ 2026-11-08/);
  assert.match(text(expanded),/대신 결제한 금액/);assert.match(text(expanded),/수입과 정산 송수금/);
  assert.ok(all(expanded,'Amount').some(amount=>amount.formattedValue==='1,500,000원'));assert.ok(all(expanded,'Amount').some(amount=>amount.formattedValue==='1,120,000원'));
  all(expanded,'Pressable')[0].onPress();assert.doesNotMatch(text(render(props)),/조회 기간/);
});

test('0원·큰 정수·동일/감소 금액을 처리하며 출처 필터에서는 다른 출처 구성을 숨긴다',()=>{
  const zero=card()({...props,summary:{...props.summary,amount:0n,personalExpense:0n,groupExpense:0n},previous:{amount:0n}});
  assert.match(text(zero),/같아요/);const track=all(zero,'View').find(view=>view.accessibilityLabel?.startsWith('개인 소비'));assert.ok(track.children.every(child=>!child));
  const large=9007199254740991000n,huge=card()({...props,summary:{...props.summary,amount:large*2n,personalExpense:large,groupExpense:large},previous:{amount:large*2n+1n}});
  assert.equal(all(huge,'Amount')[0].formattedValue,won(large*2n));assert.match(text(huge),/1원 덜 썼어요/);
  const fractions=all(huge,'View').filter(view=>typeof view.style?.width==='string');assert.deepEqual(fractions.map(view=>view.style.width),['50%','50%']);
  const personal=card()({...props,source:'personal',previous:null,range:{...props.range,label:'전체 기간',comparison:null}});
  assert.match(text(personal),/개인 소비 금액/);assert.doesNotMatch(text(personal),/모임 내 부담|지난달|모임 3개/);
});
