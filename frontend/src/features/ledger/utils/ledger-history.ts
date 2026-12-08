import type {IntegratedEntry,LedgerHistoryFilters} from '../types/integrated-ledger';

export function filterLedgerEntries(entries:IntegratedEntry[],filters:LedgerHistoryFilters) {
  return entries.filter(entry=>(filters.kind==='all'||entry.kind===filters.kind)
    &&(filters.source==='all'||entry.source===filters.source)
    &&(!filters.category||entry.kind==='expense'&&entry.category===filters.category));
}
