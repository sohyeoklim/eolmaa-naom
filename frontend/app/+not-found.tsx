import { colors as designColors, spacing as space, radius as radii, typography as type, layout as measures } from '../src/shared/theme/tokens';
import React from 'react';
import { Link } from 'expo-router';
import { Text, View } from 'react-native';

export default function NotFound() {
  return <View style={{padding:space.xl}}><Text>페이지를 찾을 수 없어요.</Text><Link href="/">시작 화면으로</Link></View>;
}
