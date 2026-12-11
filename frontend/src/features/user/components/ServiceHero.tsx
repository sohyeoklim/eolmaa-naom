import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {spacing,textStyles,typography} from '../../../shared/theme/tokens';
import ServiceGuidePreview from './ServiceGuidePreview';

export default function ServiceHero({wide,actions}:{wide:boolean;actions?:React.ReactNode}) {
  return <View style={[s.hero,wide&&s.wide]}>
    <View style={[s.copy,wide&&s.wideCopy]}>
      <Text style={s.eyebrow}>함께 쓴 돈, 마지막 정산까지</Text>
      <Text accessibilityRole="header" style={[s.title,wide&&s.wideTitle]}>{wide?'결제는 따로 했어도,\n누구에게 얼마 보낼지 한눈에.':'결제는 따로 했어도,\n누구에게 얼마 보낼지\n한눈에.'}</Text>
      <Text style={s.description}>식사·카페·택시비를 모으면 사람별 부담액과 주고받을 돈을 계산해 드려요.</Text>
      {actions}
    </View>
    <View style={[s.preview,wide&&s.widePreview]}><ServiceGuidePreview feature="hero"/></View>
  </View>;
}
const s=StyleSheet.create({
  hero:{padding:spacing.md,borderRadius:24,backgroundColor:'#E5F4ED',gap:spacing.lg},wide:{flexDirection:'row',alignItems:'center',padding:spacing.xxl,gap:spacing.xxl},copy:{minWidth:0,gap:spacing.md},wideCopy:{flex:1},eyebrow:{...textStyles.label,color:'#236B56'},title:{fontFamily:typography.bold,fontSize:26,lineHeight:36,letterSpacing:-0.5,color:'#153E31'},wideTitle:{fontSize:36,lineHeight:48},description:{...textStyles.body,color:'#365B4E',fontSize:14,lineHeight:23},preview:{width:'100%'},widePreview:{width:330},
});
