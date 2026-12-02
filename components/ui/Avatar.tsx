import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, layout, radius, spacing, typography } from '../../theme/tokens';

export type Person = {id:string;name:string;image?:string};
export default function Avatar({name,image,size=layout.avatar}:{name:string;image?:string;size?:number}) {
  return <View accessibilityLabel={name} style={[s.avatar,{width:size,height:size}]}>{image?<Image source={{uri:image}} style={s.image}/>:<Text style={s.initial}>{Array.from(name.trim()).at(-1)||'?'}</Text>}</View>;
}
export function AvatarStack({people}:{people:Person[]}) {
  return <View style={s.stack} accessibilityLabel={people.map(person=>person.name).join(', ')}>{people.map(person=><View key={person.id} style={s.overlap}><Avatar name={person.name} image={person.image} size={layout.avatarSmall}/></View>)}</View>;
}
const s=StyleSheet.create({avatar:{borderRadius:radius.full,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center',overflow:'hidden'},image:{width:'100%',height:'100%'},initial:{fontFamily:typography.semibold,color:colors.positive,fontSize:typography.size.body},stack:{flexDirection:'row',flexWrap:'wrap',flexShrink:1,minWidth:0,alignItems:'center',gap:spacing.xs},overlap:{borderWidth:layout.focusBorder,borderColor:colors.background,borderRadius:radius.full}});
