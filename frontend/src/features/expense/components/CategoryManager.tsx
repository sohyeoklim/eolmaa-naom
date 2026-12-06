import React,{useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import Sheet from '../../../shared/components/ui/Sheet';
import {Button} from '../../../shared/components/ui';
import {Banner,Loading} from '../../../shared/components/feedback';
import {colors,layout,radius,spacing,textStyles} from '../../../shared/theme/tokens';
import {uid} from '../../../shared/utils/workspace';
import {useCategories} from '../hooks/CategoryProvider';
import type {UserCategory} from '../types/categories';

export default function CategoryManager({visible,onClose,initialKind='expense'}:{visible:boolean;onClose:()=>void;initialKind?:'expense'|'income'}){
 const state=useCategories();const [kind,setKind]=useState(initialKind),[label,setLabel]=useState(''),[editing,setEditing]=useState<UserCategory|null>(null),[error,setError]=useState(''),[requestId,setRequestId]=useState(()=>`c_${uid()}`);
 const reset=()=>{setLabel('');setEditing(null);setError('');setRequestId(`c_${uid()}`);};
 async function save(archived?:boolean,item=editing){
  const name=archived!==undefined&&item?item.label:label.trim();if(!name||name.length>24){setError('이름을 1~24자로 입력해 주세요.');return;}
  try{await state.save({id:item?.id||requestId,kind:item?.kind||kind,label:name,expectedRevision:item?.revision||0,archived:archived??item?.archived??false});reset();}
  catch(error){setError(error instanceof Error?error.message:'카테고리를 저장하지 못했어요.');}
 }
 return <Sheet visible={visible} title="내 카테고리 설정" onClose={()=>{if(!state.busy){reset();onClose();}}}>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
   <Text style={textStyles.secondary}>개인 가계부와 내가 등록하는 모임 지출에 사용할 분류를 만들어요. 숨겨도 기존 지출의 분류는 유지돼요.</Text>
   <View style={s.row} accessibilityRole="radiogroup">{(['expense','income'] as const).map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:kind===value,disabled:state.busy}} disabled={state.busy} onPress={()=>{setKind(value);reset();}} style={[s.kind,kind===value&&s.selected]}><Text style={textStyles.label}>{value==='expense'?'지출':'수입'}</Text></Pressable>)}</View>
   <Banner message={state.error} onRetry={state.reload}/><Banner message={error}/>
   {state.loading&&<Loading label="카테고리를 불러오고 있어요"/>}
   <Text style={textStyles.label}>{editing?'카테고리 이름 변경':'새 카테고리'}</Text>
   <TextInput accessibilityLabel="카테고리 이름" placeholder="예: 반려동물, 운동" maxLength={24} editable={!state.busy} value={label} onChangeText={setLabel} style={s.input}/>
   <Button busy={state.busy} disabled={state.loading} onPress={()=>save()}>{editing?'이름 저장':'카테고리 추가'}</Button>
   {editing&&<Button variant="ghost" disabled={state.busy} onPress={reset}>이름 변경 취소</Button>}
   {state.items.filter(item=>item.kind===kind).sort((a,b)=>Number(a.archived)-Number(b.archived)||a.label.localeCompare(b.label)).map(item=><View key={item.id} style={s.item}>
    <Text style={[textStyles.body,s.grow]}>{item.label}{item.archived?' · 숨김':''}</Text>
    <Button variant="ghost" disabled={state.busy} onPress={()=>{setEditing(item);setLabel(item.label);setError('');}}>이름 변경</Button>
    <Button variant="ghost" disabled={state.busy} onPress={()=>save(!item.archived,item)}>{item.archived?'복원':'숨기기'}</Button>
   </View>)}
   {!state.items.some(item=>item.kind===kind)&&!state.loading&&<Text style={textStyles.secondary}>직접 만든 카테고리가 없어요.</Text>}
   <Button variant="ghost" disabled={state.busy} onPress={()=>{reset();onClose();}}>닫기</Button>
  </ScrollView>
 </Sheet>;
}
const s=StyleSheet.create({content:{gap:spacing.md,paddingBottom:spacing.lg},row:{flexDirection:'row',gap:spacing.sm},kind:{flex:1,minHeight:layout.touch,alignItems:'center',justifyContent:'center',borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button},selected:{backgroundColor:colors.primarySoft,borderColor:colors.positive},input:{...textStyles.body,minHeight:layout.control,padding:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button},item:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:spacing.xs,paddingVertical:spacing.sm,borderBottomWidth:layout.border,borderColor:colors.border},grow:{flexGrow:1,flexShrink:1,minWidth:80}});
