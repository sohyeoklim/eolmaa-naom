import type { TextStyle } from 'react-native';

export const colors = {
  primary: '#3DBE9B', primaryPressed: '#34A888',
  positive: '#2FA37F', negative: '#FF652F',
  background: '#FFFFFF', surface: '#F7F8F7', border: '#E8EAE8',
  textPrimary: '#1F2421', textSecondary: '#6B726D',
  primarySoft: '#EDF9F5', negativeSoft: '#FFF3ED',
  accentPressed: '#E95020', onPrimary: '#102F26', onAccent: '#FFFFFF',
  error: '#B4372F', errorPressed: '#922A24', overlay: 'rgba(31,36,33,0.42)', transparent: 'transparent',
} as const;

export const spacing = { none: 0, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { card: 12, button: 8, full: 9999 } as const;
export const typography = {
  regular: 'Pretendard', semibold: 'Pretendard-SemiBold', bold: 'Pretendard-Bold',
  size: { caption: 12, small: 14, body: 16, label: 14, subtitle: 20, title: 24, hero: 32, amount: 32, inputAmount: 32 },
  line: { caption: 20, body: 24, subtitle: 28, title: 32, hero: 40, amount: 40, inputAmount: 48 },
  tabular: ['tabular-nums'] as TextStyle['fontVariant'],
  tracking: { tight: -0.5, normal: 0 },
} as const;
export const layout = {
  border: 1, focusBorder: 2, control: 48, touch: 44, header: 64,
  tabBar: 64, fab: 56, avatar: 40, avatarSmall: 28, avatarLarge: 56,
  iconSmall: 16, icon: 20, iconLarge: 24, date: 36, content: 480, tooltipWidth: 260,
  pageBottom: 112, wheel: 160, switchWidth: 44, switchHeight: 24, switchDot: 16,
  calendarWidth: 400, calendarPickerHeight: 264,
} as const;
export const opacity = { disabled: 0.45, pressed: 0.72 } as const;
export const textStyles = {
  body: { fontFamily: typography.regular, fontSize: typography.size.body, lineHeight: typography.line.body, color: colors.textPrimary },
  secondary: { fontFamily: typography.regular, fontSize: typography.size.small, lineHeight: typography.line.caption, color: colors.textSecondary },
  title: { fontFamily: typography.bold, fontSize: typography.size.title, lineHeight: typography.line.title, color: colors.textPrimary },
  label: { fontFamily: typography.semibold, fontSize: typography.size.label, lineHeight: typography.line.body, color: colors.textPrimary },
} satisfies Record<string, TextStyle>;
