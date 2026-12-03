import React from 'react';
import {Pressable,StyleSheet} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {colors,layout,radius,spacing} from '../../theme/tokens';

export default function BackButton({onPress}:{onPress:()=>void}) {
  return <Pressable accessibilityRole="button" accessibilityLabel="뒤로가기" onPress={onPress} style={({pressed})=>[s.button,pressed&&s.pressed]}><Ionicons name="arrow-back" size={layout.iconLarge} color={colors.textPrimary}/></Pressable>;
}
const s=StyleSheet.create({button:{minWidth:layout.touch,minHeight:layout.touch,padding:spacing.sm,alignItems:'center',justifyContent:'center',borderRadius:radius.full},pressed:{backgroundColor:colors.surface}});
