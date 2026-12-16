import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../user/hooks/AuthProvider';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useToast } from '../../../shared/components/ui/ToastProvider';
import { memberFriendsApi } from '../../friend/api/member-friends';
import { confirm, uid, validDate } from '../../../shared/utils/workspace';
const { createAccountStore, emptyData } = require('../utils/account-store');
const { eventPeople, closeEvent } = require('../../group/utils/event-draft');
const { settleEvent } = require('../../settlement/utils/settlement');
const { recordTransfer, voidTransfer, finalizeSettlement: finalize } = require('../../settlement/utils/payment-records');
const {emptySharing,accountView}=require('../../group/utils/shared-groups');
const { emptyMemberFriends, selectableFriends } = require('../../friend/utils/member-friends');
const { partitionFriends } = require('../../friend/utils/friend-visibility');
const { travelSettings } = require('../../group/utils/travel-settings');
const {removeEmptyGroup,removeExpense}=require('../../group/utils/group-actions');

const AccountContext = createContext(null);
export const useAccount = () => useContext(AccountContext);
// Forms and confirmation sheets protect both pending and already-started refreshes.
export function useAccountRefreshBlock(enabled=true) {
  const { blockAccountRefresh }=useAccount();
  const focused=useIsFocused();
  React.useLayoutEffect(()=>{
    if(enabled&&focused)return blockAccountRefresh();
  },[enabled,focused,blockAccountRefresh]);
}
const emptyNotifications = { items: [], unread: 0, pushAvailable: false, pushEnabled: false };

