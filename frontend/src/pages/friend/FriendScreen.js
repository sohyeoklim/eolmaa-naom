import React from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAccount } from '../../features/account/hooks/AccountProvider';
import { Missing } from '../../features/account/components/Screen';
import {useAuth} from '../../features/user/hooks/AuthProvider';
import FriendDetail from '../../features/friend/components/FriendDetail';
const { friendMemberships } = require('../../features/friend/utils/member-friends');

export default function FriendScreen() {
  const {id}=useLocalSearchParams();
  const {session}=useAuth();
  const {db,availableFriends,refreshSharing}=useAccount();
  useFocusEffect(React.useCallback(()=>{refreshSharing();},[refreshSharing]));
  const friend=availableFriends.find(value=>value.id===id);
  if(!friend)return <Missing/>;
  const memberships=friendMemberships(db.events,friend);
  return <FriendDetail friend={friend} memberships={memberships} userId={session?.user.id}/>;
}
