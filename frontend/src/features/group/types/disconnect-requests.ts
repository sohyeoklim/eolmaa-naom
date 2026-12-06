export type DisconnectStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type DisconnectRequest = {
  id: string;
  memberId: string;
  status: DisconnectStatus;
  requestedAt: string;
  resolvedAt: string | null;
  requesterName?: string;
};
export type DisconnectRequests = { role: 'owner' | 'member'; requests: DisconnectRequest[] };
export type DisconnectResult = { id: string; status: DisconnectStatus };
