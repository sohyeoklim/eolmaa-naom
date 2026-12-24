import React,{useRef,useState} from 'react';
import {Image,Linking,Platform,Switch,Text,TextInput,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Application from 'expo-application';
import AuthScreen from '../../features/user/components/AuthScreen';
import { useAuth } from '../../features/user/hooks/AuthProvider';
import {useToast} from '../../shared/components/ui/ToastProvider';
import {useAccount,useAccountRefreshBlock} from '../../features/account/hooks/AccountProvider';
import {useNotifications} from '../../features/notification/hooks/NotificationProvider';
import { Button, Field, s } from '../../shared/components/workspace-ui';
import { confirm } from '../../shared/utils/workspace';
import {getDeviceNotificationToken,supportsDeviceNotifications} from '../../features/notification/api/device-notifications';
import NotificationSettingsForm from '../../features/notification/components/NotificationSettingsForm';
import { Body, Result, Row } from '../../shared/components/service-ui';
import { useService } from '../../features/user/hooks/useService';
import SecurityScreen from './SecurityScreen';
import {appVersion} from './AccountScreen';
import AdminScreen from '../admin/AdminScreen';
import ArticleList,{FaqFilters} from '../../features/support/components/ArticleList';
import ConsentList from '../../features/user/components/ConsentList';
import BlockReportList from '../../features/moderation/components/BlockReportList';
import GroupManagementCard from '../../features/group/components/GroupManagementCard';
import AccountSettlementList from '../../features/settlement/components/AccountSettlementList';
import AppButton from '../../shared/components/ui/Button';
import {CompactCard,CompactLink,EmptyMessage,FilterChips,compactStyles as cs} from '../../shared/components/ui/CompactList';

const {settleEvent}=require('../../features/settlement/utils/settlement');
const {groupStatus}=require('../../features/group/utils/group-status');
const {formatWonAmount:money}=require('../../shared/utils/won');
const {displayDate}=require('../../shared/utils/display-date');
const date=value=>displayDate(value,{time:true});
const states={received:'접수',processing:'처리 중',answered:'답변 완료',resolved:'처리 완료',completed:'삭제 완료'};
const kinds={service:'서비스 이용',account:'회원 및 로그인',group:'모임',settlement:'정산',bug:'오류 제보',improvement:'기능 개선',other:'기타'};
export function useAction(){const toast=useToast(),lock=useRef(false),[busy,setBusy]=useState(false),[error,setError]=useState('');return {busy,error,run:async(action,success)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{const result=await action();if(success)toast(success);return result;}catch(e){setError(e.message);toast(e.message,'error');return null;}finally{lock.current=false;setBusy(false);}}};}
export async function pickImage(){const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:true,quality:.7,base64:true,exif:false});if(result.canceled)return null;const image=result.assets?.[0];if(!image?.base64||image.base64.length>2800000)throw Error('2MB 이하의 JPG 또는 PNG 이미지를 선택해 주세요.');return image.base64;}

function Profile(){
 return <><AuthScreen profileOnly/><Row title="로그인 계정 · 이메일 인증 · 비밀번호" route="/account/security"/><Row title="선택 정보 동의 관리" route="/account/consents"/></>;
}

