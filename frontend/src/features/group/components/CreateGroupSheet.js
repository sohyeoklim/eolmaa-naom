import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, layout, spacing, typography } from '../../../shared/theme/tokens';

const options = [
  { type: '모임', label: '모임 만들기', icon: 'people', color: colors.positive },
  { type: '여행', label: '여행 만들기', icon: 'airplane', color: colors.negative },
];

export default function CreateGroupSheet({ visible, onClose }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const bottom = layout.tabBar + insets.bottom + spacing.lg;
  function select(type) {
    onClose();
    router.push({ pathname: '/group/new', params: { type } });
  }
  return <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
    <View style={s.overlay}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="만들기 메뉴 닫기" onPress={onClose}/>
      <View accessibilityViewIsModal style={[s.actions, { bottom, width: Math.min(264, width - spacing.xl * 2), maxHeight: Math.max(layout.fab, height - bottom - insets.top - spacing.lg) }]}>
        <ScrollView style={s.menu} contentContainerStyle={s.menuContent} bounces={false} showsVerticalScrollIndicator={false}>
          {options.map(option => <Pressable key={option.type} accessibilityRole="button" accessibilityLabel={option.label} onPress={() => select(option.type)} style={({pressed}) => [s.option, pressed && s.optionPressed]}>
            <Ionicons name={option.icon} size={layout.iconLarge + spacing.sm} color={option.color}/>
            <Text style={s.label}>{option.label}</Text>
          </Pressable>)}
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel="만들기 메뉴 닫기" onPress={onClose} style={({pressed}) => [s.close, pressed && s.optionPressed]}>
          <Ionicons name="close-outline" size={layout.iconLarge + spacing.sm} color={colors.textPrimary}/>
        </Pressable>
      </View>
    </View>
  </Modal>;
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay },
  actions: { position: 'absolute', right: spacing.xl, alignItems: 'flex-end', gap: spacing.md },
  menu: { width: '100%', flexGrow: 0, flexShrink: 1, backgroundColor: colors.background, borderRadius: spacing.xl },
  menuContent: { paddingVertical: spacing.sm },
  option: { minHeight: layout.header + spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingHorizontal: spacing.xl, paddingVertical: spacing.lg },
  optionPressed: { backgroundColor: colors.surface },
  label: { flex: 1, fontFamily: typography.semibold, fontSize: typography.size.subtitle, lineHeight: typography.line.subtitle, color: colors.textPrimary },
  close: { width: layout.fab, height: layout.fab, borderRadius: layout.fab / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});
