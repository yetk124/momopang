// 앱 전역 상태 (프로필·토스트)
// 웹은 localStorage에 저장 → 앱은 AsyncStorage에 저장 (zustand persist 저장소만 교체)
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AvatarId } from '@shared/components/Avatar';
import { uid } from '@shared/lib/rng';
import type { HistoryItem } from '@shared/lib/storage';

export interface Profile { nickname: string; avatar: AvatarId }

interface ProfileState {
  profile: Profile | null;
  /** 어린이 모드 (null = 아직 나이 선택 전) — 웹 settings.kid 와 같은 의미 */
  kid: boolean | null;
  setProfile: (nickname: string, avatar: AvatarId) => void;
  setKid: (kid: boolean | null) => void;
  /** 기기 고유 ID (랭킹에서 '나' 표시용) — 웹 lib/storage getDeviceId 와 같은 역할 */
  deviceId: string;
  /** 환경 설정 — 웹 lib/settings 와 같은 항목 */
  settings: Settings;
  setSettings: (p: Partial<Settings>) => void;
  /** 최근 게임 기록 (최근 50판) — 웹 lib/storage HistoryItem 과 같은 형태 */
  history: HistoryItem[];
  pushHistory: (h: HistoryItem) => void;
  /** 로그아웃·초기화: 프로필을 지우면 온보딩으로 돌아감 */
  reset: () => void;
}

export interface Settings {
  bgm: boolean; sfx: boolean; vibe: boolean;
  notifyJoin: boolean; notifyReady: boolean; notifyRematch: boolean;
  analytics: boolean; lang: 'ko' | 'en' | 'ja';
}
const DEFAULT_SETTINGS: Settings = { bgm: true, sfx: true, vibe: true, notifyJoin: true, notifyReady: true, notifyRematch: true, analytics: true, lang: 'ko' };

export const useProfile = create<ProfileState>()(
  persist(
    (set) => ({
      profile: null,
      kid: null,
      setProfile: (nickname, avatar) => set({ profile: { nickname, avatar } }),
      setKid: (kid) => set({ kid }),
      deviceId: uid(),
      settings: DEFAULT_SETTINGS,
      setSettings: (p) => set((st) => ({ settings: { ...st.settings, ...p } })),
      history: [],
      pushHistory: (h) => set((st) => ({ history: [h, ...st.history.filter((x) => x.id !== h.id)].slice(0, 50) })),
      reset: () => set({ profile: null, kid: null, settings: DEFAULT_SETTINGS, history: [] }),
    }),
    { name: 'momopang.profile', storage: createJSONStorage(() => AsyncStorage), merge: (saved, cur) => ({ ...cur, ...(saved as object), settings: { ...DEFAULT_SETTINGS, ...((saved as Partial<ProfileState>)?.settings ?? {}) } }) },
  ),
);

interface ToastState { toast: { id: number; text: string } | null; show: (text: string) => void }
export const useToast = create<ToastState>((set) => ({
  toast: null,
  show: (text) => {
    const id = Date.now();
    set({ toast: { id, text } });
    setTimeout(() => set((s) => (s.toast?.id === id ? { toast: null } : s)), 2200);
  },
}));

/** AsyncStorage는 비동기라, 저장된 프로필을 다 불러왔는지 확인 (불러오기 전에 온보딩으로 튕기는 것 방지) */
export function useHydrated() {
  const [done, setDone] = useState(useProfile.persist.hasHydrated());
  useEffect(() => useProfile.persist.onFinishHydration(() => setDone(true)), []);
  return done;
}