function Notifications(){const state=useService('/api/service/notification-settings'),{requestAccount}=useAuth(),action=useAction(),{notifications,configureDeviceNotifications}=useNotifications();
 return <><Result state={state}>{data=><NotificationSettingsForm key={JSON.stringify(data)} value={data} busy={action.busy} onSave={draft=>action.run(async()=>{await requestAccount('/api/service/notification-settings',draft);await state.reload();},'알림 설정을 저장했어요.')}/>}</Result><View style={s.card}><Text style={s.section}>이 기기의 알림 권한</Text><Body>위 설정은 계정에 저장돼요. 운영체제의 알림 허용 여부와 이 기기의 푸시 등록은 별도로 관리해요. 알림을 허용하지 않아도 정산 기능을 이용할 수 있어요.</Body>{supportsDeviceNotifications&&notifications.pushAvailable?<Button secondary busy={action.busy} onPress={()=>action.run(async()=>{const enabled=!notifications.pushEnabled,token=enabled?await getDeviceNotificationToken():undefined;await configureDeviceNotifications(enabled,token);},'기기 푸시 설정을 변경했어요.')}>{notifications.pushEnabled?'이 기기 푸시 끄기':'이 기기 푸시 켜기'}</Button>:<Text style={s.muted}>{Platform.OS==='web'?'웹에서는 기기 푸시를 지원하지 않아요. 앱 내 알림과 계정별 알림 설정은 사용할 수 있어요.':'현재 환경에는 실제 푸시 발송 연동이 활성화되지 않았어요. 계정별 설정은 저장할 수 있어요.'}</Text>}{Platform.OS!=='web'&&<Button secondary onPress={()=>action.run(()=>Linking.openSettings())}>운영체제 알림 권한 확인</Button>}</View></>;
}
function Articles({faq=false}) {
 const params=useLocalSearchParams();
 const [search,setSearch]=useState(''),[query,setQuery]=useState(''),[category,setCategory]=useState(''),[opened,setOpened]=useState(params.articleId||'');
 const state=useService('/api/service/articles?type='+(faq?'faq':'notice')+'&search='+encodeURIComponent(query)+'&category='+encodeURIComponent(category),true);
 return <>{faq&&<FaqFilters search={search} onSearchChange={setSearch} onSearch={()=>setQuery(search.trim())} category={category} onCategory={value=>{setCategory(value);setOpened('');}}/>}<Result state={state}>{items=><ArticleList items={items} faq={faq} opened={opened} onToggle={setOpened}/>}</Result></>;
}
function Support({feedback=false}){const state=useService('/api/service/tickets');return <><View style={s.card}><Text style={s.section}>{feedback?'오류 및 개선사항 제보':'문의하기'}</Text><Body>문의와 답변은 본인만 조회할 수 있어요. 비밀번호·인증 코드·토큰·타인의 개인정보는 입력하지 마세요. 답변은 문의 상세에서 확인할 수 있어요.</Body><Row title={feedback?'오류 · 개선 요청 작성':'새 문의 작성'} route={{pathname:'/account/new-ticket',params:{type:feedback?'bug':'service'}}}/></View><Text style={s.section}>내 문의 내역</Text><Result state={state}>{items=><>{!items.length&&<Body>접수한 문의가 없어요.</Body>}{items.map(t=><View key={t.id} style={s.card}><Row title={t.title} detail={states[t.status]||t.status} route={{pathname:'/account/ticket',params:{id:t.id}}}/><Text style={s.muted}>{kinds[t.ticketType]} · {date(t.createdAt)}</Text></View>)}</>}</Result></>;
}
function TicketForm(){const params=useLocalSearchParams(),router=useRouter(),{requestAccount}=useAuth(),action=useAction(),[type,setType]=useState(kinds[params.type]?params.type:'service'),[title,setTitle]=useState(''),[body,setBody]=useState(''),[contact,setContact]=useState(''),[images,setImages]=useState([]),[diagnostic,setDiagnostic]=useState(false),key=useRef(`ticket-${Date.now()}-${Math.random().toString(36).slice(2)}`);useAccountRefreshBlock(true);
 async function send(){if(!title.trim()||title.length>160||!body.trim()||body.length>5000)throw Error('제목은 1~160자, 내용은 1~5,000자로 입력해 주세요.');if(contact&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact))throw Error('답변 이메일을 확인해 주세요.');const r=await requestAccount('/api/service/tickets',{type,title,body,contact:contact||null,images,appVersion:diagnostic?appVersion():null,osName:diagnostic?Platform.OS:null,requestId:key.current});router.replace({pathname:'/account/ticket',params:{id:r.id}});}
 return <View style={s.card}><Text style={s.section}>문의 작성</Text><View style={s.chips}>{Object.entries(kinds).map(([id,name])=><Button key={id} secondary disabled={action.busy} onPress={()=>setType(id)}>{type===id?'✓ ':''}{name}</Button>)}</View><Field label="제목 (160자 이내)" value={title} onChangeText={setTitle}/><Text style={s.label}>상세 내용 (5,000자 이내)</Text><TextInput accessibilityLabel="문의 상세 내용" style={[s.input,{minHeight:160,textAlignVertical:'top'}]} multiline maxLength={5000} value={body} onChangeText={setBody} editable={!action.busy}/><Field label="답변 이메일 (선택)" value={contact} onChangeText={setContact}/><Text style={s.muted}>앱 안에서도 답변을 확인할 수 있어요. 이메일 자동 답변 발송은 제공하지 않아요.</Text><View style={s.row}><Text style={[s.body,{flex:1}]}>앱 버전·운영체제 종류 함께 보내기 (선택)</Text><Switch value={diagnostic} onValueChange={setDiagnostic} accessibilityLabel="진단 정보 첨부"/></View>{diagnostic&&<Text style={s.muted}>{appVersion()} · {Platform.OS}</Text>}<Text style={s.muted}>JPG·PNG, 각 2MB 이하, 최대 3장. 화면의 개인정보를 가린 뒤 첨부해 주세요.</Text>{images.map((img,i)=><View key={i}><Image source={{uri:`data:image/jpeg;base64,${img}`}} style={{height:150,resizeMode:'contain'}}/><Button secondary disabled={action.busy} onPress={()=>setImages(images.filter((_,n)=>n!==i))}>첨부 {i+1} 삭제</Button></View>)}{images.length<3&&<Button secondary disabled={action.busy} onPress={()=>action.run(async()=>{const img=await pickImage();if(img)setImages([...images,img]);})}>이미지 첨부</Button>}<Button busy={action.busy} onPress={()=>action.run(send,'문의를 접수했어요.')}>문의 접수</Button></View>;
}
function TicketDetail(){const {id}=useLocalSearchParams(),state=useService(`/api/service/tickets/${encodeURIComponent(id||'')}`);return <Result state={state}>{t=><View style={s.card}><Text style={s.section}>{t.title}</Text><Text style={s.muted}>{kinds[t.ticketType]} · {states[t.status]} · {date(t.createdAt)}</Text><Body>{t.body}</Body>{t.images.map((uri,i)=><Image key={i} accessibilityLabel={`문의 첨부 ${i+1}`} source={{uri}} style={{height:240,resizeMode:'contain',marginVertical:12}}/>)}<Text style={s.section}>운영자 답변</Text>{!t.replies.length&&<Body>아직 답변이 없어요. 접수 상태는 이 화면에서 확인할 수 있어요.</Body>}{t.replies.map((r,i)=><View key={i} style={s.card}><Body>{r.body}</Body><Text style={s.muted}>{date(r.createdAt)}</Text></View>)}</View>}</Result>;}
function Consent() {
 const state=useService('/api/service/consents'),{requestAccount,refreshUser}=useAuth(),action=useAction(),router=useRouter();
 return <Result state={state}>{data=><ConsentList data={data} busy={action.busy} onRead={doc=>router.push({pathname:'/legal/[type]',params:{type:doc.type,version:doc.version}})} onToggle={(doc,accepted)=>action.run(async()=>{
  await requestAccount('/api/service/consents',{consents:[{documentId:doc.id,accepted}]});await state.reload();await refreshUser();
 },accepted?'동의 내용을 저장했어요.':'동의를 철회했어요.')}/>}</Result>;
}
function Version(){const version=appVersion(),platform=Platform.OS==='ios'?'ios':'android',state=useService(`/api/service/version?platform=${platform}&current=${encodeURIComponent(version)}`,true),action=useAction();return <><View style={s.card}><Text style={s.section}>얼마 나옴 {version}</Text><Text style={s.muted}>빌드 {Application.nativeBuildVersion||'개발 빌드'}</Text></View><Result state={state}>{v=><View style={s.card}><Body>{!v.configured?'운영자가 버전 정책을 등록하면 업데이트를 확인할 수 있어요.':v.required?'이 버전은 최소 지원 버전보다 낮아요. 업데이트해 주세요.':v.available?'새 버전이 있어요.':'등록된 최신 버전을 사용하고 있어요.'}</Body>{v.configured&&<Text style={s.muted}>최신 {v.latestVersion} · 최소 {v.minimumVersion}</Text>}{v.message&&<Body>{v.message}</Body>}{v.storeUrl&&v.available&&<Button busy={action.busy} onPress={()=>action.run(()=>Linking.openURL(v.storeUrl))}>스토어에서 업데이트</Button>}</View>}</Result></>;}
function Blocks() {
 const blocks=useService('/api/service/blocks'),reports=useService('/api/service/reports'),{requestAccount}=useAuth(),action=useAction(),params=useLocalSearchParams();
 const initialTab=params.tab==='reports'?'reports':'blocks';
 return <BlockReportList key={initialTab} initialTab={initialTab} blocks={blocks} reports={reports} busy={action.busy} onUnblock={targetId=>action.run(async()=>{
  await requestAccount('/api/service/blocks',{targetId,remove:true});await blocks.reload();
 },'차단을 해제했어요.')}/>;
}
function Report(){const p=useLocalSearchParams(),{requestAccount}=useAuth(),router=useRouter(),action=useAction(),[reason,setReason]=useState('inappropriate'),[detail,setDetail]=useState(''),requestId=useRef(`report-${Date.now()}-${Math.random().toString(36).slice(2)}`);return <View style={s.card}><Text style={s.section}>모임·사용자 신고</Text><Body>신고자 정보는 신고 대상에게 공개하지 않아요. 비밀번호·계좌 인증 정보 등은 입력하지 마세요.</Body>{Object.entries({harassment:'괴롭힘',privacy:'개인정보 노출',spam:'스팸',inappropriate:'부적절한 내용',fraud:'사기 의심',other:'기타'}).map(([id,title])=><Button key={id} secondary disabled={action.busy} onPress={()=>setReason(id)}>{id===reason?'✓ ':''}{title}</Button>)}<Field label="신고 상세 내용 (3,000자 이내)" value={detail} onChangeText={setDetail}/><Button busy={action.busy} onPress={()=>action.run(async()=>{if(!detail.trim()||detail.length>3000)throw Error('상세 내용은 1~3,000자로 입력해 주세요.');await requestAccount('/api/service/reports',{groupId:p.groupId,memberId:p.memberId||null,expenseId:p.expenseId||null,reason,detail,requestId:requestId.current});router.replace({pathname:'/account/blocks',params:{tab:'reports'}});},'신고를 접수했어요.')}>신고 접수</Button>{p.memberId&&p.canBlock!=='0'&&<Button secondary disabled={action.busy} onPress={()=>confirm('사용자 차단','새 요청과 초대를 제한해요. 공동 정산 기록은 유지돼요.',()=>action.run(()=>requestAccount('/api/service/blocks',{groupId:p.groupId,memberId:p.memberId}),'사용자를 차단했어요.'))}>이 모임원 차단</Button>}</View>;}
function TransferPanel({event,onDone}){const {flush}=useAccount();const state=useService(`/api/service/groups/${event.sharing.id}/successors`),{requestAccount}=useAuth(),action=useAction();return <View style={s.card}><Text style={s.section}>총무 권한 이전 · {event.name}</Text><Body>참여 중인 회원을 새 총무로 선택해요. 지출·입금·분담 금액과 참여자 ID는 유지되고, 나는 조회 가능한 모임원으로 바뀌어요.</Body><Result state={state}>{items=><>{!items.length&&<Body>인계할 수 있는 회원이 없어요.</Body>}{items.map(m=><Button key={m.memberId} secondary busy={action.busy} onPress={()=>confirm('총무 권한 이전',`${m.nickname}님에게 총무 권한을 이전할까요?`,()=>action.run(async()=>{await flush();await requestAccount(`/api/service/groups/${event.sharing.id}/transfer`,{memberId:m.memberId});await onDone();},'총무 권한을 이전했어요.'))}>{m.nickname}님에게 이전</Button>)}</>}</Result></View>;}
function MyGroups() {
 const params=useLocalSearchParams(),router=useRouter();
 const {db,refreshAccount,refreshSharing,flush}=useAccount(),archives=useService('/api/service/groups/archive'),{requestAccount}=useAuth(),action=useAction();
 const [filter,setFilter]=useState(params.filter==='closed'?'completed':params.filter||'all'),[transfer,setTransfer]=useState(null),[archive,setArchive]=useState(params.archive?{id:params.archive}:null);
 React.useEffect(()=>{if(params.filter==='closed')setFilter('completed');else if(['all','active','mine','settling','completed'].includes(params.filter))setFilter(params.filter);},[params.filter]);
 const items=(db.events||[]).filter(event=>filter==='all'||filter==='mine'&&!event.readOnly||groupStatus(event)===filter);
 async function reload(){await flush();await refreshAccount({manual:true});await refreshSharing();await archives.reload();setTransfer(null);}
 const leave=event=>confirm('모임 나가기','기존 금액과 공동 기록은 유지되며, 나간 시점의 내역을 과거 참여 모임에 보관해요. 미정산 금액은 소멸하지 않아요.',()=>action.run(async()=>{
  await flush();await requestAccount('/api/service/groups/'+event.sharing.id+'/leave',{});await reload();
 },'모임에서 나왔어요.'));
 return <>
  <FilterChips value={filter} onChange={setFilter} options={[{id:'all',label:'전체'},{id:'active',label:'진행 중'},{id:'mine',label:'내가 생성'},{id:'settling',label:'정산 중'},{id:'completed',label:'완료'}]}/>
  <View style={[cs.row,cs.between]}><Text style={cs.caption}>모임 {items.length}개</Text><AppButton variant="ghost" style={cs.action} busy={action.busy} onPress={()=>action.run(reload)}>새로고침</AppButton></View>
  {transfer&&<TransferPanel event={transfer} onDone={reload}/>}
  {items.map(event=><GroupManagementCard key={event.id} event={event} busy={action.busy} onOpen={()=>router.push({pathname:'/group/[id]',params:{id:event.id}})} onManage={event.sharing?.id?()=>event.readOnly?leave(event):setTransfer(event):undefined}/>)}
  {!items.length&&<EmptyMessage icon="people-outline" title={filter==='completed'?'정산 완료된 모임이 없어요.':filter==='settling'?'정산 중인 모임이 없어요.':'해당하는 모임이 없어요.'}/>}
  {filter!=='completed'&&<><Text style={cs.section}>과거 참여 모임</Text><Result state={archives}>{rows=><>
   {!rows.length&&<EmptyMessage icon="time-outline" title="나간 모임이 없어요."/>}
   {rows.map(event=><CompactCard key={event.id}>
    <CompactLink title={event.name} meta={'나간 시점 기록 · '+displayDate(event.leftAt,{short:true})} icon="time-outline" expanded={archive?.id===event.id} onPress={()=>setArchive(archive?.id===event.id?null:event)}/>
    {archive?.id===event.id&&<View style={cs.divider}><ArchiveSettlement event={event}/><Text style={cs.caption}>{event.people.map(person=>person.name).join(' · ')} · 지출 {event.expenses.length}건</Text>{event.expenses.map(expense=><View key={expense.id} style={[cs.row,cs.between]}><Text style={[cs.body,cs.copy]}>{expense.name||expense.memo||'지출'}</Text><Text style={cs.title}>{money(expense.amount)}</Text></View>)}</View>}
   </CompactCard>)}
  </>}</Result></>}
 </>;
}
function Settlements() {
 const state=useService('/api/service/settlements'),router=useRouter();
 return <Result state={state}>{data=><AccountSettlementList data={data} onOpen={id=>router.push({pathname:'/settle/[id]',params:{id}})}/>}</Result>;
}
function ArchiveSettlement({event}){let transfers;try{transfers=settleEvent(event).transfers;}catch{return <Body>이 과거 기록은 계산을 확인해야 해요. 문의하기를 이용해 주세요.</Body>;}const name=id=>event.people.find(p=>p.id===id)?.name||'모임원';return <><Text style={s.muted}>나간 시점 기준이며 이후 입금·수정은 반영되지 않아요. 채무 소멸을 뜻하지 않아요.</Text>{!transfers.length&&<Body>기록상 남은 송금이 없어요.</Body>}{transfers.map((t,i)=><Text key={i} style={s.body}>{name(t.from)} → {name(t.to)} · {money(t.amount)}</Text>)}</>;}
function Deletion(){
 const state=useService('/api/service/deletion'),{requestAccount,endSession,session}=useAuth(),{pendingSaves,flush}=useAccount();
 const [password,setPassword]=useState(''),[confirmed,setConfirmed]=useState(false),[successors,setSuccessors]=useState({}),[result,setResult]=useState(null),action=useAction();
 useAccountRefreshBlock(true);
 const reload=async()=>{setSuccessors({});setConfirmed(false);await state.reload();};
 return <Result state={state}>{d=>{
  const required=d.ownedGroups.filter(g=>g.successors?.length);
  const ready=required.every(g=>g.successors.some(m=>m.memberId===successors[g.id]));
  return <><View style={s.card}><Text style={s.section}>회원 탈퇴</Text><Body>{d.notice}</Body>
   <Text style={s.section}>삭제 대상</Text>{d.deletes.map(t=><Body key={t}>· {t}</Body>)}
   <Text style={s.section}>정산 기록 보관 및 인계</Text>{d.preserves.map(t=><Body key={t}>· {t}</Body>)}
   <Body>새 총무 지정 {required.length}개 · 자동 종료·보관 {d.archiveCount||0}개 · 참여 연결 해제 {d.joinedGroups}개</Body>
   <Button secondary disabled={action.busy} onPress={reload}>탈퇴 안내 및 멤버 다시 불러오기</Button>
  </View>
  {required.map(g=><View key={g.id} style={s.card}><Text style={s.section}>{g.name} · 다음 총무 선택</Text>
   <Body>선택한 회원에게 탈퇴와 동시에 권한이 인계되고 알림이 전송돼요.</Body>
   {g.successors.map(m=><Button key={m.memberId} secondary disabled={action.busy} onPress={()=>{setSuccessors(current=>({...current,[g.id]:m.memberId}));setConfirmed(false);}}>{successors[g.id]===m.memberId?'✓ ':''}{m.nickname}</Button>)}
  </View>)}
  <View style={s.card}><Field label="현재 비밀번호 재확인" secret value={password} onChangeText={setPassword}/>
   <View style={s.row}><Text style={[s.body,{flex:1}]}>총무 인계·기록 보관 및 계정 삭제 안내를 확인했어요.</Text><Switch accessibilityLabel="회원 탈퇴 최종 확인" value={confirmed} onValueChange={setConfirmed} disabled={action.busy}/></View>
   {!ready&&<Body>각 모임의 다음 총무를 모두 선택해 주세요.</Body>}
   <Button danger busy={action.busy} disabled={pendingSaves>0||!password||!confirmed||!ready||!d.policyReady} onPress={()=>confirm('회원 탈퇴',`모임 ${required.length}개를 인계하고 나머지 기록을 보관한 뒤 계정을 삭제할까요? 탈퇴 후에는 로그인하거나 개인 기록을 복구할 수 없어요.`,()=>action.run(async()=>{
    await flush();
    const token=session.token;
    const selected=Object.fromEntries(required.map(g=>[g.id,successors[g.id]]));
    const r=await requestAccount('/api/service/deletion',{password,confirmed,successors:selected},token);
    setPassword('');setResult(r);
    if(r.status==='completed')await endSession(token,{accountDeleted:true});
   }))}>인계 및 회원 탈퇴</Button>
   {result&&<Body>{result.message}</Body>}
  </View></>;
 }}</Result>;
}
const {pageTitles}=require('../../features/user/utils/account-page-titles');
export {pageTitles};
export default function AccountPages({section}){const pages={profile:<Profile/>,security:<SecurityScreen/>,notifications:<Notifications/>,notices:<Articles/>,faq:<Articles faq/>,support:<Support/>,feedback:<Support feedback/>,'new-ticket':<TicketForm/>,ticket:<TicketDetail/>,consents:<Consent/>,version:<Version/>,blocks:<Blocks/>,report:<Report/>,groups:<MyGroups/>,settlements:<Settlements/>,deletion:<Deletion/>,admin:<AdminScreen/>};return pages[section]||<Body>화면을 찾을 수 없어요.</Body>;}
