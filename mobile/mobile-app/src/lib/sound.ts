// 효과음 · 배경음 · 진동 — 웹 lib/sfx.ts · lib/bgm.ts 와 같은 소리
// 웹은 WebAudio로 그 자리에서 합성하지만 RN엔 WebAudio가 없어서, 같은 파라미터로 미리 WAV로 렌더링해 둠 (assets/sounds)
// 게임 중 배경음은 웹과 같은 mp3 파일(frontend/src/assets/audio/game-loop.mp3)을 그대로 사용
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { AppState } from 'react-native';
import { useProfile } from '@/store/app';

const SRC = {
  tap: require('../../assets/sounds/tap.wav'),
  pop: require('../../assets/sounds/pop.wav'),
  error: require('../../assets/sounds/error.wav'),
  bell: require('../../assets/sounds/bell.wav'),
  count: require('../../assets/sounds/count.wav'),
  go: require('../../assets/sounds/go.wav'),
  flip: require('../../assets/sounds/flip.wav'),
  win: require('../../assets/sounds/win.wav'),
  lose: require('../../assets/sounds/lose.wav'),
  draw: require('../../assets/sounds/draw.wav'),
} as const;
type Sfx = keyof typeof SRC;

const st = () => useProfile.getState().settings;
const SFX_VOL = 1, MENU_VOL = 0.85, GAME_VOL = 0.75; // 웹과 같은 비율, 여기에 설정의 볼륨(0~100%)을 곱함
const vol = (k: 'bgmVol' | 'sfxVol') => Math.max(0, Math.min(100, st()[k] ?? 70)) / 100;

// 통화하면서 하는 앱이라 다른 소리(통화)를 끊지 않고 섞어서 재생, 무음 모드에선 소리 안 냄
let audioReady = false;
function initAudio() {
  if (audioReady) return; audioReady = true;
  void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
}

// ── 효과음: 소리마다 플레이어 2개를 번갈아 써서 빠르게 연달아 눌러도 끊기지 않게 ──
const pool = new Map<Sfx, { players: AudioPlayer[]; i: number }>();
function play(k: Sfx) {
  if (!st().sfx) return;
  try {
    initAudio();
    let p = pool.get(k);
    if (!p) { p = { players: [createAudioPlayer(SRC[k]), createAudioPlayer(SRC[k])], i: 0 }; pool.set(k, p); }
    const pl = p.players[p.i]; p.i = (p.i + 1) % p.players.length;
    pl.volume = SFX_VOL * vol('sfxVol');
    void pl.seekTo(0).then(() => pl.play()).catch(() => pl.play());
  } catch { /* 소리 재생 불가 환경 */ }
}

/** 진동 (웹 navigator.vibrate 대신 expo-haptics) */
function buzz(kind: 'light' | 'medium' | 'error' | 'success' | 'warning') {
  if (!st().vibe) return;
  try {
    if (kind === 'light') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    else if (kind === 'medium') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else void Haptics.notificationAsync(kind === 'error' ? Haptics.NotificationFeedbackType.Error : kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
  } catch { /* noop */ }
}

/** 웹 sfx 와 같은 이름 */
export const sfx = {
  tap: () => play('tap'),
  pop: () => play('pop'),
  error: () => { play('error'); buzz('error'); },
  bell: () => { play('bell'); buzz('medium'); },
  count: () => play('count'),
  go: () => { play('go'); buzz('light'); },
  win: () => { play('win'); buzz('success'); },
  lose: () => { play('lose'); buzz('warning'); },
  draw: () => play('draw'),
  flip: () => play('flip'),
};

// ── 배경음: 홈·대기방 = 오르골(menu), 게임 중 = 웹과 같은 루프 mp3(game) ──
export type MusicMode = 'menu' | 'game' | 'off';
let mode: MusicMode = 'off';
let menu: AudioPlayer | null = null;
let game: AudioPlayer | null = null;
let ducked = false;
const music = (m: 'menu' | 'game') => {
  if (m === 'menu') { menu ??= createAudioPlayer(require('../../assets/sounds/menu-loop.wav')); menu.loop = true; return menu; }
  game ??= createAudioPlayer(require('@shared/assets/audio/game-loop.mp3')); game.loop = true; return game;
};
function apply() {
  try {
    const on = st().bgm && AppState.currentState === 'active';
    for (const m of ['menu', 'game'] as const) {
      const want = on && mode === m;
      const p = m === 'menu' ? menu : game;
      if (want) { initAudio(); const pl = music(m); pl.volume = (m === 'menu' ? MENU_VOL : GAME_VOL) * vol('bgmVol') * (ducked ? 0.15 : 1); if (!pl.playing) pl.play(); }
      else if (p?.playing) p.pause();
    }
  } catch { /* noop */ }
}
export function setMusicMode(m: MusicMode) { if (m !== mode) { mode = m; if (m === 'game') void game?.seekTo(0); apply(); } }
/** 결과 징글이 잘 들리게 배경음을 잠깐 줄임 (웹 duckMusic) */
export function duckMusic(ms: number) { ducked = true; apply(); setTimeout(() => { ducked = false; apply(); }, ms); }

// 설정에서 배경음을 끄고 켜면 바로 반영, 앱이 백그라운드로 가면 멈춤
useProfile.subscribe((s, prev) => { if (s.settings.bgm !== prev.settings.bgm || s.settings.bgmVol !== prev.settings.bgmVol) apply(); });
AppState.addEventListener('change', apply);
