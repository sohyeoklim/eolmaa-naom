const { validDateKey } = require('../../../shared/utils/calendar-dates');
const { formatWonDigits } = require('../../../shared/utils/won');
const { currencies, validCurrency, currencyInfo, currencyScale } = require('./currencies');

const travelCurrencies = currencies;
const isForeignCurrency = currency => validCurrency(currency) && currency !== 'KRW';
const travelCurrencyOf = (event, expense) => {
  if (event.type !== '여행') return 'KRW';
  const currency = expense ? expense.foreignPayment?.currency : event.travelCurrency;
  return isForeignCurrency(currency) ? currency : 'KRW';
};
const maxAmount = BigInt(Number.MAX_SAFE_INTEGER);
const day = 86400000;
const utcDay = date => Date.parse(`${date}T00:00:00Z`);

function previousRateDate(date) {
  if (!validDateKey(date)) return '';
  const previous = new Date(utcDay(date) - day).toISOString().slice(0, 10);
  return validDateKey(previous) ? previous : '';
}

function parseForeignAmount(input, currency) {
  if (!isForeignCurrency(currency)) return null;
  const text = String(input ?? '').trim().replace(/,/g, '');
  const digits = currencyInfo(currency).digits;
  const match = new RegExp(digits ? `^(\\d{1,16})(?:\\.(\\d{0,${digits}}))?$` : '^(\\d{1,16})$').exec(text);
  if (!match) return null;
  const [, whole, fraction = ''] = match;
  const minor = BigInt(whole) * currencyScale(currency) + BigInt(fraction.padEnd(digits, '0') || '0');
  return minor <= maxAmount ? Number(minor) : null;
}

function formatForeignAmount(currency, minorAmount, grouped = true) {
  const minor = BigInt(minorAmount);
  const scale = currencyScale(currency), decimals = currencyInfo(currency).digits;
  const whole = minor / scale;
  const digits = grouped ? formatWonDigits(whole) : String(whole);
  return decimals ? `${digits}.${String(minor % scale).padStart(decimals, '0')}` : digits;
}

function foreignMoney({ currency, minorAmount }) {
  return `${currencyInfo(currency).symbol}${formatForeignAmount(currency, minorAmount)}`;
}

function travelDisplayCurrencies(event) {
  if (event.type !== '여행') return ['KRW'];
  const currency = travelCurrencyOf(event);
  if (isForeignCurrency(currency)) return ['KRW', currency];
  const recorded = new Set(event.expenses.map(expense => expense.foreignPayment?.currency));
  return ['KRW', ...new Set([...travelCurrencies.map(option => option.value), ...recorded].filter(value => isForeignCurrency(value) && recorded.has(value)))];
}

const magnitude = amount => {
  const integer = BigInt(amount);
  return integer < 0n ? -integer : integer;
};

function originalForeignPayment(expense, currency) {
  const payment = expense.foreignPayment;
  return payment?.currency === currency && Number.isSafeInteger(payment.minorAmount) && payment.minorAmount > 0 ? payment : null;
}

function travelDisplayRate(expenses, currency) {
  let foreign = 0n, won = 0n;
  for (const expense of expenses) {
    const payment = originalForeignPayment(expense, currency);
    if (!payment || !Number.isSafeInteger(expense.amount) || expense.amount <= 0) continue;
    foreign += BigInt(payment.minorAmount);
    won += BigInt(expense.amount);
  }
  return won > 0n ? { foreign, won } : null;
}

