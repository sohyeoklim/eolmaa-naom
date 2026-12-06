function wonDigits(input) {
  const text = input.trim().replace(/원$/, '').trim();
  if (!/^[0-9,]*$/.test(text)) return null;
  const digits = text.replace(/,/g, '').replace(/^0+(?=\d)/, '');
  return Number.isSafeInteger(Number(digits)) ? digits : null;
}

function formatWonDigits(value) {
  return String(value ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatWonAmount(value) {
  try {
    if(typeof value==='number'&&!Number.isSafeInteger(value))throw Error();
    return `${formatWonDigits(BigInt(value||0).toString())}원`;
  } catch { return '금액 확인 필요'; }
}

module.exports = { wonDigits, formatWonDigits, formatWonAmount };
