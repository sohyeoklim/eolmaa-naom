import React from 'react';
import {Image,StyleSheet,Text,View} from 'react-native';
import {layout,radius,spacing,textStyles,typography} from '../../theme/tokens';

export default function BrandTitle() {
  return <View style={s.brand}><Image source={require('../../../../assets/jeongchongmu-logo.png')} style={s.character} resizeMode="contain" accessible={false}/><Text style={s.name}>정총무</Text></View>;
}
const s=StyleSheet.create({brand:{flexDirection:'row',alignItems:'center',gap:spacing.sm},character:{width:layout.avatarSmall,height:layout.avatarSmall,borderRadius:radius.button},name:{...textStyles.label,fontFamily:typography.bold,fontSize:typography.size.subtitle}});
