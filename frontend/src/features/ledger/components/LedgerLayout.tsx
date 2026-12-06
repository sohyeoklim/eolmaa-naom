import React, {type ReactNode} from 'react';
import {KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {colors, layout, spacing} from '../../../shared/theme/tokens';

export default function LedgerLayout({children,refreshing=false,onRefresh,compact=false}:{children:ReactNode;refreshing?:boolean;onRefresh?:()=>void;compact?:boolean}) {
  return <SafeAreaView style={s.safe} edges={['bottom','left','right']}>
    <KeyboardAvoidingView style={s.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={[s.content,compact&&s.compact]}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.positive}/> : undefined}>{children}</ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
const s = StyleSheet.create({safe:{flex:1,backgroundColor:colors.background},content:{width:'100%',maxWidth:layout.content,alignSelf:'center',padding:spacing.xl,paddingBottom:spacing.xxl,gap:spacing.xl},compact:{paddingHorizontal:spacing.lg,paddingTop:spacing.md,paddingBottom:spacing.lg,gap:spacing.md}});
