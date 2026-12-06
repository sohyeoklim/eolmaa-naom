import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, layout, radius, spacing, typography } from '../../theme/tokens';

export type Person = {id:string;name:string};
export default function Avatar({name,size=layout.avatar}:{name:string;size?:number}) {
  return <View accessibilityLabel={name} style={[s.avatar,{width:size,height:size}]}><Text style={s.initial}>{Array.from(name.trim()).at(-1)||'?'}</Text></View>;
}
export function AvatarStack({people}:{people:Person[]}) {
  return <View style={s.stack} accessibilityLabel={people.map(person=>person.name).join(', ')}>{people.map(person=><View key={person.id} style={s.overlap}><Avatar name={person.name} size={layout.avatarSmall}/></View>)}</View>;
}
const s=StyleSheet.create({avatar:{borderRadius:radius.full,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center',overflow:'hidden'},initial:{fontFamily:typography.semibold,color:colors.positive,fontSize:typography.size.body},stack:{flexDirection:'row',flexWrap:'wrap',flexShrink:1,minWidth:0,alignItems:'center',gap:spacing.xs},overlap:{borderWidth:layout.focusBorder,borderColor:colors.background,borderRadius:radius.full}});
