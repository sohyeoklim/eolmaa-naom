import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, layout, radius, spacing, typography } from '../../../shared/theme/tokens';

export default function CreateGroupButton({onPress,expanded=false,style}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={expanded?'만들기 메뉴 닫기':'모임 또는 여행 만들기'} accessibilityState={{expanded}} onPress={onPress} style={({pressed})=>[s.button,pressed&&s.pressed,style]}>
    <Ionicons name="add-outline" size={layout.iconLarge} color={colors.onAccent}/>
    <Text style={s.label}>만들기</Text>
  </Pressable>;
}

const s=StyleSheet.create({
  button:{minHeight:layout.fab,paddingHorizontal:spacing.xl,borderRadius:radius.full,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:spacing.sm,backgroundColor:colors.negative},
  pressed:{backgroundColor:colors.accentPressed},
  label:{fontFamily:typography.semibold,fontSize:typography.size.body,color:colors.onAccent},
});
