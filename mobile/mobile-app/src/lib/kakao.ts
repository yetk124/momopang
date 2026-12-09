// 카카오 로그인 (앱용) — 웹 lib/auth.ts 는 브라우저 주소 이동 방식이라, 앱에서는
// ① Supabase 에서 카카오 로그인 주소만 받고(skipBrowserRedirect) ② 앱 안 브라우저로 열고
// ③ 로그인 후 momopang://auth?code=… 로 돌아오면 ④ code 를 세션으로 교환 (PKCE)
// 로그인 이후 처리(게스트 기록 합치기·프로필 저장·해금 동기화)는 웹 lib/account.ts 그대로 사용
import * as Linking from 'expo-linking';
import { Alert } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { toAvatarId } from '@shared/components/Avatar';
import { currentKakao, signOut } from '@shared/lib/auth';
import { checkLoginOnBoot, deleteAccount, fetchHistory, isKakao, onKakaoLogin, saveMyProfile } from '@shared/lib/account';
import { setLoginType } from '@shared/lib/storage';
import { getSupabase, supabaseConfigured } from '@shared/net/transports';
import { useProfile } from '@/store/app';

WebBrowser.maybeCompleteAuthSession();

export const kakaoAvailable = supabaseConfigured;
/** 로그인 후 돌아올 주소 — Supabase 대시보드 Redirect URLs 에 등록 필요 */
export const redirectUrl = () => Linking.createURL('auth');

/** 웹 코드가 쓰는 기기 ID(localStorage 'duoplay-device')를 앱 기기 ID와 맞춤 → 게스트 랭킹 합치기(merge_guest)가 같은 ID로 동작 */
function syncDeviceId() {
  try { localStorage.setItem('duoplay-device', JSON.stringify(useProfile.getState().deviceId)); } catch { /* noop */ }
}

const param = (url: string, k: string) => { const m = new RegExp(`[?&#]${k}=([^&#]*)`).exec(url); return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null; };

/** 카카오 로그인 → 성공하면 서버 프로필을 앱 프로필에 반영 */
export async function signInWithKakao(): Promise<'ok' | 'cancel'> {
  const sb = getSupabase(); if (!sb) throw new Error('온라인 연결 후 사용할 수 있어요');
  if (useProfile.getState().kid === true) throw new Error('어린이 모드에서는 카카오 로그인을 쓸 수 없어요');
  const redirectTo = redirectUrl();
  const { data, error } = await sb.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo, skipBrowserRedirect: true, scopes: 'profile_nickname profile_image' } });
  if (error || !data?.url) throw new Error('카카오 로그인을 시작하지 못했어요');
  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  // 개발 중 확인용: 로그인 후 웹(Site URL)으로 가버리면 이 주소가 Supabase Redirect URLs 에 안 맞는 것
  if (res.type !== 'success') { if (__DEV__) Alert.alert('카카오 로그인 확인', `앱으로 돌아올 주소:\n${redirectTo}\n\n로그인 후 웹 사이트가 열렸다면 이 주소를 Supabase › Authentication › URL Configuration › Redirect URLs 에 추가해 주세요.`); return 'cancel'; }
  const err = param(res.url, 'error_description');
  if (err) throw new Error(`카카오 로그인 실패: ${err}`);
  const code = param(res.url, 'code');
  if (!code) throw new Error('로그인 정보를 받지 못했어요 (Redirect URL 설정 확인)');
  const { error: e2 } = await sb.auth.exchangeCodeForSession(code);
  if (e2) throw new Error('로그인 세션을 만들지 못했어요');
  await afterLogin(true);
  return 'ok';
}

/** 로그인 직후·앱 시작 시: 게스트 기록 합치기 + 서버 프로필 반영 + 서버 기록 불러오기 */
async function afterLogin(fresh: boolean) {
  syncDeviceId();
  const { profile, setProfile } = useProfile.getState();
  const server = fresh ? await onKakaoLogin(profile) : await checkLoginOnBoot(profile);
  if (server) setProfile(server.nickname, toAvatarId(server.avatar));
  const hist = await fetchHistory();
  if (hist?.length) {
    const st = useProfile.getState();
    const ids = new Set(st.history.map((h) => h.id));
    useProfile.setState({ history: [...st.history, ...hist.filter((h) => !ids.has(h.id))].sort((a, b) => b.at - a.at).slice(0, 50) });
  }
}

/** 앱 시작 시 한 번: 남아 있는 카카오 세션 확인 (만료면 게스트로) */
export async function bootKakao() {
  if (!kakaoAvailable) return;
  try { await afterLogin(false); } catch { /* 오프라인 */ }
}

export async function kakaoSignOut() { await signOut(); setLoginType('guest'); }

/** 회원 탈퇴: 서버 계정·프로필·기록·랭킹 삭제(웹 deleteAccount 그대로) + 앱 저장 데이터 초기화 → 온보딩 */
export async function kakaoDeleteAccount() {
  await deleteAccount();
  useProfile.getState().reset();
}
export { currentKakao, isKakao };

/** 프로필 바꾸면 카카오 계정에도 저장 */
useProfile.subscribe((s, prev) => { if (s.profile && s.profile !== prev.profile && isKakao()) void saveMyProfile(s.profile.nickname, s.profile.avatar); });
