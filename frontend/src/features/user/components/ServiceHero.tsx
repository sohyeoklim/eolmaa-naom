import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {spacing,textStyles,typography} from '../../../shared/theme/tokens';
import ServiceGuidePreview from './ServiceGuidePreview';

export default function ServiceHero({wide,actions}:{wide:boolean;actions?:React.ReactNode}) {
  return <View style={[s.hero,wide&&s.wide]}>
    <View style={[s.copy,wide&&s.wideCopy]}>
      <Text style={s.eyebrow}>함께 쓴 돈부터 내 소비까지</Text>
      <Text accessibilityRole="header" style={[s.title,wide&&s.wideTitle]}>{'오늘 얼마 나옴?\n이번 달 얼마 씀?'}</Text>
      <Text style={s.description}>{'일상의 가계부부터 모임·여행 정산까지.\n함께 쓴 돈과 내가 쓴 돈을 한눈에 정리해요.'}</Text>
      {actions}
    </View>
    <View style={[s.preview,wide&&s.widePreview]}><ServiceGuidePreview feature="hero"/></View>
  </View>;
}
const s=StyleSheet.create({
  hero:{padding:spacing.lg,borderRadius:24,backgroundColor:'#E5F4ED',gap:spacing.xl},wide:{flexDirection:'row',alignItems:'center',padding:spacing.xxl,gap:spacing.xxl},copy:{minWidth:0,gap:spacing.lg},wideCopy:{flex:1},eyebrow:{...textStyles.label,color:'#236B56'},title:{fontFamily:typography.bold,fontSize:32,lineHeight:44,letterSpacing:-1,color:'#153E31'},wideTitle:{fontSize:40,lineHeight:54},description:{...textStyles.body,color:'#365B4E',fontSize:14,lineHeight:25},preview:{width:'100%'},widePreview:{width:330},
});
