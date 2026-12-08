import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, spacing, textStyles } from '../../theme/tokens';
import BrandTitle from './BrandTitle';

export default function ScreenHeader({title,subtitle,trailing,safeTop=false,brand=false}:{title:string;subtitle?:string;trailing?:ReactNode;safeTop?:boolean;brand?:boolean}) {
  const insets=useSafeAreaInsets();
  return <View style={[s.header,{paddingTop:safeTop?insets.top+spacing.lg:spacing.lg}]}><View style={s.inner}><View style={s.copy}>{brand&&<BrandTitle/>}<Text accessibilityRole="header" style={brand?s.subtitle:s.title}>{title}</Text>{subtitle&&<Text style={s.subtitle}>{subtitle}</Text>}</View>{trailing}</View></View>;
}
const s=StyleSheet.create({header:{paddingHorizontal:spacing.xl,paddingBottom:spacing.lg,backgroundColor:colors.background,borderBottomWidth:layout.border,borderColor:colors.border},inner:{width:'100%',maxWidth:layout.content,alignSelf:'center',flexDirection:'row',alignItems:'center',gap:spacing.md},copy:{flex:1,minWidth:0,gap:spacing.xs},title:{...textStyles.title},subtitle:{...textStyles.secondary}});
