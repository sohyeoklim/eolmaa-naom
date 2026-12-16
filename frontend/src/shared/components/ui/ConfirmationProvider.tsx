import React,{useEffect,useState,type ReactNode} from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {colors,layout,radius,spacing,textStyles} from '../../theme/tokens';
import Button from './Button';
import {ToastHost} from './ToastProvider';
const {confirmationStore}=require('../../utils/confirmation-store');

export default function ConfirmationProvider({children,scope,store=confirmationStore}:{children:ReactNode;scope:string;store?:typeof confirmationStore}) {
  const [request,setRequest]=useState<any>(null);
  useEffect(()=>store.subscribe(setRequest),[store]);
  useEffect(()=>()=>store.reset(),[scope,store]);
  return <>{children}<Modal visible={!!request} transparent animationType="fade" onRequestClose={store.cancel}>
    <View style={s.overlay}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="확인 창 닫기" disabled={request?.pending} onPress={store.cancel}/>
      <View accessibilityViewIsModal style={s.card}>
        <ScrollView style={s.scroll} contentContainerStyle={s.content}>
          <Text accessibilityRole="header" style={s.title}>{request?.title}</Text>
          <Text style={s.message}>{request?.message}</Text>
          {!!request?.error&&<Text accessibilityRole="alert" style={s.error}>{request.error}</Text>}
        </ScrollView>
        <View style={s.actions}>
          <Button variant="ghost" disabled={request?.pending} onPress={store.cancel}>{request?.error?'닫기':'취소'}</Button>
          {!request?.error&&<Button busy={request?.pending} onPress={store.accept}>{request?.pending?'처리 중…':'확인'}</Button>}
        </View>
      </View>
      <ToastHost layer={3} active={!!request}/>
    </View>
  </Modal></>;
}
const s=StyleSheet.create({overlay:{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:colors.overlay,padding:spacing.xl},card:{width:'100%',maxWidth:layout.content,maxHeight:'85%',backgroundColor:colors.background,borderRadius:radius.card,padding:spacing.lg,gap:spacing.lg},scroll:{flexGrow:0,flexShrink:1},content:{gap:spacing.md},title:{...textStyles.title},message:{...textStyles.body},error:{...textStyles.secondary,color:colors.error},actions:{flexDirection:'row',justifyContent:'flex-end',gap:spacing.md}});
