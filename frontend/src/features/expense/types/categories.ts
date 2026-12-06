export type UserCategory={id:string;kind:'expense'|'income';label:string;revision:number;archived:boolean};
export type CategoryInput=Omit<UserCategory,'revision'> & {expectedRevision:number};
