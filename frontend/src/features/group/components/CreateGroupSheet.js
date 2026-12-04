import React from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import Sheet from '../../../shared/components/ui/Sheet';
import { Button } from '../../../shared/components/ui';
import { textStyles } from '../../../shared/theme/tokens';

export default function CreateGroupSheet({ visible, onClose }) {
  const router = useRouter();
  function select(type) {
    onClose();
    router.push({ pathname: '/group/new', params: { type } });
  }
  return <Sheet visible={visible} title="무엇을 만들까요?" onClose={onClose}>
    <Button onPress={() => select('모임')}>모임 만들기</Button>
    <Text style={textStyles.secondary}>함께 쓴 돈을 기록하고 정산해요.</Text>
    <Button variant="ghost" onPress={() => select('여행')}>여행 만들기</Button>
    <Text style={textStyles.secondary}>국내·해외여행의 경비를 기록하고 정산해요.</Text>
  </Sheet>;
}
