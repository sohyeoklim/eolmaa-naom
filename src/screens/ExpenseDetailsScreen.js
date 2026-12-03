import React from 'react';
import { useLocalSearchParams,useRouter } from 'expo-router';
import {Button} from '../workspace/shared';
import { ExpenseDetails } from '../../ui';
import { useAccount } from '../workspace/AccountProvider';
import { Missing } from '../workspace/Screen';

export default function ExpenseDetailsScreen() {
  const router=useRouter();
  const {id,groupId}=useLocalSearchParams();
  const {db}=useAccount();
  const event=db.events.find(value=>value.id===groupId);
  const expense=event?.expenses.find(value=>value.id===id);
  if(!event||!expense)return <Missing/>;
  return <><ExpenseDetails expense={expense} event={event}/>{event.sharing?.id&&<Button secondary onPress={()=>router.push({pathname:'/account/report',params:{groupId:event.sharing.id,expenseId:expense.id}})}>이 지출의 내용 신고</Button>}</>;
}
