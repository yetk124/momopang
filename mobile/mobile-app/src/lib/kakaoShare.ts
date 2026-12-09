// 카카오톡 초대 카드 보내기
// 카카오 공유는 네이티브 SDK(개발 빌드 필요) 또는 등록된 웹 도메인의 JS SDK 로만 가능해서,
// Expo Go 에서도 되도록 인앱 브라우저로 웹의 /share 중계 페이지를 열어 거기서 웹과 같은 카드를 보냄
import * as WebBrowser from 'expo-web-browser';
import type { GameId } from '@shared/games/types';
import { track } from './analytics';

const SITE = 'https://momopang.vercel.app';

export async function shareRoomToKakao(p: { code: string; nickname: string; game?: GameId | null }) {
  track('invite_kakao', { game: p.game ?? 'none' });
  const q = new URLSearchParams({ code: p.code, name: p.nickname, ...(p.game ? { game: p.game } : {}) });
  try { await WebBrowser.openBrowserAsync(`${SITE}/share?${q.toString()}`, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }); return true; }
  catch { return false; }
}
