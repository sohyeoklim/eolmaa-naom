const number = value => /^\d+$/.test(String(value)) ? Number(value) : NaN;
const { itemAllocations } = require('../../settlement/utils/settlement');
const { validateRatios } = require('./ratio-split');
const { alcoholCategoryId, expenseCategory } = require('./expense-categories');
const {initialExpenseDate}=require('./expense-dates');

const EXPENSE_NAME_MAX=100;
const LARGE_EXPENSE_WON=10000000;
const expenseError = (field, message,details={}) => Object.assign(Error(message), { field,...details });

function createExpenseDraft(event,expense,{id,itemId,date,roundId}={}) {
  if(expense)return JSON.parse(JSON.stringify(expense));
  const people=event.people.map(person=>person.id);
  // Retain required legacy links without using historical round attendance as a new bill's default.
  const round=(event.rounds||[]).find(value=>value.id===(roundId||event.activeRoundId))||event.rounds?.[0];
  return {id,name:'',date:initialExpenseDate(event,date),payer:people[0],amount:'',
    ...(round?{roundId:round.id,attendanceSegmentId:round.segments?.at(-1)?.id}:{}),
    items:[{id:itemId,name:'',amount:'',mode:'equal',people,shares:{}}]};
}

const hasAlcoholSplit = draft => draft.alcoholSplit===true || draft.splitMode==='alcohol';
const baseSplitItems = draft => hasAlcoholSplit(draft)?draft.items.slice(0,-1):draft.items;
function alcoholParticipants(items) {
  return [...new Set(items.flatMap(item=>item.mode==='direct'
    ? Object.entries(item.shares||{}).filter(([,value])=>String(value).trim()!=='').map(([id])=>id)
    : (item.people||[]).filter(id=>!(item.exempt||[]).includes(id))))];
}
function migrateAlcoholDraft(draft) {
  return draft.splitMode==='alcohol'?{...draft,splitMode:undefined,alcoholSplit:true}:draft;
}
function replaceBaseSplitItems(draft,items,patch={}) {
  if(!hasAlcoholSplit(draft))return {...draft,...patch,items};
  const alcohol=draft.items.at(-1),people=alcoholParticipants(items);
  return {...migrateAlcoholDraft(draft),...patch,items:[...items,{...alcohol,people,exempt:(alcohol.exempt||[]).filter(id=>people.includes(id))}]};
}
function setAlcoholCondition(draft,enabled,item) {
  if(enabled===hasAlcoholSplit(draft))return draft;
  if(enabled)return {...draft,alcoholSplit:true,items:[...draft.items,{...item,name:'술값',mode:'equal',people:alcoholParticipants(draft.items),exempt:[]}]};
  const items=baseSplitItems(draft),simple=!['segments','menus'].includes(draft.splitMode)&&items.length===1&&items[0].mode!=='direct';
  return {...migrateAlcoholDraft(draft),alcoholSplit:undefined,items:items.map(value=>({...value,...(simple?{amount:draft.amount,...(value.name==='공동 비용'?{name:''}:{})}:{})}))};
}

function directShares(item) {
  return Object.fromEntries(Object.entries(item.shares || {})
    .filter(([, value]) => String(value).trim() !== '')
    .map(([id, value]) => [id, number(value)]));
}

function sumShares(shares) {
  const total = Object.values(shares).reduce((sum, value) => sum + value, 0);
  return Number.isSafeInteger(total) ? total : NaN;
}

function directItemTotal(item) {
  return sumShares(directShares(item));
}

// null means this draft uses another split mode; NaN retains invalid/overflow feedback.
function directExpenseTotal(draft) {
  const items=baseSplitItems(draft);
  if (draft.sponsored || !items.length || items.some(item => item.mode !== 'direct')) return null;
  const totals = items.map(directItemTotal);
  if(hasAlcoholSplit(draft))totals.push(String(draft.items.at(-1)?.amount??'').trim()===''?0:number(draft.items.at(-1).amount));
  const total = totals.reduce((sum, amount) => sum + amount, 0);
  return totals.every(Number.isSafeInteger) && Number.isSafeInteger(total) ? total : NaN;
}

