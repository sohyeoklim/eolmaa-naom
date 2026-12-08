import type {LedgerEntry,LedgerKind} from './ledger';

export type LedgerHistoryFilters = {kind:'all'|LedgerKind;source:'all'|'personal'|'group';category:string};

export type IntegratedEntry = (LedgerEntry & {source:'personal';key:string}) | {
  source:'group';key:string;id:string;eventId:string;eventName:string;title:string;kind:'expense';
  amount:number;date:string;category:string;total:number;paid:number;
};
export type IntegratedLedger = {
  entries:IntegratedEntry[];personalExpense:bigint;groupExpense:bigint;expense:bigint;
  income:bigint;net:bigint;groupPaid:bigint;receivable:bigint;payable:bigint;
  activeGroups:{id:string;name:string}[];missingGroups:{id:string;name:string}[];
  issues:{eventId:string;eventName:string;reason:string}[];
  categories:{id:string;label:string;amount:bigint}[];
};
