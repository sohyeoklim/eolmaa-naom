import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, layout, radius, spacing, textStyles } from '../../theme/tokens';
import Button from './Button';

export default function EmptyState({title,message,action,onAction,complete=false}:any) {
  return <View style={s.card}><View style={s.icon}><Ionicons name={complete?'checkmark-outline':'receipt-outline'} size={layout.iconLarge} color={colors.positive}/></View><Text style={s.title}>{title}</Text><Text style={s.message}>{message}</Text>{onAction&&<Button variant="ghost" onPress={onAction}>{action}</Button>}</View>;
}
const s=StyleSheet.create({card:{padding:spacing.xl,gap:spacing.md,alignItems:'center',borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,backgroundColor:colors.background},icon:{width:layout.avatarLarge,height:layout.avatarLarge,borderRadius:radius.full,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},title:{...textStyles.label,textAlign:'center'},message:{...textStyles.secondary,textAlign:'center'}});
