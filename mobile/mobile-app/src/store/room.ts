// 게임 방 상태 — 웹 store.ts 의 방 부분을 모바일용으로 옮김
// 방장 판정(HostController)·봇(Bot)·연결(SupabaseTransport / MemoryHub)·게임 엔진은 웹 코드를 그대로 사용
// - bot: 서버 없이 폰 안에서 말랑봇과 2인 연결
// - supabase: 웹과 같은 Realtime 채널 → 웹 사용자와 같은 방에서 크로스플레이
import { create } from 'zustand';
import { toAvatarId } from '@shared/components/Avatar';
import { ENGINES, META } from '@shared/games/registry';
import type { GameId } from '@shared/games/types';
import { saveHistory, saveUnlocks } from '@shared/lib/account';
import { makeRoomCode, uid } from '@shared/lib/rng';
import { BOT_INFO, Bot } from '@shared/net/bot';
import { HostController, newRoom } from '@shared/net/host';
import { persistRoom, recordGame } from '@shared/net/persist';
import { recordGame as recordProgress, unlockName } from '@shared/lib/unlocks';
import { gameMs, type Intent, type Msg, type PlayerInfo, type RoomState, type Transport } from '@shared/net/protocol';
import { MemoryHub, SupabaseTransport, supabaseConfigured } from '@shared/net/transports';
import { track } from '@/lib/analytics';
import { notify } from '@/lib/notify';
import { duckMusic, sfx } from '@/lib/sound';
import { useProfile, useToast } from './app';

/** 모바일 화면이 준비된 게임 */
export const MOBILE_GAMES: GameId[] = ['apple', 'halli', 'draw', 'suika', 'omok', 'balance', 'rush', 'block', 'spot', 'word', 'quiz', 'bomb', 'memory', 'pairs', 'merge'];
export const online = supabaseConfigured;

export type Mode = 'supabase' | 'bot';
interface Pending { seq: number; a: unknown }
interface RoomStore {
  room: RoomState | null;
  me: PlayerInfo | null;
  mode: Mode | null;
  isHost: boolean;
  busy: boolean;
  error: string | null;
  /** 방장 시계와의 차이(ms) — 게스트만 사용 */
  offset: number;
  /** 아직 방장이 확인 안 한 내 입력 (낙관적 적용용) */
  pending: Pending[];
  hostAwaySince: number | null;
  /** 랜덤 매칭으로 만난 상대 (신고·차단용) */
  matchOpp: string | null;
  createRoom: (mode: Mode, game?: GameId, code?: string) => Promise<boolean>;
  createBotRoom: (game?: GameId) => Promise<boolean>;
  joinRoom: (code: string) => Promise<boolean>;
  enterMatch: (r: { code: string; game: GameId; isHost: boolean; oppMid?: string }) => Promise<boolean>;
  intent: (i: Intent) => void;
  act: (a: unknown) => void;
  /** 저장하지 않는 순간 신호 (그림 획, 드래그 선택 등) — 웹 store.eph 와 같음 */
  eph: (k: string, d: unknown) => void;
  leaveRoom: (msg?: string) => void;
  setError: (e: string | null) => void;
}

type EphListener = (from: string, k: string, d: unknown) => void;
const ephListeners = new Set<EphListener>();
/** 상대가 보낸 순간 신호 구독 (해제 함수 반환) */
export const onEph = (fn: EphListener) => { ephListeners.add(fn); return () => { ephListeners.delete(fn); }; };
const emitEph = (m: Msg) => { if (m.t === 'eph') ephListeners.forEach((fn) => fn(m.from, m.k, m.d)); };

/** 지금 게임 시각 — 방장 시계 기준 (종 누른 순간 기록용) */
export function nowGameMs() { const s = useRoom.getState(); const sess = s.room?.session; return sess ? gameMs(sess.clock, Date.now() + s.offset) : 0; }

