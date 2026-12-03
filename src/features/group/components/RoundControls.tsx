import React, { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Button from '../../../shared/components/ui/Button';
import Sheet from '../../../shared/components/ui/Sheet';
import InfoTip from '../../../shared/components/ui/InfoTip';
import { useAccount, useAccountRefreshBlock } from '../../account/hooks/AccountProvider';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';
const {expenseMemberIds,nextRoundName}=require('../utils/rounds');
const {canEditGroup}=require('../utils/shared-groups');

export function ChoiceList({data,value,onSelect}:any) {
  return <FlatList horizontal data={data} keyExtractor={(item:any)=>item.id} showsHorizontalScrollIndicator={false} contentContainerStyle={s.choices} renderItem={({item})=><Pressable accessibilityRole="radio" accessibilityState={{checked:value===item.id}} onPress={()=>onSelect(item.id)} style={[s.chip,value===item.id&&s.selected]}><Text style={s.label}>{item.name}</Text></Pressable>}/>;
}
export default function RoundControls({event,selected,onSelect,onSave,onDelete}:any) {
  const {setToast:showToast}=useAccount();
  const [mode,setMode]=useState(''),[name,setName]=useState(''),[place,setPlace]=useState(''),[members,setMembers]=useState<string[]>([]),[deletingId,setDeletingId]=useState('');
  const [busy,setBusy]=useState(false);
  useAccountRefreshBlock(!!mode);
  const saving=useRef(false);
  const enabled=!!event.rounds?.length;
  const editable=canEditGroup(event)&&!event.closed;
  const selectedRound=event.rounds?.find((round:any)=>round.id===selected);
  const deletingRound=event.rounds?.find((round:any)=>round.id===deletingId);
  const hasExpenses=event.expenses.some((expense:any)=>expense.roundId===deletingId);
  const open=()=>{setName(nextRoundName(event));setPlace('');setMembers(expenseMemberIds(event));setMode('edit');};
  async function run(action:()=>Promise<void>, success:string) {
    if(saving.current)return;
    saving.current=true;setBusy(true);
    try {await action();setMode('');showToast(success);}
    catch(failure:any){showToast(failure.message||'차수를 저장하지 못했어요.','error');}
    finally{saving.current=false;setBusy(false);}
  }
  const save=()=>run(async()=>{onSelect(await onSave({name,place,memberIds:members}));},'차수를 추가했어요.');
  const remove=()=>run(async()=>{
    await onDelete(deletingId);
    onSelect(event.activeRoundId!==deletingId?event.activeRoundId||'all':event.rounds.filter((round:any)=>round.id!==deletingId).at(-1)?.id||'all');
  },'차수를 삭제했어요.');
  const eligible=event.people;
  return <View style={[s.box,{zIndex:1}]}>
    {(enabled||editable)&&<View style={[s.row,{zIndex:1,justifyContent:'flex-start',flexWrap:'wrap'}]}>{editable&&<View style={s.actionRow}><Button variant="ghost" onPress={open}>차수 추가</Button><InfoTip label="차수 추가 기능 설명" message="1차·2차·3차로 나눠 차수별 지출과 기본 멤버를 관리해요. 기존 지출은 1차에 모이고, 빈 차수는 삭제할 수 있어요."/></View>}{enabled&&<Text style={s.title}>차수별 보기</Text>}</View>}
    {enabled&&<><ChoiceList data={[{id:'all',name:'전체'},...event.rounds]} value={selected} onSelect={onSelect}/><Text style={s.hint}>잔액과 중간정산은 항상 모임 전체 기준이에요.</Text>{editable&&selectedRound&&<Button variant="ghost" accessibilityLabel={`${selectedRound.name} 차수 삭제`} onPress={()=>{setDeletingId(selectedRound.id);setMode('delete');}}>선택한 차수 삭제</Button>}</>}
    <Sheet visible={!!mode} title={mode==='delete'?'차수 삭제':'차수 추가'} onClose={()=>{if(!busy)setMode('');}}>
      {mode==='delete'?<View style={s.box}>
        <Text style={s.label}>{deletingRound?`${deletingRound.name} 차수를 삭제할까요?`:'차수 상태가 바뀌었어요.'}</Text>
        <Text style={s.hint}>{!deletingRound?'모임에서 차수를 다시 확인해 주세요.':hasExpenses?'지출이 있는 차수는 삭제할 수 없어요. 지출을 다른 차수로 옮기거나 삭제한 뒤 다시 시도해 주세요.':event.rounds.length===1?'마지막 빈 차수를 삭제하면 차수를 나누기 전 상태로 돌아가요. 멤버와 중간정산 내역은 그대로 유지돼요.':'이 빈 차수만 삭제해요. 다른 차수의 지출과 중간정산 내역은 그대로 유지돼요.'}</Text>
        {deletingRound&&!hasExpenses&&<Button variant="accent" busy={busy} onPress={remove}>차수 삭제</Button>}
        <Button variant="ghost" disabled={busy} onPress={()=>setMode('')}>{hasExpenses||!deletingRound?'확인':'취소'}</Button>
      </View>:<><FlatList data={eligible} keyExtractor={(person:any)=>person.id} keyboardShouldPersistTaps="handled" ListHeaderComponent={<View style={s.box}>
        <Text style={s.label}>차수 이름</Text><TextInput accessibilityLabel="차수 이름" style={s.input} value={name} onChangeText={setName}/>
        <Text style={s.label}>장소 (선택)</Text><TextInput accessibilityLabel="장소 (선택)" style={s.input} value={place} onChangeText={setPlace} placeholder="예: 저녁 식당"/>
        <Text style={s.label}>함께할 멤버</Text><Text style={s.hint}>이 차수 지출의 기본 분배 멤버예요. 지출마다 ‘함께 나눌 멤버’에서 자유롭게 포함하거나 제외할 수 있어요.</Text>
      </View>} renderItem={({item})=><Pressable accessibilityRole="checkbox" accessibilityLabel={`${item.name} 차수 참여`} accessibilityState={{checked:members.includes(item.id)}} onPress={()=>setMembers(members.includes(item.id)?members.filter(id=>id!==item.id):[...members,item.id])} style={s.row}><Text style={s.label}>{item.name}</Text><Text style={s.label}>{members.includes(item.id)?'✓':'선택'}</Text></Pressable>}/>
      <Button busy={busy} onPress={save}>차수 추가</Button></>}
    </Sheet>
  </View>;
}
export const s=StyleSheet.create({box:{gap:spacing.md},actionRow:{flexDirection:'row',alignItems:'center',gap:spacing.xs},choices:{gap:spacing.sm},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,paddingVertical:spacing.sm},title:{...textStyles.label},label:{...textStyles.body},hint:{...textStyles.secondary},error:{...textStyles.secondary,color:colors.error},chip:{minHeight:layout.touch,padding:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button,justifyContent:'center'},selected:{backgroundColor:colors.primarySoft,borderColor:colors.primary},input:{...textStyles.body,minHeight:layout.control,padding:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button,backgroundColor:colors.surface},card:{gap:spacing.md,padding:spacing.lg,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card}});
