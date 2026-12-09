// 카카오톡 초대 카드 보내기 (웹 lib/kakaoShare.ts 와 같은 카드)
// - 빌드한 앱(APK 등): 카카오 네이티브 SDK로 바로 카카오톡 친구 선택 화면을 띄움
// - Expo Go: 네이티브 모듈이 없어서(카카오에 앱 등록 불가) 웹 /share 중계 페이지를 인앱 브라우저로 열어 웹 SDK로 보냄
import * as WebBrowser from 'expo-web-browser';
import { Platform, TurboModuleRegistry } from 'react-native';
import { META } from '@shared/games/registry';
import type { GameId } from '@shared/games/types';
import { track } from './analytics';

const SITE = 'https://momopang.vercel.app';
/** 네이티브 앱 키는 앱 안에 들어가는 공개 키 (카카오가 패키지명·키 해시로 우리 앱인지 확인) — app.json 플러그인 값과 같아야 함 */
const NATIVE_APP_KEY = 'b2a339472b712c80c466e895e2026caf';

type ShareModule = typeof import('@react-native-kakao/share');
// Expo Go 에서 그냥 import 하면 네이티브 모듈이 없어 앱이 죽으므로, 있을 때만 불러옴
const hasNative = Platform.OS !== 'web' && TurboModuleRegistry.get('RNCKakaoCore') != null && TurboModuleRegistry.get('RNCKakaoShare') != null;
let ready: Promise<ShareModule | null> | null = null;
function nativeShare() {
  if (!hasNative) return Promise.resolve(null);
  ready ??= (async () => {
    try {
      const core = require('@react-native-kakao/core') as typeof import('@react-native-kakao/core');
      await core.initializeKakaoSDK(NATIVE_APP_KEY);
      return require('@react-native-kakao/share') as ShareModule;
    } catch { ready = null; return null; }
  })();
  return ready;
}

export async function shareRoomToKakao(p: { code: string; nickname: string; game?: GameId | null }) {
  track('invite_kakao', { game: p.game ?? 'none', via: hasNative ? 'native' : 'web' });
  const share = await nativeShare();
  if (share) {
    const url = `${SITE}/join?code=${p.code}`;
    const link = { webUrl: url, mobileWebUrl: url };
    try {
      await share.shareFeedTemplate({
        useWebBrowserIfKakaoTalkNotAvailable: true,
        template: {
          content: {
            title: `${p.nickname}님이 같이 놀재요!`,
            description: `${p.game ? `${META[p.game].name} 한 판 어때? · ` : ''}방 코드 ${p.code}`,
            imageUrl: `${SITE}/og.png`, imageWidth: 1200, imageHeight: 600, link,
          },
          buttons: [{ title: '같이 하기', link }],
        },
      });
      return true;
    } catch { /* 실패하면 아래 웹 방식으로 */ }
  }
  const q = new URLSearchParams({ code: p.code, name: p.nickname, ...(p.game ? { game: p.game } : {}) });
  try { await WebBrowser.openBrowserAsync(`${SITE}/share?${q.toString()}`, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }); return true; }
  catch { return false; }
}

/** 카카오 디벨로퍼스에 등록할 Android 키 해시 (빌드한 앱에서만, 개발 확인용) */
export async function kakaoKeyHash() {
  if (!hasNative || Platform.OS !== 'android') return null;
  try { return (await (require('@react-native-kakao/core') as typeof import('@react-native-kakao/core')).getKeyHashAndroid()) ?? null; } catch { return null; }
}
