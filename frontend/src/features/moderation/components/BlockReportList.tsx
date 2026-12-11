import React,{useState} from 'react';
import {Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Avatar from '../../../shared/components/ui/Avatar';
import Button from '../../../shared/components/ui/Button';
import {Result} from '../../../shared/components/service-ui';
import {CompactCard,CompactLink,EmptyMessage,FilterChips,StatusBadge,compactStyles as s} from '../../../shared/components/ui/CompactList';
import {colors,layout,spacing} from '../../../shared/theme/tokens';
const {displayDate}=require('../../../shared/utils/display-date');
const reasons:Record<string,string>={harassment:'괴롭힘',privacy:'개인정보 노출',spam:'스팸',inappropriate:'부적절한 내용',fraud:'사기 의심',other:'기타'};
const statuses:Record<string,string>={received:'접수됨',processing:'확인 중',resolved:'처리 완료'};

export default function BlockReportList({blocks,reports,busy,onUnblock,initialTab='blocks'}:{blocks:any;reports:any;busy:boolean;onUnblock:(id:string)=>void;initialTab?:'blocks'|'reports'}) {
  const [tab,setTab]=useState(initialTab),[opened,setOpened]=useState('');
  const count=(state:any)=>Array.isArray(state.data)?` ${state.data.length}`:'';
  return <>
    <FilterChips value={tab} onChange={id=>setTab(id==='reports'?'reports':'blocks')} options={[{id:'blocks',label:`차단한 사용자${count(blocks)}`},{id:'reports',label:`내 신고${count(reports)}`}]}/>
    {tab==='blocks'?<>
      <View style={[s.row,{marginBottom:spacing.md,alignItems:'flex-start'}]}><Ionicons name="shield-checkmark-outline" size={layout.icon} color={colors.positive}/><Text style={[s.caption,s.copy]}>새 친구 요청·초대만 제한해요.{`\n`}기존 공동 정산 금액과 기록은 유지돼요.</Text></View>
      <Result state={blocks}>{(items:any[])=><>
        {!items.length&&<EmptyMessage icon="shield-checkmark-outline" title="차단한 사용자가 없어요."/>}
        {items.map(item=><CompactCard key={item.id}><View style={s.row}>
          <Avatar name={item.nickname||'회원'} size={32}/>
          <View style={s.copy}><Text numberOfLines={2} style={s.title}>{item.nickname||'회원'}</Text><Text style={s.caption}>{displayDate(item.createdAt||item.created_at)} 차단</Text></View>
          <Button variant="ghost" style={s.action} busy={busy} accessibilityLabel={`${item.nickname||'회원'} 차단 해제`} onPress={()=>onUnblock(item.id)}>차단 해제</Button>
        </View></CompactCard>)}
      </>}</Result>
    </>:<Result state={reports}>{(items:any[])=><>
      {!items.length&&<EmptyMessage icon="flag-outline" title="접수한 신고가 없어요."/>}
      {items.map(item=><CompactCard key={item.id}>
        <CompactLink title={item.targetName||reasons[item.reason]||'기타 신고'} meta={[reasons[item.reason]||'기타 신고',displayDate(item.createdAt||item.created_at)].join(' · ')} icon="flag-outline" expanded={opened===item.id} onPress={()=>setOpened(opened===item.id?'':item.id)} badge={<StatusBadge label={statuses[item.status]||'접수됨'} tone={item.status==='resolved'?'positive':'neutral'}/>}/>
        {opened===item.id&&<View style={s.divider}>
          <Text style={s.title}>{item.resolution?'처리 내용':'처리 안내'}</Text>
          {!!item.groupName&&item.groupName!==item.targetName&&<Text style={s.caption}>모임 · {item.groupName}</Text>}
          <Text selectable style={s.body}>{item.resolution||'신고 내용을 접수했어요. 운영자가 확인하면 처리 상태를 이 화면에서 확인할 수 있어요.'}</Text>
          {(item.updatedAt||item.updated_at)&&<Text style={s.caption}>최근 처리 {displayDate(item.updatedAt||item.updated_at,{time:true})}</Text>}
        </View>}
      </CompactCard>)}
    </>}</Result>}
  </>;
}
