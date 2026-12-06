import type {AuthState} from '../../user/types/auth';
import type {LedgerEntry} from '../types/ledger';

export function ledgerApi(request:AuthState['requestAccount'], token:string) {
  const root = '/api/ledger/entries';
  return {
    month: (month:string):Promise<{items:LedgerEntry[]}> => request(`${root}?month=${encodeURIComponent(month)}`, null, token),
    spending: (start:string, end:string):Promise<{items:LedgerEntry[]}> => request(`/api/ledger/spending?end=${encodeURIComponent(end)}${start ? `&start=${encodeURIComponent(start)}` : ''}`, null, token),
    get: (id:string):Promise<LedgerEntry> => request(`${root}/${encodeURIComponent(id)}`, null, token),
    save: (entry:Omit<LedgerEntry,'revision'> & {expectedRevision:number}):Promise<LedgerEntry> => request(entry.expectedRevision ? `${root}/${encodeURIComponent(entry.id)}` : root, entry, token),
    remove: (entry:LedgerEntry):Promise<{deleted:boolean}> => request(`${root}/${encodeURIComponent(entry.id)}/delete`, {expectedRevision:entry.revision}, token),
  };
}
