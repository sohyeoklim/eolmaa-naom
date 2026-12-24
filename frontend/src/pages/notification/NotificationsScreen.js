import React, { useCallback, useState } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, EmptyState } from '../../shared/components/ui';
import { colors, layout, radius, spacing, textStyles } from '../../shared/theme/tokens';
import { Banner, Loading } from '../../shared/components/feedback';
import { useAccount } from '../../features/account/hooks/AccountProvider';
import { useNotifications } from '../../features/notification/hooks/NotificationProvider';
import { AccountReady } from '../../features/account/components/Screen';
import { getDeviceNotificationToken, supportsDeviceNotifications } from '../../features/notification/api/device-notifications';
const {ledgerNotificationTarget}=require('../../features/notification/utils/ledger-notification');
const {relativeDate}=require('../../shared/utils/display-date');

const groupKinds = new Set(['member_joined', 'ready_to_finalize', 'owner_transferred', 'disconnect_requested', 'disconnect_resolved']);

export default function NotificationsScreen() {
  const router = useRouter();
  const { refreshAccount, refreshSharing, setToast } = useAccount();
  const { notifications, notificationsLoaded, refreshNotifications, notificationError, markNotificationsRead, configureDeviceNotifications } = useNotifications();
  const [busy, setBusy] = useState(false);
  const [marking, setMarking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [openingId, setOpeningId] = useState('');
  useFocusEffect(useCallback(() => { refreshNotifications(); }, [refreshNotifications]));

  async function open(item) {
    if (openingId) return;
    setOpeningId(item.id);
    try {
      try { if (!item.read) await markNotificationsRead(item.id); }
      catch { setToast('읽음 상태를 저장하지 못했어요.', 'error'); return; }
      if(item.kind==='service_notice'){router.push({pathname:'/account/notices',params:{articleId:(item.eventId||'').replace(/^notice:/,'')}});return;}
      const ledgerTarget=ledgerNotificationTarget(item.kind,item.eventId);
      if(ledgerTarget){router.push(ledgerTarget);return;}
      if (!item.eventId) { router.navigate('/groups'); return; }
      if (item.kind === 'owner_transferred' && (!await refreshAccount({manual:true}) || !await refreshSharing())) {
        setToast('인계받은 모임을 불러오지 못했어요. 저장 상태와 연결을 확인한 뒤 다시 열어 주세요.', 'error');
        return;
      }
      if (item.eventId.startsWith('shared:') && !await refreshSharing()) {
        setToast('공유 모임 내역을 불러오지 못했어요.', 'error');
        return;
      }
      router.push({ pathname: groupKinds.has(item.kind) ? '/group/[id]' : '/settle/[id]', params: { id: item.eventId } });
    } finally {
      setOpeningId('');
    }
  }

  async function markAll() {
    if (marking) return;
    setMarking(true);
    try { await markNotificationsRead(); setToast('알림을 모두 읽음으로 표시했어요.'); }
    catch { setToast('읽음 상태를 저장하지 못했어요.', 'error'); }
    finally { setMarking(false); }
  }

  async function reload() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      if (await refreshNotifications()) setToast('알림을 새로고침했어요.');
      else setToast('알림을 불러오지 못했어요.', 'error');
    }
    finally { setRefreshing(false); }
  }

  async function toggleDevice() {
    if (busy) return;
    setBusy(true);
    try {
      const enabled = !notifications.pushEnabled;
      const token = enabled ? await getDeviceNotificationToken() : undefined;
      await configureDeviceNotifications(enabled, token);
      setToast(enabled?'이 기기의 푸시 알림을 켰어요.':'이 기기의 푸시 알림을 껐어요.');
    } catch (failure) { setToast(failure.message || '기기 알림 설정을 저장하지 못했어요.', 'error'); }
    finally { setBusy(false); }
  }

  return <AccountReady><FlatList data={notifications.items} keyExtractor={item=>item.id} contentContainerStyle={s.content}
    refreshControl={Platform.OS==='web'?undefined:<RefreshControl refreshing={refreshing} onRefresh={reload}
      tintColor={colors.transparent} colors={[colors.transparent]} progressBackgroundColor={colors.transparent}/>}
    ListHeaderComponent={<View style={s.header}>
      {notificationsLoaded&&<View style={s.top}><Text style={s.label}>읽지 않은 알림 {notifications.unread}개</Text>{notifications.unread>0&&<Button variant="ghost" busy={marking} onPress={markAll}>모두 읽음</Button>}</View>}
      {notificationsLoaded&&!notificationError&&<Button variant="ghost" busy={refreshing} onPress={reload}>알림 새로고침</Button>}
      {supportsDeviceNotifications&&notifications.pushAvailable&&<Button variant="ghost" busy={busy} onPress={toggleDevice}>{notifications.pushEnabled?'이 기기의 푸시 끄기':'이 기기의 푸시 켜기'}</Button>}
      <Banner message={notificationError} onRetry={refreshing?undefined:reload}/>
    </View>}
    ListEmptyComponent={notificationError&&!refreshing ? null : !notificationsLoaded||refreshing ? <Loading label="알림을 불러오고 있어요…"/>
      : <EmptyState title="새 알림이 없어요" message="모임 초대와 정산 소식을 여기서 확인할 수 있어요."/>}
    renderItem={({item})=><Pressable onPress={()=>open(item)} accessibilityRole="button" disabled={!!openingId} accessibilityState={{busy:openingId===item.id}}
      accessibilityLabel={`${item.read?'':'읽지 않음 · '}${item.title} · ${item.body}`}
      style={({pressed})=>[s.card,!item.read&&s.unread,pressed&&s.pressed]}>
      <View style={s.top}><Text style={s.label}>{item.title}</Text><Ionicons name="chevron-forward-outline" color={colors.textSecondary} size={layout.iconSmall}/></View>
      <Text style={s.body}>{item.body}</Text>
      <Text style={s.caption}>{relativeDate(item.createdAt)}</Text>
      {openingId===item.id&&<Loading variant="line" label="알림을 열고 있어요"/>}
    </Pressable>}
  /></AccountReady>;
}

const s=StyleSheet.create({
  content:{maxWidth:layout.content,width:'100%',alignSelf:'center',padding:spacing.xl,gap:spacing.sm},
  header:{gap:spacing.sm,marginBottom:spacing.md},top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm},
  card:{padding:spacing.lg,gap:spacing.xs,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card},
  unread:{backgroundColor:colors.primarySoft,borderColor:colors.primary},pressed:{opacity:0.72},
  label:{...textStyles.label},body:{...textStyles.body},caption:{...textStyles.secondary},
});
