import React, { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import EventForm from '../../features/group/components/EventForm';
import { useAuth } from '../../features/user/hooks/AuthProvider';
import { useAccount, useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import { today } from '../../shared/utils/workspace';

export default function NewGroupScreen() {
  useAccountRefreshBlock();
  const { db, availableFriends, saveEvent, refreshMemberFriends, setToast } = useAccount();
  const { session } = useAuth();
  const router = useRouter();
  const [form,setForm] = useState(() => ({type:'모임',name:'',start:today(),end:today(),people:[],customPeople:[],memberOrder:[]}));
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
  return <EventForm form={form} setForm={setForm} friends={availableFriends} groups={db.groups} currentUser={session?.user} saving={saving} onSave={save}/>;
}
