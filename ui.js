import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { colors as c } from './theme';
import { CalendarField } from './CalendarField';
const { allocations } = require('./settlement');
const { normalizeExpense, directItemTotal } = require('./expense-draft');
const { describeExpense } = require('./settlement-summary');
const { wonDigits, formatWonDigits } = require('./won');
const money = n => `${Number(n || 0).toLocaleString('ko-KR')}원`;
export const styles = StyleSheet.create({
  page: { gap: 20 },
  kicker: { fontSize: 13, color: c.primary, fontWeight: '700' },
  hero: { fontSize: 31, lineHeight: 40, fontWeight: '800', letterSpacing: -1.1, color: c.ink },
  subtitle: { fontSize: 15, lineHeight: 23, color: c.muted },
  card: { backgroundColor: c.paper, borderWidth: 1, borderColor: c.line, borderRadius: 17, padding: 18, gap: 12 },
  title: { fontSize: 19, fontWeight: '800', color: c.ink, letterSpacing: -.4 },
  label: { fontSize: 14, fontWeight: '700', color: c.ink, marginBottom: 7 },
  input: { borderWidth: 1, borderColor: c.line, borderRadius: 11, padding: 13, fontSize: 16, backgroundColor: '#f6f9f7', color: c.ink, minHeight: 48 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, justifyContent: 'center', minHeight: 44, borderRadius: 11, borderWidth: 1, borderColor: c.line, backgroundColor: c.paper },
  on: { backgroundColor: c.mint, borderColor: c.primary },
  chipText: { color: c.muted, fontSize: 14 },
  onText: { color: c.primaryDark, fontWeight: '700' },
  button: { backgroundColor: c.primary, borderRadius: 12, padding: 15, alignItems: 'center', justifyContent: 'center', minHeight: 50 },
  buttonText: { fontSize: 15, fontWeight: '700', color: c.paper },
  quiet: { backgroundColor: c.mint },
  quietText: { color: c.primaryDark },
  hint: { color: c.muted, fontSize: 13, lineHeight: 20 },
  rule: { height: 1, backgroundColor: c.line },
  amount: { fontSize: 27, fontWeight: '800', color: c.ink, letterSpacing: -.8, fontVariant: ['tabular-nums'] },
  mutedCard: { backgroundColor: c.neutral },
  mutedText: { color: c.muted },
  tag: { color: c.primaryDark, fontSize: 12, fontWeight: '700', backgroundColor: c.mint, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7, alignSelf: 'flex-start' },
  error: { color: c.error, fontSize: 13, lineHeight: 20 },
  small: { fontSize: 13, color: c.muted, lineHeight: 20 },
  line: { paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: c.line },
  wheel: { width: 160, height: 160, borderRadius: 80, borderWidth: 12, borderColor: '#e5c369', backgroundColor: c.yellow, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginVertical: 14 },
  wheelText: { fontSize: 20, fontWeight: '800', color: c.ink },
  link: { color: c.primary, fontSize: 14, fontWeight: '700' },
  total: { backgroundColor: c.mint, borderRadius: 14, padding: 18, gap: 10 },
  check: { color: c.primaryDark, fontSize: 13, fontWeight: '700' },
  stack: { gap: 6 },
  grow: { flex: 1, minWidth: 0 },
  cover: { backgroundColor: c.primaryDark, padding: 22, borderRadius: 20, gap: 16, overflow: 'hidden' },
  coverName: { color: c.paper, fontSize: 28, lineHeight: 36, fontWeight: '800', letterSpacing: -.8 },
  coverMeta: { color: '#d3ece4', fontSize: 13, lineHeight: 20 },
  coverAmount: { color: c.paper, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  coverRule: { height: 1, backgroundColor: '#54817a' },
  coverButton: { backgroundColor: c.yellow },
  coverButtonText: { color: c.ink },
  list: { backgroundColor: c.paper, borderWidth: 1, borderColor: c.line, borderRadius: 16, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 68, paddingHorizontal: 14, paddingVertical: 12 },
  divided: { borderTopWidth: 1, borderTopColor: c.line },
  icon: { width: 39, height: 39, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.mint },
  iconText: { color: c.primaryDark, fontSize: 21, fontWeight: '700' },
  rowName: { color: c.ink, fontSize: 16, fontWeight: '750' },
  rowAmount: { color: c.ink, fontSize: 15, fontWeight: '750', fontVariant: ['tabular-nums'] },
  arrow: { fontSize: 21, color: c.primary, paddingLeft: 2 },
  inlineButton: { minHeight: 44, justifyContent: 'center' },
  amountField: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  amountInput: { flex: 1, minWidth: 0, color: c.ink, fontSize: 34, fontWeight: '800', minHeight: 54, fontVariant: ['tabular-nums'] },
  moneyField: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: c.line, borderRadius: 11, paddingHorizontal: 13, backgroundColor: '#f6f9f7' },
  moneyInput: { flex: 1, minWidth: 0, minHeight: 48, fontSize: 16, color: c.ink, fontVariant: ['tabular-nums'] },
  toggle: { width: 43, height: 25, borderRadius: 14, backgroundColor: '#b9c8c4', padding: 3 },
  toggleOn: { backgroundColor: c.primary, alignItems: 'flex-end' },
  toggleDot: { width: 19, height: 19, borderRadius: 10, backgroundColor: c.paper },
});
const t=styles;
export function Action({children,onPress,quiet,disabled}) { return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={[t.button,quiet&&t.quiet,disabled&&{opacity:.45}]}><Text style={[t.buttonText,quiet&&t.quietText]}>{children}</Text></TouchableOpacity>; }
function MoneyInput({ label, value, onChangeText, placeholder, large }) {
  return (
    <View>
      <Text style={t.label}>{label.replace(' (원)', '')}</Text>
      <View style={large ? t.amountField : t.moneyField}>
        <TextInput
          accessibilityLabel={label}
          style={large ? t.amountInput : t.moneyInput}
          value={formatWonDigits(value)}
          onChangeText={text => {
            const digits = wonDigits(text);
            if (digits !== null) onChangeText(digits);
          }}
          keyboardType="number-pad"
          inputMode="numeric"
          placeholder={placeholder}
          placeholderTextColor="#70817c"
        />
        <Text style={large ? t.title : t.small}>원</Text>
      </View>
    </View>
  );
}

