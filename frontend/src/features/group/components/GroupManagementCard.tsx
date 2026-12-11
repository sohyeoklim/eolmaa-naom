import React from 'react';
import {Pressable,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {CompactCard,StatusBadge,compactStyles as s} from '../../../shared/components/ui/CompactList';
import Button from '../../../shared/components/ui/Button';
import {colors,layout} from '../../../shared/theme/tokens';
const {groupStatus}=require('../utils/group-status');
const {displayDate}=require('../../../shared/utils/display-date');

export default function GroupManagementCard({event,onOpen,onManage,busy=false}:{event:any;onOpen:()=>void;onManage?:()=>void;busy?:boolean}) {
  const status=groupStatus(event),label=status==='completed'?'정산 완료':status==='settling'?'정산 중':'진행 중';
  return <CompactCard>
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${event.name}, ${label}, 모임 상세`} onPress={onOpen} style={({pressed})=>[s.link,s.copy,pressed&&s.pressed]}>
        <View style={s.icon}><Ionicons name={event.type==='여행'?'airplane-outline':'people-outline'} size={layout.icon} color={colors.positive}/></View>
        <View style={s.copy}><Text numberOfLines={2} style={s.title}>{event.name}</Text><Text style={s.caption}>{event.readOnly?'멤버':'총무'} · {displayDate(event.start,{short:true})}{event.expenses?` · 지출 ${event.expenses.length}건`:''}</Text></View>
        <Ionicons name="chevron-forward" size={layout.iconSmall} color={colors.textSecondary}/>
      </Pressable>
      <StatusBadge label={label} tone={status==='completed'?'positive':'neutral'}/>
    </View>
    {onManage&&<View style={[s.row,s.between]}><Text style={s.caption}>공유 모임</Text><Button variant="ghost" style={s.action} busy={busy} accessibilityLabel={`${event.name} ${event.readOnly?'모임 나가기':'총무 권한 이전'}`} onPress={onManage}>{event.readOnly?'나가기':'권한 이전'}</Button></View>}
  </CompactCard>;
}