// The root remounts this provider for every login token, including logout.
export default function AccountProvider({ children }) {
  const { session, requestAccount } = useAuth();
  const showToast = useToast();
  const [db, setDb] = useState(emptyData);
  const [sharing,setSharing]=useState(emptySharing);
  const [sharingLoaded,setSharingLoaded]=useState(false);
  const [sharingError,setSharingError]=useState('');
  const [sharingBusy,setSharingBusy]=useState(false);
  const [sharingRefreshing,setSharingRefreshing]=useState(false);
  const [notifications,setNotifications]=useState(emptyNotifications);
  const [notificationsLoaded,setNotificationsLoaded]=useState(false);
  const [notificationError,setNotificationError]=useState('');
  const [memberFriends, setMemberFriends] = useState(emptyMemberFriends);
  const [friendError, setFriendError] = useState('');
  const [friendBusy, setFriendBusy] = useState(false);
  const friendEpoch = useRef(0), friendActionBusy = useRef(false);
  const sharingMounted=useRef(true),sharingEpoch=useRef(0),actionBusy=useRef(false);
  const notificationEpoch=useRef(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [pendingSaves, setPendingSaves] = useState(0);
  const [saveConflict, setSaveConflict] = useState(false);
  const storeRef = useRef(null);
  const refreshBlocks=useRef(new Set()),refreshVersion=useRef(0),refreshRequest=useRef(null);
  const [accountRefreshing,setAccountRefreshing]=useState(false);
  const [accountRefreshError,setAccountRefreshError]=useState('');
  const currentDb = useRef(db);
  const setToast = React.useCallback((message, tone) => {
    if (sharingMounted.current) showToast(message, tone);
  }, [showToast]);
  const blockAccountRefresh=React.useCallback(()=>{
    const key=Symbol();refreshBlocks.current.add(key);refreshVersion.current++;
    return ()=>{refreshBlocks.current.delete(key);refreshVersion.current++;};
  },[]);
  const refreshAccount=React.useCallback(async({manual=false}={})=>{
    const store=storeRef.current;
    if(refreshBlocks.current.size||!store?.canRefresh()){
      if(manual)setToast('작성 중이거나 저장하지 못한 내용을 먼저 확인해 주세요.','info');
      return false;
    }
    if(refreshRequest.current)return refreshRequest.current;
    const version=refreshVersion.current;
    setAccountRefreshing(true);
    refreshRequest.current=(async()=>{
      try{
        const refreshed=await store.refresh(()=>refreshBlocks.current.size===0&&version===refreshVersion.current);
        if(refreshed&&sharingMounted.current)setAccountRefreshError('');
        return refreshed;
      }catch{
        if(sharingMounted.current)setAccountRefreshError('최신 내 기록을 불러오지 못했어요. 기존 내역을 표시하고 있어요.');
        return false;
      }finally{
        refreshRequest.current=null;
        if(sharingMounted.current)setAccountRefreshing(false);
      }
    })();
    return refreshRequest.current;
  },[setToast]);
  const refreshSharing=React.useCallback(async()=>{
    if(!session)return false;
    const epoch=++sharingEpoch.current;
    setSharingRefreshing(true);
    try {
      const next=await requestAccount('/api/shared-groups',null,session.token);
      if(sharingMounted.current&&epoch===sharingEpoch.current){setSharing(next);setSharingLoaded(true);setSharingError('');}
      return true;
    } catch(failure) {
      if(sharingMounted.current&&epoch===sharingEpoch.current){
        const status=failure.status;
        if (status && status < 500 && status !== 408 && status !== 429) setSharing(emptySharing());
        setSharingError('최신 공유 모임과 초대를 불러오지 못했어요.');
      }
      return false;
    } finally {
      if(sharingMounted.current&&epoch===sharingEpoch.current)setSharingRefreshing(false);
    }
  },[session?.token]);
  const refreshMemberFriends = React.useCallback(async () => {
    if (!session) return false;
    const epoch = ++friendEpoch.current;
    try {
      const next = await memberFriendsApi(requestAccount, session.token).list();
      if (sharingMounted.current && epoch === friendEpoch.current) { setMemberFriends(next); setFriendError(''); }
      return true;
    } catch {
      if (sharingMounted.current && epoch === friendEpoch.current) setFriendError('회원 친구를 불러오지 못했어요. 다시 시도해 주세요.');
      return false;
    }
  }, [session?.token]);
  const refreshNotifications = React.useCallback(async () => {
    if (!session) return false;
    const epoch = ++notificationEpoch.current;
    try {
      const next = await requestAccount('/api/notifications', null, session.token);
      if (sharingMounted.current && epoch === notificationEpoch.current) { setNotifications(next); setNotificationsLoaded(true); setNotificationError(''); }
      return true;
    } catch {
      if (sharingMounted.current && epoch === notificationEpoch.current) setNotificationError('알림을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      return false;
    }
  }, [session?.token]);
  useEffect(() => {
    sharingMounted.current = true;
    const refresh = () => { refreshSharing(); refreshMemberFriends(); refreshNotifications(); };
    refresh();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') { refresh();refreshAccount(); } });
    const poll = session ? setInterval(() => { if (AppState.currentState === 'active') refreshNotifications(); }, 60000) : null;
    return () => { sharingMounted.current = false; ++sharingEpoch.current; ++friendEpoch.current; ++notificationEpoch.current; listener.remove(); if (poll) clearInterval(poll); };
  }, [refreshSharing, refreshMemberFriends, refreshNotifications, refreshAccount]);
  const markNotificationsRead = async (id = null) => {
    await requestAccount('/api/notifications/read', { id }, session.token);
    await refreshNotifications();
  };
  const configureDeviceNotifications = async (enabled, token) => {
    await requestAccount('/api/notifications/device', { enabled, token }, session.token);
    await refreshNotifications();
  };
  const memberFriendAction = async (path, body) => {
    if (!session || friendActionBusy.current) return null;
    friendActionBusy.current = true;
    setFriendBusy(true);
    try {
      const api = memberFriendsApi(requestAccount, session.token);
      if (path === '/block') {
        await api.block(body.friendId);
        ++friendEpoch.current;
        if (sharingMounted.current) setMemberFriends(current => Object.fromEntries(['friends','incoming','outgoing'].map(key => [key,current[key].filter(friend => friend.id !== body.friendId)])));
        await refreshSharing();
      }
      const next = path === '/block' ? await api.list() : await api.action(path, body);
      ++friendEpoch.current;
      if (sharingMounted.current) { setMemberFriends(next); setFriendError(''); }
      return next;
    } finally {
      friendActionBusy.current = false;
      if (sharingMounted.current) setFriendBusy(false);
    }
  };
  const reportError = value => {
    setSaveConflict(value?.status === 409);
    const message = value ? value.status === 409
      ? '다른 기기에서 기록이 변경됐어요. 다시 확인해 주세요.'
      : value.status===403 ? value.message : '서버에 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.' : '';
    setError(message);
    if(message)setToast(message,'error');
  };
  useEffect(() => {
    if (!session) return;
    let mounted = true;
    const store = createAccountStore({
      request: body => requestAccount('/api/account-data', body, session.token),
      onData: next => { currentDb.current = next; setDb(next); },
      onError: reportError, onSaving: setPendingSaves,
    });
    storeRef.current = store;
    store.load().then(() => { if (mounted) { setReady(true);setAccountRefreshError(''); } }).catch(() => {
      if (mounted) failLoad();
    });
    return () => { mounted = false; store.dispose(); };
  }, []);
  const failLoad=()=>{
    const message='계정 기록을 불러오지 못했어요. 서버 연결을 확인해 주세요.';
    setError(message);setToast(message,'error');
  };
  const loadData = async () => {
    setReady(false);setError('');
    try { await storeRef.current.load(); setReady(true);setAccountRefreshError(''); setToast('최신 기록을 불러왔어요.'); }
    catch { failLoad(); }
  };
  const commitAccount = change => storeRef.current.commit(change);
  const retrySave = () => {
    if (saveConflict) return confirm('최신 기록을 다시 불러올까요?', '서버에 저장되지 않은 현재 화면의 변경은 반영되지 않아요.', loadData);
    storeRef.current.retry().then(()=>setToast('변경 사항을 저장했어요.'),()=>{});
  };
  async function commitGroupChange(change) {
    try { await commitAccount(change); }
    catch (failure) {
      if (failure.status !== 409) throw failure;
      // Keep a form mounted with its inputs intact, even if the other device removed its group.
      if(refreshBlocks.current.size)throw Object.assign(Error('다른 기기에서 기록이 바뀌었어요. 입력 내용은 유지했어요. 모임에서 최신 내역을 확인해 주세요.'),{status:409});
      try{await storeRef.current.load();}catch{ /* Keep the last confirmed record until retry succeeds. */ }
      throw Object.assign(Error('다른 기기에서 기록이 바뀌었어요. 최신 내역을 확인한 뒤 다시 시도해 주세요.'),{status:409});
    }
  }
  const commitEvent = (id, expectedClosed, change) => commitGroupChange(latest => {
    const current = latest.events.find(event => event.id === id);
    if (!current || current.settlementFinalized || (expectedClosed !== null && Boolean(current.closed) !== expectedClosed))
      throw Error('모임 상태가 바뀌었어요. 모임을 다시 확인해 주세요.');
    const next = change(current);
    if (!next) throw Error('변경 사항을 저장할 수 없어요. 모임 상태를 확인해 주세요.');
    return { ...latest, events: latest.events.map(event => event.id === id ? next : event) };
  });
  const saveEvent = async form => {
    const latest = currentDb.current;
    if (!session?.user) throw Error('다시 로그인한 뒤 모임을 만들어 주세요.');
    const friends = partitionFriends(selectableFriends(latest.friends, memberFriends.friends),latest.hiddenFriendIds).visible;
    const selected = eventPeople(form, friends, session.user);
    const people = selected.map(({ friendshipId, ...person }) => person);
    if (!form.name.trim()) throw Error('모임 이름을 입력해 주세요.');
    if (!validDate(form.start)) throw Error('올바른 시작일을 선택해 주세요.');
    if (form.type === '여행' && (!validDate(form.end) || form.end < form.start)) throw Error('종료일은 시작일과 같거나 늦어야 해요.');
    if (people.length < 2) throw Error('함께할 친구를 한 명 이상 추가해 주세요.');
    const event = { id: uid(), type: form.type, name: form.name.trim(), start: form.start, end: form.type === '여행' ? form.end : form.start, people, expenses: [], payments: [], revisions: [], closed: false, dirty: false, settlementMethod: 'net' };
    Object.assign(event, travelSettings(form));
    await commitGroupChange(data=>({ ...data, events: [event, ...data.events] }));
    if (selected.some(person => person.friendshipId)) refreshSharing();
    return event.id;
  };
  const finishEvent = async id => {
    await commitEvent(id,false,current=>closeEvent(current,uid(),new Date().toISOString()));
    setToast('정산을 시작했어요. 실제 송금 후 입금을 확인해 주세요.');
    refreshNotifications();
  };
  const deleteExpense=(eventId,expenseId)=>commitEvent(eventId,false,current=>removeExpense(current,expenseId));
  const deleteEmptyGroup=async id=>{
    await commitGroupChange(current=>removeEmptyGroup(current,id));
    await Promise.all([refreshSharing(),refreshNotifications()]);
  };
  const savePayment = async (eventId, change) => {
    await commitAccount(latest => {
      const current = latest.events.find(event => event.id === eventId);
      const next = current && change(current);
      if (!next) throw Object.assign(Error('송금 내역이 바뀌었어요.'), { status: 409 });
      return { ...latest, events: latest.events.map(event => event.id === eventId ? next : event) };
    });
    refreshNotifications();
  };
  const recordPayment = (id, transfer) => savePayment(id, current => recordTransfer(current, transfer, uid(), new Date().toISOString()));
  const voidPayment = (eventId, id) => savePayment(eventId, current => voidTransfer(current, id, new Date().toISOString()));
  const finalizeSettlement = async id => {
    try {
      await storeRef.current.commit(latest => {
        const current = latest.events.find(value => value.id === id);
        if (!current) throw Error('모임을 찾을 수 없어요.');
        const next = finalize(current);
        return { ...latest, events: latest.events.map(value => value.id === id ? next : value) };
      });
    } catch (failure) {
      if (failure.status !== 409) throw failure;
      try { await storeRef.current.load(); } catch { /* Keep the last loaded view until refresh succeeds. */ }
      throw Error('모임의 최신 내역을 다시 확인해 주세요.');
    }
    refreshNotifications();
  };
  const requestInterimSettlement = async id => {
    await storeRef.current.commit(latest => {
      const current = latest.events.find(value => value.id === id);
      if (!current || current.closed || current.interimSettlementRequested || !settleEvent(current).transfers.length)
        throw Error('모임의 최신 정산 내역을 확인해 주세요.');
      return { ...latest, events: latest.events.map(value => value.id === id ? { ...value, interimSettlementRequested: true } : value) };
    });
  };
  const flush = () => storeRef.current.flush();
  const sharingAction=async(path,body={})=>{
    if(actionBusy.current)throw Error('이전 요청을 처리하고 있어요. 잠시 후 다시 시도해 주세요.');
    actionBusy.current=true;setSharingBusy(true);
    try{await flush();const result=await requestAccount(`/api/shared-groups${path}`,body,session.token);await Promise.all([refreshSharing(),refreshNotifications()]);return result;}
    finally{actionBusy.current=false;if(sharingMounted.current)setSharingBusy(false);}
  };
  const respondInvitation=async(id,accept)=>{
    const result=await sharingAction(`/invitations/${encodeURIComponent(id)}/${accept?'accept':'decline'}`);
    if(sharingMounted.current)setSharing(current=>({...current,invitations:current.invitations.filter(invite=>invite.id!==id)}));
    return result;
  };
  const revokeInvitation=(groupId,id)=>sharingAction(`/${encodeURIComponent(groupId)}/invitations/${encodeURIComponent(id)}/revoke`);
  const inviteGroupMember=options=>sharingAction('/invitations',options);
  const removeSharedMember=(groupId,userId)=>sharingAction(`/${encodeURIComponent(groupId)}/members/${encodeURIComponent(userId)}/remove`);
  const issueJoinLink = options => sharingAction('/join-links', options);
  const revokeJoinLink = eventId => sharingAction(`/join-links/${encodeURIComponent(eventId)}/revoke`);
  const claimJoinLink = async (token, memberId) => {
    const result = await requestAccount('/api/shared-groups/join-links/claim', { token, memberId }, session?.token);
    return result.eventId;
  };
  const availableFriends=selectableFriends(db.friends,memberFriends.friends);
  const {visible:visibleFriends}=partitionFriends(availableFriends,db.hiddenFriendIds);
  return <AccountContext.Provider value={{ db:accountView(db,sharing), sharing,sharingLoaded,sharingError,sharingBusy,sharingRefreshing,refreshSharing,respondInvitation,revokeInvitation,removeSharedMember,ready, error, pendingSaves, commitAccount, commitEvent, saveEvent, finishEvent, recordPayment, voidPayment, flush, loadData, retrySave, saveConflict, setToast,
    memberFriends, friendError, friendBusy, refreshMemberFriends, memberFriendAction, availableFriends, visibleFriends,
    inviteGroupMember, issueJoinLink, revokeJoinLink, claimJoinLink, finalizeSettlement, requestInterimSettlement, deleteExpense, deleteEmptyGroup,
    notifications, notificationsLoaded, notificationError, refreshNotifications, markNotificationsRead, configureDeviceNotifications,
    refreshAccount,accountRefreshing,accountRefreshError,blockAccountRefresh }}>
    {children}
  </AccountContext.Provider>;
}
