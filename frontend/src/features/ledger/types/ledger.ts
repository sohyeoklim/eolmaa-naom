export type LedgerKind = 'expense' | 'income';
export type LedgerEntry = {
  id: string; revision: number; kind: LedgerKind; amount: number;
  category: string; date: string; title: string; memo: string;
};
export type LedgerDraft = Omit<LedgerEntry, 'revision' | 'amount'> & {expectedRevision: number; amount: string};
