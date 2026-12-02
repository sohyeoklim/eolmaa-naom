import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const supportsDeviceNotifications = true;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function getDeviceNotificationToken() {
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw Error('이 앱 빌드에 기기 알림 설정이 없어요.');
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('settlement', { name: '모임과 정산', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted && permission.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL)
    throw Error('기기 설정에서 정총무 알림을 허용해 주세요.');
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

export function subscribeNotificationOpens(onOpen) {
  let active = true;
  let lastId;
  function open(response) {
    const id = response?.notification.request.content.data?.notificationId;
    if (!active || typeof id !== 'string' || id === lastId) return;
    lastId = id;
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
    onOpen();
  }
  const listener = Notifications.addNotificationResponseReceivedListener(open);
  Notifications.getLastNotificationResponseAsync().then(open, () => {});
  return () => { active = false; listener.remove(); };
}
