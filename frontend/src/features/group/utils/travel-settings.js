const { validCurrency } = require('../../expense/utils/currencies');
const { rateParts } = require('../../expense/utils/travel-expenses');

const travelCountries = [
  { value: 'JP', label: '일본', currency: 'JPY' },
  { value: 'VN', label: '베트남', currency: 'VND' },
  { value: 'CN', label: '중국', currency: 'CNY' },
  { value: 'US', label: '미국', currency: 'USD' },
  { value: 'TH', label: '태국', currency: 'THB' },
  { value: 'PH', label: '필리핀', currency: 'PHP' },
  { value: 'TW', label: '대만', currency: 'TWD' },
  { value: 'OTHER', label: '다른 나라 직접 입력' },
];

function selectTravelType(form, travelType) {
  return { ...form, travelType, travelCountry: '', travelCountryName: '', travelCurrency: 'KRW', travelRateMode: 'auto', travelManualRate: '' };
}
function selectTravelCountry(form, travelCountry) {
  const country = travelCountries.find(value => value.value === travelCountry);
  return { ...form, travelCountry, travelCountryName: '', travelCurrency: country?.currency || '', travelRateMode: travelCountry === 'OTHER' ? 'manual' : 'auto', travelManualRate: '' };
}
function travelSettings(form) {
  if (form.type !== '여행') return {};
  if (!['domestic', 'overseas'].includes(form.travelType)) throw Error('국내여행 또는 해외여행을 선택해 주세요.');
  if (form.travelType === 'domestic') return { travelType: 'domestic', travelCurrency: 'KRW' };
  const country = travelCountries.find(value => value.value === form.travelCountry);
  if (!country) throw Error('여행할 나라를 선택해 주세요.');
  const custom = country.value === 'OTHER';
  const name = custom ? String(form.travelCountryName || '').trim() : country.label;
  if (!name || name.length > 80) throw Error('나라 이름을 80자 이내로 입력해 주세요.');
  const currency = custom ? String(form.travelCurrency || '').trim().toUpperCase() : country.currency;
  if (!validCurrency(currency) || currency === 'KRW') throw Error('외화 통화 코드를 영문 3자로 입력해 주세요. 예: EUR');
  const mode = custom || form.travelRateMode === 'manual' ? 'manual' : 'auto';
  const rate = String(form.travelManualRate || '').trim();
  if (mode === 'manual' && !rateParts(rate)) throw Error('외화 1단위당 원화 환율을 0보다 크게 입력해 주세요. 소수점은 12자리까지 가능해요.');
  return { travelType: 'overseas', travelCountry: country.value, travelCountryName: name, travelCurrency: currency, travelRateMode: mode,
    ...(mode === 'manual' ? { travelManualRate: rate } : {}) };
}
function travelLabel(event) {
  if (event.type !== '여행' || !event.travelType) return event.type;
  return event.travelType === 'domestic' ? '국내여행' : `해외여행${event.travelCountryName ? ` · ${event.travelCountryName}` : ''}`;
}
module.exports = { travelCountries, selectTravelType, selectTravelCountry, travelSettings, travelLabel };
