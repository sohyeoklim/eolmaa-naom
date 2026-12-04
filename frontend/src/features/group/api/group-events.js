import { fetch } from 'expo/fetch';
import { API_URL } from '../../../shared/api/client';
import { isAllowedApiAddress } from '../../../shared/utils/api-address';
const { connectGroupEvents } = require('../utils/group-event-stream');

export function subscribeGroupChanges({ token, groupId, onVersion, onStatus, onRevoked }) {
  if (!isAllowedApiAddress(API_URL, typeof __DEV__ !== 'undefined' && __DEV__)) {
    onStatus('disconnected');
    return () => {};
  }
  return connectGroupEvents({ fetchImpl: fetch, url: `${API_URL}/api/shared-groups/${encodeURIComponent(groupId)}/events`, token, groupId, onVersion, onStatus, onRevoked });
}