function syncDirectTotal(draft, preserveEnteredAmount = false) {
  const total = directExpenseTotal(draft);
  if (preserveEnteredAmount || total === null || !Number.isSafeInteger(total)) return draft;
  return { ...draft, amount: String(total) };
}

function splitExpenseTotal(draft) {
  if (draft.sponsored || !['segments','menus'].includes(draft.splitMode)) return directExpenseTotal(draft);
  const values = draft.items.map(item => String(item.amount).trim() === '' ? 0 : number(item.amount));
  const total = values.reduce((sum, value) => sum + value, 0);
  return values.every(Number.isSafeInteger) && Number.isSafeInteger(total) ? total : NaN;
}
function syncSplitTotal(draft, preserveEnteredAmount = false) {
  const total = splitExpenseTotal(draft);
  return preserveEnteredAmount || total === null || !Number.isSafeInteger(total) ? draft : { ...draft, amount: String(total) };
}

function alcoholSplitItems(draft, total) {
  if (draft.category !== alcoholCategoryId) throw expenseError('category', '술자리 카테고리에서 술값 제외를 사용할 수 있어요.');
  const common = baseSplitItems(draft);
  const alcohol = draft.items.at(-1);
  const alcoholAmount = number(alcohol?.amount);
  const convertedAlcohol=draft.foreignPayment&&Number.isSafeInteger(alcohol?.foreignMinorAmount)&&alcohol.foreignMinorAmount>0&&alcohol.foreignMinorAmount<=draft.foreignPayment.minorAmount;
  if (!Number.isSafeInteger(alcoholAmount) || alcoholAmount < 0 || (!convertedAlcohol&&alcoholAmount===0)) throw expenseError('alcoholAmount', '술값을 0원보다 큰 정수로 입력해 주세요.');
  if (!Number.isSafeInteger(total) || alcoholAmount > total) throw expenseError('alcoholAmount', '술값은 총 결제 금액 이하여야 해요.');
  const people = alcoholParticipants(common);
  const exempt = alcohol.exempt || [];
  if (!people.length) throw expenseError('alcoholPeople', '함께 나눌 멤버를 한 명 이상 선택해 주세요.');
  if (!exempt.length) throw expenseError('alcoholMembers', '술을 마시지 않은 멤버를 선택해 주세요.');
  if (new Set(exempt).size !== exempt.length || exempt.some(id => !people.includes(id))) throw expenseError('alcoholMembers', '술을 마시지 않은 멤버는 함께 나눌 멤버 중에서 선택해 주세요.');
  if (people.every(id => exempt.includes(id))) throw expenseError('alcoholMembers', '술값을 나눌 멤버가 한 명 이상 있어야 해요.');
  const simple=!['segments','menus'].includes(draft.splitMode)&&common.length===1&&common[0].mode!=='direct';
  return [
    ...common.map(item=>({...item,name:item.name||(common.length===1?'공동 비용':''),...(simple?{amount:total-alcoholAmount}:{})})),
    { ...alcohol, id: alcohol.id, name: '술값', mode: 'equal', amount: alcoholAmount, people, exempt, shares: {} },
  ];
}

function normalizeExpense(draft) {
  const amount = number(draft.amount);
  const items = hasAlcoholSplit(draft) && !draft.sponsored ? alcoholSplitItems(draft, amount) : draft.items;
  return {
    ...draft,
    name: draft.name.trim(),
    amount,
    items: items.map(item => {
      const shares = directShares(item);
      return {
        ...item,
        ...(draft.splitMode==='menus'?{name:item.name?.trim()}:{}),
        amount: item.mode === 'direct' ? sumShares(shares) : number(item.amount),
        shares,
      };
    }),
  };
}

function directItems(items, order) {
  return items.map(item => {
    if (item.mode === 'direct') return item;
    let shares = {};
    try { shares = itemAllocations({ ...item, amount: number(item.amount) }, order); } catch {}
    return { ...item, mode: 'direct', shares };
  });
}