export function Input({label,value,onChangeText,placeholder,numeric,autoFocus,onSubmitEditing}) {
  if (numeric) return <MoneyInput label={label} value={value} onChangeText={onChangeText} placeholder={placeholder}/>;
  return <View><Text style={t.label}>{label}</Text><TextInput accessibilityLabel={label} style={t.input} value={String(value??'')} onChangeText={onChangeText} placeholder={placeholder} autoFocus={autoFocus} onSubmitEditing={onSubmitEditing}/></View>;
}
export function People({people,selected,onPress}) {return <View style={t.wrap}>{people.map(p=><TouchableOpacity accessibilityRole="checkbox" accessibilityState={{checked:selected.includes(p.id)}} key={p.id} style={[t.chip,selected.includes(p.id)&&t.on]} onPress={()=>onPress(p.id)}><Text style={[t.chipText,selected.includes(p.id)&&t.onText]}>{selected.includes(p.id)?'✓ ':''}{p.name}</Text></TouchableOpacity>)}</View>;}
function totalSpent(event) {
  return event.expenses.reduce((total, expense) => total + expense.amount, 0);
}

function displayDate(date) {
  const [year, month, day] = date.split('-');
  if (!month || !day) return date;
  const prefix = Number(year) === new Date().getFullYear() ? '' : `${year}년 `;
  return `${prefix}${Number(month)}월 ${Number(day)}일`;
}

function eventDates(event) {
  return event.start === event.end ? displayDate(event.start) : `${displayDate(event.start)} – ${displayDate(event.end)}`;
}

function Status({ event }) {
  return <Text style={t.tag}>{event.closed ? '종료' : '진행 중'}</Text>;
}

