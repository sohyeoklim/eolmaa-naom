import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, spacing, textStyles, typography } from '../../theme/tokens';
import BrandTitle from './BrandTitle';

export default function ScreenHeader({title,subtitle,trailing,safeTop=false,brand=false}:{title:string;subtitle?:string;trailing?:ReactNode;safeTop?:boolean;brand?:boolean}) {
  const insets=useSafeAreaInsets();
  return <View style={[s.header,brand&&s.brandHeader,{paddingTop:safeTop?insets.top+spacing.lg:spacing.lg}]}><View style={[s.inner,brand&&s.brandRow]}>
    {brand&&<View style={s.side}><BrandTitle compact/></View>}
    <View style={s.copy}><Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={brand?s.tabTitle:s.title}>{title}</Text>{subtitle&&<Text style={[s.subtitle,brand&&s.centered]}>{subtitle}</Text>}</View>
    {brand?<View style={[s.side,s.end]}>{trailing&&<View style={s.actions}>{trailing}</View>}</View>:trailing&&<View style={s.actions}>{trailing}</View>}
  </View></View>;
}
// Equal-width side columns keep the title at the screen center, including the friends tab's two actions.
const s=StyleSheet.create({header:{paddingHorizontal:spacing.xl,paddingBottom:spacing.lg,backgroundColor:colors.background,borderBottomWidth:layout.border,borderColor:colors.border},brandHeader:{paddingHorizontal:spacing.lg},inner:{width:'100%',maxWidth:layout.content,alignSelf:'center',flexDirection:'row',alignItems:'center',gap:spacing.md},brandRow:{gap:spacing.xs,minHeight:layout.touch},side:{flex:1,minWidth:0},end:{alignItems:'flex-end'},copy:{flex:1,minWidth:0,gap:spacing.xs},title:{...textStyles.title},tabTitle:{...textStyles.label,fontSize:typography.size.subtitle,textAlign:'center'},subtitle:{...textStyles.secondary},centered:{textAlign:'center'},actions:{flexDirection:'row',alignItems:'center',gap:spacing.xs,flexShrink:0}});
