import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Stack, useFocusEffect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import EventForm from '../../features/group/components/EventForm';
import { useAuth } from '../../features/user/hooks/AuthProvider';
import { useAccount, useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import { today } from '../../shared/utils/workspace';
import { Banner, Loading } from '../../shared/components/feedback';
import { Action, styles as s } from '../../shared/components/form-ui';

export default function NewGroupScreen() {
  useAccountRefreshBlock();
  const { db, ready, visibleFriends, saveEvent, refreshMemberFriends, setToast } = useAccount();
  const { session } = useAuth();
  const router = useRouter();
  const focused=useIsFocused();
  const { type } = useLocalSearchParams();
  const [form,setForm] = useState(() => ({type:type==='여행'?'여행':'모임',name:'',start:today(),end:today(),people:[],customPeople:[],memberOrder:[],travelType:'',travelCountry:'',travelCurrency:'KRW',travelRateMode:'auto',travelManualRate:''}));
  const [saving,setSaving]=useState(false);
  const [friendCheck,setFriendCheck]=useState('loading');
  const [checkVersion,setCheckVersion]=useState(0);
  const saveLock=useRef(false);
  const redirected=useRef(false);
  const checkingFriends=useRef(false);
  useFocusEffect(useCallback(() => {
    let active=true;
    checkingFriends.current=true;
    setFriendCheck('loading');
    refreshMemberFriends().then(success=>{
      if(active){checkingFriends.current=false;setFriendCheck(success?'ready':'error');}
    });
    return ()=>{active=false;};
  }, [refreshMemberFriends,checkVersion]));
  useEffect(()=>{
    if(!focused||!ready||checkingFriends.current||friendCheck!=='ready'||visibleFriends.length||redirected.current)return;
    redirected.current=true;
    setToast('함께할 친구를 먼저 추가해 주세요.','info');
    router.replace('/(tabs)/friends');
  },[focused,ready,friendCheck,visibleFriends.length,router,setToast]);
  async function save() {
    if(saveLock.current)return;
    if(!visibleFriends.length){
      setToast('함께할 친구를 먼저 추가해 주세요.','info');
      router.replace('/(tabs)/friends');
      return;
    }
    saveLock.current=true;setSaving(true);
    try {
      const id=await saveEvent(form);
      setToast(form.type==='여행'?'여행을 만들었어요.':'모임을 만들었어요.');
      router.replace({pathname:'/group/[id]',params:{id}});
    } catch (failure) { setToast(failure.message||'모임을 만들지 못했어요.','error'); }
    finally { saveLock.current=false;setSaving(false); }
  }
  const checking=!ready||friendCheck==='loading'||friendCheck==='ready'&&!visibleFriends.length;
  return <><Stack.Screen options={{title:form.type==='여행'?'새 여행':'새 모임'}}/>
    {checking?<Loading label="함께할 친구를 확인하고 있어요…"/>:<View style={s.page}>
      {friendCheck==='error'&&<Banner message="친구 목록을 확인하지 못했어요. 다시 불러와 주세요." onRetry={()=>setCheckVersion(value=>value+1)}/>}
      {visibleFriends.length?<EventForm form={form} setForm={setForm} friends={visibleFriends} groups={db.groups} currentUser={session?.user} saving={saving} onSave={save} onManageFriends={()=>router.push('/(tabs)/friends')}/>
        :<Action quiet onPress={()=>router.replace('/(tabs)/friends')}>친구 탭으로 이동</Action>}
    </View>}
  </>;
}
