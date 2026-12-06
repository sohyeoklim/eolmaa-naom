const test=require('node:test'),assert=require('node:assert/strict');
const {foreignAlcoholDraft,foreignAlcoholTotal,seedForeignAlcoholDraft}=require('../src/features/expense/utils/foreign-alcohol');
const {normalizeExpense,validateExpenseDraft}=require('../src/features/expense/utils/expense-draft');
const {allocations}=require('../src/features/settlement/utils/settlement');
const {describeExpense}=require('../src/features/settlement/utils/settlement-summary');
const {convertToWon,formatForeignAmount}=require('../src/features/expense/utils/travel-expenses');
const order=['a','b','c'];
const payment=(currency='JPY',minorAmount=1000,rate='9.5')=>({currency,minorAmount,rate,rateDate:'2026-12-01'});
function draft(base={},alcohol={}){
 return {id:'bill',name:'저녁',payer:'a',category:'drinks',date:'2026-12-02',amount:'9500',alcoholSplit:true,items:[
  {id:'common',mode:'direct',amount:'',people:order,shares:{},foreignShares:{a:'300',b:'300',c:'200'},...base},
  {id:'alcohol',name:'술값',mode:'equal',amount:'',people:order,exempt:['c'],shares:{},foreignAmount:'200',...alcohol}]};
}
function saved(value,paid,previous){
 const result=foreignAlcoholDraft(value,paid,order,previous);
 validateExpenseDraft(result,order);
 return normalizeExpense(result);
}

test('해외 공동 비용과 술값을 현지 통화로 입력하고 술을 안 마신 멤버를 제외한다',()=>{
 const value=draft(),result=saved(value,payment());
 assert.equal(foreignAlcoholTotal(value,'JPY'),1000);
 assert.deepEqual(allocations(result,order),{a:3800,b:3800,c:1900});
 assert.equal(result.items[1].foreignMinorAmount,200);
 assert.equal(result.items[1].foreignAmount,undefined);
 assert.deepEqual(result.items[0].foreignShares,{a:300,b:300,c:200});
 assert.match(describeExpense(result,order.map(id=>({id,name:id}))).items[1],/술값 ¥200 → 1,900원/);
 const reopened=seedForeignAlcoholDraft(JSON.parse(JSON.stringify(result)),'JPY',1000);
 assert.equal(reopened.items[1].foreignAmount,'200');
 assert.deepEqual(allocations(saved(reopened,payment(),result),order),allocations(result,order));
 assert.equal(value.items[1].amount,'');
});

test('달러 소수 입력의 공동 비용·술값 반올림은 전체 원화 결제액과 일치한다',()=>{
 const paid=payment('USD',3,'1310.1');
 const result=saved(draft({foreignShares:{a:'0.01',b:'0.01',c:'0'}},{foreignAmount:'0.01'}),paid);
 assert.equal(result.amount,39);
 assert.equal(result.items.reduce((sum,item)=>sum+item.amount,0),39);
 assert.deepEqual(allocations(result,order),{a:20,b:19,c:0});
 assert.equal(seedForeignAlcoholDraft(result,'USD',3).items[1].foreignAmount,'0.01');
});

test('다양한 통화·환율·술값에서도 원화 및 멤버별 합계를 보존한다',()=>{
 for(const [currency,rate] of [['JPY','9.4489'],['USD','1310.1'],['VND','0.054']]){
  for(let total=11;total<210;total+=7)for(let alcohol=1;alcohol<=total;alcohol+=5){
   const common=total-alcohol,a=Math.floor(common/2),b=common-a;
   const result=saved(draft({foreignShares:{a:formatForeignAmount(currency,a,false),b:formatForeignAmount(currency,b,false),c:'0'}},
    {foreignAmount:formatForeignAmount(currency,alcohol,false)}),payment(currency,total,rate));
   assert.equal(result.amount,convertToWon(currency,total,rate));
   assert.equal(Object.values(allocations(result,order)).reduce((sum,value)=>sum+value,0),result.amount);
  }
 }
});

