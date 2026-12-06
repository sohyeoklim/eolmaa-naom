import type { DisconnectRequests, DisconnectResult } from '../types/disconnect-requests';

export function useDisconnectRequests(groupId: string | undefined, visible: boolean): {
  data: DisconnectRequests | null;
  error: string;
  loading: boolean;
  busy: boolean;
  reload: () => Promise<DisconnectRequests | null>;
  request: () => Promise<DisconnectResult>;
  decide: (id: string, approve: boolean) => Promise<DisconnectResult>;
};
