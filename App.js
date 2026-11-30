import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, Share, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Action, Home, EventOverview, ExpenseEditor, ExpenseDetails, Draw, PersonBreakdown, expensePreview } from './ui';
import { CalendarField } from './CalendarField';
import { colors as c } from './theme';
import * as Clipboard from 'expo-clipboard';
import { load, save, archiveBeforeRestore } from './storage';
const { normalizeExpense } = require('./expense-draft');
const { allocations, settle } = require('./settlement');
const { settlementSummary } = require('./settlement-summary');

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
const today = () => new Date().toLocaleDateString('sv-SE');
const won = n => `${Number(n || 0).toLocaleString('ko-KR')}원`;
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
const notice = (title, message) => Platform.OS === 'web' ? globalThis.alert(`${title}\n${message}`) : Alert.alert(title, message);
const confirm = (title, message, action) => Platform.OS === 'web' ? (globalThis.confirm(`${title}\n${message}`) && action()) : Alert.alert(title, message, [{text:'취소',style:'cancel'},{text:'확인',onPress:action}]);
const empty = { friends: [], groups: [], events: [] };
const blankItem = () => ({ id: uid(), name: '', amount: '', mode: 'equal', people: [], shares: {} });

function Button({ children, onPress, secondary, danger }) { return <TouchableOpacity accessibilityRole="button" onPress={onPress} style={[s.button, secondary && s.secondary, danger && s.danger]}><Text style={[s.buttonText, secondary && s.secondaryText]}>{children}</Text></TouchableOpacity>; }
function Field({ label, value, onChangeText, placeholder, numeric, secret }) { return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} style={s.input} value={String(value ?? '')} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#9ba6a2" keyboardType={numeric ? 'number-pad' : 'default'} secureTextEntry={secret} autoCapitalize={secret ? 'none' : 'sentences'} /></View>; }
function Chips({ people, selected, toggle }) { return <View style={s.chips}>{people.map(p => <TouchableOpacity key={p.id} onPress={() => toggle(p.id)} style={[s.chip, selected.includes(p.id) && s.chipOn]}><Text style={[s.chipText, selected.includes(p.id) && s.chipTextOn]}>{p.name}</Text></TouchableOpacity>)}</View>; }
function Section({ title, children }) { return <View style={s.card}><Text style={s.section}>{title}</Text>{children}</View>; }
function App() {
 const [db,setDb] = useState(empty), [ready,setReady] = useState(false), [error,setError] = useState('');
 const [page,setPage] = useState('home'), [eventId,setEventId] = useState(null), [form,setForm] = useState(null), [draft,setDraft] = useState(null);
 const [friendName,setFriendName] = useState(''), [groupName,setGroupName] = useState(''), [groupPeople,setGroupPeople] = useState([]);
 const [serverUrl,setServerUrl] = useState('http://127.0.0.1:8080'), [serverToken,setServerToken] = useState(''), [backupBusy,setBackupBusy] = useState(false);
 const [gameExpense,setGameExpense] = useState(null);
 const [expenseId, setExpenseId] = useState(null);
 const currentDb = React.useRef(empty);
 const scroll = React.useRef(null);
 useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false});},[page]);
 useEffect(() => { load().then(data => { if (data) { currentDb.current = data; setDb(data); } setReady(true); }).catch(() => { setError('저장된 데이터를 읽지 못했습니다. 앱을 다시 시작해 주세요.'); }); }, []);
 // Serialize writes to keep rapid edits from overwriting newer data.
 const queue = React.useRef(Promise.resolve());
 const update = next => { currentDb.current = next; setDb(next); queue.current = queue.current.then(() => save(next)).catch(() => { setError('저장에 실패했습니다. 변경 사항이 유지되지 않을 수 있습니다.'); }); };
 const event = db.events.find(e => e.id === eventId);
 const updateEvent = (expectedClosed, change) => {
  const latest = currentDb.current;
  const current = latest.events.find(value => value.id === eventId);
  if (!current || Boolean(current.closed) !== expectedClosed) return false;
  const next = change(current);
  if (!next) return false;
  update({ ...latest, events: latest.events.map(value => value.id === eventId ? next : value) });
  return true;
 };
 const name = (id, ev = event) => ev?.people.find(p => p.id === id)?.name || '알 수 없음';
 const toggle = (arr,id) => arr.includes(id) ? arr.filter(x => x !== id) : [...arr,id];
 const newEvent = () => { setForm({ type:'모임', name:'', start:today(), end:today(), people:[], custom:'' }); setPage('eventForm'); };
 const saveEvent = () => {
  const custom = form.custom.split(',').map(x => x.trim()).filter(Boolean).map(x => ({ id:uid(), name:x }));
  const people = [...db.friends.filter(p => form.people.includes(p.id)), ...custom];
  if (!form.name.trim() || !validDate(form.start) || (form.type === '여행' && (!validDate(form.end) || form.end < form.start)) || people.length < 2) return notice('확인해 주세요','이름과 올바른 날짜, 두 명 이상의 참여자가 필요합니다. 직접 입력한 이름은 쉼표로 구분해 주세요.');
  if (new Set(people.map(p => p.name)).size !== people.length) return notice('확인해 주세요','참여자 이름을 서로 다르게 입력해 주세요.');
  const ev = { id:uid(), type:form.type, name:form.name.trim(), start:form.start, end:form.type === '여행' ? form.end : form.start, people, expenses:[], payments:[], revisions:[], closed:false, dirty:false };
  update({...db,events:[ev,...db.events]}); setEventId(ev.id); setPage('event');
 };
 const openExpense = ex => {
  if (event.closed) {
   if (ex) { setExpenseId(ex.id); setPage('expenseDetails'); }
   return;
  }
  setDraft(ex ? JSON.parse(JSON.stringify(ex)) : {id:uid(),name:'',date:today(),payer:event.people[0].id,amount:'',items:[{...blankItem(),people:event.people.filter(p=>!(event.inactive||[]).includes(p.id)).map(p=>p.id)}]});
  setPage('expense');
 };
 const saveExpense = () => {
  try {
   if (!draft.name.trim() || !validDate(draft.date)) throw Error('지출 이름과 올바른 날짜를 입력해 주세요.');
   const normalized = normalizeExpense(draft);
   if (normalized.sponsored) normalized.items = [{id:uid(),name:'이건 내가 살게',mode:'equal',amount:normalized.amount,people:[normalized.payer],shares:{}}];
   const saved = updateEvent(false, current => {
    allocations(normalized, current.people.map(person => person.id));
    const exists = current.expenses.some(expense => expense.id === draft.id);
    return { ...current, expenses: exists ? current.expenses.map(expense => expense.id === draft.id ? normalized : expense) : [...current.expenses, normalized] };
   });
   if (saved) setPage('event');
  } catch(e) { notice('저장할 수 없어요',e.message); }
 };
 const finishEvent = () => {
  try {
   const finished = updateEvent(false, current => {
    const result = settle(current.people, current.expenses, current.payments);
    const revision = { id: uid(), at: new Date().toISOString(), expenses: current.expenses, payments: current.payments, result };
    return { ...current, closed: true, dirty: false, revisions: [...(current.revisions || []), revision] };
   });
   if (finished) setPage('result');
  } catch (error) { notice('일정을 끝낼 수 없어요', error.message); }
 };
 const result = page === 'result' && event?.closed ? settle(event.people, event.expenses, event.payments) : null;
 const preview = page === 'expense' && draft && event && !event.closed ? expensePreview(draft, event.people) : null;
 const expenseDetails = event?.expenses.find(expense => expense.id === expenseId);
 const summary = () => settlementSummary(event, result.transfers);
 const recordPayment = transfer => {
  const recorded = updateEvent(true, current => {
   const { transfers } = settle(current.people, current.expenses, current.payments);
   if (!transfers.some(value => value.from === transfer.from && value.to === transfer.to && value.amount === transfer.amount)) return null;
   return { ...current, payments: [...current.payments, { ...transfer, id: uid(), at: new Date().toISOString(), voided: false }] };
  });
  if (!recorded) notice('송금 내역이 바뀌었어요', '현재 보낼 금액을 확인해 주세요.');
 };
 const voidPayment = id => updateEvent(true, current => ({
  ...current,
  payments: current.payments.map(payment => payment.id === id && !payment.voided ? { ...payment, voided: true, voidedAt: new Date().toISOString() } : payment),
 }));
 const applyDraw = winner => {
  const applied = updateEvent(false, current => ({
   ...current,
   expenses: current.expenses.map(expense => expense.id === gameExpense ? {
    ...expense,
    sponsored: false,
    game: { winner, at: new Date().toISOString() },
    items: [{ ...blankItem(), name: '룰렛 결과', amount: expense.amount, people: [winner] }],
   } : expense),
  }));
  if (applied) setPage('event');
 };
 const goBack = () => { if(page==='expense') return confirm('기록을 나갈까요?','저장하지 않은 변경 사항은 반영되지 않아요.',()=>setPage('event')); if (['result', 'game', 'expenseDetails'].includes(page)) setPage('event'); else setPage('home'); };
 const serverRequest = async (method, body) => {
  const url = serverUrl.trim().replace(/\/$/,'');
  if (!/^http:\/\/(127\.0\.0\.1|localhost|10\.0\.2\.2)(:\d+)?$/.test(url)) throw Error('로컬 개발 서버 주소만 사용할 수 있습니다.');
  const response = await fetch(`${url}/api/backup`, {method,headers:{'Authorization':`Bearer ${serverToken}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  if (!response.ok) throw Error(response.status === 401 ? '접근 키가 올바르지 않습니다.' : response.status === 409 ? '서버 데이터가 변경되었습니다. 다시 시도해 주세요.' : `서버 응답 오류 (${response.status})`);
  return response.json();
 };
 const backup = async () => {
  if (backupBusy) return;
  setBackupBusy(true);
  try { await queue.current; const remote=await serverRequest('GET');
   const perform=async()=>{setBackupBusy(true);try { await serverRequest('POST',{expectedRevision:remote.revision,data:db}); notice('백업 완료','현재 기기의 데이터를 서버에 저장했습니다. 기존 서버 기록도 보존됩니다.'); } catch(e){notice('백업 실패',e.message);} finally{setBackupBusy(false);} };
   setBackupBusy(false);
   if(remote.revision) confirm('서버에 백업이 있어요',`현재 서버 버전은 ${remote.revision}입니다. 이 기기의 데이터를 새 백업으로 저장할까요?`,perform); else await perform();
  } catch(e){setBackupBusy(false);notice('백업 실패',e.message);} 
 };
 const restore = async () => {
  if (backupBusy) return;
  setBackupBusy(true);
  try { const remote=await serverRequest('GET'); setBackupBusy(false); if(!remote.revision) return notice('백업이 없어요','먼저 서버에 백업해 주세요.');
   confirm('서버 백업을 복원할까요?',`현재 기기의 데이터를 서버 버전 ${remote.revision}으로 바꿉니다. 기존 기기 데이터는 복원 전 사본으로 따로 보관합니다.`,async()=>{setBackupBusy(true);try {await queue.current; await archiveBeforeRestore(db); await save(remote.data); currentDb.current = remote.data; setDb(remote.data); notice('복원 완료','서버 백업을 이 기기에 적용했습니다.');setPage('home');}catch(e){notice('복원 실패',e.message);}finally{setBackupBusy(false);}});
  }catch(e){setBackupBusy(false);notice('복원 실패',e.message);}
 };
 if (!ready) return <SafeAreaView style={s.center}><Text>{error || '정총무를 불러오는 중...'}</Text></SafeAreaView>;
 return <SafeAreaView style={s.safe}>
  <StatusBar barStyle="dark-content"/>
  <KeyboardAvoidingView style={s.shell} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={s.header}>
      <View style={s.top}>
        {page !== 'home' && <TouchableOpacity accessibilityRole="button" accessibilityLabel="뒤로" style={s.back} onPress={goBack}><Text style={s.backText}>‹</Text></TouchableOpacity>}
        <View style={s.logo} accessible={false}><Text style={s.logoText}>정</Text></View>
        <Text style={s.brand}>정총무</Text>
      </View>
    </View>
    <ScrollView ref={scroll} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
  {!!error && <Text style={s.warning}>{error}</Text>}
  {page === 'game' && event && !event.closed && <>
    <Text style={s.eyebrow}>{event.name} · 밥값 내기</Text>
    <Text style={s.title}>어떤 비용을 걸까요?</Text>
    <Text style={s.sub}>대상 지출을 고르고 룰렛을 돌려보세요.</Text>
    <Chips people={event.expenses.map(ex => ({ id: ex.id, name: `${ex.name} · ${won(ex.amount)}` }))} selected={gameExpense ? [gameExpense] : []} toggle={setGameExpense}/>
    {!event.expenses.length && <Text style={s.muted}>지출을 먼저 기록해 주세요.</Text>}
    {gameExpense && event.expenses.some(ex => ex.id === gameExpense) && <Draw key={gameExpense} people={event.people} onApply={winner =>
      confirm('내기 결과를 적용할까요?', `${name(winner)}님이 선택한 지출을 전액 부담합니다.`, () => applyDraw(winner))
    }/>}
  </>}
  {page === 'backup' && <><Text style={s.title}>서버 백업과 복원</Text><Text style={s.sub}>PC에서 실행 중인 로컬 개발 서버에 수동으로 백업합니다. 자동 동기화는 아직 지원하지 않아요.</Text><Section title="서버 연결"><Field label="서버 주소" value={serverUrl} onChangeText={setServerUrl}/><Field label="개발용 접근 키" value={serverToken} onChangeText={setServerToken} placeholder="서버 실행 시 설정한 키" secret/><Text style={s.muted}>접근 키는 앱에 저장하지 않습니다. 브라우저에서는 PC의 localhost, Android 에뮬레이터에서는 10.0.2.2를 사용하세요.</Text></Section><Button onPress={backup}>{backupBusy?'처리 중...':'현재 기기 데이터 백업'}</Button><Button secondary onPress={restore}>서버 백업 복원</Button><Text style={s.foot}>로컬 개발 서버는 인터넷에 공개하기 위한 설정이 아닙니다. PC와 앱 기기에 별도의 백업을 보관하세요.</Text></>}
  {page === 'home' && <Home events={db.events} onOpen={id=>{setEventId(id);setPage('event');}} onNew={newEvent} onFriends={()=>setPage('friends')}/>}
  {page === 'home' && <Text style={s.foot} onPress={()=>setPage('backup')}>이 기기에 저장 중 · 서버 백업과 복원 ›</Text>}
  {page === 'friends' && <><Text style={s.title}>친구와 그룹</Text><Section title="자주 만나는 친구"><Field label="친구 이름" value={friendName} onChangeText={setFriendName} placeholder="이름 입력"/><Button onPress={()=>{const n=friendName.trim(); if(!n || db.friends.some(p=>p.name===n)) return notice('확인해 주세요','이름을 입력하고 중복을 확인해 주세요.'); update({...db,friends:[...db.friends,{id:uid(),name:n}]});setFriendName('');}}>친구 추가</Button>{db.friends.map(p=><View style={s.row} key={p.id}><Text>{p.name}</Text><Text style={s.link} onPress={()=>confirm('친구 삭제','기존 모임의 참여 기록은 유지됩니다.',()=>update({...db,friends:db.friends.filter(x=>x.id!==p.id),groups:db.groups.map(g=>({...g,people:g.people.filter(id=>id!==p.id)}))}))}>삭제</Text></View>)}</Section><Section title="친구 그룹 만들기"><Field label="그룹 이름" value={groupName} onChangeText={setGroupName} placeholder="예: 동네 친구들"/><Chips people={db.friends} selected={groupPeople} toggle={id=>setGroupPeople(toggle(groupPeople,id))}/><Button onPress={()=>{if(!groupName.trim()||!groupPeople.length) return notice('확인해 주세요','그룹 이름과 친구를 선택해 주세요.'); update({...db,groups:[...db.groups,{id:uid(),name:groupName.trim(),people:groupPeople}]});setGroupName('');setGroupPeople([]);}}>그룹 저장</Button>{db.groups.map(g=><View key={g.id} style={s.row}><View><Text>{g.name}</Text><Text style={s.muted}>{g.people.map(id=>db.friends.find(p=>p.id===id)?.name).filter(Boolean).join(', ')}</Text></View><Text style={s.link} onPress={()=>confirm('그룹 삭제','저장된 그룹을 삭제합니다.',()=>update({...db,groups:db.groups.filter(x=>x.id!==g.id)}))}>삭제</Text></View>)}</Section></>}
  {page === 'eventForm' && <><Text style={s.title}>새 모임 만들기</Text><Section title="어떤 일정인가요?"><View style={s.chips}>{['모임','여행'].map(type=><TouchableOpacity key={type} style={[s.chip,form.type===type&&s.chipOn]} onPress={()=>setForm({...form,type})}><Text style={form.type===type?s.chipTextOn:s.chipText}>{type==='모임'?'동네 모임':'여행'}</Text></TouchableOpacity>)}</View><Field label="이름" value={form.name} onChangeText={name=>setForm({...form,name})} placeholder="예: 주말 저녁 모임"/><CalendarField label={form.type==='여행'?'시작일':'날짜'} value={form.start} onChange={start=>setForm(current=>({...current,start,end:current.end<start?start:current.end}))}/>{form.type==='여행'&&<CalendarField label="종료일" value={form.end} minDate={form.start} onChange={end=>setForm(current=>({...current,end}))}/>}</Section><Section title="누가 함께하나요?"><Text style={s.muted}>그룹을 선택한 뒤 참여자를 자유롭게 조정할 수 있어요.</Text><View style={s.chips}>{db.groups.map(g=><TouchableOpacity key={g.id} style={s.chip} onPress={()=>setForm({...form,people:[...new Set([...form.people,...g.people])]})}><Text style={s.chipText}>＋ {g.name}</Text></TouchableOpacity>)}</View><Chips people={db.friends} selected={form.people} toggle={id=>setForm({...form,people:toggle(form.people,id)})}/><Field label="이번에만 이름 직접 입력" value={form.custom} onChangeText={custom=>setForm({...form,custom})} placeholder="예: 나, 민지, 지훈"/><Text style={s.muted}>여러 이름은 쉼표로 구분해 주세요.</Text></Section><Button onPress={saveEvent}>모임 만들기</Button></>}
  {page === 'event' && event && <EventOverview
    event={event}
    onAdd={() => openExpense()}
    onOpenExpense={openExpense}
    onGame={() => { setGameExpense(null); setPage('game'); }}
    onFinish={() => confirm(
      event.type === '여행' ? '여행을 끝낼까요?' : '모임을 끝낼까요?',
      '일정이 모두 끝났나요? 끝내면 지출과 참여자를 수정할 수 없고, 정산 결과에서 입금을 확인할 수 있어요.',
      finishEvent
    )}
    onResult={() => setPage('result')}
    onChangePeople={next => updateEvent(false, current => ({ ...current, people: next.people, inactive: next.inactive }))}
    notify={notice}
  />}
  {page === 'expenseDetails' && event?.closed && expenseDetails && <ExpenseDetails expense={expenseDetails} event={event}/>}
  {preview && <ExpenseEditor
    key={draft.id}
    draft={draft}
    setDraft={setDraft}
    event={event}
    preview={preview}
    ask={confirm}
    onDelete={event.expenses.some(expense => expense.id === draft.id) ? () => confirm(
      '지출을 삭제할까요?',
      '삭제한 지출은 복구할 수 없어요.',
      () => {
        if (updateEvent(false, current => ({ ...current, expenses: current.expenses.filter(expense => expense.id !== draft.id) }))) setPage('event');
      }
    ) : null}
  />}
  {page === 'result' && result && <><View style={s.resultHero}><Text style={s.eyebrow}>{event.name} · 정산 결과</Text><Text style={s.title}>{result.transfers.length ? '남은 송금 ' + result.transfers.length + '건' : '정산이 끝났어요'}</Text>{result.transfers.length > 0 && <Text style={s.sub}>남은 송금 합계 {won(result.transfers.reduce((sum, transfer) => sum + transfer.amount, 0))}</Text>}</View><Section title="남은 송금">{result.transfers.length===0&&<Text style={s.muted}>남은 송금이 없어요.</Text>}{result.transfers.map(t=><View key={`${t.from}-${t.to}`} style={s.transfer}><Text style={s.transferText}>{name(t.from)} → {name(t.to)}</Text><Text style={s.section}>{won(t.amount)}</Text><Button secondary onPress={()=>confirm('입금을 확인할까요?',`${name(t.from)} → ${name(t.to)} ${won(t.amount)}이 실제로 송금된 것으로 기록합니다.`,()=>recordPayment(t))}>입금 확인</Button></View>)}</Section><Section title="사람별 정산">{event.people.map(p=>{const t=result.totals[p.id];return <View key={p.id} style={s.detail}><Text style={s.section}>{p.name} · {t.balance===0?'정산 완료':t.balance>0?`${won(t.balance)} 받을 예정`:`${won(-t.balance)} 보낼 예정`}</Text><Text style={s.muted}>결제 {won(t.paid)} · 부담 {won(t.owed)}</Text><PersonBreakdown event={event} personId={p.id}/></View>;})}</Section><Section title="확인된 송금 기록">{!event.payments.length&&<Text style={s.muted}>아직 확인된 송금이 없어요.</Text>}{event.payments.map(p=><View key={p.id} style={s.detail}><Text style={s.body}>{name(p.from)} → {name(p.to)} {won(p.amount)} {p.voided?'· 확인 취소':'· 확인됨'}</Text><Text style={s.muted}>{new Date(p.at).toLocaleString('ko-KR')}</Text>{!p.voided&&<Text style={s.link} onPress={()=>confirm('확인 기록을 취소할까요?','실제 송금이 없었거나 잘못 확인한 경우에만 취소하세요. 남은 송금이 다시 계산됩니다.',()=>voidPayment(p.id))}>잘못 확인한 기록 취소</Text>}</View>)}</Section><Button onPress={async()=>{try {await Share.share({message:summary()});} catch(e){notice('공유할 수 없어요',e.message);}}}>공유하기</Button><Button secondary onPress={async()=>{try {if (!(await Clipboard.setStringAsync(summary()))) throw Error('클립보드에 접근할 수 없어요.');notice('복사했어요','카카오톡 등에 붙여넣을 수 있어요.');}catch(e){notice('복사할 수 없어요',e.message);}}}>정산 결과 복사</Button><Text style={s.foot}>송금 및 입금 여부는 직접 확인해야 합니다. 정산 이력 {event.revisions.length}회가 이 기기에 보관됩니다.</Text></>}
 </ScrollView>
    {preview && <View style={s.footer}><View style={s.footerInner}>
      <Action disabled={!preview.shares || !draft.name.trim() || !validDate(draft.date)} onPress={saveExpense}>지출 저장</Action>
    </View></View>}
  </KeyboardAvoidingView>
 </SafeAreaView>;
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.canvas },
  shell: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { paddingHorizontal: 18, paddingTop: 22, paddingBottom: 32, maxWidth: 660, width: '100%', alignSelf: 'center' },
  header: { backgroundColor: c.paper, borderBottomWidth: 1, borderColor: c.line },
  top: { minHeight: 59, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 18, maxWidth: 660, width: '100%', alignSelf: 'center' },
  logo: { height: 32, width: 32, borderRadius: 10, backgroundColor: c.mint, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: c.primaryDark, fontSize: 16, fontWeight: '800' },
  brand: { fontSize: 20, fontWeight: '800', color: c.ink, letterSpacing: -.6 },
  back: { minWidth: 35, minHeight: 44, justifyContent: 'center' },
  backText: { fontSize: 31, color: c.primary },
  title: { fontSize: 29, fontWeight: '800', lineHeight: 39, color: c.ink, marginBottom: 8, letterSpacing: -.8 },
  sub: { fontSize: 15, color: c.muted, lineHeight: 23, marginBottom: 12 },
  section: { fontSize: 16, fontWeight: '700', color: c.ink, marginBottom: 8 },
  card: { backgroundColor: c.paper, borderRadius: 16, padding: 17, marginBottom: 12, borderWidth: 1, borderColor: c.line },
  resultHero: { backgroundColor: c.mint, borderRadius: 17, padding: 19, marginBottom: 16 },
  button: { backgroundColor: c.primary, borderRadius: 11, minHeight: 48, padding: 13, alignItems: 'center', justifyContent: 'center', marginTop: 9, marginBottom: 4 },
  buttonText: { color: c.paper, fontSize: 15, fontWeight: '700' },
  secondary: { backgroundColor: c.mint },
  secondaryText: { color: c.primaryDark },
  danger: { backgroundColor: c.error },
  field: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '700', color: c.ink, marginBottom: 7 },
  input: { borderWidth: 1, borderColor: c.line, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 11, fontSize: 16, color: c.ink, backgroundColor: '#f6f9f7' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 },
  chip: { paddingHorizontal: 13, minHeight: 44, justifyContent: 'center', backgroundColor: c.neutral, borderRadius: 11 },
  chipOn: { backgroundColor: c.primary },
  chipText: { color: c.muted, fontSize: 14 },
  chipTextOn: { color: c.paper, fontSize: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 8 },
  muted: { color: c.muted, fontSize: 13, lineHeight: 21 },
  eyebrow: { fontSize: 13, fontWeight: '800', color: c.primary, marginBottom: 8 },
  link: { color: c.primary, fontWeight: '700', paddingVertical: 8 },
  warning: { color: '#684711', backgroundColor: c.yellow, padding: 13, borderRadius: 10, marginBottom: 14, lineHeight: 20 },
  transfer: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line },
  transferText: { fontSize: 17, fontWeight: '700', color: c.primaryDark, marginBottom: 6 },
  detail: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.line },
  body: { fontSize: 14, color: c.ink },
  foot: { fontSize: 13, lineHeight: 19, color: c.muted, marginTop: 25 },
  footer: { backgroundColor: c.paper, borderTopWidth: 1, borderColor: c.line },
  footerInner: { paddingHorizontal: 18, paddingVertical: 10, maxWidth: 660, width: '100%', alignSelf: 'center' },
});
export default App;
