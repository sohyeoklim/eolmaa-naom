import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { AccountReady } from '../../src/features/account/components/Screen';
import ExpenseScreen from '../../src/pages/expense/ExpenseScreen';
import { ToastHost } from '../../src/shared/components/ui/ToastProvider';

export default function ExpenseModal() {
  const [focused,setFocused]=useState(false);
  useFocusEffect(useCallback(()=>{setFocused(true);return ()=>setFocused(false);},[]));
  return <View style={{flex:1}}><AccountReady variant="form"><ExpenseScreen/></AccountReady><ToastHost layer={1} active={focused}/></View>;
}
