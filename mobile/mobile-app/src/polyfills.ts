// 웹 코드가 쓰는 브라우저 전역(crypto, localStorage, sessionStorage)을 RN 에서 채움
// ⚠️ 이 파일은 앱에서 가장 먼저 import 돼야 함 (app/_layout.tsx 첫 줄)
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoCrypto from 'expo-crypto';

// ── crypto ──
// lib/rng.ts uid() 는 crypto.randomUUID 가 없으면 'p-xxxx' 를 만드는데, 서버 함수(top_players 등)는 uuid 만 받음
type C = { randomUUID?: () => string; getRandomValues?: <T extends ArrayBufferView | null>(a: T) => T };
const g = globalThis as unknown as { crypto?: C; localStorage?: Storage; sessionStorage?: Storage; window?: unknown };
if (typeof g.crypto === 'undefined') g.crypto = {};
const c = g.crypto!;
if (!c.randomUUID) c.randomUUID = () => ExpoCrypto.randomUUID();
if (!c.getRandomValues) c.getRandomValues = ((a: Parameters<typeof ExpoCrypto.getRandomValues>[0]) => ExpoCrypto.getRandomValues(a)) as C['getRandomValues'];

// ── localStorage / sessionStorage ──
// 웹 코드(카카오 로그인 세션·계정 기록·차단 목록 등)는 동기 localStorage 를 씀.
// RN 은 비동기 AsyncStorage 뿐이라: 메모리에 들고 있다가(동기) 바뀔 때마다 AsyncStorage 에 따로 저장, 앱 시작 때 한 번 불러옴
const PREFIX = 'ls:';
class MemoryStorage implements Storage {
  private m = new Map<string, string>();
  constructor(private persist: boolean) {}
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { const s = String(v); this.m.set(k, s); if (this.persist) void AsyncStorage.setItem(PREFIX + k, s).catch(() => {}); }
  removeItem(k: string) { this.m.delete(k); if (this.persist) void AsyncStorage.removeItem(PREFIX + k).catch(() => {}); }
  clear() { const keys = [...this.m.keys()]; this.m.clear(); if (this.persist) void AsyncStorage.multiRemove(keys.map((k) => PREFIX + k)).catch(() => {}); }
  /** 저장된 값 불러오기 (앱 시작 시 1번) */
  _load(entries: readonly (readonly [string, string | null])[]) { for (const [k, v] of entries) if (v !== null && !this.m.has(k.slice(PREFIX.length))) this.m.set(k.slice(PREFIX.length), v); }
  [name: string]: unknown;
}
const local = new MemoryStorage(true);
if (!g.localStorage) g.localStorage = local as unknown as Storage;
if (!g.sessionStorage) g.sessionStorage = new MemoryStorage(false) as unknown as Storage;
// RN 에선 window === globalThis 라 위에서 이미 채워짐. 혹시 다른 객체면 없는 것만 채움 (브라우저에선 건드리지 않음)
const w = g.window as { localStorage?: Storage; sessionStorage?: Storage } | undefined;
if (w && w !== (g as unknown) ) { try { if (!w.localStorage) w.localStorage = g.localStorage; if (!w.sessionStorage) w.sessionStorage = g.sessionStorage; } catch { /* 읽기 전용 */ } }

/** localStorage 불러오기가 끝나면 resolve — 첫 화면은 이걸 기다린 뒤 그림 */
export const storageReady: Promise<void> = (async () => {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
    if (keys.length && g.localStorage === (local as unknown as Storage)) local._load(await AsyncStorage.multiGet(keys));
  } catch { /* 처음 실행 */ }
})();
