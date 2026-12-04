const { validDateKey } = require('../../../shared/utils/calendar-dates');
const { isForeignCurrency, usableRate } = require('../utils/travel-expenses');

async function loadTravelRate(currency, date, { signal, fetchRate = globalThis.fetch, provider = 'ecb' } = {}) {
  if (!isForeignCurrency(currency) || !validDateKey(date)) throw Error('통화와 결제 날짜를 확인해 주세요.');
  const prefix = provider === 'ecb' ? '/providers/ecb' : '';
  const response = await fetchRate(`https://api.frankfurter.dev/v2${prefix}/rate/${currency.toLowerCase()}/krw?date=${date}`, { signal });
  if (!response.ok) throw Error('환율을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
  const result = await response.json();
  const quote = { currency, rate: String(result.rate ?? ''), rateDate: result.date, ...(provider === 'ecb' ? {} : { source: 'frankfurter' }) };
  if (result.base?.toUpperCase() !== currency || result.quote?.toUpperCase() !== 'KRW' || !usableRate(quote, currency, date))
    throw Error('결제 날짜에 적용할 기준 환율을 찾지 못했어요.');
  return quote;
}
// Existing trips retain ECB rates; newly configured trips use the broader reference feed.
const travelRateProvider = event => event.travelType === 'overseas' ? 'all' : 'ecb';
module.exports = { loadTravelRate, travelRateProvider };
