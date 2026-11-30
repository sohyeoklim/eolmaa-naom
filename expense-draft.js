const number = value => /^\d+$/.test(String(value)) ? Number(value) : NaN;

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

function normalizeExpense(draft) {
  return {
    ...draft,
    name: draft.name.trim(),
    amount: number(draft.amount),
    items: draft.items.map(item => {
      const shares = directShares(item);
      return {
        ...item,
        amount: item.mode === 'direct' ? sumShares(shares) : number(item.amount),
        shares,
      };
    }),
  };
}

module.exports = { normalizeExpense, directItemTotal };
