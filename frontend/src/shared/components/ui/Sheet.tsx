import React, { type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, radius, spacing, textStyles } from '../../theme/tokens';
import Button from './Button';
import { ToastHost } from './ToastProvider';

export default function Sheet({visible,title,onClose,children,size='content'}:{visible:boolean;title:string;onClose:()=>void;children:ReactNode;size?:'content'|'large'}) {
  const insets=useSafeAreaInsets();
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={s.overlay}>
    <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={`${title} 닫기`} onPress={onClose}/>
    <View accessibilityViewIsModal style={[s.sheet,size==='large'&&{height:'90%'},{paddingBottom:insets.bottom+spacing.lg}]}><View style={s.heading}><Text accessibilityRole="header" style={s.title}>{title}</Text><Button variant="ghost" onPress={onClose}>닫기</Button></View>{children}</View>
    <ToastHost layer={2} active={visible}/>
  </KeyboardAvoidingView></Modal>;
}
const s=StyleSheet.create({overlay:{flex:1,justifyContent:'flex-end',backgroundColor:colors.overlay},sheet:{maxHeight:'90%',width:'100%',maxWidth:layout.content,alignSelf:'center',backgroundColor:colors.background,borderTopLeftRadius:radius.card,borderTopRightRadius:radius.card,padding:spacing.lg,gap:spacing.md},heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm},title:{...textStyles.title,flex:1}});
