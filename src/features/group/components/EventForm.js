import React, { useState } from 'react';
import { InlineError, Segments } from '../../../shared/components/feedback';
import { Text, TouchableOpacity, View } from 'react-native';
import { Action, Input, People, styles as s } from '../../../shared/components/form-ui';
import { CalendarField } from '../../../shared/components/CalendarField';
import { uid } from '../../../shared/utils/workspace';
import { useToast } from '../../../shared/components/ui/ToastProvider';
const { eventPeople, selfParticipant, addEventFriends, addEventPerson, removeEventPerson } = require('../utils/event-draft');
const { travelCurrencies } = require('../../expense/utils/travel-expenses');

/** 본인은 고정하고 선택·입력한 친구를 하나의 멤버 목록에 모은다. */
export default function EventForm({ form, setForm, friends, groups, currentUser, onSave, saving = false }) {
  const showToast=useToast();
  const [submitted,setSubmitted]=useState(false);
  const [personName,setPersonName]=useState('');
  const [personError,setPersonError]=useState('');
  const selected = eventPeople(form, friends, currentUser);
  const friendChoices = friends.map(friend => friend.friendshipId ? { ...friend, name: `${friend.name} · 회원` } : friend);
  const selfId = selfParticipant(currentUser)?.id;
  const nameError = submitted && !form.name.trim() ? '모임 이름을 입력해 주세요.' : '';
  const peopleError = submitted && selected.length < 2 ? '함께할 친구를 한 명 이상 추가해 주세요.' : '';
  const duplicateNames = [...new Set(selected.filter((person, index) => selected.some((other, otherIndex) => otherIndex !== index && other.name === person.name)).map(person => person.name))];
  const addPerson = () => {
    try {
      const next = addEventPerson(form, { id: uid(), name: personName });
      setForm(next);setPersonName('');setPersonError('');
      showToast('함께할 멤버를 추가했어요.');
    } catch (error) { setPersonError(error.message);showToast(error.message,'error'); }
  };
  function submit() {
    setSubmitted(true);
    if(!form.name.trim())return showToast('모임 이름을 입력해 주세요.','error');
    if(selected.length<2)return showToast('함께할 친구를 한 명 이상 추가해 주세요.','error');
    onSave();
  }
  const removePerson = id => setForm(current => removeEventPerson(current, id, currentUser));
  return <View style={s.page}>
    <Text style={s.hero}>새 모임 만들기</Text>
    <View style={s.card}>
      <Text style={s.title}>어떤 일정인가요?</Text>
      <Segments options={[{value:'모임',label:'동네 모임'},{value:'여행',label:'여행'}]} value={form.type} onChange={type=>setForm({...form,type})}/>
      <Input label="모임 · 여행 이름" value={form.name} onChangeText={name => setForm({ ...form, name })} placeholder="예: 주말 저녁 모임" error={nameError} />
      <CalendarField label={form.type === '여행' ? '시작일' : '날짜'} value={form.start} onChange={start => setForm({ ...form, start, end: form.end < start ? start : form.end })} />
      {form.type === '여행' && <CalendarField label="종료일" value={form.end} minDate={form.start} onChange={end => setForm({ ...form, end })} />}
      {form.type === '여행' && <>
        <Text style={s.label}>여행 결제 통화</Text>
        <Segments options={travelCurrencies} value={form.travelCurrency || 'KRW'} onChange={travelCurrency=>setForm({...form,travelCurrency})}/>
        <Text style={s.hint}>여행을 만들면 이 통화로 고정돼요. 송금할 금액은 원화로 계산해요.</Text>
      </>}
    </View>
    <View style={s.card}>
      <Text style={s.title}>누가 함께하나요?</Text><InlineError>{peopleError}</InlineError>
      <View accessibilityLiveRegion="polite">
        {selected.map(person => <View key={person.id} style={[s.row,s.line]}>
          <View style={s.grow}><Text style={s.rowName}>{person.name}{person.id===selfId?' (나 · 총무)':''}</Text></View>
          {person.friendshipId && <Text style={s.hint}>자동 초대</Text>}
          {person.id===selfId?<Text style={s.hint}>항상 포함</Text>:<TouchableOpacity accessibilityRole="button" accessibilityLabel={`${person.name} 멤버에서 제외`} style={s.inlineButton} onPress={()=>removePerson(person.id)}><Text style={s.error}>삭제</Text></TouchableOpacity>}
        </View>)}
        <Text style={s.hint}>나를 포함해 {selected.length}명</Text>
        {selected.some(person => person.friendshipId) && <Text style={s.hint}>연결된 친구에게 모임 초대를 보내요. 친구가 수락하면 내역을 볼 수 있어요.</Text>}
      </View>
      {!!groups.length && <View style={s.wrap}>{groups.map(group => <TouchableOpacity key={group.id} accessibilityRole="button" onPress={() => setForm(current => addEventFriends(current, group.people))} style={s.chip}><Text style={s.chipText}>＋ {group.name}</Text></TouchableOpacity>)}</View>}
      {!!friends.length && <><Text style={s.label}>저장한 친구 선택</Text><People people={friendChoices} selected={form.people} onPress={id => setForm(current => current.people.includes(id) ? removeEventPerson(current,id,currentUser) : addEventFriends(current,[id]))} /></>}
      <Text style={s.label}>이름 직접 입력</Text>
      <Input label="이름" value={personName} onChangeText={name=>{setPersonName(name);setPersonError('');}} onSubmitEditing={addPerson} placeholder="추가할 친구의 이름" error={personError}/>
      <Action quiet onPress={addPerson} disabled={!personName.trim()}>추가하기</Action>
      {!!duplicateNames.length && <Text style={s.hint}>같은 이름({duplicateNames.join(', ')})이 있어요. 그대로 등록할 수 있지만 별칭으로 구분하면 편리해요.</Text>}
      <Text style={s.hint}>나는 항상 포함돼요. 친구를 선택하거나 이름을 입력하고 추가하기를 눌러 주세요.</Text>
    </View>
    <Action busy={saving} onPress={submit}>{saving?'모임 저장 중…':'모임 만들기'}</Action>
  </View>;
}