// ── 연결 자원 (화면 상태와 분리) ──
let transport: Transport | null = null;
let host: HostController | null = null;
let bot: Bot | null = null;
let seq = 0;
let pingTimer: ReturnType<typeof setInterval> | null = null;
let bestRtt = Infinity;
/** 랜덤 매칭이면 둘 다 들어왔을 때 자동 준비 */
let matchAuto = false;
/** 방을 나갈 때마다 올려서, 나간 뒤 늦게 온 상태가 화면을 되살리지 않게 함 (웹과 같은 방식) */
let roomGen = 0;
/** 플레이어 ID: 앱을 켤 때마다 새 UUID (웹은 탭마다 새 ID) — 서버 함수가 uuid 로 받음 */
const PLAYER_ID = uid();
export const playerId = () => PLAYER_ID;

function teardown() {
  if (pingTimer) clearInterval(pingTimer); pingTimer = null;
  host?.dispose(); host = null;
  bot?.dispose(); bot = null;
  transport?.close(); transport = null;
  seq = 0; bestRtt = Infinity;
}

function myInfo(): PlayerInfo {
  const { profile, kid } = useProfile.getState();
  return { id: PLAYER_ID, nickname: profile?.nickname ?? '나', avatar: toAvatarId(profile?.avatar ?? 'rabbit'), kid: kid === true };
}
const toast = (t: string) => useToast.getState().show(t);
/** 서버 연결이 안 되면 무한 대기 대신 10초 뒤 실패 처리 */
const withTimeout = <T,>(p: Promise<T>, ms = 10_000) => Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요')), ms))]);

