import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ExpenseDetails } from '../../ui';
import { useAccount } from '../workspace/AccountProvider';
import { Missing } from '../workspace/Screen';

export default function ExpenseDetailsScreen() {
  const {id,groupId}=useLocalSearchParams();
  const {db}=useAccount();
  const event=db.events.find(value=>value.id===groupId);
  const expense=event?.expenses.find(value=>value.id===id);
  if(!event||!expense)return <Missing/>;
  return <ExpenseDetails expense={expense} event={event}/>;
}