function travelAmountDisplay(currency, rate, fallbackRate) {
  const foreign = isForeignCurrency(currency);
  const fallback = rateParts(fallbackRate);
  const conversion = rate || (fallback && { won: fallback.numerator, foreign: fallback.scale * currencyScale(currency) });
  const minor = amount => {
    const value = magnitude(amount);
    if (value === 0n) return 0n;
    return conversion ? (2n * value * conversion.foreign + conversion.won) / (2n * conversion.won) : null;
  };
  const formatMinor = amount => amount === null ? `${currencyInfo(currency).symbol}—` : foreignMoney({ currency, minorAmount: amount });
  const format = amount => foreign ? formatMinor(minor(amount)) : `${formatWonDigits(magnitude(amount))}원`;
  const expenseAmount = expense => {
    const payment = originalForeignPayment(expense, currency);
    return payment ? BigInt(payment.minorAmount) : minor(expense.amount);
  };
  const total = expenses => {
    if (!foreign) return format(expenses.reduce((sum, expense) => sum + BigInt(expense.amount), 0n));
    let sum = 0n;
    for (const expense of expenses) {
      const amount = expenseAmount(expense);
      if (amount === null) return formatMinor(null);
      sum += amount;
    }
    return formatMinor(sum);
  };
  const net = (expense, amount, personId) => {
    if (!foreign) return format(amount);
    const payment = originalForeignPayment(expense, currency);
    if (!payment) return format(amount);
    const original = BigInt(payment.minorAmount);
    if (personId && !expense.sponsored && expense.items?.length && expense.items.every(item => item.mode === 'direct' && item.foreignShares)) {
      const share = expense.items.reduce((sum, item) => sum + BigInt(item.foreignShares[personId] || 0), 0n);
      return formatMinor(expense.payer === personId ? original - share : share);
    }
    const expenseWon = BigInt(expense.amount);
    return formatMinor((2n * magnitude(amount) * original + expenseWon) / (2n * expenseWon));
  };
  const share=(expense,amount,personId)=>{
    if(foreign&&originalForeignPayment(expense,currency)&&personId&&!expense.sponsored&&expense.items?.length&&expense.items.every(item=>item.mode==='direct'&&item.foreignShares))
      return formatMinor(expense.items.reduce((sum,item)=>sum+BigInt(item.foreignShares[personId]||0),0n));
    return net(expense,amount);
  };
  return { format, total, net, share };
}

function rateParts(value) {
  const match = /^(\d{1,9})(?:\.(\d{1,12}))?$/.exec(String(value ?? ''));
  if (!match) return null;
  const [, whole, fraction = ''] = match;
  const numerator = BigInt(whole + fraction);
  return numerator > 0n ? { numerator, scale: 10n ** BigInt(fraction.length) } : null;
}

function convertToWon(currency, minorAmount, rate) {
  const parts = rateParts(rate);
  if (!isForeignCurrency(currency) || !Number.isSafeInteger(minorAmount) || minorAmount <= 0 || !parts) return null;
  const divisor = parts.scale * currencyScale(currency);
  const converted = (2n * BigInt(minorAmount) * parts.numerator + divisor) / (2n * divisor);
  return converted > 0n && converted <= maxAmount ? Number(converted) : null;
}

function allocateRemainders(weights, denominator, total) {
  const amounts = weights.map(weight => weight / denominator);
  let remaining = total - amounts.reduce((sum, amount) => sum + amount, 0n);
  const sorted = weights.map((weight, index) => ({ index, remainder: weight % denominator }))
    .sort((a, b) => a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1);
  for (const { index } of sorted) {
    if (remaining === 0n) break;
    amounts[index]++;
    remaining--;
  }
  return amounts;
}

function readForeignShares(item, currency) {
  const shares = Object.entries(item.foreignShares || {})
    .filter(([, value]) => String(value).trim() !== '')
    .map(([id, value]) => [id, parseForeignAmount(value, currency)]);
  if (shares.some(([, amount]) => amount === null)) throw Error('멤버별 부담액을 결제 통화에 맞게 입력해 주세요.');
  return shares;
}

function foreignDirectTotal(items, currency) {
  try {
    const total = items.flatMap(item => readForeignShares(item, currency)).reduce((sum, [, amount]) => sum + BigInt(amount), 0n);
    return total <= maxAmount ? Number(total) : NaN;
  } catch { return NaN; }
}

