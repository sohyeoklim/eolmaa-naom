import React,{useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {useNavigation,usePreventRemove} from 'expo-router';
import {useAuth} from '../../user/hooks/AuthProvider';
import {useAccountRefreshBlock} from '../../account/hooks/AccountProvider';
import {useService} from '../../user/hooks/useService';
import {Button,s} from '../../../shared/components/workspace-ui';
import {Field} from './AdminFields';
import {Body,Result} from '../../../shared/components/service-ui';
import {useToast} from '../../../shared/components/ui/ToastProvider';
import {confirm} from '../../../shared/utils/workspace';
import {ArticleEditor,LegalEditor} from './AdminPublishing';
import AdminSupport from './AdminSupport';
import AdminConfiguration from './AdminConfiguration';
import AdminReadiness from './AdminReadiness';
import AdminVersion from './AdminVersion';
const {statusLabels}=require('../utils/admin-forms');
const tabs={articles:'공지·FAQ',documents:'약관·처리방침',tickets:'문의',reports:'신고',deletions:'삭제 요청 내역',operator:'운영 정보',moderation:'표현 필터',version:'버전 설정',readiness:'출시 준비 점검',audit:'작업 이력'};
const {TEST_FEEDBACK_PREFIX}=require('../../support/utils/test-feedback');
const statuses={articles:['published','draft'],documents:['published','draft'],tickets:['received','processing','answered'],reports:['received','processing','resolved'],deletions:['received','processing','completed']};
const auditLabels={'dashboard.read':'운영 현황 조회','queue.read':'목록 조회','config.read':'설정 조회','config.save':'설정 저장','article.save':'게시글 저장','article.delete':'게시글 삭제','legal.save':'약관·처리방침 저장','ticket.read':'문의 상세 조회','ticket.reply':'문의 답변·상태 저장','report.resolve':'신고 처리','report.redact':'신고 내용 표시 제한','deletion.progress':'삭제 요청 안내 저장','version.save':'버전 정책 저장','release.readiness':'출시 설정 점검'};
export default function AdminWorkspace(){
 const dashboard=useService('/api/service/admin'),operator=useService('/api/service/admin/operator');
 const {requestAccount}=useAuth(),toast=useToast(),navigation=useNavigation();
 const [tab,setTab]=useState('articles'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[dirty,setDirty]=useState(false),[editorVersion,setEditorVersion]=useState(0);
 const [cursor,setCursor]=useState(''),[history,setHistory]=useState([]),[search,setSearch]=useState(''),[query,setQuery]=useState(''),[status,setStatus]=useState('');
 const lock=useRef(false);
 const paginated=['articles','documents','tickets','reports','deletions','audit'].includes(tab);
 const queue=useService(paginated?`/api/service/admin/queue?section=${tab}&limit=30&cursor=${encodeURIComponent(cursor)}&status=${encodeURIComponent(status)}&search=${encodeURIComponent(query)}`:null);
 useAccountRefreshBlock(dirty||busy);
 usePreventRemove(dirty||busy,({data})=>{if(lock.current){toast('저장이 끝날 때까지 기다려 주세요.','info');return;}confirm('작성 중인 내용을 버릴까요?','저장하지 않은 변경은 반영되지 않아요.',()=>{setDirty(false);navigation.dispatch(data.action);});});
 const guard=action=>{if(lock.current)return;if(dirty)confirm('작성 중인 내용을 버릴까요?','저장하지 않은 변경은 반영되지 않아요.',()=>{setDirty(false);action();});else action();};
 async function mutate(path,body,message,onSaved,keepDraft=false){
  if(lock.current)return false;lock.current=true;setBusy(true);setError('');
  try{const result=await requestAccount(path,body);if(!keepDraft)setDirty(false);onSaved?.(result);toast(message);const results=await Promise.all([dashboard.reload(),...(paginated?[queue.reload()]:[]),...(path.endsWith('/operator')?[operator.reload()]:[])]);if(results.some(value=>!value))setError('변경은 저장했지만 일부 목록을 새로 불러오지 못했어요. 목록의 다시 시도를 이용해 주세요.');return true;}
  catch(failure){setError(failure.message||'저장하지 못했어요. 작성한 내용은 유지했어요. 다시 시도해 주세요.');return false;}
  finally{lock.current=false;setBusy(false);}
 }
 function chooseTab(value){if(value===tab)return;guard(()=>{setTab(value);setCursor('');setHistory([]);setSearch('');setQuery('');setStatus('');setError('');setEditorVersion(value=>value+1);});}
 const rows=queue.data?.items||[],props={rows,busy,mutate,guard,onDirty:()=>setDirty(true)};
 return <Result state={{...dashboard,loading:dashboard.loading&&!dashboard.data}}>{data=><>
  <Body>운영자 전용 화면입니다. 문의·신고의 개인정보는 필요한 처리에만 사용해 주세요.</Body>
  {!!error&&<Text accessibilityRole="alert" style={s.warning}>{error}</Text>}{dirty&&<Body>저장하지 않은 변경이 있어요.</Body>}
  <View pointerEvents={busy?'none':'auto'}><View style={s.chips}>{Object.entries(tabs).map(([id,title])=><Button key={id} secondary disabled={busy} onPress={()=>chooseTab(id)}>{tab===id?'✓ ':''}{title}</Button>)}</View>
  {paginated&&<View style={s.card}>
   {tab==='tickets'&&<View style={s.chips}><Button secondary disabled={busy||queue.loading} onPress={()=>{setCursor('');setHistory([]);setSearch(TEST_FEEDBACK_PREFIX);setQuery(TEST_FEEDBACK_PREFIX);}}>사용자 테스트 의견</Button><Button secondary disabled={busy||queue.loading} onPress={()=>{setCursor('');setHistory([]);setSearch('');setQuery('');setStatus('');}}>전체 문의</Button></View>}
   <Field disabled={busy} label="목록 검색" value={search} onChangeText={setSearch}/><Button secondary disabled={busy||queue.loading} onPress={()=>{setCursor('');setHistory([]);setQuery(search.trim());}}>검색</Button>
   <View style={s.chips}>{['',...(statuses[tab]||[])].map(value=><Button key={value} secondary disabled={busy||queue.loading} onPress={()=>{setCursor('');setHistory([]);setStatus(value);}}>{status===value?'✓ ':''}{statusLabels[value]||'전체 상태'}</Button>)}</View>
   <Result state={queue}>{page=><><Body>이 페이지 {page.items.length}건 · 한 번에 30건</Body><View style={s.row}><Button secondary disabled={busy||!history.length} onPress={()=>{setCursor(history[history.length-1]);setHistory(history.slice(0,-1));}}>이전</Button><Button secondary disabled={busy||!page.nextCursor} onPress={()=>{setHistory([...history,cursor]);setCursor(page.nextCursor);}}>다음</Button></View></>}</Result>
  </View>}
  <View key={`${tab}:${editorVersion}`}>
   {tab==='articles'&&<ArticleEditor {...props}/>}
   {tab==='documents'&&<><Result state={operator}>{()=>null}</Result><LegalEditor {...props} operator={operator.error?null:operator.data}/></>}
   {['tickets','reports','deletions'].includes(tab)&&<AdminSupport {...props} kind={tab} requestAccount={requestAccount}/>}
   {['operator','moderation'].includes(tab)&&<AdminConfiguration kind={tab} busy={busy} mutate={mutate} onDirty={()=>setDirty(true)}/>}
   {tab==='readiness'&&<AdminReadiness/>}
   {tab==='version'&&<AdminVersion versions={data.versions} {...props}/>}
   {tab==='audit'&&rows.map(row=><View key={row.id} style={s.card}><Text selectable style={s.muted}>{new Date(row.createdAt).toLocaleString('ko-KR')} · {auditLabels[row.action]||row.action}{'\n'}처리자: {row.adminId}{'\n'}대상: {row.targetId}</Text></View>)}
  </View></View>
 </>}</Result>;
}
