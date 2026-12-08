import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

export const supportsDeviceNotifications = !isRunningInExpoGo();
// Importing expo-notifications itself initializes native push listeners.
const Notifications = supportsDeviceNotifications ? require('expo-notifications') : null;

Notifications?.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function getDeviceNotificationToken() {
  if (!supportsDeviceNotifications) throw Error('기기 푸시 알림은 설치한 얼마 나옴 앱에서 사용할 수 있어요.');
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw Error('이 앱 빌드에 기기 알림 설정이 없어요.');
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('settlement', { name: '모임과 정산', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted && permission.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL)
    throw Error('기기 설정에서 얼마 나옴 알림을 허용해 주세요.');
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

export function subscribeNotificationOpens(onOpen) {
  if (!supportsDeviceNotifications) return () => {};
  let active = true;
  let lastId;
  function open(response) {
    const id = response?.notification.request.content.data?.notificationId;
    if (!active || typeof id !== 'string' || id === lastId) return;
    lastId = id;
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
    const data=response.notification.request.content.data;
    onOpen({notificationId:id,kind:data.kind,eventId:data.eventId});
  }
  const listener = Notifications.addNotificationResponseReceivedListener(open);
  Notifications.getLastNotificationResponseAsync().then(open, () => {});
  return () => { active = false; listener.remove(); };
}
