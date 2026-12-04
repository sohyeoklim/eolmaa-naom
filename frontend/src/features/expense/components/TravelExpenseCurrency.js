import React from 'react';
import { Text, TextInput, View } from 'react-native';
import { Banner, InlineError, Loading } from '../../../shared/components/feedback';
import { styles } from '../../../shared/components/form-ui';
import { won } from '../../../shared/utils/workspace';
import { colors, spacing } from '../../../shared/theme/tokens';
const { isForeignCurrency, rateDescription } = require('../utils/travel-expenses');
const { currencyInfo } = require('../utils/currencies');

export default function TravelExpenseCurrency({ currency, amount, onAmount, quote, date, wonAmount, status, message, onRetry, error }) {
  const foreign = isForeignCurrency(currency);
  const info = currencyInfo(currency);
  const label = `결제한 ${currency} 금액`;
  return <View style={styles.stack}>
    <Text style={styles.label}>결제 통화 · {info.label}</Text>
    {foreign && <View style={styles.stack}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.moneyField, { gap: spacing.sm }]}>
        <Text accessible={false} style={styles.mutedText}>{info.symbol}</Text>
        <TextInput accessibilityLabel={label} style={styles.moneyInput} value={amount} onChangeText={onAmount}
          inputMode={info.digits?'decimal':'numeric'} keyboardType={info.digits?'decimal-pad':'number-pad'}
          placeholder={info.digits?`0.${'0'.repeat(info.digits)}`:'0'} placeholderTextColor={colors.textSecondary}/>
      </View>
      <InlineError>{error}</InlineError>
      {status==='loading' && <Loading label="결제 날짜의 환율을 불러오고 있어요" variant="line"/>}
      <Banner message={message} onRetry={status==='error'?onRetry:undefined}/>
      {!!quote && <Text style={styles.hint}>{rateDescription(quote)}</Text>}
      {quote&&quote.source!=='manual'&&quote.rateDate!==date&&<Text style={styles.hint}>결제일에 고시된 환율이 없어 직전 고시일 기준으로 환산해요.</Text>}
      <Text accessibilityLiveRegion="polite" style={styles.title}>원화 정산액 {wonAmount ? won(wonAmount) : '—'}</Text>
      <Text style={styles.hint}>{quote?.source==='manual'?'여행을 만들 때 직접 입력한 환율로 원화로 환산해 나눠요.':'결제 날짜에 적용한 환율로 원화로 환산해 나눠요.'}</Text>
    </View>}
  </View>;
}
