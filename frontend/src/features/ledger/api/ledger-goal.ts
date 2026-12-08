import type {AuthState} from '../../user/types/auth';
import type {LedgerGoal,LedgerGoalSave} from '../types/ledger-goal';

export function ledgerGoalApi(request:AuthState['requestAccount'],token:string) {
  return {
    get:(month:string):Promise<LedgerGoal>=>request(`/api/ledger/goals?month=${encodeURIComponent(month)}`,null,token),
    save:(month:string,value:LedgerGoalSave):Promise<LedgerGoal>=>request(`/api/ledger/goals/${encodeURIComponent(month)}`,value,token),
  };
}
