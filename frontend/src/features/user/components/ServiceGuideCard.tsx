import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {colors,layout,radius,spacing,textStyles,typography} from '../../../shared/theme/tokens';
import type {GuideFeature} from '../utils/service-guide';
import ServiceGuidePreview from './ServiceGuidePreview';

export default function ServiceGuideCard({feature,wide}:{feature:GuideFeature;wide:boolean}) {
  const [expanded,setExpanded]=useState(false);
  return <View style={[s.card,{backgroundColor:feature.background}]}>
    <View style={s.heading}><View style={[s.icon,{backgroundColor:colors.background}]}><Ionicons name={feature.icon} size={layout.iconLarge} color={feature.ink}/></View><Text style={[s.label,{color:feature.ink}]}>{feature.label}</Text><Text style={[s.number,{color:feature.ink}]}>{feature.number}</Text></View>
    <View style={[s.body,wide&&s.wideBody]}>
      <View style={[s.copy,wide&&s.wideCopy]}>
        <Text accessibilityRole="header" style={s.title}>{feature.title}</Text>
        <Text style={s.description}>{feature.description}</Text>
        <View style={s.highlights}>{feature.highlights.map(item=><View key={item} style={s.highlight}><Ionicons name="checkmark-outline" size={layout.iconSmall} color={feature.ink}/><Text style={[s.highlightText,{color:feature.ink}]}>{item}</Text></View>)}</View>
      </View>
      <View style={[s.preview,wide&&s.widePreview]}><ServiceGuidePreview feature={feature.id}/></View>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`${feature.label} 자세히 ${expanded?'접기':'보기'}`} accessibilityState={{expanded}} onPress={()=>setExpanded(value=>!value)} style={({pressed})=>[s.toggle,pressed&&s.pressed]}>
      <Text style={[s.label,{color:feature.ink}]}>{expanded?'설명 접기':'자세히 보기'}</Text><Ionicons name={expanded?'chevron-up-outline':'chevron-down-outline'} size={layout.iconSmall} color={feature.ink}/>
    </Pressable>
    {expanded&&<View style={s.details}>{feature.details.map(([title,description])=><View key={title} style={s.detail}><Text style={s.label}>{title}</Text><Text style={s.description}>{description}</Text></View>)}</View>}
  </View>;
}
const s=StyleSheet.create({
  card:{borderRadius:24,padding:spacing.lg,gap:spacing.lg},heading:{flexDirection:'row',alignItems:'center',gap:spacing.sm},icon:{height:layout.touch,width:layout.touch,borderRadius:radius.card,alignItems:'center',justifyContent:'center'},label:{...textStyles.label},number:{...textStyles.label,marginLeft:'auto',opacity:.65},
  body:{gap:spacing.lg},wideBody:{flexDirection:'row',alignItems:'center',gap:spacing.xxl},copy:{gap:spacing.md,minWidth:0},wideCopy:{flex:1},title:{...textStyles.title,fontSize:23,lineHeight:33},description:{...textStyles.body,fontSize:14,lineHeight:24},highlights:{gap:spacing.sm},highlight:{flexDirection:'row',gap:spacing.sm,alignItems:'center'},highlightText:{...textStyles.label,fontSize:typography.size.small,flex:1},preview:{width:'100%'},widePreview:{width:310},
  toggle:{minHeight:layout.touch,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderTopWidth:layout.border,borderColor:'#00000012',paddingTop:spacing.sm},pressed:{opacity:.65},details:{gap:spacing.lg,paddingBottom:spacing.sm},detail:{gap:spacing.xs},
});
