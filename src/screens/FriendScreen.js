import React from 'react';
import { Text } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { useAccount } from '../workspace/AccountProvider';
import { Missing } from '../workspace/Screen';
import { s } from '../workspace/shared';
import FriendDetail from '../../components/FriendDetail';

export default function FriendScreen() {
  const {id}=useLocalSearchParams();
  const {db,availableFriends}=useAccount();
  const friend=availableFriends.find(value=>value.id===id);
  if(!friend)return <Missing/>;
  const events=db.events.filter(event=>event.people.some(person=>person.id===id));
  return <FriendDetail friend={friend} events={events}/>;
}