function validateExpenseDraft(draft, order) {
  const amount = number(draft.amount);
  if (String(draft.amount).trim() === '') throw expenseError('amount', '총 결제 금액을 입력해 주세요.');
  if (!Number.isSafeInteger(amount) || amount <= 0) throw expenseError('amount', '총 결제 금액은 0원보다 큰 정수로 입력해 주세요.');
  if (!order.includes(draft.payer)) throw expenseError('payer', '결제한 멤버를 선택해 주세요.');
  let laterError;
  try{validateExpenseSplit(draft,order,amount);}
  catch(error){if(error.field?.startsWith('alcohol')||error.field==='category')laterError=error;else throw error;}
  if (!draft.name.trim()) throw expenseError('name', '지출 이름을 입력해 주세요.');
  if(draft.name.trim().length>EXPENSE_NAME_MAX)throw expenseError('name',`지출 이름은 ${EXPENSE_NAME_MAX}자 이내로 입력해 주세요.`);
  if (!expenseCategory(draft.category,[],draft.categoryLabel).id) throw expenseError('category', '카테고리를 선택해 주세요.');
  if(laterError)throw laterError;
}
function validateExpenseSplit(draft,order,amount) {
  if (draft.sponsored) return;
  if (draft.splitMode === 'menus') {
    baseSplitItems(draft).forEach((item,index)=>{
      if(!item.name?.trim())throw expenseError('split',`메뉴 ${index+1}의 메뉴명을 입력해 주세요.`,{inputKey:`menu:${item.id}:name`});
      if(item.name.trim().length>EXPENSE_NAME_MAX)throw expenseError('split',`메뉴명은 ${EXPENSE_NAME_MAX}자 이내로 입력해 주세요.`,{inputKey:`menu:${item.id}:name`});
      const price=number(item.amount);
      if(!Number.isSafeInteger(price)||price<0||(!draft.foreignPayment&&price===0))throw expenseError('split',`${item.name}의 가격을 0원보다 큰 정수로 입력해 주세요.`,{inputKey:`menu:${item.id}:amount`});
      if(!(item.people||[]).some(id=>!(item.exempt||[]).includes(id)))throw expenseError('split',`${item.name}의 계산할 멤버를 한 명 이상 선택해 주세요.`);
    });
  }
  if (hasAlcoholSplit(draft)) {
    const items=normalizeExpense(draft).items;
    items.forEach(item=>{
      try{itemAllocations(item,order);}catch(error){throw expenseError(item.mode==='ratio'?'ratio':'split',error.message);}
    });
    if(items.reduce((sum,item)=>sum+item.amount,0)!==amount)throw expenseError('split','공동 비용과 술값의 합계가 총 결제 금액과 다릅니다.');
    return;
  }
  if (!draft.items.length) throw expenseError('split', '메뉴 또는 분배 항목을 추가해 주세요.');
  draft.items.forEach((item, index) => {
    const label = item.name?.trim() || `항목 ${index + 1}`;
    if (item.mode === 'direct') {
      const shares = directShares(item);
      if (!Object.keys(shares).length) throw expenseError('split', `${label}의 멤버별 부담액을 입력해 주세요.`);
      if (Object.values(shares).some(value => !Number.isSafeInteger(value) || value < 0)) throw expenseError('split', `${label}의 부담액을 올바른 정수로 입력해 주세요.`);
    } else if (item.mode === 'ratio') {
      if (!Number.isSafeInteger(number(item.amount)) || number(item.amount) < 0) throw expenseError('split', `${label}의 금액을 올바른 원 단위 정수로 입력해 주세요.`);
      try { validateRatios(item.ratios, item.people || [], order); }
      catch (error) { throw expenseError('ratio', error.message); }
    } else {
      if (String(item.amount).trim() === '') throw expenseError('split', `${label}의 금액을 입력해 주세요.`);
      if (!(item.people || []).some(id => !(item.exempt || []).includes(id))) throw expenseError('split', `${label}에서 함께 나눌 멤버를 한 명 이상 선택해 주세요.`);
    }
  });
}

module.exports = { EXPENSE_NAME_MAX,LARGE_EXPENSE_WON,normalizeExpense, directItemTotal, directExpenseTotal, syncDirectTotal, splitExpenseTotal, syncSplitTotal, directItems, validateExpenseDraft, expenseError, hasAlcoholSplit, baseSplitItems, alcoholParticipants, migrateAlcoholDraft, replaceBaseSplitItems, setAlcoholCondition, createExpenseDraft };
