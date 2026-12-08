import React from 'react';
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner, Loading } from '../../../shared/components/feedback';
import { useAccount } from '../hooks/AccountProvider';
import { s } from '../../../shared/components/workspace-ui';

export function AccountReady({ children, variant = 'cards' }) {
  const { ready, error, loadData } = useAccount();
  if (!ready) return <View style={s.shell}>{error ? <Banner message={error} onRetry={loadData}/> : <Loading label="얼마 나옴 기록을 불러오고 있어요…" variant={variant}/>}</View>;
  return children;
}

export default function Screen({ children, footer = null, scroll = true, scrollRef = null }) {
  const { error, retrySave, pendingSaves, saveConflict } = useAccount();
  return <SafeAreaView style={s.safe} edges={['bottom', 'left', 'right']}>
    <KeyboardAvoidingView style={s.shell} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <AccountReady>
        <View>
          <Banner message={error} onRetry={retrySave} actionLabel={saveConflict ? '최신 내역 불러오기' : '다시 시도'}/>
          {pendingSaves > 0 && <Loading label="계정에 저장 중" variant="line"/>}
        </View>
        {scrollRef ? <ScrollView ref={scrollRef} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          : scroll ? <FlatList data={[]} renderItem={null} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled" ListHeaderComponent={<>{children}</>}/> : children}
        {footer && <View style={s.footer}><View style={s.footerInner}>{footer}</View></View>}
      </AccountReady>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function Missing({ message = '현재 계정에서 해당 기록을 찾을 수 없어요.' }) {
  return <View><Text style={s.title}>기록을 찾을 수 없어요</Text><Text style={s.sub}>{message}</Text><Link href="/groups" style={s.link}>모임 목록으로</Link></View>;
}
