// GA4 이용 통계 — 웹 lib/analytics.ts 와 같은 속성(G-X04RFE2HWW)·같은 이벤트 이름
// 웹은 gtag.js(브라우저 스크립트)를 쓰지만 RN엔 브라우저가 없어서 GA4 Measurement Protocol(HTTP)로 직접 보냄
// - 필요한 값: EXPO_PUBLIC_GA_API_SECRET (GA 관리 > 데이터 스트림 > 측정 프로토콜 API 비밀번호). 없으면 아무것도 안 보냄
// - 닉네임·플레이어 ID 같은 개인 식별 정보는 보내지 않음, 설정에서 끄거나 어린이 모드면 안 보냄
import { AppState, Platform } from 'react-native';
import { useProfile } from '@/store/app';

const GA_ID = (process.env.EXPO_PUBLIC_GA_MEASUREMENT_ID || 'G-X04RFE2HWW').trim();
const SECRET = (process.env.EXPO_PUBLIC_GA_API_SECRET || '').trim();
export const analyticsAvailable = !!GA_ID && !!SECRET;

const CID_KEY = 'momopang.ga-cid';
type P = Record<string, string | number | boolean | undefined>;

let session = { id: Date.now(), last: Date.now() };
let current: { name: string; since: number } | null = null;
let queue: { name: string; params: P }[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

const enabled = () => {
  const s = useProfile.getState();
  return analyticsAvailable && s.settings.analytics !== false && s.kid !== true;
};

/** 기기마다 하나 (GA 방문자 구분용, 랭킹용 기기 ID와 별개) */
function clientId() {
  let id: string | null = null;
  try { id = localStorage.getItem(CID_KEY); } catch { /* noop */ }
  if (!id) { id = `${Math.floor(Math.random() * 2 ** 31)}.${Math.floor(Date.now() / 1000)}`; try { localStorage.setItem(CID_KEY, id); } catch { /* noop */ } }
  return id;
}

function flush() {
  timer = null;
  if (!queue.length) return;
  const events = queue.splice(0, 25);
  void fetch(`https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(GA_ID)}&api_secret=${encodeURIComponent(SECRET)}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ client_id: clientId(), non_personalized_ads: true, events }),
  }).catch(() => { /* 오프라인이면 버림 */ });
  if (queue.length) timer = setTimeout(flush, 500);
}

export function track(event: string, params: P = {}) {
  if (!enabled()) return;
  const now = Date.now();
  if (now - session.last > 30 * 60_000) session = { id: now, last: now }; // 30분 쉬면 새 세션 (GA 기본과 같음)
  session.last = now;
  queue.push({ name: event, params: {
    ...params, screen_name: params.screen_name ?? current?.name, platform: `app_${Platform.OS}`,
    session_id: session.id, engagement_time_msec: 100,
  } });
  if (!timer) timer = setTimeout(flush, 1000);
}

function flushScreenTime() {
  if (!current) return;
  const sec = Math.round((Date.now() - current.since) / 1000);
  if (sec > 0) track('screen_time', { screen_name: current.name, seconds: sec });
}

/** 화면이 바뀔 때마다 (웹과 같은 이름: home, lobby, game_apple, result_apple …) */
export function trackScreen(name: string) {
  if (current?.name === name) return;
  flushScreenTime();
  current = { name, since: Date.now() };
  track('page_view', { page_title: name, page_location: `app://momopang/${name}`, page_path: `/${name}` });
  track('screen_view', { screen_name: name, app_name: '모모팡' });
}

// 앱이 뒤로 가면 체류시간 보내기 (웹 visibilitychange 와 같은 역할)
AppState.addEventListener('change', (s) => {
  if (s !== 'active') { flushScreenTime(); if (current) current.since = Date.now(); flush(); }
  else if (current) current.since = Date.now();
});
