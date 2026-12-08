import React from 'react';
import {Image,StyleSheet,Text,View} from 'react-native';
import {layout,spacing,textStyles,typography} from '../../theme/tokens';
import {APP_ACCESSIBILITY_NAME,APP_DISPLAY_NAME} from '../../theme/branding';

export default function BrandTitle({compact=false}:{compact?:boolean}={}) {
  return <View style={[s.brand,compact&&s.compactBrand]} accessible accessibilityRole="header" accessibilityLabel={APP_ACCESSIBILITY_NAME}><Image source={require('../../../../assets/eolmaa-mascot.png')} style={[s.character,compact&&s.compactCharacter]} resizeMode="cover" accessible={false}/><Text style={[s.name,compact&&s.compactName]} numberOfLines={1}>{APP_DISPLAY_NAME}</Text></View>;
}
// Cover a narrow frame to hide the source's transparent side margins without editing the artwork.
const s=StyleSheet.create({brand:{flexDirection:'row',alignItems:'center',alignSelf:'flex-start',gap:spacing.sm,minWidth:0,maxWidth:'100%'},character:{width:layout.avatarSmall,height:layout.avatar,flexShrink:0},name:{...textStyles.label,fontFamily:typography.bold,fontSize:typography.size.subtitle,flexShrink:1},compactBrand:{gap:spacing.xs},compactCharacter:{width:layout.iconLarge,height:typography.line.title},compactName:{fontSize:typography.size.body}});
