function wonDigits(input) {
  const text = input.trim().replace(/원$/, '').trim();
  if (!/^[0-9,]*$/.test(text)) return null;
  const digits = text.replace(/,/g, '').replace(/^0+(?=\d)/, '');
  return Number.isSafeInteger(Number(digits)) ? digits : null;
}

function formatWonDigits(value) {
  return String(value ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

module.exports = { wonDigits, formatWonDigits };
