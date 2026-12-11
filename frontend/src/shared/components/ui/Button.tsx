import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, layout, opacity, radius, spacing, typography } from '../../theme/tokens';

type Props = { children: ReactNode; onPress?: () => void; variant?: 'primary' | 'accent' | 'ghost'; disabled?: boolean; busy?: boolean; icon?: ReactNode; style?: StyleProp<ViewStyle>; accessibilityLabel?: string };
export default function Button({children,onPress,variant='primary',disabled,busy,icon,style,accessibilityLabel}:Props) {
  const blocked=!!(disabled||busy);
  const ink=variant==='accent'?colors.onAccent:variant==='ghost'?colors.positive:colors.onPrimary;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{disabled:blocked,busy:!!busy}} disabled={blocked} onPress={onPress}
    style={({pressed})=>[s.button,variant==='ghost'&&s.textButton,{backgroundColor:variant==='ghost'?(pressed?colors.surface:colors.transparent):variant==='accent'?(pressed?colors.errorPressed:colors.error):(pressed?colors.primaryPressed:colors.primary),opacity:blocked?opacity.disabled:1},style]}>
    {busy?<View style={[s.skeleton,{backgroundColor:ink}]}/>:icon}<Text style={[s.label,{color:ink}]}>{children}</Text>
  </Pressable>;
}
const s=StyleSheet.create({button:{minHeight:layout.control,borderRadius:radius.button,paddingHorizontal:spacing.lg,paddingVertical:spacing.md,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:spacing.sm},textButton:{alignSelf:'center',maxWidth:'100%',flexShrink:1,paddingHorizontal:spacing.sm},label:{fontFamily:typography.semibold,fontSize:typography.size.body,flexShrink:1,textAlign:'center'},skeleton:{width:spacing.md,height:spacing.sm,borderRadius:radius.full,opacity:opacity.disabled}});
