import React from 'react';
import {Text, View} from 'react-native';
import {useRouter} from 'expo-router';
import LedgerLayout from '../../features/ledger/components/LedgerLayout';
import {Button} from '../../shared/components/ui';
import {spacing, textStyles} from '../../shared/theme/tokens';

export default function ExpenseEntryPage() {
  const router = useRouter();
  return <LedgerLayout>
    <Text accessibilityRole="header" style={textStyles.title}>어디에 기록할까요?</Text>
    <View style={{gap:spacing.md}}><Text style={textStyles.label}>나만의 가계부</Text><Text style={textStyles.body}>개인의 일상적인 소비와 수입을 기록해요. 나만 볼 수 있어요.</Text><Button onPress={()=>router.push('/ledger/new')}>개인 지출 기록</Button><Button variant="ghost" onPress={()=>router.push({pathname:'/ledger/new',params:{kind:'income'}})}>개인 수입 기록</Button></View>
    <View style={{gap:spacing.md}}><Text style={textStyles.label}>함께 쓰는 모임 지출</Text><Text style={textStyles.body}>모임이나 여행에서 함께 쓴 돈을 기록해요. 총무가 등록하고 참여자와 공유해요.</Text><Button variant="ghost" onPress={()=>router.push('/expense/new')}>모임 지출 기록</Button></View>
    <Text style={textStyles.secondary}>모임에서 함께 쓴 돈은 모임 지출로 기록해 주세요. 개인 가계부에도 적으면 같은 소비가 중복될 수 있어요.</Text>
  </LedgerLayout>;
}
