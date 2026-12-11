import React, {useState} from 'react';
import {FlatList,Modal,StyleSheet,Text,TouchableOpacity,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {InlineError} from './feedback';
import {colors,layout,opacity,radius,spacing,textStyles,typography} from '../theme/tokens';
const {dateKey,dateInRange,monthInRange,initialCalendarDate}=require('../utils/calendar-dates');
const {displayDate}=require('../utils/display-date');
const weekdays=['일','월','화','수','목','금','토'];
const dateLabel=value=>{const [year,month,day]=value.split('-').map(Number);return `${year}년 ${month}월 ${day}일`;};

export function CalendarField({label,value,minDate,maxDate,onChange,allowClear=false,yearSelection=false,showToday=true,error='',placeholder='날짜 선택',compact=false,disabled=false}) {
  const insets=useSafeAreaInsets();
  const [visible,setVisible]=useState(false),[month,setMonth]=useState(()=>new Date()),[picker,setPicker]=useState('days');
  const now=new Date(),today=dateKey(now.getFullYear(),now.getMonth(),now.getDate());
  const year=month.getFullYear(),monthIndex=month.getMonth();
  const first=new Date(year,monthIndex,1).getDay(),days=new Date(year,monthIndex+1,0).getDate();
  const previousDisabled=!monthInRange(year,monthIndex-1,minDate,maxDate),nextDisabled=!monthInRange(year,monthIndex+1,minDate,maxDate);
  const minYear=minDate?Number(minDate.slice(0,4)):1900,maxYear=maxDate?Number(maxDate.slice(0,4)):Math.max(now.getFullYear(),year);
  const years=yearSelection?Array.from({length:Math.max(0,maxYear-minYear+1)},(_,index)=>maxYear-index):[];
  const close=()=>setVisible(false);
  const open=()=>{
    const initial=initialCalendarDate(value,minDate,maxDate,today),[selectedYear,selectedMonth]=initial.split('-').map(Number);
    setMonth(new Date(selectedYear,selectedMonth-1,1));setPicker('days');setVisible(true);
  };
  const move=offset=>{const target=new Date(year,monthIndex+offset,1);if(monthInRange(target.getFullYear(),target.getMonth(),minDate,maxDate))setMonth(target);};
  const pick=date=>{if(date===''?allowClear:dateInRange(date,minDate,maxDate)){onChange(date);close();}};
  const pickYear=selectedYear=>{
    const allowed=Array.from({length:12},(_,index)=>index).filter(index=>monthInRange(selectedYear,index,minDate,maxDate));
    if(!allowed.length)return;
    const closest=allowed.reduce((best,index)=>Math.abs(index-monthIndex)<Math.abs(best-monthIndex)?index:best,allowed[0]);
    setMonth(new Date(selectedYear,closest,1));setPicker('months');
  };
  const cells=[...weekdays.map((label,index)=>({key:`weekday-${index}`,type:'weekday',label})),
    ...Array.from({length:first},(_,index)=>({key:`blank-${index}`,type:'blank'})),
    ...Array.from({length:days},(_,index)=>({key:dateKey(year,monthIndex,index+1),type:'day',day:index+1}))];
  return <View style={s.field}>
    {!compact&&<Text style={s.label}>{label}</Text>}
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${label} 선택${value?`, ${dateLabel(value)}`:''}`} accessibilityState={{expanded:visible,disabled}} disabled={disabled} onPress={open} style={[s.row,s.input,error&&s.invalid]}>
      <Text style={s.value}>{value?(compact?displayDate(value):dateLabel(value)):placeholder}</Text><Text style={s.link}>{compact?'▾':'달력 ›'}</Text>
    </TouchableOpacity>
    <InlineError>{error}</InlineError>
    <Modal visible={visible} transparent animationType="none" onRequestClose={close}>
      <View style={[s.overlay,{paddingTop:insets.top+spacing.md,paddingBottom:insets.bottom+spacing.md}]}>
        <View style={s.dialog} accessibilityViewIsModal>
          <View style={s.row}><Text style={s.title} accessibilityRole="header">{label} 선택</Text><TouchableOpacity accessibilityRole="button" onPress={close} style={s.control}><Text style={s.link}>닫기</Text></TouchableOpacity></View>
          <View style={s.row}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="이전 달" disabled={previousDisabled||picker!=='days'} style={s.control} onPress={()=>move(-1)}><Text style={[s.arrow,(previousDisabled||picker!=='days')&&s.disabled]}>‹</Text></TouchableOpacity>
            {yearSelection?<TouchableOpacity accessibilityRole="button" accessibilityLabel="연도와 월 선택" style={s.control} onPress={()=>setPicker(picker==='years'?'days':'years')}><Text style={s.month}>{year}년 {monthIndex+1}월 ▾</Text></TouchableOpacity>:<Text style={s.month} accessibilityLiveRegion="polite">{year}년 {monthIndex+1}월</Text>}
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="다음 달" disabled={nextDisabled||picker!=='days'} style={s.control} onPress={()=>move(1)}><Text style={[s.arrow,(nextDisabled||picker!=='days')&&s.disabled]}>›</Text></TouchableOpacity>
          </View>
          {picker==='years'?<><Text style={s.hint}>연도를 고른 뒤 월과 날짜를 선택하세요.</Text><FlatList key="years" style={s.yearList} data={years} keyExtractor={item=>String(item)} initialScrollIndex={Math.max(0,years.indexOf(year))} getItemLayout={(_,index)=>({length:layout.touch,offset:layout.touch*index,index})} renderItem={({item})=><TouchableOpacity accessibilityRole="button" accessibilityLabel={`${item}년 선택`} accessibilityState={{selected:item===year}} onPress={()=>pickYear(item)} style={[s.year,item===year&&s.selected]}><Text style={[s.value,item===year&&s.selectedText]}>{item}년</Text></TouchableOpacity>}/></>:
            picker==='months'?<><Text style={s.hint}>{year}년의 월을 선택하세요.</Text><FlatList key="months" style={[s.list,{height:layout.touch*4}]} numColumns={3} data={Array.from({length:12},(_,index)=>index)} keyExtractor={item=>String(item)} renderItem={({item})=>{const disabled=!monthInRange(year,item,minDate,maxDate);return <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${year}년 ${item+1}월 선택`} accessibilityState={{selected:item===monthIndex,disabled}} disabled={disabled} onPress={()=>{setMonth(new Date(year,item,1));setPicker('days');}} style={[s.monthCell,item===monthIndex&&s.selected]}><Text style={[s.value,item===monthIndex&&s.selectedText,disabled&&s.disabled]}>{item+1}월</Text></TouchableOpacity>;}}/></>:
            <FlatList key="days" style={[s.list,{height:Math.ceil(cells.length/7)*layout.touch}]} numColumns={7} data={cells} keyExtractor={item=>item.key} renderItem={({item})=>{
              if(item.type==='weekday')return <View style={s.cell}><Text style={s.hint}>{item.label}</Text></View>;
              if(item.type==='blank')return <View style={s.cell}/>;
              const date=item.key,selected=date===value,disabled=!dateInRange(date,minDate,maxDate);
              return <View style={s.cell}><TouchableOpacity accessibilityRole="button" accessibilityLabel={dateLabel(date)} accessibilityState={{selected,disabled}} disabled={disabled} onPress={()=>pick(date)} style={[s.day,selected&&s.selected]}><Text style={[s.value,date===today&&s.today,selected&&s.selectedText,disabled&&s.disabled]}>{item.day}</Text></TouchableOpacity></View>;
            }}/>
          }
          {picker!=='days'&&<TouchableOpacity accessibilityRole="button" style={s.control} onPress={()=>setPicker('days')}><Text style={s.link}>날짜 선택으로 돌아가기</Text></TouchableOpacity>}
          {showToday&&dateInRange(today,minDate,maxDate)&&<TouchableOpacity accessibilityRole="button" style={s.control} onPress={()=>pick(today)}><Text style={s.link}>오늘 선택</Text></TouchableOpacity>}
          {allowClear&&!!value&&<TouchableOpacity accessibilityRole="button" accessibilityLabel={`${label} 선택 해제`} style={s.control} onPress={()=>pick('')}><Text style={s.link}>선택 해제</Text></TouchableOpacity>}
        </View>
      </View>
    </Modal>
  </View>;
}
const s=StyleSheet.create({
  field:{marginBottom:spacing.xs},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:spacing.sm},label:{...textStyles.label,marginBottom:spacing.sm},input:{minHeight:layout.control,paddingHorizontal:spacing.md,borderWidth:layout.border,borderRadius:radius.button,borderColor:colors.border,backgroundColor:colors.surface},invalid:{borderColor:colors.error},value:{...textStyles.body,flexShrink:1},link:{...textStyles.label,color:colors.positive},hint:{...textStyles.secondary},
  overlay:{flex:1,backgroundColor:colors.overlay,alignItems:'center',justifyContent:'center',paddingHorizontal:spacing.md},dialog:{width:'100%',maxWidth:layout.calendarWidth,maxHeight:'100%',padding:spacing.md,borderRadius:radius.card,backgroundColor:colors.background,gap:spacing.xs},title:{...textStyles.label,fontFamily:typography.bold,fontSize:typography.size.subtitle,flexShrink:1},month:{...textStyles.label,fontSize:typography.size.subtitle},control:{minHeight:layout.touch,minWidth:layout.touch,paddingHorizontal:spacing.xs,alignItems:'center',justifyContent:'center'},arrow:{fontFamily:typography.bold,fontSize:typography.size.hero,color:colors.positive},list:{flexGrow:0,flexShrink:1},yearList:{height:layout.calendarPickerHeight,flexGrow:0,flexShrink:1},year:{height:layout.touch,alignItems:'center',justifyContent:'center',borderRadius:radius.button},monthCell:{flex:1,minHeight:layout.touch,alignItems:'center',justifyContent:'center',borderRadius:radius.button},cell:{width:'14.285714%',minHeight:layout.touch,alignItems:'center',justifyContent:'center'},day:{width:'100%',maxWidth:layout.touch,minHeight:layout.touch,borderRadius:radius.button,alignItems:'center',justifyContent:'center'},today:{fontFamily:typography.bold,color:colors.positive},selected:{backgroundColor:colors.primary},selectedText:{fontFamily:typography.bold,color:colors.onPrimary},disabled:{opacity:opacity.disabled},
});