function EventCover({ event, onPress, action }) {
  return (
    <View style={t.cover}>
      <View style={t.row}>
        <Text style={t.coverMeta}>{event.type === '여행' ? '여행' : '동네 모임'} · {eventDates(event)}</Text>
        <Status event={event} />
      </View>
      <Text style={t.coverName} accessibilityRole="header">{event.name}</Text>
      <View style={t.coverRule} />
      <View style={t.row}>
        <View style={t.stack}>
          <Text style={t.coverMeta}>총 지출 · {event.expenses.length}건</Text>
          <Text style={t.coverAmount}>{money(totalSpent(event))}</Text>
        </View>
        <Text style={t.coverMeta}>{event.people.length}명</Text>
      </View>
      {onPress && (
        <TouchableOpacity style={[t.button, t.coverButton]} accessibilityRole="button" onPress={onPress}>
          <Text style={[t.buttonText, t.coverButtonText]}>{action}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function EventRows({ title, events, onOpen }) {
  if (!events.length) return null;
  return (
    <View style={t.stack}>
      <Text style={t.title} accessibilityRole="header">{title}</Text>
      <View style={t.list}>
        {events.map((event, index) => (
          <TouchableOpacity key={event.id} style={[t.listRow, index > 0 && t.divided]} accessibilityRole="button" onPress={() => onOpen(event.id)}>
            <View style={[t.icon, { backgroundColor: event.type === '여행' ? c.mint : c.peach }]} accessible={false}>
              <Text style={t.iconText}>{event.type === '여행' ? '↗' : '◎'}</Text>
            </View>
            <View style={t.grow}>
              <Text numberOfLines={1} style={t.rowName}>{event.name}</Text>
              <Text style={t.small}>{eventDates(event)} · {event.people.length}명</Text>
            </View>
            <Text style={t.rowAmount}>{money(totalSpent(event))}</Text>
            <Text style={t.arrow}>›</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

export function Home({ events, onOpen, onNew, onFriends }) {
  const active = events.filter(event => !event.closed);
  const featured = active[0];
  return (
    <View style={t.page}>
      <View style={t.row}>
        <View style={t.grow}>
          <Text style={t.hero} accessibilityRole="header">내 모임</Text>
          <Text style={t.subtitle}>모임과 여행의 돈 관리</Text>
        </View>
        <TouchableOpacity accessibilityRole="button" onPress={onFriends} style={t.inlineButton}>
          <Text style={t.link}>친구와 그룹</Text>
        </TouchableOpacity>
      </View>
      {featured && <EventCover event={featured} onPress={() => onOpen(featured.id)} action="모임 열기" />}
      {!events.length && (
        <View style={t.cover}>
          <View style={[t.icon, { backgroundColor: c.yellow }]}><Text style={t.iconText}>₩</Text></View>
          <Text style={t.coverName}>놀 땐 놀고,{'\n'}정산은 정총무에게!</Text>
          <Text style={t.coverMeta}>친구 이름만 있으면 첫 모임을 만들 수 있어요.</Text>
        </View>
      )}
      <Action quiet={!!featured} onPress={onNew}>＋ 새 모임 · 여행 만들기</Action>
      <EventRows title="진행 중인 모임" events={active.slice(1)} onOpen={onOpen} />
      <EventRows title="지난 모임" events={events.filter(event => event.closed)} onOpen={onOpen} />
    </View>
  );
}

export function EventOverview({ event, onAdd, onOpenExpense, onGame, onFinish, onResult, onChangePeople, notify }) {
  return (
    <View style={t.page}>
      <EventCover event={event} onPress={event.closed ? onResult : onAdd} action={event.closed ? '정산 결과 보기' : '＋ 지출 추가'} />
      {event.closed ? (
        <View style={t.card}>
          <Text style={t.title}>참여자 {event.people.length}명</Text>
          <Text style={t.small}>{event.people.map(person => person.name).join(' · ')}</Text>
        </View>
      ) : <Participants event={event} onChange={onChangePeople} notify={notify} />}
      <View style={t.row}>
        <Text style={t.title} accessibilityRole="header">지출 내역</Text>
        {!event.closed && <TouchableOpacity accessibilityRole="button" onPress={onGame} style={t.inlineButton}>
          <Text style={t.link}>밥값 룰렛 ›</Text>
        </TouchableOpacity>}
      </View>
      <ExpenseList event={event} onEdit={onOpenExpense} />
      {!event.closed && (
        <View style={t.stack}>
          <Action quiet onPress={onFinish}>{event.type === '여행' ? '여행 끝내기' : '모임 끝내기'}</Action>
          <Text style={t.small}>일정이 모두 끝나면 정산 결과를 보고 입금을 확인할 수 있어요.</Text>
        </View>
      )}
    </View>
  );
}

export function ExpenseDetails({ expense, event }) {
  const { payment, split, items } = describeExpense(expense, event.people);
  return (
    <View style={t.page}>
      <Text style={t.hero} accessibilityRole="header">{expense.name}</Text>
      <View style={t.card}>
        <Text style={t.small}>{displayDate(expense.date)}</Text>
        <Text style={t.title}>{payment}</Text>
        <Text style={t.subtitle}>{split}</Text>
        {items.map((item, index) => <Text key={index} style={t.small}>{item}</Text>)}
      </View>
      <Text style={t.small}>종료한 일정의 지출은 수정할 수 없어요.</Text>
    </View>
  );
}

function ExpenseList({ event, onEdit }) {
  const byDay = event.expenses.reduce((days, expense) => {
    (days[expense.date] ||= []).push(expense);
    return days;
  }, Object.create(null));
  if (!event.expenses.length) return <View style={t.card}><Text style={t.subtitle}>아직 기록한 지출이 없어요.</Text></View>;
  return (
    <View style={t.page}>
      {Object.keys(byDay).sort().reverse().map(date => (
        <View style={t.stack} key={date}>
          <Text style={t.small}>{displayDate(date)}</Text>
          <View style={t.list}>
            {byDay[date].map((expense, index) => {
              const payer = event.people.find(person => person.id === expense.payer)?.name;
              return (
                <TouchableOpacity accessibilityRole="button" key={expense.id} style={[t.listRow, index > 0 && t.divided, expense.sponsored && t.mutedCard]} onPress={() => onEdit(expense)}>
                  <View style={[t.icon, expense.sponsored && { backgroundColor: '#e4e8e5' }]} accessible={false}>
                    <Text style={t.iconText}>{expense.sponsored ? '✓' : '₩'}</Text>
                  </View>
                  <View style={t.grow}>
                    <Text style={[t.rowName, expense.sponsored && t.mutedText]} numberOfLines={1}>{expense.name}</Text>
                    <Text style={t.small}>{expense.sponsored ? `${payer} 전액 부담 · 청구 없음` : `${payer} 결제`}</Text>
                  </View>
                  <Text style={[t.rowAmount, expense.sponsored && t.mutedText]}>{money(expense.amount)}</Text>
                  <Text style={t.arrow}>›</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

export function PersonBreakdown({event,personId}) {
 const [open,setOpen]=useState(false);
 const ids=event.people.map(p=>p.id);
 return <View><Text style={t.link} onPress={()=>setOpen(!open)}>{open?'상세 내역 접기':'부담 · 결제 상세 보기'} {open?'−':'＋'}</Text>{open&&event.expenses.map(ex=>{
  const share=allocations(ex,ids)[personId];
  if (!share && ex.payer!==personId && !ex.items.some(it=>(it.exempt||[]).includes(personId))) return null;
  return <View style={t.line} key={ex.id}><Text style={t.label}>{ex.name}{ex.sponsored?' · 내가 살게':''}</Text><Text style={t.small}>부담 {money(share)}{ex.payer===personId?` · 결제 ${money(ex.amount)}`:''}</Text>{!ex.sponsored&&ex.items.filter(it=>it.amount>0).map((it,i)=>{const n=allocations({...ex,amount:it.amount,items:[it]},ids)[personId];return n||(it.exempt||[]).includes(personId)?<Text key={it.id||i} style={t.small}>↳ {it.name||`항목 ${i+1}`} · {money(n)}{(it.exempt||[]).includes(personId)?' (비용 빼주기)':''}</Text>:null;})}</View>;
 })}</View>;
}
export function Participants({ event, onChange, notify }) {
  const [name, setName] = useState('');
  const [manage, setManage] = useState(false);
  const [adding, setAdding] = useState(false);
  const inactive = event.inactive || [];
  const active = event.people.filter(person => !inactive.includes(person.id));
  const closeAdd = () => {
    setName('');
    setAdding(false);
  };
  const add = () => {
    const trimmed = name.trim();
    if (!trimmed || event.people.some(person => person.name === trimmed)) {
      return notify('이름을 확인해 주세요', '기존 참여자와 다른 이름을 입력해 주세요.');
    }
    onChange({ ...event, people: [...event.people, { id: `${Date.now()}-${Math.random()}`, name: trimmed }] });
    closeAdd();
  };
  return (
    <View style={t.card}>
      <View style={t.row}>
        <Text style={t.title}>함께하는 {active.length}명</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: manage }} style={t.inlineButton} onPress={() => setManage(!manage)}>
          <Text style={t.link}>{manage ? '관리 닫기' : '참여자 관리'}</Text>
        </TouchableOpacity>
      </View>
      <View style={t.row}>
        <Text style={[t.small, t.grow]}>{active.map(person => person.name).join(' · ') || '현재 참여자 없음'}</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: adding }} style={t.inlineButton} onPress={adding ? closeAdd : () => setAdding(true)}>
          <Text style={t.link}>{adding ? '취소' : '＋ 추가하기'}</Text>
        </TouchableOpacity>
      </View>
      {adding && <>
        <Input label="새로 합류한 친구" value={name} onChangeText={setName} placeholder="이름 입력" autoFocus onSubmitEditing={add} />
        <Action quiet disabled={!name.trim()} onPress={add}>참여자 추가</Action>
      </>}
      {manage && <>
        <View style={t.rule} />
        <Text style={t.small}>먼저 간 친구를 해제하면 새 지출의 기본 부담자에서 빠져요.</Text>
        <People people={event.people} selected={active.map(person => person.id)} onPress={id => onChange({
          ...event,
          inactive: inactive.includes(id) ? inactive.filter(value => value !== id) : [...inactive, id],
        })} />
      </>}
    </View>
  );
}
export function Draw({people,onApply}) {
 const [selected,setSelected]=useState(people.map(p=>p.id)),[winner,setWinner]=useState(null),[busy,setBusy]=useState(false);
 const rotation=useRef(new Animated.Value(0)).current;
 useEffect(()=>()=>rotation.stopAnimation(),[rotation]);
 return <View style={t.card}><Text style={t.title}>이번 비용, 누가 낼까?</Text><Text style={t.small}>룰렛에 참여할 사람을 고르세요. 결과는 확인 후 적용돼요.</Text><People people={people} selected={selected} onPress={id=>{if(busy)return;setSelected(selected.includes(id)?selected.filter(x=>x!==id):[...selected,id]);setWinner(null);}}/><Animated.View style={[t.wheel,{transform:[{rotate:rotation.interpolate({inputRange:[0,1],outputRange:['0deg','1440deg']})}]}]}><Text style={t.wheelText}>{busy?'?':winner?people.find(p=>p.id===winner)?.name:'돌려볼까요'}</Text></Animated.View><Action quiet disabled={busy||selected.length<2} onPress={()=>{setBusy(true);setWinner(null);rotation.setValue(0);const pick=selected[Math.floor(Math.random()*selected.length)];Animated.timing(rotation,{toValue:1,duration:1300,useNativeDriver:true}).start(({finished})=>{if(finished){setWinner(pick);setBusy(false);}});}}>룰렛 돌리기</Action>{winner&&<><Text style={t.subtitle}>{people.find(p=>p.id===winner)?.name} 당첨! 이 지출의 전액 부담자로 지정할 수 있어요.</Text><Action onPress={()=>onApply(winner)}>결과를 이 지출에 적용</Action></>}</View>;
}
export function expensePreview(draft, people) {
  const expense = normalizeExpense(draft);
  const itemAmounts = expense.items.map(item => item.amount);
  try {
    return { shares: allocations(expense, people.map(person => person.id)) };
  } catch (error) {
    if (!expense.sponsored && Number.isSafeInteger(expense.amount) && expense.amount > 0 &&
        itemAmounts.every(value => Number.isSafeInteger(value) && value >= 0)) {
      const total = itemAmounts.reduce((sum, value) => sum + value, 0);
      const difference = expense.amount - total;
      if (difference) {
        return { error: `항목 합계 ${money(total)} · 결제 금액보다 ${money(Math.abs(difference))} ${difference > 0 ? '부족해요' : '많아요'}.` };
      }
    }
    return { error: error.message };
  }
}

function newItem(people) {
  return { id: `${Date.now()}-${Math.random()}`, name: '', amount: '', mode: 'equal', people, shares: {} };
}

function Options({ children, title, open, onToggle }) {
  return (
    <View>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle} style={[t.row, t.inlineButton]}>
        <Text style={t.link}>{title}</Text>
        <Text style={t.arrow}>{open ? '−' : '+'}</Text>
      </TouchableOpacity>
      {open && children}
    </View>
  );
}

function ItemEditor({ item, index, people, showFields, canRemove, onChange, onRemove }) {
  const exemptions = item.exempt || [];
  const participants = item.people || [];
  const selected = participants.filter(id => !exemptions.includes(id));
  const direct = item.mode === 'direct';
  const total = direct ? directItemTotal(item) : null;
  const togglePerson = id => {
    const next = selected.includes(id) ? participants.filter(value => value !== id) : [...new Set([...participants, id])];
    onChange({ people: next, exempt: exemptions.filter(value => value !== id) });
  };
  const changeMode = mode => {
    if (mode === item.mode) return;
    const useDirectTotal = direct && Number.isSafeInteger(total) && total > 0;
    onChange({ mode, amount: useDirectTotal ? total : item.amount });
  };
  return (
    <View style={t.card}>
      {showFields && (
        <>
          {canRemove && <View style={t.row}><Text style={t.title}>항목 {index + 1}</Text><Text accessibilityRole="button" style={t.error} onPress={onRemove}>삭제</Text></View>}
          <Input label="메뉴 · 항목 이름" value={item.name} onChangeText={name => onChange({ name })} placeholder="예: 공동 메뉴" />
          <View style={t.wrap}>
            {[['equal', '균등하게'], ['direct', '금액 직접 입력']].map(([mode, label]) => (
              <TouchableOpacity key={mode} accessibilityRole="button" accessibilityState={{ selected: item.mode === mode }} style={[t.chip, item.mode === mode && t.on]} onPress={() => changeMode(mode)}>
                <Text style={[t.chipText, item.mode === mode && t.onText]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {!direct && <Input label="항목 금액 (원)" numeric value={item.amount} onChangeText={amount => onChange({ amount })} placeholder="0" />}
        </>
      )}
      {direct ? (
        <>
          {people.map(person => (
            <Input key={person.id} label={`${person.name} 부담액 (원)`} numeric value={item.shares?.[person.id]} onChangeText={value => onChange({ shares: { ...item.shares, [person.id]: value } })} placeholder="부담하지 않으면 비워두세요" />
          ))}
          <View style={[t.row, t.total]}>
            <Text style={t.label}>항목 금액 합계</Text>
            <Text accessibilityLiveRegion="polite" style={Number.isSafeInteger(total) ? t.rowAmount : t.error}>
              {Number.isSafeInteger(total) ? money(total) : '금액이 너무 커요'}
            </Text>
          </View>
        </>
      ) : (
        <>
          <Text style={t.label}>함께 나눌 사람</Text>
          <People people={people} selected={selected} onPress={togglePerson} />
        </>
      )}
    </View>
  );
}

export function ExpenseEditor({ draft, setDraft, event, preview, onDelete, ask }) {
  const firstItem = draft.items[0];
  const [showDetails, setShowDetails] = useState(() => draft.items.length > 1 || !!firstItem?.name || firstItem?.mode === 'direct');
  const [showGame, setShowGame] = useState(false);
  const canCollapse = draft.items.length === 1 && !firstItem?.name && firstItem?.mode !== 'direct' && String(firstItem?.amount) === String(draft.amount);
  const showFields = showDetails || !canCollapse;
  const changeItem = (id, patch) => setDraft({ ...draft, items: draft.items.map(item => item.id === id ? { ...item, ...patch } : item) });
  const updateAmount = amount => {
    const followTotal = draft.items.length === 1 && firstItem.mode !== 'direct' && (!firstItem.amount || String(firstItem.amount) === String(draft.amount));
    setDraft({ ...draft, amount, items: followTotal ? [{ ...firstItem, amount }] : draft.items });
  };
  const addItem = () => setDraft({ ...draft, items: [...draft.items, newItem(event.people.filter(person => !(event.inactive || []).includes(person.id)).map(person => person.id))] });
  const hasDetails = draft.items.length > 1 || showFields;

  return (
    <View style={t.page}>
      <Text accessibilityRole="header" style={t.hero}>{onDelete ? '지출 수정' : '지출 추가'}</Text>
      <View style={t.card}>
        <MoneyInput large label="총 결제 금액 (원)" value={draft.amount} onChangeText={updateAmount} placeholder="0" />
        <View style={t.rule} />
        <Input label="지출 이름" value={draft.name} onChangeText={name => setDraft({ ...draft, name })} placeholder="예: 첫날 저녁 식사" />
        <CalendarField label="날짜" value={draft.date} onChange={date => setDraft({ ...draft, date })} />
        <View>
          <Text style={t.label}>결제한 사람</Text>
          <People people={event.people} selected={[draft.payer]} onPress={payer => setDraft({ ...draft, payer })} />
        </View>
      </View>

      <TouchableOpacity accessibilityRole="switch" accessibilityState={{ checked: !!draft.sponsored }} style={[t.card, draft.sponsored && t.mutedCard]} onPress={() => setDraft({ ...draft, sponsored: !draft.sponsored })}>
        <View style={t.row}>
          <View style={t.grow}>
            <Text style={t.title}>이건 내가 살게</Text>
            <Text style={t.small}>결제자 전액 부담 · 다른 사람에게 청구 없음</Text>
          </View>
          <View style={[t.toggle, draft.sponsored && t.toggleOn]}><View style={t.toggleDot} /></View>
        </View>
      </TouchableOpacity>

      {!draft.sponsored && (
        <>
          <View style={t.stack}>
            <View style={t.row}>
              <Text style={t.title}>비용 나누기</Text>
              {canCollapse && <Text accessibilityRole="button" onPress={() => setShowDetails(!showDetails)} style={t.link}>{showFields ? '간단히 보기' : '메뉴별 · 직접 입력 ›'}</Text>}
            </View>
            {draft.items.map((item, index) => (
              <ItemEditor key={item.id} item={item} index={index} people={event.people} showFields={hasDetails} canRemove={draft.items.length > 1} onChange={patch => changeItem(item.id, patch)} onRemove={() => setDraft({ ...draft, items: draft.items.filter(value => value.id !== item.id) })} />
            ))}
          </View>
          {hasDetails && <Action quiet onPress={addItem}>＋ 메뉴 · 항목 추가</Action>}
          <Options title="밥값 룰렛" open={showGame} onToggle={() => setShowGame(!showGame)}>
            <Draw people={event.people} onApply={winner => ask('내기 결과를 적용할까요?', '당첨자가 이 지출을 전액 부담해요. 저장하면 반영됩니다.', () => {
              setDraft({ ...draft, game: { winner, at: new Date().toISOString() }, items: [{ ...newItem([winner]), name: '룰렛 결과', amount: draft.amount }] });
              setShowDetails(true);
              setShowGame(false);
            })} />
          </Options>
        </>
      )}

      <View style={t.total}>
        <Text style={t.title}>사람별 부담액</Text>
        {preview.shares
          ? event.people.filter(person => preview.shares[person.id] > 0).map(person => (
            <View key={person.id} style={t.row}><Text style={t.subtitle}>{person.name}</Text><Text style={t.rowAmount}>{money(preview.shares[person.id])}</Text></View>
          ))
          : <Text accessibilityLiveRegion="polite" style={draft.amount ? t.error : t.small}>{draft.amount ? preview.error : '결제 금액을 입력하면 부담액을 볼 수 있어요.'}</Text>}
        {!draft.sponsored && !!preview.shares && <Text style={t.small}>균등 분할의 나머지 1원은 참여자 순서대로 나눠요.</Text>}
      </View>
      {onDelete && <Text accessibilityRole="button" style={[t.error, { textAlign: 'center' }]} onPress={onDelete}>이 지출 삭제</Text>}
    </View>
  );
}
