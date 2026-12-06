import React, { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';
import Button from '../../../shared/components/ui/Button';
import {useCategories} from '../hooks/CategoryProvider';
import CategoryManager from './CategoryManager';
const {selectableExpenseCategories,expenseCategory}=require('../utils/expense-categories');

export default function CategoryPicker({value,onChange,error,snapshotLabel}:{value?:string;onChange:(value:string)=>void;error?:string;snapshotLabel?:string}) {
  const [open,setOpen]=useState(false);
  const [managing,setManaging]=useState(false);
  const categories=useCategories();
  const insets=useSafeAreaInsets();
  const selected=expenseCategory(value,categories.items,snapshotLabel);
  const choose=(id:string)=>{setOpen(false);onChange(id);};
  return <View style={s.field}>
    <Text style={s.label}>카테고리 (필수)</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`카테고리 선택 (필수)${selected.id ? ` · ${selected.label}` : ''}`} accessibilityState={{expanded:open}} onPress={()=>setOpen(true)} style={({pressed})=>[s.input,error&&{borderColor:colors.error},pressed&&s.pressed]}>
      <Ionicons name={selected.icon} size={layout.icon} color={colors.positive}/><Text style={[s.value,!selected.id&&s.placeholder]}>{selected.id?selected.label:'카테고리를 선택하세요'}</Text><Ionicons name="chevron-down-outline" size={layout.iconSmall} color={colors.textSecondary}/>
    </Pressable>
    <Text style={s.caption}>카테고리를 알맞게 선택해 주세요. 술자리는 술값 제외 기능을 제공하고, 선택한 카테고리는 내 소비 분석에 활용돼요.</Text>
    {!!error&&<Text accessibilityRole="alert" style={[s.caption,{color:colors.error}]}>{error}</Text>}
    {selected.id==='vehicle'&&<Text style={s.caption}>{selected.description}</Text>}
    <Modal visible={open} transparent animationType="slide" onRequestClose={()=>setOpen(false)}>
      <View style={s.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="카테고리 선택 닫기" onPress={()=>setOpen(false)} style={StyleSheet.absoluteFill}/>
        <View style={[s.sheet,{paddingBottom:insets.bottom+spacing.lg}]} accessibilityViewIsModal>
          <View style={s.heading}><Text accessibilityRole="header" style={s.title}>어떤 지출인가요?</Text><Button variant="ghost" onPress={()=>setOpen(false)}>닫기</Button></View>
          <Text style={s.caption}>지출에 맞는 카테고리를 골라 주세요. 술자리에는 술값 제외 기능이 있고, 카테고리별 소비 분석에도 반영돼요.</Text>
          <Button variant="ghost" onPress={()=>{setOpen(false);setManaging(true);}}>내 카테고리 추가·설정</Button>
          <FlatList data={selectableExpenseCategories(categories.items,value)} numColumns={3} keyExtractor={(item:any)=>item.id} columnWrapperStyle={s.columns} ItemSeparatorComponent={()=> <View style={s.separator}/>} renderItem={({item}:any)=><Pressable accessibilityRole="radio" accessibilityLabel={`${item.label}, ${item.description}`} accessibilityState={{checked:value===item.id}} onPress={()=>choose(item.id)} style={({pressed})=>[s.option,value===item.id&&s.selected,pressed&&s.pressed]}><Ionicons name={item.icon} size={layout.iconLarge} color={value===item.id?colors.positive:colors.textSecondary}/><Text style={[s.label,value===item.id&&s.selectedText]}>{item.label}</Text></Pressable>}/>
          <Text style={s.caption}>차량비에는 주유·충전·주차·통행료가 포함돼요.</Text>
        </View>
      </View>
    </Modal>
    <CategoryManager visible={managing} onClose={()=>setManaging(false)}/>
  </View>;
}
const s=StyleSheet.create({field:{gap:spacing.sm},label:{...textStyles.label},input:{minHeight:layout.control,padding:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button,flexDirection:'row',alignItems:'center',gap:spacing.md},value:{...textStyles.body,flex:1},placeholder:{color:colors.textSecondary},pressed:{backgroundColor:colors.surface},caption:{...textStyles.secondary},overlay:{flex:1,backgroundColor:colors.overlay,justifyContent:'flex-end'},sheet:{backgroundColor:colors.background,borderTopLeftRadius:radius.card,borderTopRightRadius:radius.card,padding:spacing.lg,maxHeight:'85%',maxWidth:layout.content,width:'100%',alignSelf:'center',gap:spacing.md},heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.md},title:{...textStyles.title},separator:{height:spacing.sm},columns:{gap:spacing.sm},option:{width:'31%',minHeight:layout.header,padding:spacing.md,alignItems:'center',justifyContent:'center',gap:spacing.sm,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button},selected:{backgroundColor:colors.primarySoft,borderColor:colors.primary},selectedText:{color:colors.positive}});