export const useRoom = create<RoomStore>((set, get) => ({
  room: null, me: null, mode: null, isHost: false, busy: false, error: null, offset: 0, pending: [], hostAwaySince: null, matchOpp: null,
  setError: (error) => set({ error }),

  async createRoom(mode, game, fixedCode) {
    if (get().busy) return false;
    if (mode === 'supabase' && !online) { set({ error: '온라인 연결을 쓸 수 없어요' }); return false; }
    teardown();
    const me = myInfo();
    const code = fixedCode ?? makeRoomCode();
    set({ busy: true, error: null, me, mode, isHost: true, pending: [], offset: 0, matchOpp: null, room: null });
    try {
      // bot: 메모리 연결 두 끝(0번 = 나·방장, 1번 = 말랑봇) / supabase: 웹과 같은 실시간 채널
      const hub = mode === 'bot' ? new MemoryHub() : null;
      transport = hub ? hub.ends[0] : new SupabaseTransport();
      const tr = transport;
      tr.onMessage((m) => { if (m.t === 'eph') emitEph(m); else host?.handle(m); });
      tr.onPresence((ids) => host?.presence(ids));
      await withTimeout(tr.connect(code, me));
      const gen = roomGen;
      host = new HostController(tr, me, (s) => { if (gen === roomGen) onRoom(s); }, newRoom(code, me));
      if (game) host.local({ type: 'select', game }, ++seq);
      if (hub) { bot = new Bot(hub.ends[1], BOT_INFO()); await bot.connect(code); }
      if (mode === 'supabase' && !fixedCode) void persistRoom(code, me); // 웹과 같은 서버 기록(log_room)
      set({ busy: false });
      track('room_create', { mode, game: game ?? '' });
      return true;
    } catch (e) {
      teardown();
      set({ busy: false, error: (e as Error).message || '방을 만들지 못했어요', room: null, mode: null });
      return false;
    }
  },

  createBotRoom(game) { return get().createRoom('bot', game); },

  // 방 코드로 입장 (게스트) — 웹 joinRoom 과 같은 순서: 연결 → hello·join 알림 → 방 상태 받기 → 시계 맞추기(ping)
  async joinRoom(rawCode) {
    if (get().busy) return false;
    const code = rawCode.toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) { set({ error: '방 코드는 영문·숫자 6자리예요' }); return false; }
    if (!online) { set({ error: '온라인 연결을 쓸 수 없어요' }); return false; }
    teardown();
    const me = myInfo();
    set({ busy: true, error: null, me, mode: 'supabase', isHost: false, pending: [], room: null, offset: 0, matchOpp: null });
    try {
      const tr = new SupabaseTransport(); transport = tr;
      let resolveRoom: (() => void) | null = null;
      const gotRoom = new Promise<void>((r) => (resolveRoom = r));
      let knownHost: string | null = null;
      const gen = roomGen;
      tr.onMessage((m) => {
        if (gen !== roomGen) return;
        if (m.t === 'room') {
          // 처음 받은 방장 ID와 다른 곳에서 온 방 상태는 무시 (가짜 상태 주입 방지)
          if (!m.s || m.s.code !== code || typeof m.s.hostId !== 'string') return;
          if (knownHost && m.s.hostId !== knownHost) return;
          knownHost ??= m.s.hostId;
          resolveRoom?.(); onRoom(m.s);
        } else if (m.t === 'pong' && m.to === me.id) {
          const now = Date.now(); const rtt = now - m.t0;
          if (rtt <= bestRtt) { bestRtt = rtt; set({ offset: m.h + rtt / 2 - now }); }
        } else if (m.t === 'eph') emitEph(m);
      });
      tr.onPresence((ids) => {
        const room = get().room;
        const hostIn = !room || ids.includes(room.hostId);
        set({ hostAwaySince: hostIn ? null : (get().hostAwaySince ?? Date.now()) });
        if (hostIn && room) { tr.send({ t: 'hello', from: me.id }); tr.send({ t: 'intent', from: me.id, seq: ++seq, i: { type: 'join', player: me } }); }
      });
      await withTimeout(tr.connect(code, me));
      const hello = () => { tr.send({ t: 'hello', from: me.id }); tr.send({ t: 'intent', from: me.id, seq: ++seq, i: { type: 'join', player: me } }); };
      hello();
      // 방장이 아직 채널에 붙는 중일 수 있어 몇 번 더 알림
      for (const ms of [1200, 2500, 4000]) setTimeout(() => { if (transport === tr && !get().room) hello(); }, ms);
      const ping = () => tr.send({ t: 'ping', from: me.id, t0: Date.now() });
      ping(); setTimeout(ping, 300); setTimeout(ping, 800);
      pingTimer = setInterval(ping, 5000);
      const ok = await Promise.race([gotRoom.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), 6000))]);
      if (!ok) throw new Error('유효하지 않은 방 코드예요');
      const room = get().room!;
      if (room.closed) throw new Error('종료된 방이에요');
      if (!room.players.some((p) => p.id === me.id)) {
        await new Promise((r) => setTimeout(r, 700));
        const r2 = get().room!;
        if (!r2.players.some((p) => p.id === me.id)) throw new Error(r2.phase === 'playing' ? '지금 게임이 진행 중이라 들어갈 수 없어요' : '방이 가득 찼어요');
      }
      set({ busy: false });
      track('room_join', { mode: 'supabase' });
      return true;
    } catch (e) {
      teardown();
      set({ busy: false, error: (e as Error).message || '연결에 실패했어요. 다시 시도해 주세요', room: null, mode: null });
      return false;
    }
  },

  // 랜덤 매칭 성공 → 방장은 방 생성, 참가자는 입장 (둘 다 자동 준비) — 웹 enterMatch 와 동일
  async enterMatch(r) {
    matchAuto = true;
    track('match_success', { game: r.game, role: r.isHost ? 'host' : 'guest' });
    let ok: boolean;
    if (r.isHost) ok = await get().createRoom('supabase', r.game, r.code);
    else {
      await new Promise((res) => setTimeout(res, 900));
      ok = await get().joinRoom(r.code);
      if (!ok) { set({ error: null }); await new Promise((res) => setTimeout(res, 1200)); ok = await get().joinRoom(r.code); }
      if (!ok) { matchAuto = false; set({ error: '상대와 연결하지 못했어요. 다시 매칭해 주세요' }); }
    }
    if (ok) set({ matchOpp: r.oppMid ?? null });
    return ok;
  },

  intent(i) {
    const { me, isHost } = get(); if (!me) return;
    if (i.type === 'select') track('game_select', { game: i.game });
    if (i.type === 'rematch') track('rematch_request', { game: get().room?.result?.game ?? '' });
    const s = ++seq;
    if (isHost) host?.local(i, s);
    else transport?.send({ t: 'intent', from: me.id, seq: s, i });
  },

  // 게스트는 방장 확인 전에 내 화면에 먼저 반영 (predict 지원 게임만) — 웹과 동일
  act(a) {
    const { me, isHost, room } = get(); if (!me) return;
    const s = ++seq;
    if (isHost) { host?.local({ type: 'act', a }, s); return; }
    const g = room?.session?.game;
    if (g && ENGINES[g].predict) set({ pending: [...get().pending, { seq: s, a }] });
    transport?.send({ t: 'intent', from: me.id, seq: s, i: { type: 'act', a } });
  },

  eph(k, d) { const me = get().me; if (me) transport?.send({ t: 'eph', from: me.id, k, d }); },

  leaveRoom(msg) {
    matchAuto = false;
    roomGen++;
    const { room, me, isHost } = get();
    if (room) track('room_leave', { phase: room.phase, game: room.session?.game ?? room.game ?? '' });
    if (room && transport && me) {
      if (isHost) host?.local({ type: 'leave' }, ++seq);
      else transport.send({ t: 'intent', from: me.id, seq: ++seq, i: { type: 'leave' } });
    }
    setTimeout(teardown, 150);
    set({ room: null, mode: null, pending: [], hostAwaySince: null, matchOpp: null });
    if (msg) toast(msg);
  },
}));

