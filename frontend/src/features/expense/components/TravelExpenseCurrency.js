import React from 'react';
import { Text, TextInput, View } from 'react-native';
import { Banner, InlineError, Loading } from '../../../shared/components/feedback';
import { styles } from '../../../shared/components/form-ui';
import AmountText from '../../../shared/components/ui/AmountText';
import { won } from '../../../shared/utils/workspace';
import { colors, spacing } from '../../../shared/theme/tokens';
const { isForeignCurrency } = require('../utils/travel-expenses');
const { currencyInfo } = require('../utils/currencies');

export default function TravelExpenseCurrency({ currency, amount, onAmount, quote, date, wonAmount, status, message, onRetry, error,inputRef }) {
  const foreign = isForeignCurrency(currency);
  const info = currencyInfo(currency);
  const label = `결제한 ${currency} 금액`;
  if (!foreign) return null;
  return <View style={styles.stack}>
      <Text style={styles.label}>외화로 결제한 금액 · {currency}</Text>
      <View style={[styles.moneyField, { gap: spacing.sm }]}>
        <Text accessible={false} style={styles.mutedText}>{info.symbol}</Text>
        <TextInput ref={inputRef} accessibilityLabel={label} style={styles.moneyInput} value={amount} onChangeText={onAmount}
          inputMode={info.digits?'decimal':'numeric'} keyboardType={info.digits?'decimal-pad':'number-pad'}
          placeholder={info.digits?`0.${'0'.repeat(info.digits)}`:'0'} placeholderTextColor={colors.textSecondary}/>
      </View>
      <InlineError>{error}</InlineError>
      {status==='loading' && <Loading label="전날 기준 환율을 불러오고 있어요" variant="line"/>}
      <Banner message={message} onRetry={status==='error'?onRetry:undefined}/>
      {!!quote&&<Text style={styles.hint}>{quote.source==='manual'?'직접 입력한 환율 기준':quote.rateDate<date?`전날 기준 환율 · ${quote.rateDate}`:`저장된 환율 기준 · ${quote.rateDate}`}</Text>}
      <View accessibilityLiveRegion="polite" style={[styles.row,{marginTop:spacing.xs}]}><Text style={styles.title}>원화 정산액</Text><AmountText value={wonAmount||0} formattedValue={wonAmount?won(wonAmount):'—'} tone="neutral"/></View>
      <Text style={styles.hint}>카드 결제 수수료는 계산에 포함하지 않았어요.</Text>
  </View>;
}
