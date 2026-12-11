import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, layout, radius } from '../../../shared/theme/tokens';

export default function CreateGroupButton({onPress,expanded=false,style}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={expanded?'만들기 메뉴 닫기':'모임 또는 여행 만들기'} accessibilityState={{expanded}} onPress={onPress} style={({pressed})=>[s.button,pressed&&s.pressed,style]}>
    <Ionicons name="add-outline" size={layout.iconLarge} color={colors.onPrimary}/>
  </Pressable>;
}

const s=StyleSheet.create({
  button:{width:layout.control,height:layout.control,borderRadius:radius.full,alignItems:'center',justifyContent:'center',backgroundColor:colors.primary},
  pressed:{backgroundColor:colors.primaryPressed},
});
