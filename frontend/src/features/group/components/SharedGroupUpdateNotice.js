import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Button from '../../../shared/components/ui/Button';
import { Banner } from '../../../shared/components/feedback';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';

export default function SharedGroupUpdateNotice({ updates }) {
  const router = useRouter();
  if (!updates.event?.readOnly) return null;
  return <>
    {!updates.changed && !updates.unavailable && updates.connection !== 'connected' && <Banner
      message={updates.error || (updates.checking ? '최신 정산 내역을 확인하고 있어요. 확인 전에는 공유·복사를 잠시 멈춰요.' : '실시간 연결을 다시 시도하고 있어요. 연결되는 동안에도 변경 여부를 주기적으로 확인해요.')}
      onRetry={updates.refreshing ? undefined : updates.refresh} actionLabel={updates.error ? '다시 시도' : '최신 내역 확인'}/>}
    <Modal visible={!!(updates.changed || updates.unavailable)} transparent animationType="fade" onRequestClose={() => {}}>
      <View style={s.overlay}><View accessibilityViewIsModal style={s.card}>
        <Text accessibilityRole="header" style={textStyles.title}>{updates.unavailable ? '모임 참여 상태가 변경됐어요' : '정산 내역이 변경됐어요'}</Text>
        <Text style={textStyles.body}>{updates.unavailable ? '총무 권한이나 모임 참여 상태가 변경되어 이 화면을 다시 열어야 해요.' : '총무가 모임·정산 내역을 수정했어요. 정확한 금액을 확인하도록 최신 내역으로 새로고침합니다.'}</Text>
        {!!updates.error && <Text accessibilityRole="alert" style={textStyles.secondary}>{updates.error}</Text>}
        {updates.unavailable ? <Button onPress={() => router.replace('/')}>모임 목록으로</Button>
          : <Button busy={updates.refreshing} onPress={updates.refresh}>{updates.refreshing ? '최신 내역 불러오는 중…' : updates.error ? '다시 시도' : '최신 내역 확인'}</Button>}
        {!updates.unavailable && <Button variant="ghost" onPress={() => router.replace('/')}>모임 목록으로</Button>}
      </View></View>
    </Modal>
  </>;
}
const s = StyleSheet.create({ overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl, backgroundColor: colors.overlay }, card: { width: '100%', maxWidth: layout.content, padding: spacing.xl, borderRadius: radius.card, backgroundColor: colors.background, gap: spacing.lg } });
