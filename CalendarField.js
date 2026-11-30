import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors as c } from './theme';

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
const dateKey = (year, month, day) => [year, month + 1, day]
  .map((number, index) => String(number).padStart(index === 0 ? 4 : 2, '0'))
  .join('-');

function dateLabel(date) {
  const [year, month, day] = date.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일`;
}

export function CalendarField({ label, value, minDate, onChange }) {
  const [visible, setVisible] = useState(false);
  const [month, setMonth] = useState(() => new Date());
  const now = new Date();
  const today = dateKey(now.getFullYear(), now.getMonth(), now.getDate());
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const first = new Date(year, monthIndex, 1).getDay();
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const previousDisabled = !!minDate && dateKey(year, monthIndex, 1) <= minDate;
  const close = () => setVisible(false);
  const open = () => {
    const initial = value && (!minDate || value >= minDate) ? value : minDate || today;
    const [selectedYear, selectedMonth] = initial.split('-').map(Number);
    setMonth(new Date(selectedYear, selectedMonth - 1, 1));
    setVisible(true);
  };
  const move = offset => setMonth(current => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  const pick = date => {
    onChange(date);
    close();
  };

  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${label} 선택${value ? `, ${dateLabel(value)}` : ''}`} style={[s.row, s.input]} onPress={open}>
        <Text style={s.value}>{value ? dateLabel(value) : '날짜 선택'}</Text>
        <Text style={s.link}>달력 ›</Text>
      </TouchableOpacity>
      <Modal visible={visible} transparent animationType="none" onRequestClose={close}>
        <View style={s.overlay}>
          <View style={s.dialog} accessibilityViewIsModal>
            <View style={s.row}>
              <Text style={s.title} accessibilityRole="header">{label} 선택</Text>
              <TouchableOpacity accessibilityRole="button" onPress={close} style={s.control}><Text style={s.link}>닫기</Text></TouchableOpacity>
            </View>
            <View style={s.row}>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="이전 달" disabled={previousDisabled} style={s.control} onPress={() => move(-1)}>
                <Text style={[s.arrow, previousDisabled && s.disabled]}>‹</Text>
              </TouchableOpacity>
              <Text style={s.month} accessibilityLiveRegion="polite">{year}년 {monthIndex + 1}월</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="다음 달" style={s.control} onPress={() => move(1)}>
                <Text style={s.arrow}>›</Text>
              </TouchableOpacity>
            </View>
            <View style={s.grid}>
              {weekdays.map(day => <View key={day} style={s.cell}><Text style={s.weekday}>{day}</Text></View>)}
              {Array.from({ length: first }, (_, index) => <View key={`blank-${index}`} style={s.cell} />)}
              {Array.from({ length: days }, (_, index) => {
                const day = index + 1;
                const date = dateKey(year, monthIndex, day);
                const selected = date === value;
                const disabled = !!minDate && date < minDate;
                return (
                  <View key={date} style={s.cell}>
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel={dateLabel(date)} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={() => pick(date)} style={[s.day, selected && s.selected]}>
                      <Text style={[s.dayText, date === today && s.today, selected && s.selectedText, disabled && s.disabled]}>{day}</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
            {(!minDate || today >= minDate) && (
              <TouchableOpacity accessibilityRole="button" style={s.control} onPress={() => pick(today)}><Text style={s.link}>오늘 선택</Text></TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  field: { marginBottom: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  label: { fontSize: 14, fontWeight: '700', marginBottom: 7, color: c.ink },
  input: { minHeight: 48, paddingHorizontal: 13, borderWidth: 1, borderRadius: 11, borderColor: c.line, backgroundColor: '#f6f9f7' },
  value: { fontSize: 16, color: c.ink, flexShrink: 1 },
  link: { fontSize: 14, fontWeight: '700', color: c.primary },
  overlay: { flex: 1, backgroundColor: 'rgba(20,46,51,0.5)', alignItems: 'center', justifyContent: 'center', padding: 12 },
  dialog: { width: '100%', maxWidth: 400, padding: 14, borderRadius: 18, backgroundColor: c.paper, gap: 4 },
  title: { fontSize: 18, fontWeight: '800', color: c.ink },
  month: { fontSize: 17, fontWeight: '700', color: c.ink },
  control: { minHeight: 44, minWidth: 44, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 29, color: c.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.285%', alignItems: 'center', justifyContent: 'center', minHeight: 42 },
  weekday: { fontSize: 13, color: c.muted },
  day: { width: '100%', maxWidth: 44, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 15, color: c.ink },
  today: { color: c.primary, fontWeight: '800' },
  selected: { backgroundColor: c.primary },
  selectedText: { color: c.paper, fontWeight: '800' },
  disabled: { opacity: 0.35 },
});
