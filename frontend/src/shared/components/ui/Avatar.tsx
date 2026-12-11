import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, layout, radius, spacing, typography } from '../../theme/tokens';

export type Person = {id:string;name:string};
export default function Avatar({name,size=layout.avatar}:{name:string;size?:number}) {
  return <View accessibilityLabel={name} style={[s.avatar,{width:size,height:size}]}><Text style={s.initial}>{Array.from(name.trim()).at(-1)||'?'}</Text></View>;
}
export function AvatarStack({people,maxVisible=4}:{people:Person[];maxVisible?:number}) {
  const visible=people.slice(0,maxVisible),hidden=people.length-visible.length;
  return <View accessible style={s.stack} accessibilityLabel={`멤버 ${people.length}명: ${people.map(person=>person.name).join(', ')}`}>{visible.map(person=><View key={person.id} style={s.overlap}><Avatar name={person.name} size={layout.avatarSmall}/></View>)}{hidden>0&&<View style={[s.avatar,{width:layout.avatarSmall,height:layout.avatarSmall}]}><Text style={s.initial}>+{hidden}</Text></View>}</View>;
}
const s=StyleSheet.create({avatar:{borderRadius:radius.full,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center',overflow:'hidden'},initial:{fontFamily:typography.semibold,color:colors.positive,fontSize:typography.size.body},stack:{flexDirection:'row',flexWrap:'wrap',flexShrink:1,minWidth:0,alignItems:'center',gap:spacing.xs},overlap:{borderWidth:layout.focusBorder,borderColor:colors.background,borderRadius:radius.full}});