test('균등·비율 분할에서도 술값 입력은 외화이며 공동 비용에서만 술값을 뺀다',()=>{
 for(const mode of ['equal','ratio']){
  const result=saved(draft({mode,ratios:{a:'50',b:'30',c:'20'}},{foreignAmount:'200'}),payment());
  assert.equal(result.items[0].amount,7600);
  assert.deepEqual(allocations(result,order),mode==='equal'?{a:3484,b:3483,c:2533}:{a:4750,b:3230,c:1520});
 }
});

test('통화 소수 자릿수, 술값 상한과 공동 비용 합계를 검증한다',()=>{
 for(const value of ['','-1','1.5','1001'])assert.throws(()=>foreignAlcoholDraft(draft({}, {foreignAmount:value}),payment(),order),error=>error.field==='alcoholAmount');
 assert.throws(()=>foreignAlcoholDraft(draft({foreignShares:{a:'0.001'}},{foreignAmount:'0.01'}),payment('USD',3,'1310.1'),order),error=>error.field==='split');
 assert.throws(()=>foreignAlcoholDraft(draft({foreignShares:{a:'1'}}),payment(),order),/합계를 외화 결제 금액/);
 assert.ok(Number.isNaN(foreignAlcoholTotal(draft({}, {foreignAmount:'1.5'}),'JPY')));
});

test('원화로 입력했던 과거 해외 술값 분배는 재저장시 그대로 유지하고 변경시에만 재계산한다',()=>{
 const previous={...draft(),amount:9500,foreignPayment:payment(),items:[
  {id:'common',mode:'direct',amount:8001,people:order,shares:{a:3001,b:3000,c:2000},foreignShares:{a:999}},
  {id:'alcohol',name:'술값',mode:'equal',amount:1499,people:order,exempt:['c'],shares:{}}]};
 const reopened=seedForeignAlcoholDraft(previous,'JPY',1000);
 assert.equal(reopened.items[1].foreignAmount,'158');
 const result=saved(reopened,payment(),previous);
 assert.equal(result.items[0].amount,8001);assert.equal(result.items[1].amount,1499);
 assert.deepEqual(allocations(result,order),allocations(previous,order));
 const again=seedForeignAlcoholDraft(result,'JPY',1000);
 assert.deepEqual(allocations(saved(again,payment(),result),order),allocations(previous,order));
 const changed={...again,items:[{...again.items[0],foreignShares:{a:'300',b:'300',c:'200'}},{...again.items[1],foreignAmount:'200'}]};
 assert.deepEqual(allocations(saved(changed,payment(),result),order),{a:3800,b:3800,c:1900});
});

test('작은 과거 술값과 기존 원화 구간별 기록도 재저장할 때 보존한다',()=>{
 const previous={...draft(),amount:9500,foreignPayment:payment(),splitMode:'segments',items:[
  {id:'first',mode:'equal',name:'1차',amount:5000,people:order,shares:{}},
  {id:'second',mode:'direct',name:'2차',amount:4499,people:order,shares:{a:2000,b:2000,c:499}},
  {id:'alcohol',mode:'equal',amount:1,people:order,exempt:['c'],shares:{}}]};
 const reopened=seedForeignAlcoholDraft(previous,'JPY',1000);
 assert.equal(reopened.items.at(-1).foreignAmount,'1');
 assert.deepEqual(allocations(saved(reopened,payment(),previous),order),allocations(previous,order));
 const changed=clean(reopened);changed.items[0].amount=4000;
 assert.throws(()=>saved(changed,payment(),previous),/공동 비용 합계/);
 changed.items[0].amount=4992;
 assert.equal(saved(changed,payment(),previous).items[0].amount,4992);
 function clean(value){return JSON.parse(JSON.stringify(value));}
});
