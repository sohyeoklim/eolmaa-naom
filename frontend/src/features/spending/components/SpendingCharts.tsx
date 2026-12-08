import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Svg,{Circle} from 'react-native-svg';
import {colors,layout,radius,spacing,textStyles,typography} from '../../../shared/theme/tokens';
const {categoryChartData,monthlyChartData}=require('../utils/chart-data');
const {formatWonAmount:won}=require('../../../shared/utils/won');
type Amount=number|bigint;
type Category={id:string;label:string;amount:Amount};
type Month={month:string;label:string;amount:Amount};

export function MonthlySpendingChart({data,title='월별 소비 금액',description}:{data:Month[];title?:string;description?:string}) {
  const rows=monthlyChartData([...data].sort((a,b)=>a.month.localeCompare(b.month)));
  const [selected,setSelected]=useState('');
  const current=rows.find((row:Month)=>row.month===selected)||rows[rows.length-1];
  const empty=!rows.some((row:Month)=>BigInt(row.amount)>0n);
  return <View style={s.section}>
    <Text accessibilityRole="header" style={s.heading}>{title}</Text>
    {description&&<Text style={s.caption}>{description}</Text>}
    <View accessibilityLiveRegion="polite" style={s.selectedMonth}>
      {current?<><Text style={s.caption}>{current.label}</Text><Text style={s.selected}>{won(current.amount)}</Text></>:<Text style={s.selected}>기록이 없어요</Text>}
    </View>
    <View style={s.plot}><View style={s.gridArea} pointerEvents="none">{[0,1,2,3].map(index=><View key={index} style={[s.grid,{bottom:`${index*30}%`}]}/>)}</View>
      {rows.map((row:Month&{ratio:number})=><Pressable key={row.month} accessibilityRole="button" accessibilityLabel={`${row.label} 소비 ${won(row.amount)}`} accessibilityState={{selected:current?.month===row.month}} onPress={()=>setSelected(row.month)} style={s.column}>
        <View style={s.barTrack}><View style={[s.bar,{height:row.ratio?`${Math.max(row.ratio*100,1)}%`:0,backgroundColor:current?.month===row.month?colors.positive:colors.primary}]}/></View>
        <Text style={s.month}>{row.month.slice(2,4)}.{row.month.slice(5)}</Text>
      </Pressable>)}
    </View>
    <Text style={s.caption}>{empty?'이 기간에 기록된 소비가 없어요.':'막대를 누르면 해당 월의 정확한 금액을 확인할 수 있어요.'}</Text>
  </View>;
}

export function CategorySpendingChart({data,onSelect,title='카테고리별 소비 비중'}:{data:Category[];onSelect?:(id:string)=>void;title?:string}) {
  const {total,slices}=categoryChartData(data);
  const [selected,setSelected]=useState('');
  const current=slices.find((slice:Category)=>slice.id===selected);
  const circumference=2*Math.PI*68;
  return <View style={s.section}>
    <Text accessibilityRole="header" style={s.heading}>{title}</Text>
    {!slices.length?<Text style={s.caption}>선택한 기간에 소비 내역이 없어요.</Text>:<>
      <View style={s.ring} accessible accessibilityLabel={`카테고리별 소비 비중. ${slices.map((slice:any)=>`${slice.label} ${slice.percentage.toFixed(1)}퍼센트, ${won(slice.amount)}`).join('. ')}`}>
        <Svg width={196} height={196} viewBox="0 0 196 196" accessible={false}>
          <Circle cx={98} cy={98} r={68} fill="none" stroke={colors.border} strokeWidth={36}/>
          {slices.map((slice:any)=><Circle key={slice.id} cx={98} cy={98} r={68} fill="none" stroke={slice.color} strokeWidth={current?.id===slice.id?42:36}
            strokeDasharray={`${slice.fraction*circumference} ${circumference}`} strokeDashoffset={-slice.offset*circumference} rotation={-90} origin="98, 98"/>)}
        </Svg>
        <View pointerEvents="none" style={s.ringLabel}><Text style={s.caption}>{current?.label||'전체 소비'}</Text><Text style={s.ringAmount} numberOfLines={2} adjustsFontSizeToFit>{won(current?.amount??total)}</Text></View>
      </View>
      <View>{slices.map((slice:any)=><Pressable key={slice.id} accessibilityRole="button" accessibilityLabel={`${slice.label} ${won(slice.amount)}, ${slice.percentage.toFixed(1)}퍼센트`} accessibilityState={{selected:selected===slice.id}} onPress={()=>{setSelected(selected===slice.id?'':slice.id);if(onSelect&&slice.id!=='chart-remainder')onSelect(slice.id);}} style={({pressed})=>[s.legend,(pressed||current?.id===slice.id)&&{backgroundColor:colors.surface}]}>
        <View style={[s.dot,{backgroundColor:slice.color}]}/><Text style={[s.body,s.grow]}>{slice.label}</Text><View style={s.legendAmount}><Text style={s.body}>{won(slice.amount)}</Text><Text style={s.caption}>{slice.percentage.toFixed(1)}%</Text></View>
      </Pressable>)}</View>
    </>}
  </View>;
}
const s=StyleSheet.create({section:{gap:spacing.md},heading:{...textStyles.label,fontSize:typography.size.subtitle},caption:{...textStyles.secondary},body:{...textStyles.body},selectedMonth:{gap:spacing.xs},selected:{...textStyles.label,fontVariant:typography.tabular},plot:{height:190,flexDirection:'row',gap:spacing.sm,paddingTop:spacing.md},gridArea:{position:'absolute',left:0,right:0,top:spacing.md,bottom:26},grid:{position:'absolute',left:0,right:0,borderTopWidth:layout.border,borderColor:colors.border},column:{flex:1,minWidth:0,alignItems:'center',gap:spacing.sm},barTrack:{flex:1,width:'100%',justifyContent:'flex-end',alignItems:'center'},bar:{width:'65%',maxWidth:48,borderTopLeftRadius:radius.button,borderTopRightRadius:radius.button},month:{...textStyles.secondary,fontVariant:typography.tabular},ring:{width:196,height:196,alignSelf:'center',justifyContent:'center',alignItems:'center'},ringLabel:{position:'absolute',width:92,alignItems:'center',gap:spacing.xs},ringAmount:{...textStyles.label,textAlign:'center',fontVariant:typography.tabular},legend:{minHeight:layout.touch,flexDirection:'row',alignItems:'center',gap:spacing.md,paddingVertical:spacing.sm},dot:{width:12,height:12,borderRadius:radius.full},grow:{flex:1,minWidth:0},legendAmount:{alignItems:'flex-end',gap:spacing.xs}});
