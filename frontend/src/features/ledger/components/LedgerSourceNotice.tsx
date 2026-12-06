import React from 'react';
import {Text,View} from 'react-native';
import {Button} from '../../../shared/components/ui';
import {textStyles,spacing} from '../../../shared/theme/tokens';
import type {IntegratedLedger} from '../types/integrated-ledger';

export default function LedgerSourceNotice({result,onReview}:{result:IntegratedLedger;onReview:()=>void}) {
  if(!result.missingGroups.length&&!result.issues.length)return null;
  return <View style={{gap:spacing.sm}} accessibilityRole="alert">
    {!!result.missingGroups.length&&<Text style={textStyles.body}>내 멤버가 연결되지 않은 모임 {result.missingGroups.length}개의 소비·정산은 합계에서 제외했어요.</Text>}
    {!!result.issues.length&&<Text style={textStyles.body}>확인이 필요한 모임 기록이 있어요. 현재 합계는 확인 가능한 기록 기준이에요.</Text>}
    <Button variant="ghost" onPress={onReview}>모임 소비·내 멤버 확인</Button>
  </View>;
}