// Older foreign expenses and other split modes already have amounts in won.
function seedForeignShares(items, currency, minorAmount) {
  const entries = items.flatMap((item, index) => Object.entries(item.shares || {})
    .filter(([, amount]) => Number.isSafeInteger(Number(amount)) && String(amount).trim() !== '' && Number(amount) >= 0)
    .map(([id, amount]) => ({ index, id, weight: BigInt(Number(amount)) })));
  const totalWon = entries.reduce((sum, entry) => sum + entry.weight, 0n);
  const totals = items.map(() => []);
  if (Number.isSafeInteger(minorAmount) && minorAmount > 0 && totalWon > 0n) {
    const amounts = allocateRemainders(entries.map(entry => entry.weight * BigInt(minorAmount)), totalWon, BigInt(minorAmount));
    entries.forEach((entry, index) => totals[entry.index].push([entry.id, amounts[index]]));
  }
  return items.map((item, index) => ({ ...item, foreignShares: Object.fromEntries(
    (item.foreignShares ? Object.entries(item.foreignShares) : totals[index]).map(([id, amount]) => [id, formatForeignAmount(currency, amount, false)])) }));
}

function foreignDirectItems(items, payment, order, previous, targetWon) {
  const { currency, minorAmount, rate } = payment;
  const won = targetWon ?? convertToWon(currency, minorAmount, rate);
  if (!Number.isSafeInteger(won) || won < 0 || (targetWon === undefined && !won) || !rateParts(rate)) throw Error('외화 결제 금액과 환율을 확인해 주세요.');
  const position = new Map(order.map((id, index) => [id, index]));
  const shares = items.map(item => readForeignShares(item, currency));
  if (shares.some(values => !values.length)) throw Error('각 항목에서 멤버별 부담액을 입력해 주세요.');
  const entries = shares.flatMap((values, index) => values.map(([id, amount]) => ({ id, amount, index })));
  if (entries.some(entry => !position.has(entry.id))) throw Error('금액을 나눌 멤버를 확인해 주세요.');
  const total = entries.reduce((sum, entry) => sum + BigInt(entry.amount), 0n);
  if (total !== BigInt(minorAmount)) throw Error('멤버별 부담액의 합계를 외화 결제 금액에 맞춰 주세요.');

  const existing = previous?.foreignPayment;
  if (existing?.minorAmount === minorAmount && existing.currency === currency && existing.rate === rate && previous.amount === won
    && previous.items.length === items.length && previous.items.every(item => item.mode === 'direct')) {
    const seeded = seedForeignShares(previous.items, currency, minorAmount);
    const unchanged = shares.every((values, index) => {
      const original = new Map(readForeignShares(seeded[index], currency));
      return items[index].id === seeded[index].id && values.length === original.size && values.every(([id, amount]) => original.get(id) === amount);
    });
    if (unchanged) return items.map((item, index) => ({ ...item, shares: previous.items[index].shares,
      foreignShares: Object.fromEntries(shares[index]) }));
  }

  // Allocate the won remainder once across the receipt, including when it has multiple items.
  const parts = rateParts(rate);
  const divisor = parts.scale * currencyScale(currency);
  entries.sort((a, b) => position.get(a.id) - position.get(b.id) || a.index - b.index);
  const converted = allocateRemainders(entries.map(entry => BigInt(entry.amount) * parts.numerator), divisor, BigInt(won));
  const byItem = items.map(() => []);
  entries.forEach(({ id, index }, entry) => byItem[index].push([id, Number(converted[entry])]));
  return items.map((item, index) => ({ ...item, shares: Object.fromEntries(byItem[index]), foreignShares: Object.fromEntries(shares[index]) }));
}

function usableRate(payment, currency, date) {
  return payment?.currency === currency && rateParts(payment.rate) && validDateKey(payment.rateDate) && payment.rateDate <= date;
}

function savedTravelRate(expenses, edited, currency, date) {
  if (edited?.date === date && usableRate(edited.foreignPayment, currency, date)) return edited.foreignPayment;
  return expenses.find(expense => expense.date === date && usableRate(expense.foreignPayment, currency, date))?.foreignPayment;
}

function manualTravelRate(event, currency, date) {
  return event.travelRateMode === 'manual' && event.travelCurrency === currency && rateParts(event.travelManualRate) && validDateKey(date)
    ? { currency, rate: event.travelManualRate, rateDate: date, source: 'manual' } : null;
}

function rateDescription(quote) {
  const source = quote.source === 'manual' ? '직접 입력' : quote.source === 'frankfurter' ? 'Frankfurter 기준 환율' : 'Frankfurter ECB';
  return `${quote.rateDate} 적용 · 1 ${quote.currency} = ${quote.rate}원 · ${source}`;
}

