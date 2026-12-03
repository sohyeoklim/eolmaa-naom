import React,{useEffect,useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import Button from '../../../shared/components/ui/Button';
import {colors,layout,radius,spacing,textStyles} from '../../../shared/theme/tokens';

export const securityStyles=StyleSheet.create({
  card:{gap:spacing.md,padding:spacing.lg,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,backgroundColor:colors.surface},
  field:{gap:spacing.xs},input:{...textStyles.body,minHeight:layout.control,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button,padding:spacing.md,color:colors.textPrimary},
  label:textStyles.label,body:textStyles.body,hint:textStyles.secondary,
});

export default function EmailCodeFields({code,onCode,onConfirm,onResend,sentAt,busy,disabled=false}: {
  code:string;onCode:(value:string)=>void;onConfirm:()=>void;onResend:()=>void;sentAt:number;busy:boolean;disabled?:boolean;
}) {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[sentAt]);
  const resend=Math.max(0,Math.ceil((sentAt+60_000-now)/1000)),expires=Math.max(0,Math.ceil((sentAt+600_000-now)/1000));
  return <View style={{gap:spacing.md}}>
    <View style={securityStyles.field}><Text style={securityStyles.label}>인증번호 6자리</Text>
      <TextInput accessibilityLabel="이메일 인증번호" style={securityStyles.input} value={code} onChangeText={value=>onCode(value.replace(/[^0-9]/g,'').slice(0,6))}
        keyboardType="number-pad" inputMode="numeric" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={6} editable={!busy&&!disabled}/></View>
    <Text style={securityStyles.hint}>{expires?`유효시간 ${Math.floor(expires/60)}분 ${expires%60}초`:'인증번호가 만료됐어요. 새 인증번호를 받아 주세요.'}</Text>
    <Button busy={busy} disabled={disabled} onPress={onConfirm}>인증번호 확인</Button>
    <Button variant="ghost" disabled={busy||disabled||resend>0} onPress={onResend}>{resend?`${resend}초 후 다시 받기`:'인증번호 다시 받기'}</Button>
    <Text style={securityStyles.hint}>메일이 오지 않으면 스팸함을 확인해 주세요. 새 번호를 받으면 이전 번호는 사용할 수 없어요.</Text>
  </View>;
}
