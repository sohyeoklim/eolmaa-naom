import React, {useRef, useState} from 'react';
import {Keyboard,Pressable,ScrollView,StyleSheet,Text,useWindowDimensions,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {CalendarField} from '../../../shared/components/CalendarField';
import {Input, MoneyInput} from '../../../shared/components/form-ui';
import {Banner, InlineError} from '../../../shared/components/feedback';
import {Button} from '../../../shared/components/ui';
import Sheet from '../../../shared/components/ui/Sheet';
import InfoTip from '../../../shared/components/ui/InfoTip';
import {colors, layout, radius, spacing, textStyles} from '../../../shared/theme/tokens';
import type {LedgerDraft, LedgerEntry, LedgerKind} from '../types/ledger';
import {useCategories} from '../../expense/hooks/CategoryProvider';
import CategoryManager from '../../expense/components/CategoryManager';
const {ledgerCategories, ledgerPayload, ledgerToday:today} = require('../utils/ledger');

type Props = {initial:LedgerDraft;onSave:(value:Omit<LedgerEntry,'revision'> & {expectedRevision:number})=>Promise<void>;onDelete?:()=>Promise<void>;onReload?:()=>void};
export default function LedgerForm({initial,onSave,onDelete,onReload}:Props) {
  const categories=useCategories();const [managing,setManaging]=useState(false);
  const [choosingCategory,setChoosingCategory]=useState(false);
  const [showMemo,setShowMemo]=useState(!!initial.memo);
  const {width,fontScale}=useWindowDimensions();
  const stacked=width<360||fontScale>1.2;
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Record<string,string>>({});
  const [failure, setFailure] = useState('');
  const [conflict,setConflict] = useState(false);
  const [busy,setBusy] = useState(false), [deleting,setDeleting] = useState(false);
  const lock = useRef(false);
  const options=ledgerCategories(draft.kind,categories.items,draft.category);
  const selectedCategory=options.find((item:{id:string})=>item.id===draft.category);
  const change = (key:keyof LedgerDraft,value:string) => {if (!lock.current) setDraft(current=>({...current,[key]:value}));};
  const kind = (value:LedgerKind) => {if (!lock.current && value !== draft.kind) setDraft(current=>({...current,kind:value,category:''}));};
  async function run(remove=false) {
    if (lock.current || conflict) return;
    const result = ledgerPayload(draft, today(),categories.items);
    if (!remove) {setErrors(result.errors);if(result.errors.memo)setShowMemo(true); if (!result.value) return;}
    Keyboard.dismiss();
    lock.current = true; setBusy(true); setFailure('');
    try {if (remove) await onDelete?.(); else await onSave(result.value);}
    catch (error) {
      const status = (error as {status?:number}).status;
      setConflict(status === 409 || status === 404);
      setFailure(error instanceof Error ? error.message : '기록을 저장하지 못했어요.');
      setDeleting(false);
    } finally {lock.current = false; setBusy(false);}
  }
  return <View style={s.form}>
    {draft.kind==='expense'&&<Text style={textStyles.secondary}>얼마 나옴에 기록한 모임 지출 중 내 부담액은 가계부에 자동으로 반영돼요. 같은 지출을 다시 입력하지 않아도 돼요.</Text>}
    <View style={[s.row,stacked&&s.stacked]}>
      <View accessibilityRole="radiogroup" accessibilityLabel="기록 종류" style={[s.row,s.grow,stacked&&s.fullWidth]}>{(['expense','income'] as const).map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:draft.kind===value,disabled:busy}} disabled={busy} onPress={()=>kind(value)} style={[s.kind,draft.kind===value&&s.selected]}><Text style={textStyles.label}>{value==='expense'?'지출':'수입'}</Text></Pressable>)}</View>
      <View style={[s.grow,stacked&&s.fullWidth]}><CalendarField label="발생일" value={draft.date} minDate="1900-01-01" maxDate={today()} onChange={(value:string)=>change('date',value)} yearSelection compact disabled={busy} error={errors.date}/></View>
    </View>
    <InlineError>{errors.kind}</InlineError>
    <MoneyInput label="금액 (원)" value={draft.amount} onChangeText={(value:string)=>change('amount',value)} placeholder="0" large error={errors.amount}/>
    <Input label="내역 이름" value={draft.title} onChangeText={(value:string)=>change('title',value)} placeholder={draft.kind==='income'?'예: 이번 달 급여':'예: 점심 식사'} maxLength={100} error={errors.title} numeric={false} autoFocus={false} onSubmitEditing={undefined} inputMode="text" autoCapitalize="sentences"/>
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={`카테고리 선택, ${selectedCategory?.label||'선택 안 됨'}`} accessibilityState={{expanded:choosingCategory,disabled:busy}} disabled={busy} onPress={()=>{Keyboard.dismiss();setChoosingCategory(true);}} style={[s.categoryField,!!errors.category&&{borderColor:colors.error}]}>
        <Text style={textStyles.label}>카테고리</Text><Text numberOfLines={1} style={[textStyles.body,s.categoryName,!selectedCategory&&{color:colors.textSecondary}]}>{selectedCategory?.label||'선택해 주세요'}</Text><Ionicons name="chevron-down-outline" size={layout.iconSmall} color={colors.textSecondary}/>
      </Pressable><InlineError>{errors.category}</InlineError>
    </View>
    <Banner message={categories.error} onRetry={categories.reload}/>
    <View style={s.helperRow}><Pressable accessibilityRole="button" accessibilityState={{expanded:showMemo,disabled:busy}} disabled={busy} onPress={()=>setShowMemo(value=>!value)} style={s.memoToggle}><Ionicons name={showMemo?'remove-outline':'add-outline'} size={layout.iconSmall} color={colors.positive}/><Text style={s.link}>{showMemo?'메모 접기':draft.memo?'메모 보기':'메모 추가 (선택)'}</Text></Pressable><InfoTip label="개인 기록과 중복 등록 안내" message="나만 볼 수 있는 개인 기록이에요. 모임 지출·정산 송수금·카드 대금 출금은 중복해서 적지 마세요."/></View>
    {showMemo&&<Input label="메모 (선택)" value={draft.memo} onChangeText={(value:string)=>change('memo',value)} placeholder="기억해 둘 내용을 남겨 보세요" maxLength={500} error={errors.memo} numeric={false} autoFocus={false} onSubmitEditing={()=>Keyboard.dismiss()} inputMode="text" autoCapitalize="sentences"/>}
    <Banner message={failure}/>
    {conflict&&onReload&&<><Text style={textStyles.secondary}>다시 열면 현재 입력 대신 서버에 저장된 내역을 표시해요.</Text><Button variant="ghost" onPress={onReload}>최신 내역으로 다시 열기</Button></>}
    <Button busy={busy&&!deleting} disabled={busy||conflict} onPress={()=>run()}>{initial.expectedRevision?'수정 내용 저장':'가계부에 기록하기'}</Button>
    {!!onDelete&&<Button variant="ghost" disabled={busy||conflict} onPress={()=>setDeleting(true)}>이 내역 삭제</Button>}
    <Sheet visible={deleting} title="이 내역을 삭제할까요?" onClose={()=>{if(!lock.current)setDeleting(false);}}>
      <Text style={textStyles.body}>{draft.title} 내역을 삭제하면 월별 합계에서도 제외돼요. 삭제한 기록은 복구할 수 없어요.</Text>
      <Button variant="accent" busy={busy} onPress={()=>run(true)}>삭제하기</Button><Button variant="ghost" disabled={busy} onPress={()=>setDeleting(false)}>취소</Button>
    </Sheet>
    <Sheet visible={choosingCategory} title={draft.kind==='expense'?'지출 카테고리':'수입 카테고리'} onClose={()=>setChoosingCategory(false)}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.form}>
        <View style={s.categories} accessibilityRole="radiogroup" accessibilityLabel="카테고리">{options.map((item:{id:string;label:string})=><Pressable key={item.id} accessibilityRole="radio" accessibilityState={{checked:draft.category===item.id,disabled:busy}} disabled={busy} onPress={()=>{change('category',item.id);setChoosingCategory(false);}} style={[s.category,draft.category===item.id&&s.selected]}><Text style={textStyles.body}>{item.label}</Text></Pressable>)}</View>
        <Button variant="ghost" disabled={busy} onPress={()=>{setChoosingCategory(false);setManaging(true);}}>카테고리 추가·설정</Button>
      </ScrollView>
    </Sheet>
    <CategoryManager key={draft.kind} visible={managing} initialKind={draft.kind} onClose={()=>{setManaging(false);setChoosingCategory(true);}}/>
  </View>;
}
const s=StyleSheet.create({form:{gap:spacing.sm},row:{flexDirection:'row',gap:spacing.sm},grow:{flex:1,minWidth:0},fullWidth:{flex:0,width:'100%'},stacked:{flexDirection:'column'},kind:{flex:1,minHeight:layout.control,alignItems:'center',justifyContent:'center',borderRadius:radius.button,borderWidth:layout.border,borderColor:colors.border},selected:{backgroundColor:colors.primarySoft,borderColor:colors.positive},categoryField:{flexDirection:'row',alignItems:'center',minHeight:layout.control,gap:spacing.sm,paddingHorizontal:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button},categoryName:{flex:1,minWidth:0,textAlign:'right'},categories:{flexDirection:'row',flexWrap:'wrap',gap:spacing.sm},category:{minHeight:layout.touch,justifyContent:'center',paddingHorizontal:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button},helperRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},memoToggle:{flexDirection:'row',alignItems:'center',gap:spacing.xs,minHeight:layout.touch},link:{...textStyles.label,color:colors.positive}});
