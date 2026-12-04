import React, { createContext, useCallback, useContext, useEffect, useId, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, radius, spacing, typography } from '../../theme/tokens';

const ToastActions = createContext(/** @type {(message: string, tone?: 'success' | 'error' | 'info') => void} */ (() => {}));
const ToastState = createContext(null);
const TOAST_DURATION = 2000;

export const useToast = () => useContext(ToastActions);

export default function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [hosts, setHosts] = useState([]);
  const show = useCallback((message, tone = 'success') => {
    if (message) setToast({ message, tone });
  }, []);
  const register = useCallback((id, layer) => {
    setHosts(current => [...current, { id, layer }]);
    return () => setHosts(current => current.filter(host => host.id !== id));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(current => current === toast ? null : current), TOAST_DURATION);
    return () => clearTimeout(timer);
  }, [toast]);

  const currentHost = hosts.reduce((top, host) => host.layer >= (top?.layer ?? 0) ? host : top, null);
  return <ToastActions.Provider value={show}>
    <ToastState.Provider value={{ toast, register, hostId: currentHost?.id ?? null }}>
      {children}
      <ToastHost/>
    </ToastState.Provider>
  </ToastActions.Provider>;
}

// Native sheets and screen modals render above the main navigation view.
export function ToastHost({ active = true, layer = 0 } = {}) {
  const id = useId();
  const state = useContext(ToastState);
  const register = state?.register;
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (active && layer && register) return register(id, layer);
  }, [active, id, layer, register]);

  if (!active || !state?.toast || state.hostId !== (layer ? id : null)) return null;
  const { tone, message } = state.toast;
  return <View pointerEvents="none" style={[s.overlay, { top: insets.top + spacing.md }]}>
    <View style={[s.toast, tone === 'error' && s.error, tone === 'info' && s.info]}>
      <Text accessibilityRole={tone === 'error' ? 'alert' : 'text'} accessibilityLiveRegion="polite" style={s.label}>{message}</Text>
    </View>
  </View>;
}

const s = StyleSheet.create({
  overlay: { position: 'absolute', left: spacing.lg, right: spacing.lg, alignItems: 'center', zIndex: 100, elevation: 12 },
  toast: { maxWidth: layout.content, borderRadius: radius.card, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: colors.onPrimary },
  error: { backgroundColor: colors.error },
  info: { backgroundColor: colors.textPrimary },
  label: { color: colors.background, fontFamily: typography.semibold, fontSize: typography.size.body, lineHeight: typography.line.body },
});
