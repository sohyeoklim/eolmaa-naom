import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Action, Input, styles as s } from '../../../shared/components/form-ui';
import { Banner, InlineError, Loading, Segments } from '../../../shared/components/feedback';
import { today } from '../../../shared/utils/workspace';
const { travelCountries, selectTravelType, selectTravelCountry } = require('../utils/travel-settings');
const { currencyInfo } = require('../../expense/utils/currencies');
const { loadTravelRate } = require('../../expense/api/travel-rates');

export default function TravelSettingsFields({ form, setForm, error }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const overseas = form.travelType === 'overseas';
  const manual = overseas && form.travelRateMode === 'manual';
  const date = today();
  const key = overseas && form.travelCountry && !manual ? `${form.travelCurrency}:${date}:${attempt}` : '';
  const response = result?.key === key ? result : null;
  useEffect(() => {
    if (!key) return;
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    loadTravelRate(form.travelCurrency, date, { signal: controller.signal, provider: 'all' })
      .then(quote => { if (active) setResult({ key, quote }); })
      .catch(() => { if (active) setResult({ key, error: '환율을 불러오지 못했어요. 다시 시도하거나 직접 입력해 주세요.' }); })
      .finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [key, form.travelCurrency, date]);
  return <View style={s.stack}>
    <Text style={s.label}>어디로 여행하나요?</Text>
    <Segments options={[{ value: 'domestic', label: '국내여행' }, { value: 'overseas', label: '해외여행' }]}
      value={form.travelType} onChange={type => setForm(current => selectTravelType(current, type))}/>
    {form.travelType === 'domestic' && <Text style={s.hint}>국내여행은 원화로 기록하고 정산해요.</Text>}
    {overseas && <>
      <Text style={s.label}>여행할 나라</Text>
      <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="여행할 나라">
        {travelCountries.map(country => <Pressable key={country.value} accessibilityRole="radio" accessibilityLabel={country.label}
          accessibilityState={{ checked: form.travelCountry === country.value }} style={[s.chip, s.inlineButton, form.travelCountry === country.value && s.on]}
          onPress={() => setForm(current => selectTravelCountry(current, country.value))}>
          <Text style={[s.chipText, form.travelCountry === country.value && s.onText]}>{country.label}</Text>
        </Pressable>)}
      </View>
      {form.travelCountry === 'OTHER' && <>
        <Input label="나라 이름" value={form.travelCountryName} maxLength={80} onChangeText={travelCountryName => setForm(current => ({ ...current, travelCountryName }))} placeholder="예: 프랑스"/>
        <Input label="현지 통화 코드 (영문 3자)" value={form.travelCurrency} maxLength={3} autoCapitalize="characters"
          onChangeText={value => setForm(current => ({ ...current, travelCurrency: value.toUpperCase().replace(/[^A-Z]/g, '') }))} placeholder="예: EUR"/>
      </>}
      {!!form.travelCountry && <Text style={s.hint}>결제 통화: {currencyInfo(form.travelCurrency).label} · 송금 정산은 원화로 계산해요.</Text>}
      {!!key && <>
        {!response && <Loading variant="line" label="현재 기준 환율을 불러오고 있어요"/>}
        {response?.quote && <Text style={s.hint}>{response.quote.rateDate} 기준 · 1 {form.travelCurrency} = {response.quote.rate}원</Text>}
        <Banner message={response?.error} onRetry={() => setAttempt(value => value + 1)}/>
        <Text style={s.hint}>지출을 기록할 때 결제일의 기준 환율을 자동 적용해요.</Text>
        <Action quiet onPress={() => setForm(current => ({ ...current, travelRateMode: 'manual', travelManualRate: response?.quote?.rate || '' }))}>환율 직접 입력</Action>
      </>}
      {manual && <>
        <Input label={`환율 · 1 ${form.travelCurrency || '외화'}당 원화 (원)`} value={form.travelManualRate} inputMode="decimal"
          onChangeText={travelManualRate => setForm(current => ({ ...current, travelManualRate }))} placeholder="예: 1500.25"/>
        <Text style={s.hint}>100단위 환율은 100으로 나눠 입력해 주세요. 입력한 환율은 이 여행의 새 지출에 적용돼요.</Text>
        {form.travelCountry !== 'OTHER' && <Action quiet onPress={() => setForm(current => ({ ...current, travelRateMode: 'auto', travelManualRate: '' }))}>자동 환율 사용</Action>}
      </>}
    </>}
    <InlineError>{error}</InlineError>
  </View>;
}
