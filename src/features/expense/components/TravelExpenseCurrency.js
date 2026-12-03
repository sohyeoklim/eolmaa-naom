import React from 'react';
import { Text, TextInput, View } from 'react-native';
import { Banner, InlineError, Loading } from '../../../shared/components/feedback';
import { styles } from '../../../shared/components/form-ui';
import { won } from '../../../shared/utils/workspace';
import { colors, spacing } from '../../../shared/theme/tokens';
const { isForeignCurrency, travelCurrencies } = require('../utils/travel-expenses');

export default function TravelExpenseCurrency({ currency, amount, onAmount, quote, date, wonAmount, status, message, onRetry, error }) {
  const foreign = isForeignCurrency(currency);
  const label = currency === 'JPY' ? '결제한 엔화 금액' : '결제한 달러 금액';
  return <View style={styles.stack}>
    <Text style={styles.label}>결제 통화 · {travelCurrencies.find(option => option.value === currency)?.label}</Text>
    {foreign && <View style={styles.stack}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.moneyField, { gap: spacing.sm }]}>
        <Text accessible={false} style={styles.mutedText}>{currency === 'JPY' ? '¥' : '$'}</Text>
        <TextInput accessibilityLabel={label} style={styles.moneyInput} value={amount} onChangeText={onAmount}
          inputMode={currency==='USD'?'decimal':'numeric'} keyboardType={currency==='USD'?'decimal-pad':'number-pad'}
          placeholder={currency==='JPY'?'0':'0.00'} placeholderTextColor={colors.textSecondary}/>
      </View>
      <InlineError>{error}</InlineError>
      {status==='loading' && <Loading label="결제 날짜의 환율을 불러오고 있어요" variant="line"/>}
      <Banner message={message} onRetry={status==='error'?onRetry:undefined}/>
      {!!quote && <Text style={styles.hint}>{quote.rateDate} 기준 · {currency==='JPY'?'1엔':'1달러'} = {quote.rate}원 · Frankfurter ECB</Text>}
      {quote&&quote.rateDate!==date&&<Text style={styles.hint}>결제일에 고시된 환율이 없어 직전 고시일 기준으로 환산해요.</Text>}
      <Text accessibilityLiveRegion="polite" style={styles.title}>원화 정산액 {wonAmount ? won(wonAmount) : '—'}</Text>
      <Text style={styles.hint}>결제 날짜에 적용한 환율로 원화로 환산해 나눠요.</Text>
    </View>}
  </View>;
}
