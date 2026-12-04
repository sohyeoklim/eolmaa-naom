import React from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../user/hooks/AuthProvider';
import { useAccount } from '../../account/hooks/AccountProvider';
import { subscribeGroupChanges } from '../api/group-events';
const { createSharedGroupView } = require('../utils/shared-group-view');

export function useSharedGroupUpdates(source, routeId) {
  const auth = useAuth(), account = useAccount();
  const key = `${auth.session?.token || ''}:${routeId}`;
  const [view, setView] = React.useState(null);
  const saved = view?.key === key ? view : null;
  const event = saved?.event || source;
  const groupId = event?.readOnly && event.sharing?.role === 'member' ? event.sharing.id : null;
  const latest = React.useRef(null), monitor = React.useRef(null);
  latest.current = { event, auth, account, key };
  useFocusEffect(React.useCallback(() => {
    if (!groupId) return;
    let active = true, current;
    const start = () => {
      current?.dispose();
      const seed = latest.current;
      current = createSharedGroupView({
        event: seed.event,
        connect: callbacks => subscribeGroupChanges({ token: seed.auth.session.token, groupId, ...callbacks }),
        load: () => latest.current.auth.requestAccount(`/api/shared-groups/${encodeURIComponent(groupId)}`,null,seed.auth.session.token),
        checkVersion: () => latest.current.auth.requestAccount(`/api/shared-groups/${encodeURIComponent(groupId)}/version`,null,seed.auth.session.token),
        onState: state => { if (active && latest.current.key === key) setView({ key, ...state }); },
        onRefresh: () => { latest.current.account.refreshSharing(); latest.current.account.refreshAccount(); },
      });
      monitor.current = current;
    };
    if (AppState.currentState !== 'background' && AppState.currentState !== 'inactive') start();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') start();
      else { current?.dispose(); monitor.current = null; }
    });
    return () => { active = false; current?.dispose(); monitor.current = null; listener.remove(); };
  }, [key, groupId]));
  if (!groupId) return { event: source, blocked: false, canUseCurrent: () => true };
  const status = saved || { checking: true };
  return { ...status, event, blocked: !!(status.checking || status.changed || status.refreshing || status.unavailable), refresh: () => monitor.current?.refresh(),
    canUseCurrent: () => { const state=monitor.current?.state; return !!state && !state.checking && !state.changed && !state.refreshing && !state.unavailable; } };
}