function applyTravelTotal(draft, amount) {
  const [item] = draft.items;
  const items = !['segments', 'alcohol', 'menus'].includes(draft.splitMode) && draft.items.length === 1 && item.mode !== 'direct'
    ? [{ ...item, amount }] : draft.items;
  return { ...draft, amount, items };
}

function seedForeignMenuDraft(draft,currency) {
  return {...draft,items:draft.items.map(item=>({...item,foreignAmount:formatForeignAmount(currency,item.foreignMinorAmount,false)}))};
}

function foreignMenuTotal(draft,currency) {
  const values=draft.items.map(item=>String(item.foreignAmount??'').trim()===''?0:parseForeignAmount(item.foreignAmount,currency));
  const total=values.reduce((sum,value)=>sum+(value??NaN),0);
  return Number.isSafeInteger(total)?total:NaN;
}

function foreignMenuDraft(draft,payment) {
  const {currency,minorAmount,rate}=payment;
  const amounts=draft.items.map((item,index)=>{
    const value=parseForeignAmount(item.foreignAmount,currency);
    if(value===null||value<=0)throw Object.assign(Error(`${item.name||`메뉴 ${index+1}`}의 가격을 ${currency} 단위로 0보다 크게 입력해 주세요.`),{field:'split'});
    return value;
  });
  if(amounts.reduce((sum,value)=>sum+BigInt(value),0n)!==BigInt(minorAmount))throw Object.assign(Error('메뉴 가격 합계를 외화 결제 금액에 맞춰 주세요.'),{field:'split'});
  const won=convertToWon(currency,minorAmount,rate),parts=rateParts(rate);
  if(!won||!parts)throw Object.assign(Error('외화 결제 금액과 환율을 확인해 주세요.'),{field:'amount'});
  const converted=allocateRemainders(amounts.map(value=>BigInt(value)*parts.numerator),parts.scale*currencyScale(currency),BigInt(won));
  return {...draft,amount:String(won),foreignPayment:payment,items:draft.items.map(({foreignAmount,...item},index)=>({...item,amount:Number(converted[index]),foreignMinorAmount:amounts[index]}))};
}

function travelExpenseSections(event, expenses) {
  const sections = new Map();
  const start = utcDay(event.start);
  for (const expense of [...expenses].sort((a, b) => String(a.date).localeCompare(String(b.date)))) {
    const date = expense.date;
    let key = date;
    let title = date;
    if (!validDateKey(date)) { key = '~unknown'; title = '날짜 확인 필요'; }
    else if (validDateKey(event.start) && date < event.start) { key = 'before'; title = '출발 전 결제'; }
    else if (validDateKey(event.end) && date > event.end) { key = 'after'; title = '여행 종료 후 결제'; }
    else if (Number.isFinite(start)) title = `${(utcDay(date) - start) / day + 1}일차 · ${date}`;

    if (!sections.has(key)) sections.set(key, { key, title, data: [], wonTotal: 0n, foreignTotals: {}, rates: {} });
    const section = sections.get(key);
    section.data.push(expense);
    section.wonTotal += BigInt(expense.amount);
    const payment = expense.foreignPayment;
    if (isForeignCurrency(payment?.currency) && Number.isSafeInteger(payment.minorAmount) && payment.minorAmount > 0) {
      section.foreignTotals[payment.currency] = (section.foreignTotals[payment.currency] || 0n) + BigInt(payment.minorAmount);
      if (key === date && usableRate(payment, payment.currency, date)) section.rates[payment.currency] ??= payment;
    }
  }
  return [...sections.values()];
}

module.exports = { travelCurrencies, isForeignCurrency, travelCurrencyOf, parseForeignAmount, formatForeignAmount, foreignMoney, convertToWon,
  savedTravelRate, manualTravelRate, previousRateDate, rateDescription, usableRate, rateParts, applyTravelTotal, travelExpenseSections, foreignDirectTotal, seedForeignShares, foreignDirectItems,
  travelDisplayCurrencies, travelDisplayRate, travelAmountDisplay, allocateRemainders, seedForeignMenuDraft, foreignMenuTotal, foreignMenuDraft };