function onRoom(s: RoomState) {
  const st = useRoom.getState();
  const me = st.me; if (!me) return;
  const prev = st.room;
  if (prev && s.version < prev.version && prev.code === s.code && !st.isHost) return; // 오래된 상태 무시
  const ack = s.session?.ack[me.id] ?? 0;
  const pending = prev?.session?.id === s.session?.id ? st.pending.filter((p) => p.seq > ack) : [];
  useRoom.setState({ room: s, pending });

  // 랜덤 매칭: 둘 다 들어오고 게임이 정해지면 자동 준비
  if (matchAuto && s.phase === 'lobby' && s.game && s.players.length === 2) {
    const mine = s.players.find((p) => p.id === me.id);
    if (mine && !mine.ready) { matchAuto = false; setTimeout(() => useRoom.getState().intent({ type: 'ready', v: true }), 300); }
  }
  if (s.closed && !st.isHost) { useRoom.getState().leaveRoom('방장이 방을 닫았어요'); return; }
  if (prev && !st.isHost && prev.players.some((p) => p.id === me.id) && !s.players.some((p) => p.id === me.id)) { useRoom.getState().leaveRoom('방에서 나왔어요'); return; }

  // 상대 입·퇴장 / 준비 / 재경기 알림 (설정 따라)
  if (prev && prev.code === s.code) {
    const n = useProfile.getState().settings;
    const opp = s.players.find((p) => p.id !== me.id);
    const prevOpp = prev.players.find((p) => p.id !== me.id);
    if (opp && !prevOpp && n.notifyJoin) { notify(`${opp.nickname}님이 들어왔어요!`); sfx.pop(); }
    if (!opp && prevOpp && n.notifyJoin) notify(`${prevOpp.nickname}님이 나갔어요`);
    if (opp && prevOpp?.ready === false && opp.ready && s.phase === 'lobby' && n.notifyReady) notify(`${opp.nickname}님 준비 완료!`);
    if (opp && s.rematch && s.rematch.from === opp.id && prev.rematch?.at !== s.rematch.at && n.notifyRematch) { notify(`${opp.nickname}님이 한 판 더 하재요!`); sfx.pop(); }
  }

  // 결과: 기록 저장 + 소리 + 서버 랭킹 반영
  if (s.phase === 'playing' && prev?.phase !== 'playing' && s.session) track('game_start', { game: s.session.game, mode: st.mode ?? '' });
  if (s.phase === 'result' && s.result && prev?.phase !== 'result') {
    const r = s.result;
    track('game_end', { game: r.game, mode: st.mode ?? '', outcome: r.winnerId === null ? 'draw' : r.winnerId === me.id ? 'win' : 'lose', end_reason: r.endReason, duration_sec: Math.round(r.durationMs / 1000), score: r.scores[me.id] ?? 0 });
    const opp = s.players.find((p) => p.id !== me.id) ?? prev?.players.find((p) => p.id !== me.id);
    const oppId = Object.keys(r.scores).find((k) => k !== me.id) ?? '';
    const item = {
      id: r.sessionId, game: r.game, at: Date.now(), myScore: r.scores[me.id] ?? 0, oppScore: r.scores[oppId] ?? 0,
      oppName: opp?.nickname ?? '상대', outcome: (r.winnerId === null ? 'draw' : r.winnerId === me.id ? 'win' : 'lose') as 'win' | 'lose' | 'draw',
    };
    const prof = useProfile.getState();
    prof.pushHistory(item);
    void saveHistory(item); // 카카오 로그인 상태면 서버에도 저장 (웹 lib/account 그대로)
    duckMusic(2600);
    if (r.winnerId === me.id) sfx.win(); else if (r.winnerId) sfx.lose(); else sfx.draw();
    // 온라인 판만 명예의 전당에 반영 (봇 연습·어린이 모드 제외) — 서버가 판마다 1번만 반영
    if (st.mode === 'supabase' && prof.kid !== true) void recordGame(prof.deviceId, me.nickname, me.avatar, r.winnerId === me.id, r.game, r.sessionId);
    // 한정판 아바타 해금 체크 (웹 store 와 동일)
    const fresh = recordProgress(r.game, item.outcome);
    if (fresh.length) {
      setTimeout(() => useToast.getState().show(`🎉 ${fresh.map(unlockName).join(', ')} 해금! 프로필에서 바꿀 수 있어요`), 1200);
      void saveUnlocks();
    }
  }
}

