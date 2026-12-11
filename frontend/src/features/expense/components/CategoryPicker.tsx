import React, { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';
import Button from '../../../shared/components/ui/Button';
import {useCategories} from '../hooks/CategoryProvider';
import CategoryManager from './CategoryManager';
import {Banner} from '../../../shared/components/feedback';
const {selectableExpenseCategories,expenseCategory,expenseShortcuts}=require('../utils/expense-categories');

export default function CategoryPicker({value,onChange,error,snapshotLabel}:{value?:string;onChange:(value:string)=>void;error?:string;snapshotLabel?:string}) {
  const [open,setOpen]=useState(false);
  const [managing,setManaging]=useState(false);
  const [favoriteError,setFavoriteError]=useState('');
  const categories=useCategories();
  const insets=useSafeAreaInsets();
  const selected=expenseCategory(value,categories.items,snapshotLabel);
  const shortcuts=expenseShortcuts(categories.favorites,value,categories.items,snapshotLabel);
  const choose=(id:string)=>{setOpen(false);onChange(id);};
  async function favorite(id:string){
    setFavoriteError('');
    try{await categories.toggleFavorite(id);}
    catch(error){setFavoriteError(error instanceof Error?error.message:'자주 쓰는 카테고리를 저장하지 못했어요.');}
  }
  return <View style={s.field}>
    <Text style={s.label}>카테고리 (필수)</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel="카테고리 빠른 선택" style={s.shortcuts}>
      {shortcuts.map((item:any)=><Pressable key={item.id} accessibilityRole="radio" accessibilityLabel={`${item.label}${categories.favorites.includes(item.id)?', 자주 쓰는 카테고리':''}`} accessibilityState={{checked:value===item.id}} onPress={()=>choose(item.id)} style={({pressed})=>[s.shortcut,value===item.id&&s.selected,error&&{borderColor:colors.error},pressed&&s.pressed]}>
        {categories.favorites.includes(item.id)&&<Ionicons name="star" size={layout.iconSmall} color={colors.positive}/>}
        <Text numberOfLines={1} style={[s.shortcutLabel,value===item.id&&s.selectedText]}>{item.label}</Text>
      </Pressable>)}
      <Pressable accessibilityRole="button" accessibilityLabel={`전체 카테고리 선택${selected.id?` · 현재 ${selected.label}`:''}`} accessibilityState={{expanded:open}} onPress={()=>{setFavoriteError('');setOpen(true);}} style={({pressed})=>[s.all,pressed&&s.pressed]}><Text style={s.label}>전체</Text><Ionicons name="chevron-down-outline" size={layout.iconSmall} color={colors.textSecondary}/></Pressable>
    </View>
    {!!error&&<Text accessibilityRole="alert" style={[s.caption,{color:colors.error}]}>{error}</Text>}
    <Modal visible={open} transparent animationType="slide" onRequestClose={()=>setOpen(false)}>
      <View style={s.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="카테고리 선택 닫기" onPress={()=>setOpen(false)} style={StyleSheet.absoluteFill}/>
        <View style={[s.sheet,{paddingBottom:insets.bottom+spacing.lg}]} accessibilityViewIsModal>
          <View style={s.heading}><Text accessibilityRole="header" style={s.title}>어떤 지출인가요?</Text><Button variant="ghost" onPress={()=>setOpen(false)}>닫기</Button></View>
          <Text style={s.caption}>술과 안주가 포함된 지출은 ‘술자리’를 선택하세요. 술을 마시지 않은 멤버의 술값을 제외할 수 있어요. 카테고리는 소비 분석에도 반영돼요.</Text>
          <Text style={s.caption}>☆를 눌러 자주 쓰는 카테고리를 3개까지 지정할 수 있어요.</Text>
          <Banner message={favoriteError}/>
          <Banner message={categories.error} onRetry={categories.reload}/>
          <Button variant="ghost" onPress={()=>{setOpen(false);setManaging(true);}}>내 카테고리 추가·설정</Button>
          <FlatList style={s.list} data={selectableExpenseCategories(categories.items,value)} numColumns={3} keyExtractor={(item:any)=>item.id} columnWrapperStyle={s.columns} ItemSeparatorComponent={()=> <View style={s.separator}/>} renderItem={({item}:any)=>{
            const pinned=categories.favorites.includes(item.id),blocked=categories.favoriteBusy||!categories.favoritesReady||!!item.archived;
            return <View style={[s.optionCell,value===item.id&&s.selected]}>
              <Pressable accessibilityRole="radio" accessibilityLabel={`${item.label}, ${item.description}`} accessibilityState={{checked:value===item.id}} onPress={()=>choose(item.id)} style={({pressed})=>[s.option,pressed&&s.pressed]}><Ionicons style={{alignSelf:'flex-start'}} name={item.icon} size={layout.iconLarge} color={value===item.id?colors.positive:colors.textSecondary}/><Text style={[s.optionLabel,value===item.id&&s.selectedText]}>{item.label}</Text></Pressable>
              <Pressable accessibilityRole="checkbox" accessibilityLabel={`${item.label} 자주 쓰는 카테고리 ${pinned?'해제':'지정'}`} accessibilityState={{checked:pinned,disabled:blocked}} disabled={blocked} onPress={()=>favorite(item.id)} style={s.star}><Ionicons name={pinned?'star':'star-outline'} size={layout.iconSmall} color={pinned?colors.positive:colors.textSecondary}/></Pressable>
            </View>;
          }}/>
          <Text style={s.caption}>차량비에는 주유·충전·주차·통행료가 포함돼요.</Text>
        </View>
      </View>
    </Modal>
    <CategoryManager visible={managing} onClose={()=>setManaging(false)}/>
  </View>;
}
const s=StyleSheet.create({field:{gap:spacing.sm},label:{...textStyles.label},shortcuts:{flexDirection:'row',gap:spacing.xs},shortcut:{flex:1,minWidth:0,minHeight:layout.touch,paddingHorizontal:spacing.xs,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:spacing.xs},shortcutLabel:{...textStyles.label,flexShrink:1},all:{minHeight:layout.touch,paddingHorizontal:spacing.sm,flexDirection:'row',alignItems:'center',gap:spacing.xs},pressed:{backgroundColor:colors.surface},caption:{...textStyles.secondary},overlay:{flex:1,backgroundColor:colors.overlay,justifyContent:'flex-end'},sheet:{backgroundColor:colors.background,borderTopLeftRadius:radius.card,borderTopRightRadius:radius.card,padding:spacing.lg,maxHeight:'85%',maxWidth:layout.content,width:'100%',alignSelf:'center',gap:spacing.md},heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.md},title:{...textStyles.title},list:{flexShrink:1},separator:{height:spacing.sm},columns:{gap:spacing.sm},optionCell:{width:'31%',borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button,overflow:'hidden'},option:{minHeight:layout.header,padding:spacing.md,paddingTop:spacing.sm,alignItems:'stretch',justifyContent:'center',gap:spacing.md},optionLabel:{...textStyles.label,textAlign:'center'},star:{position:'absolute',top:0,right:0,width:layout.touch,height:layout.touch,alignItems:'center',justifyContent:'center'},selected:{backgroundColor:colors.primarySoft,borderColor:colors.primary},selectedText:{color:colors.positive}});
