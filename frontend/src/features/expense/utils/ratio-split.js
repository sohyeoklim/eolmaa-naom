// Store percentages as entered; calculate with integer hundredths of a percent.
function ratioUnits(value) {
  const text = String(value ?? '').trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  const units = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(units) && units >= 0 && units <= 10000 ? units : null;
}

function equalRatios(ids) {
  if (!ids.length) return {};
  const base = Math.floor(10000 / ids.length), rest = 10000 % ids.length;
  return Object.fromEntries(ids.map((id, index) => [id, String((base + (index < rest ? 1 : 0)) / 100)]));
}

function validateRatios(ratios, ids, order = ids) {
  if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => !order.includes(id))) throw Error('비율로 나눌 멤버를 한 명 이상 선택해 주세요.');
  if (Object.keys(ratios || {}).some(id => !ids.includes(id))) throw Error('선택한 멤버의 비율만 입력해 주세요.');
  const units = ids.map(id => ratioUnits(ratios?.[id]));
  if (units.some(value => value === null)) throw Error('모든 멤버의 비율을 0~100% 사이, 소수 둘째 자리까지 입력해 주세요.');
  if (units.reduce((sum, value) => sum + value, 0) !== 10000) throw Error('비율의 합계를 100%로 맞춰 주세요.');
}

function ratioAllocations(amount, ratios, ids, order = ids) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw Error('비율로 분배할 금액을 올바른 원 단위 정수로 입력해 주세요.');
  validateRatios(ratios, ids, order);
  const sorted = order.filter(id => ids.includes(id));
  const parts = sorted.map((id, index) => {
    const product = BigInt(amount) * BigInt(ratioUnits(ratios[id]));
    return { id, index, amount: Number(product / 10000n), remainder: Number(product % 10000n) };
  });
  const remaining = amount - parts.reduce((sum, part) => sum + part.amount, 0);
  const priority = [...parts].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let index = 0; index < remaining; index++) priority[index].amount++;
  return Object.fromEntries(parts.map(part => [part.id, part.amount]));
}

// While editing, show each valid percentage without silently normalizing it.
function ratioPreview(amount, ratios, ids, order = ids) {
  if (!Number.isSafeInteger(amount) || amount < 0) return {};
  try { return ratioAllocations(amount, ratios, ids, order); } catch {}
  return Object.fromEntries(ids.map(id => {
    const units = ratioUnits(ratios?.[id]);
    return [id, units === null ? null : Number((BigInt(amount) * BigInt(units) + 5000n) / 10000n)];
  }));
}

function fillRemainingRatios(ratios,ids) {
  const empty=ids.filter(id=>String(ratios?.[id]??'').trim()==='');
  if(!empty.length)return null;
  const filled=ids.filter(id=>!empty.includes(id)).map(id=>ratioUnits(ratios[id]));
  if(filled.some(value=>value===null))return null;
  const remaining=10000-filled.reduce((sum,value)=>sum+value,0);
  if(remaining<0)return null;
  const base=Math.floor(remaining/empty.length),rest=remaining%empty.length;
  return Object.fromEntries(ids.map(id=>[id,empty.includes(id)?String((base+(empty.indexOf(id)<rest?1:0))/100):ratios[id]]));
}
module.exports = { ratioUnits, equalRatios, validateRatios, ratioAllocations, ratioPreview,fillRemainingRatios };