/** 화면용 게임 상태: 방장 상태 + 아직 확인 안 된 내 입력(낙관적 적용) — 웹 selectGameView 와 동일 */
export function gameView(room: RoomState | null, now: number) {
  const st = useRoom.getState();
  const sess = room?.session;
  if (!sess) return null;
  const t = gameMs(sess.clock, now + st.offset);
  let state = sess.state;
  const eng = ENGINES[sess.game];
  if (eng.predict && !st.isHost && st.me) for (const p of st.pending) { const nx = eng.apply(state, st.me.id, p.a, t); if (nx) state = nx; }
  return { state, t, game: sess.game, meta: META[sess.game], engine: eng };
}

// 방장 장기 부재 감시 (게스트) — 30초 넘게 방장이 없으면 나가기
setInterval(() => {
  const st = useRoom.getState();
  if (st.hostAwaySince && st.room && Date.now() - st.hostAwaySince > 30_000) st.leaveRoom('방장과 연결이 끊겨 방을 나왔어요');
}, 1000);

// 프로필·어린이 모드가 바뀌면 방에 있는 내 정보도 갱신
useProfile.subscribe((p, prev) => {
  const st = useRoom.getState();
  if (!st.me || !st.room || (p.profile === prev.profile && p.kid === prev.kid)) return;
  const me = myInfo(); useRoom.setState({ me }); st.intent({ type: 'join', player: me });
});
