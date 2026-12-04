const currencies = [
  { value: 'KRW', label: '원화 (₩)', symbol: '₩', digits: 0 },
  { value: 'JPY', label: '엔화 (¥)', symbol: '¥', digits: 0 },
  { value: 'USD', label: '미국 달러 ($)', symbol: '$', digits: 2 },
  { value: 'VND', label: '베트남 동 (₫)', symbol: '₫', digits: 0 },
  { value: 'CNY', label: '중국 위안 (CNY)', symbol: 'CNY ', digits: 2 },
  { value: 'THB', label: '태국 바트 (฿)', symbol: '฿', digits: 2 },
  { value: 'PHP', label: '필리핀 페소 (₱)', symbol: '₱', digits: 2 },
  { value: 'TWD', label: '대만 달러 (NT$)', symbol: 'NT$', digits: 2 },
];
const validCurrency = value => typeof value === 'string' && /^[A-Z]{3}$/.test(value);
function currencyInfo(value) {
  const known = currencies.find(currency => currency.value === value);
  if (known) return known;
  let digits = 2;
  try { digits = new Intl.NumberFormat('en', { style: 'currency', currency: value }).resolvedOptions().maximumFractionDigits; } catch {}
  return { value, label: value, symbol: `${value} `, digits };
}
const currencyScale = value => 10n ** BigInt(currencyInfo(value).digits);
module.exports = { currencies, validCurrency, currencyInfo, currencyScale };
