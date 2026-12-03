import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { styles as t } from '../../../shared/components/form-ui';
const { allocations } = require('../utils/settlement');
const { expenseItemLabel } = require('../utils/settlement-summary');
const money = n => `${Number(n || 0).toLocaleString('ko-KR')}원`;
export function PersonBreakdown({event,personId}) {
 const [open,setOpen]=useState(false);
 const ids=event.people.map(p=>p.id);
 return <View><Text style={t.link} onPress={()=>setOpen(!open)}>{open?'상세 내역 접기':'부담 · 결제 상세 보기'} {open?'−':'＋'}</Text>{open&&event.expenses.map(ex=>{
  const share=allocations(ex,ids)[personId];
  if (!share && ex.payer!==personId && !ex.items.some(it=>(it.exempt||[]).includes(personId))) return null;
  return <View style={t.line} key={ex.id}><Text style={t.label}>{ex.name}{ex.sponsored?' · 내가 살게':''}</Text><Text style={t.small}>부담 {money(share)}{ex.payer===personId?` · 결제 ${money(ex.amount)}`:''}</Text>{!ex.sponsored&&ex.items.filter(it=>it.amount>0).map((it,i)=>{const n=allocations({...ex,amount:it.amount,items:[it]},ids)[personId];return n||(it.exempt||[]).includes(personId)?<Text key={it.id||i} style={t.small}>↳ {expenseItemLabel(ex,it,i)} · {money(n)}{(it.exempt||[]).includes(personId)?' (비용 빼주기)':''}</Text>:null;})}</View>;
 })}</View>;
}
