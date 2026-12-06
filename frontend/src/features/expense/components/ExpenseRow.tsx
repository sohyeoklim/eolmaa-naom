import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, layout, radius, spacing, textStyles, typography } from '../../../shared/theme/tokens';
import AmountText, { formatAmount } from '../../../shared/components/ui/AmountText';
import {useCategories} from '../hooks/CategoryProvider';
const {allocations}=require('../../settlement/utils/settlement');
const {expenseCategory}=require('../utils/expense-categories');
const {foreignMoney}=require('../utils/travel-expenses');

export default function ExpenseRow({expense,event,personId,onPress,onLongPress,disabled=false,display}:any) {
  const categories=useCategories();
  const share=personId?allocations(expense,event.people.map((person:any)=>person.id))[personId]||0:0;
  const net=personId?(expense.payer===personId?expense.amount-share:-share):0;
  const payer=event.people.find((person:any)=>person.id===expense.payer)?.name||'알 수 없음';
  const [,month,day]=expense.date.split('-');
  const category=expenseCategory(expense.category,categories.items,expense.categoryLabel);
  const total=display?display.total([expense]):expense.foreignPayment?`${foreignMoney(expense.foreignPayment)} · ${formatAmount(expense.amount)}`:formatAmount(expense.amount);
  const netDisplay=display?.net(expense,net,personId);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${expense.name}, ${category.label}, ${payer}가 ${total} 결제, ${net>0?'빌려준 돈':net<0?'빌린 돈':'부담 없음'} ${netDisplay??formatAmount(net)}`} accessibilityHint={onLongPress?'길게 누르면 지출 삭제를 확인할 수 있어요.':undefined}
    accessibilityActions={onLongPress?[{name:'delete',label:'지출 삭제'}]:undefined} onAccessibilityAction={onLongPress?e=>{if(e.nativeEvent.actionName==='delete')onLongPress();}:undefined}
    disabled={disabled} onPress={onPress} onLongPress={onLongPress} delayLongPress={550} style={({pressed})=>[s.row,pressed&&s.pressed]}>
    <View style={s.date}><Text style={s.month}>{Number(month)}월</Text><Text style={s.day}>{Number(day)}</Text></View>
    <View style={s.icon}><Ionicons name={category.icon} size={layout.icon} color={colors.textSecondary}/></View>
    <View style={s.center}><Text numberOfLines={1} style={s.name}>{expense.name}</Text><Text style={s.note}>{category.label} · {payer}가 {total} 결제</Text>{expense.sponsored&&<Text style={s.note}>결제자 전액 부담 · 청구 없음</Text>}</View>
    <View style={s.right}><Text style={[s.note,{color:net>0?colors.positive:net<0?colors.negative:colors.textSecondary}]}>{net>0?'빌려준 돈':net<0?'빌린 돈':'부담 없음'}</Text><AmountText value={net} formattedValue={netDisplay}/></View>
  </Pressable>;
}
const s=StyleSheet.create({row:{flexDirection:'row',alignItems:'center',gap:spacing.md,paddingVertical:spacing.lg,borderBottomWidth:layout.border,borderColor:colors.border},pressed:{backgroundColor:colors.surface},date:{width:layout.date,alignItems:'center',gap:spacing.xs},month:{...textStyles.secondary},day:{...textStyles.label,fontSize:typography.size.subtitle},icon:{width:layout.avatar,height:layout.avatar,borderRadius:radius.full,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'},center:{flex:1,minWidth:0,gap:spacing.xs},name:{...textStyles.label},note:{...textStyles.secondary},right:{alignItems:'flex-end',gap:spacing.xs}});
