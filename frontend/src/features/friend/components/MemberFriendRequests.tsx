import React, { useEffect, useRef, useState } from 'react';
import {useRouter} from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAccount } from '../../account/hooks/AccountProvider';
import {useAuth} from '../../user/hooks/AuthProvider';
import { s as fieldStyles } from '../../../shared/components/workspace-ui';
import { Button, EmptyState } from '../../../shared/components/ui';
import Sheet from '../../../shared/components/ui/Sheet';
import { Banner, Loading } from '../../../shared/components/feedback';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';
import { confirm } from '../../../shared/utils/workspace';
const { friendEmail }=require('../utils/member-friends');

type FriendRequest = { id: string; userId: string; name: string };

export default function MemberFriendRequests({compact=false}:{compact?:boolean}={}) {
  const {session}=useAuth(),router=useRouter();
  const { memberFriends, friendBusy, friendError, refreshMemberFriends, memberFriendAction, setToast } = useAccount();
  const [email, setEmail] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [open,setOpen]=useState(false);
  const [tab,setTab]=useState<'outgoing'|'incoming'>('outgoing');
  const [chooseInitialTab,setChooseInitialTab]=useState(false);
  const refreshingRef=useRef(false);
  const incomingCount=memberFriends.incoming.length;
  function verifyEmail(){
    Keyboard.dismiss();setOpen(false);setChooseInitialTab(false);
    setToast('친구 요청을 보내거나 받으려면 이메일 인증을 완료해 주세요.','info');
    router.push('/account/security');
  }
  function requireVerifiedEmail(){if(session?.user.emailVerified)return true;verifyEmail();return false;}

  useEffect(()=>{
    if(open&&chooseInitialTab&&!refreshing){
      setTab(incomingCount>0?'incoming':'outgoing');setChooseInitialTab(false);
    }
  },[open,chooseInitialTab,refreshing,incomingCount]);

  function show() {
    if(!requireVerifiedEmail())return;
    setTab(incomingCount>0?'incoming':'outgoing');setChooseInitialTab(true);setOpen(true);
    reload(false);
  }
  function close() {
    if(friendBusy)return;
    Keyboard.dismiss();setOpen(false);setChooseInitialTab(false);
  }
  function changeTab(value:'outgoing'|'incoming') {
    Keyboard.dismiss();setChooseInitialTab(false);setTab(value);
  }

  async function reload(announce=true) {
    if(refreshingRef.current)return;
    refreshingRef.current=true;
    setRefreshing(true);
    try {
      if (await refreshMemberFriends()) {if(announce)setToast('회원 친구와 요청을 새로고침했어요.');}
      else setToast('회원 친구를 불러오지 못했어요.', 'error');
    } finally { refreshingRef.current=false;setRefreshing(false); }
  }

  async function sendRequest() {
    if(!requireVerifiedEmail())return;
    const normalized = friendEmail(email);
    if(!normalized){setToast('올바른 가입 이메일을 입력해 주세요.','error');return;}
    try {
      const next = await memberFriendAction('/requests', { email:normalized });
      if (!next) return;
      setEmail(current=>current===email?'':current);
      if (next.requestStatus==='friends') setToast('이미 연결된 친구예요.', 'info');
      else if (next.requestStatus==='incoming') {changeTab('incoming');setToast('이 친구가 보낸 요청이 있어요. 받은 요청에서 수락해 주세요.', 'info');}
      else if (next.requestStatus==='outgoing') setToast('이미 보낸 요청이 있어요. 상대방의 수락을 기다려 주세요.', 'info');
      else setToast('친구 요청을 보냈어요.');
    } catch (error: any) {
      if(error.code==='EMAIL_VERIFICATION_REQUIRED'){verifyEmail();return;}
      setToast(error.message || '친구 요청을 보내지 못했어요. 다시 시도해 주세요.', 'error');
    }
  }

  async function respond(request: FriendRequest, action: 'accept' | 'decline' | 'remove') {
    if(action==='accept'&&!requireVerifiedEmail())return;
    try {
      const next = await memberFriendAction(`/requests/${encodeURIComponent(request.id)}/${action}`, {});
      if (!next) return;
      setToast(action === 'accept' ? `${request.name}님과 연결됐어요.` : action === 'decline' ? '요청을 거절했어요.' : '보낸 요청을 취소했어요.');
    } catch (error:any) {
      if(error.code==='EMAIL_VERIFICATION_REQUIRED'){verifyEmail();return;}
      setToast(error.message || '요청을 처리하지 못했어요. 새로고침 후 다시 시도해 주세요.', 'error');
    }
  }

  function block(request:FriendRequest) {
    confirm(`${request.name}님을 차단할까요?`,'친구 요청과 새 모임 초대를 제한해요. 기존 공동 정산 기록은 유지돼요. 계정의 차단 목록에서 해제할 수 있어요.',async()=>{
      try{if(await memberFriendAction('/block',{friendId:request.id}))setToast('사용자를 차단했어요.');}
      catch(error:any){setToast(error.message||'차단 상태를 확인하지 못했어요. 새로고침해 주세요.','error');}
    });
  }

  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`친구 요청, 받은 요청 ${incomingCount}개`} accessibilityState={{expanded:open,disabled:friendBusy}}
      disabled={friendBusy} onPress={show} style={({pressed})=>[s.trigger,compact&&s.compactTrigger,pressed&&s.pressed]}>
      {compact?<Ionicons name="person-add-outline" size={layout.iconLarge} color={colors.positive}/>:<Text style={s.triggerLabel}>친구 요청</Text>}
      {incomingCount>0&&<View style={[s.badge,compact&&s.compactBadge]}><Text style={s.badgeLabel}>{incomingCount>99?'99+':incomingCount}</Text></View>}
    </Pressable>
    <Sheet visible={open} title="친구 요청" onClose={close} size="large">
      <View accessibilityRole="tablist" style={s.tabs}>
        {(['outgoing','incoming'] as const).map(value=><Pressable key={value} accessibilityRole="tab" accessibilityState={{selected:tab===value,disabled:friendBusy}}
          accessibilityLabel={`${value==='outgoing'?'보낸 요청':'받은 요청'} ${memberFriends[value].length}개`} disabled={friendBusy} onPress={()=>changeTab(value)} style={[s.tab,tab===value&&s.selectedTab]}>
          <Text style={[s.tabLabel,tab===value&&s.selectedLabel]}>{value==='outgoing'?'보낸 요청':'받은 요청'} · {memberFriends[value].length}</Text>
        </Pressable>)}
      </View>
      <View style={s.toolbar}><Text style={s.helper}>{tab==='outgoing'?'이메일로 요청하고 보낸 요청을 확인해요.':'수락하면 회원 친구 목록에 추가돼요.'}</Text>
        <Button variant="ghost" onPress={()=>reload()} disabled={friendBusy} busy={refreshing}>새로고침</Button>
      </View>
      <Banner message={friendError} onRetry={friendBusy||refreshing?undefined:()=>{reload(false);}}/>
      {(friendBusy||refreshing)&&<Loading variant="line" label={friendBusy?'친구 요청을 처리하고 있어요':'친구 요청을 불러오고 있어요'}/>}
      <FlatList<FriendRequest> key={tab} data={memberFriends[tab]} keyExtractor={request=>request.id} style={s.list} contentContainerStyle={s.listContent}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" accessibilityLabel={tab==='outgoing'?'보낸 친구 요청 목록':'받은 친구 요청 목록'}
        ListHeaderComponent={tab==='outgoing'?<View style={s.composer}>
          <Text accessibilityRole="header" style={textStyles.label}>이메일로 친구 추가</Text>
          <Text style={textStyles.secondary}>친구가 가입한 이메일을 입력하면 그 계정으로 친구 요청을 보내요.</Text>
          <View style={fieldStyles.field}><Text style={fieldStyles.label}>친구의 가입 이메일</Text>
            <TextInput accessibilityLabel="친구의 가입 이메일" style={fieldStyles.input} value={email} onChangeText={setEmail} placeholder="friend@example.com" placeholderTextColor={colors.textSecondary}
              keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254} editable={!friendBusy&&!refreshing} onSubmitEditing={()=>{if(!friendBusy&&!refreshing)sendRequest();}}/>
          </View>
          <Button onPress={sendRequest} disabled={!email.trim()||friendBusy||refreshing}>친구 요청 보내기</Button>
          <Text style={textStyles.secondary}>요청 시도는 1분 5회·24시간 20회까지 가능해요. 거절·취소·연결 해제 후 같은 상대에게는 24시간 뒤 다시 요청할 수 있어요.</Text>
          <Text accessibilityRole="header" style={textStyles.label}>수락 대기 중인 요청</Text>
        </View>:undefined}
        ListEmptyComponent={!refreshing&&!friendError?<EmptyState title={tab==='outgoing'?'보낸 요청이 없어요':'받은 요청이 없어요'}
          message={tab==='outgoing'?'위에서 가입 이메일로 친구 요청을 보내 보세요.':'친구가 내 가입 이메일로 요청하면 여기에 표시돼요.'}/>:undefined}
        renderItem={({item:request})=><View style={s.request}>
          <View style={s.row}><Text style={s.name}>{request.name}</Text><Text style={textStyles.secondary}>{tab==='outgoing'?'수락 대기':'받은 친구 요청'}</Text></View>
          <View style={s.actions}>{tab==='incoming'?<>
            <Button disabled={friendBusy||refreshing} accessibilityLabel={`${request.name}님의 친구 요청 수락`} onPress={()=>respond(request,'accept')}>수락</Button>
            <Button variant="ghost" disabled={friendBusy||refreshing} accessibilityLabel={`${request.name}님의 친구 요청 거절`} onPress={()=>respond(request,'decline')}>거절</Button>
            <Button variant="ghost" disabled={friendBusy||refreshing} accessibilityLabel={`${request.name}님 차단`} onPress={()=>block(request)}>차단</Button>
          </>:<Button variant="ghost" disabled={friendBusy||refreshing} accessibilityLabel={`${request.name}님에게 보낸 친구 요청 취소`} onPress={()=>respond(request,'remove')}>요청 취소</Button>}</View>
        </View>}/>
    </Sheet>
  </>;
}

