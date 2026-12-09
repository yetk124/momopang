// 알림 — 웹은 앱을 보고 있을 때 토스트만 띄우지만, 앱은 통화 앱으로 넘어가 있을 때가 많아서
// 모모팡이 뒤에 있으면 폰 알림(로컬 알림)으로 보냄. 앞에 있으면 웹과 똑같이 토스트.
// ⚠️ iOS는 앱이 뒤로 가면 몇 초~수십 초 뒤 실행을 멈춰서, 그 뒤 이벤트는 다시 열었을 때 반영됨 (푸시 서버 없이 가능한 범위)
import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import { useToast } from '@/store/app';

let asked = false;
let granted = false;

if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
  } catch { /* 지원 안 되는 환경 */ }
}

/** 방에 처음 들어갈 때 1번 권한 요청 */
export async function askNotifyPermission() {
  if (asked || Platform.OS === 'web') return granted;
  asked = true;
  try {
    const cur = await Notifications.getPermissionsAsync();
    granted = cur.granted || (cur.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
    if (granted && Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('room', { name: '게임 방 알림', importance: Notifications.AndroidImportance.HIGH });
    }
  } catch { granted = false; }
  return granted;
}

export function notify(text: string) {
  if (AppState.currentState === 'active' || !granted) { useToast.getState().show(text); return; }
  void Notifications.scheduleNotificationAsync({
    content: { title: '모모팡', body: text },
    trigger: Platform.OS === 'android' ? { channelId: 'room' } : null,
  }).catch(() => {});
}
