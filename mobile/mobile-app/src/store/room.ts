// 게임 방 상태 — 웹 store.ts 의 방 부분을 모바일용으로 옮김
// 방장 판정(HostController)·봇(Bot)·메모리 연결(MemoryHub)·게임 엔진은 웹 코드를 그대로 사용
// 지금은 '봇이랑 연습'(서버 없이 폰 안에서 2인 연결)만 지원 → 다음 단계에서 Supabase 방 만들기·입장 추가
import { create } from 'zustand';
import { toAvatarId } from '@shared/components/Avatar';
import { ENGINES, META } from '@shared/games/registry';
import type { GameId } from '@shared/games/types';
import { makeRoomCode } from '@shared/lib/rng';
import { BOT_INFO, Bot } from '@shared/net/bot';
import { HostController, newRoom } from '@shared/net/host';
import { gameMs, type Intent, type PlayerInfo, type RoomState, type Transport } from '@shared/net/protocol';
import { MemoryHub } from '@shared/net/transports';
import { useProfile } from './app';

/** 모바일 화면이 준비된 게임 (하나씩 늘려감) */
export const MOBILE_GAMES: GameId[] = ['apple', 'halli', 'draw', 'suika', 'omok', 'balance', 'rush', 'block', 'spot', 'word', 'quiz', 'bomb', 'memory', 'pairs', 'merge'];

type Mode = 'bot';
interface RoomStore {
  room: RoomState | null;
  me: PlayerInfo | null;
  mode: Mode | null;
  busy: boolean;
  createBotRoom: (game?: GameId) => Promise<void>;
  intent: (i: Intent) => void;
  act: (a: unknown) => void;
  /** 저장하지 않는 순간 신호 (그림 획, 드래그 선택 등) — 웹 store.eph 와 같음 */
  eph: (k: string, d: unknown) => void;
  leaveRoom: () => void;
}

type EphListener = (from: string, k: string, d: unknown) => void;
const ephListeners = new Set<EphListener>();
/** 상대가 보낸 순간 신호 구독 (해제 함수 반환) */
export const onEph = (fn: EphListener) => { ephListeners.add(fn); return () => { ephListeners.delete(fn); }; };
/** 지금 게임 시각 — 방장 시계 기준 (종 누른 순간 기록용) */
export function nowGameMs() { const sess = useRoom.getState().room?.session; return sess ? gameMs(sess.clock, Date.now()) : 0; }

// ── 연결 자원 (화면 상태와 분리) ──
let transport: Transport | null = null;
let host: HostController | null = null;
let bot: Bot | null = null;
let seq = 0;
/** 방을 나갈 때마다 올려서, 나간 뒤 늦게 온 상태가 화면을 되살리지 않게 함 (웹과 같은 방식) */
let roomGen = 0;

function teardown() {
  host?.dispose(); host = null;
  bot?.dispose(); bot = null;
  transport?.close(); transport = null;
  seq = 0;
}

function myInfo(): PlayerInfo {
  const { profile, kid, deviceId } = useProfile.getState();
  return { id: 'm-' + deviceId.slice(0, 12), nickname: profile?.nickname ?? '나', avatar: toAvatarId(profile?.avatar ?? 'rabbit'), kid: kid === true };
}

export const useRoom = create<RoomStore>((set, get) => ({
  room: null,
  me: null,
  mode: null,
  busy: false,

  async createBotRoom(game) {
    if (get().busy) return;
    teardown();
    const me = myInfo();
    const code = makeRoomCode();
    set({ busy: true, me, mode: 'bot' });
    // 서버 대신 메모리 연결 두 끝: 0번 = 나(방장), 1번 = 말랑봇
    const hub = new MemoryHub();
    transport = hub.ends[0];
    const tr = transport;
    tr.onMessage((m) => { if (m.t === 'eph') ephListeners.forEach((fn) => fn(m.from, m.k, m.d)); else host?.handle(m); });
    tr.onPresence((ids) => host?.presence(ids));
    await tr.connect(code, me);
    const gen = roomGen;
    host = new HostController(tr, me, (s) => { if (gen === roomGen) onRoom(s); }, newRoom(code, me));
    if (game) host.local({ type: 'select', game }, ++seq);
    bot = new Bot(hub.ends[1], BOT_INFO());
    await bot.connect(code);
    set({ busy: false });
  },

  // 방장이라 입력을 바로 내 HostController에 넣음 (게스트면 transport로 보냄)
  intent(i) { host?.local(i, ++seq); },
  act(a) { host?.local({ type: 'act', a }, ++seq); },
  eph(k, d) { const me = get().me; if (me) transport?.send({ t: 'eph', from: me.id, k, d }); },

  leaveRoom() {
    roomGen++;
    host?.local({ type: 'leave' }, ++seq);
    setTimeout(teardown, 150);
    set({ room: null, mode: null });
  },
}));

function onRoom(s: RoomState) {
  const prev = useRoom.getState().room;
  useRoom.setState({ room: s });
  // 결과 기록 (웹 pushHistory 와 같은 항목)
  if (s.phase === 'result' && s.result && prev?.phase !== 'result') {
    const me = useRoom.getState().me!;
    const r = s.result;
    const opp = s.players.find((p) => p.id !== me.id) ?? prev?.players.find((p) => p.id !== me.id);
    const oppId = Object.keys(r.scores).find((k) => k !== me.id) ?? '';
    useProfile.getState().pushHistory({
      id: r.sessionId, game: r.game, at: Date.now(), myScore: r.scores[me.id] ?? 0, oppScore: r.scores[oppId] ?? 0,
      oppName: opp?.nickname ?? '상대', outcome: r.winnerId === null ? 'draw' : r.winnerId === me.id ? 'win' : 'lose',
    });
  }
}

/** 화면용 게임 상태 (방장이라 예측 보정 없이 호스트 상태 그대로) */
export function gameView(room: RoomState | null, now: number) {
  const sess = room?.session;
  if (!sess) return null;
  return { state: sess.state, t: gameMs(sess.clock, now), game: sess.game, meta: META[sess.game], engine: ENGINES[sess.game] };
}