const s = StyleSheet.create({
  trigger: { minHeight:layout.touch,flexDirection:'row',alignItems:'center',gap:spacing.xs,paddingHorizontal:spacing.sm,borderRadius:radius.button,backgroundColor:colors.primarySoft },
  compactTrigger: { width:layout.touch,height:layout.touch,paddingHorizontal:0,justifyContent:'center' },
  compactBadge: { position:'absolute',top:0,right:0 },
  triggerLabel: { ...textStyles.label,color:colors.textPrimary },
  pressed: { backgroundColor:colors.border },
  badge: { minWidth:20,paddingHorizontal:spacing.xs,borderRadius:radius.full,backgroundColor:colors.negative },
  badgeLabel: { ...textStyles.secondary,color:colors.onAccent,textAlign:'center' },
  tabs: { flexDirection:'row',gap:spacing.xs,padding:spacing.xs,borderRadius:radius.button,backgroundColor:colors.surface },
  tab: { flex:1,minHeight:layout.touch,alignItems:'center',justifyContent:'center',paddingHorizontal:spacing.sm,borderRadius:radius.button,borderWidth:layout.border,borderColor:colors.transparent },
  selectedTab: { backgroundColor:colors.background,borderColor:colors.primary },
  tabLabel: { ...textStyles.label,color:colors.textSecondary },
  selectedLabel: { color:colors.textPrimary },
  toolbar: { flexDirection:'row',alignItems:'center',gap:spacing.sm },
  helper: { ...textStyles.secondary,flex:1 },
  list: { flex:1,minHeight:0 },
  listContent: { gap:spacing.md,paddingBottom:spacing.md },
  composer: { gap:spacing.md },
  request: { padding:spacing.lg,gap:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,backgroundColor:colors.surface },
  actions: { flexDirection:'row',flexWrap:'wrap',justifyContent:'flex-end',gap:spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  name: { ...textStyles.label, flex: 1, minWidth: 0 },
});
