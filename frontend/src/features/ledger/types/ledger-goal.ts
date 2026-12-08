export type LedgerGoal={month:string;amount:number|null;revision:number;previousAmount:number|null;thresholdEnabled:boolean;reminderEnabled:boolean;settingsRevision:number};
export type LedgerGoalSave={amount:number|null;expectedRevision:number;thresholdEnabled:boolean;reminderEnabled:boolean;settingsRevision:number};
