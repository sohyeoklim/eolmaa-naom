import React,{type ReactNode} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View,type StyleProp,type ViewStyle} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {colors,layout,radius,spacing,textStyles,typography} from '../../theme/tokens';

export function CompactCard({children,style}:{children:ReactNode;style?:StyleProp<ViewStyle>}) {
  return <View style={[compactStyles.card,style]}>{children}</View>;
}
export function StatusBadge({label,tone='neutral'}:{label:string;tone?:'neutral'|'positive'|'warning'}) {
  return <View style={[compactStyles.badge,{backgroundColor:tone==='positive'?colors.primarySoft:tone==='warning'?colors.negativeSoft:colors.surface}]}>
    <Text style={[compactStyles.badgeLabel,{color:tone==='positive'?colors.positive:tone==='warning'?colors.error:colors.textSecondary}]}>{label}</Text>
  </View>;
}
export function FilterChips({options,value,onChange}:{options:{id:string;label:string}[];value:string;onChange:(id:string)=>void}) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={compactStyles.filters} contentContainerStyle={compactStyles.filterContent}>
    <View accessibilityRole="radiogroup" style={compactStyles.row}>{options.map(option=><Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{checked:value===option.id}} onPress={()=>onChange(option.id)} style={[compactStyles.chip,value===option.id&&compactStyles.selected]}>
      <Text style={[compactStyles.chipLabel,value===option.id&&{color:colors.positive}]}>{option.label}</Text>
    </Pressable>)}</View>
  </ScrollView>;
}
export function CompactLink({title,meta,icon,badge,onPress,expanded}:{title:string;meta?:string;icon?:React.ComponentProps<typeof Ionicons>['name'];badge?:ReactNode;onPress:()=>void;expanded?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={[title,meta].filter(Boolean).join(', ')} accessibilityState={expanded===undefined?undefined:{expanded}} onPress={onPress} style={({pressed})=>[compactStyles.link,pressed&&compactStyles.pressed]}>
    {icon&&<View style={compactStyles.icon}><Ionicons name={icon} size={layout.icon} color={colors.positive}/></View>}
    <View style={compactStyles.copy}><Text numberOfLines={2} style={compactStyles.title}>{title}</Text>{!!meta&&<Text style={compactStyles.caption}>{meta}</Text>}</View>
    {badge}
    <Ionicons name={expanded===undefined?'chevron-forward':expanded?'chevron-up':'chevron-down'} size={layout.iconSmall} color={colors.textSecondary}/>
  </Pressable>;
}
export function EmptyMessage({icon='file-tray-outline',title}:{icon?:React.ComponentProps<typeof Ionicons>['name'];title:string}) {
  return <View style={compactStyles.empty}><Ionicons name={icon} size={layout.iconLarge} color={colors.textSecondary}/><Text style={compactStyles.caption}>{title}</Text></View>;
}
export const compactStyles=StyleSheet.create({
  card:{padding:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,backgroundColor:colors.background,gap:spacing.sm,marginBottom:spacing.sm},
  row:{flexDirection:'row',alignItems:'center',gap:spacing.sm},between:{justifyContent:'space-between'},
  copy:{flex:1,minWidth:0,gap:spacing.xs},title:{...textStyles.label},caption:{...textStyles.secondary,fontSize:typography.size.caption},
  link:{flexDirection:'row',alignItems:'center',gap:spacing.sm,minHeight:layout.touch},
  icon:{width:32,height:32,borderRadius:radius.button,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},
  badge:{alignSelf:'flex-start',paddingHorizontal:spacing.sm,paddingVertical:spacing.xs,borderRadius:radius.full,flexShrink:0},badgeLabel:{...textStyles.secondary,fontSize:typography.size.caption,lineHeight:16},
  filters:{flexGrow:0,marginBottom:spacing.sm},filterContent:{gap:spacing.sm},chip:{minHeight:layout.touch,paddingHorizontal:spacing.md,justifyContent:'center',borderRadius:radius.button,backgroundColor:colors.surface},selected:{backgroundColor:colors.primarySoft},chipLabel:{...textStyles.label,color:colors.textSecondary},
  divider:{borderTopWidth:layout.border,borderColor:colors.border,paddingTop:spacing.sm},
  action:{minHeight:layout.touch,paddingHorizontal:spacing.sm,paddingVertical:spacing.sm,alignSelf:'flex-end'},
  body:{...textStyles.body,fontSize:typography.size.label,lineHeight:22},
  section:{...textStyles.label,marginTop:spacing.md,marginBottom:spacing.sm},
  empty:{paddingVertical:spacing.xl,alignItems:'center',gap:spacing.sm},pressed:{opacity:0.65},
});
