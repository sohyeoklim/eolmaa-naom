import React, { useCallback, useRef, useState } from 'react';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import EventForm from '../../features/group/components/EventForm';
import { useAuth } from '../../features/user/hooks/AuthProvider';
import { useAccount, useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import { today } from '../../shared/utils/workspace';

export default function NewGroupScreen() {
  useAccountRefreshBlock();
  const { db, availableFriends, saveEvent, refreshMemberFriends, setToast } = useAccount();
  const { session } = useAuth();
  const router = useRouter();
  const { type } = useLocalSearchParams();
  const [form,setForm] = useState(() => ({type:type==='여행'?'여행':'모임',name:'',start:today(),end:today(),people:[],customPeople:[],memberOrder:[],travelType:'',travelCountry:'',travelCurrency:'KRW',travelRateMode:'auto',travelManualRate:''}));
  const [saving,setSaving]=useState(false);
  const saveLock=useRef(false);
  useFocusEffect(useCallback(() => { refreshMemberFriends(); }, [refreshMemberFriends]));
  async function save() {
    if(saveLock.current)return;
    saveLock.current=true;setSaving(true);
    try {
      const id=await saveEvent(form);
      setToast(form.type==='여행'?'여행을 만들었어요.':'모임을 만들었어요.');
      router.replace({pathname:'/group/[id]',params:{id}});
    } catch (failure) { setToast(failure.message||'모임을 만들지 못했어요.','error'); }
    finally { saveLock.current=false;setSaving(false); }
  }
  return <><Stack.Screen options={{title:form.type==='여행'?'새 여행':'새 모임'}}/><EventForm form={form} setForm={setForm} friends={availableFriends} groups={db.groups} currentUser={session?.user} saving={saving} onSave={save}/></>;
}
