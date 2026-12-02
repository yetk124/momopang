import { mulberry32, shuffle } from '../../lib/rng'
import { clone, type Engine } from '../types'

export const HALLI_TIME = 90_000
export const FRUITS = ['딸기', '바나나', '포도', '레몬'] as const
export const AUTO_FLIP_MS = 3500
/** 뒤집은 카드는 이 시간 뒤에 두 사람 화면에 "동시에" 보여요 (방장이 먼저 보는 것 방지) */
export const REVEAL_MS = 300
/** 종이 거의 동시에 눌리면 이 시간 동안 모아서 "먼저 누른 사람"을 판정 */
export const JUDGE_MS = 300
/** 누른 시각 보정은 이 만큼까지만 믿어요 */
export const MAX_LAG_MS = 400
export interface Card { f: number; n: number }
export interface HalliPlayer { score: number; streak: number; correct: number; wrong: number; lockUntil: number }
export interface HalliState {
  players: string[]
  decks: Record<string, Card[]>
  top: Record<string, Card | null>
  turn: string
  lastFlip: number
  pauseUntil: number
  clearPending: boolean
  locked: boolean
  flips: number
  p: Record<string, HalliPlayer>
  bell: { pid: string; ok: boolean; t: number; fruit: number } | null
  /** 방금 뒤집은 카드가 보이기 시작하는 시각 · 그 전까지 보이는 카드 */
  revealAt: number
  prevTop: Record<string, Card | null>
  lastBy: string | null
  /** 정답 종 판정 대기 (가장 먼저 누른 사람) */
  judge: { pid: string; at: number; fruit: number; until: number } | null
}
/** ct: 누른 사람 폰 기준 게임 시각 (네트워크 지연 보정용) */
export type HalliAction = { type: 'flip' } | { type: 'bell'; ct?: number }

/** t 시각에 화면에 보이는 카드 */
export const visibleTop = (s: HalliState, t: number) => (t < s.revealAt ? s.prevTop : s.top)

/** 같은 과일 합이 정확히 5인 과일 index (없으면 -1) */
export function fiveFruit(top: Record<string, Card | null>) {
  const sum = [0, 0, 0, 0]
  for (const c of Object.values(top)) if (c) sum[c.f] += c.n
  return sum.findIndex((x) => x === 5)
}

function flip(n: HalliState, pid: string, t: number) {
  const other = n.players.find((x) => x !== pid)!
  const card = n.decks[pid].shift()
  if (!card) return
  n.prevTop = { ...visibleTop(n, t) }
  n.top[pid] = card
  n.flips++
  n.revealAt = t + REVEAL_MS
  n.lastBy = pid
  n.lastFlip = n.revealAt
  n.locked = false
  n.bell = n.bell && t - n.bell.t < 600 ? n.bell : null
  n.turn = n.decks[other].length ? other : pid
}

export const halliEngine: Engine<HalliState, HalliAction> = {
  id: 'halli',
  statLabels: { correct: '정확한 종', wrong: '잘못 누른 종' },
  init(seed, players) {
    const deck: Card[] = []
    const dist = [[1, 5], [2, 3], [3, 3], [4, 2], [5, 1]]
    for (let f = 0; f < 4; f++) for (const [n, k] of dist) for (let i = 0; i < k; i++) deck.push({ f, n })
    const sh = shuffle(deck, mulberry32(seed))
    const decks: Record<string, Card[]> = {}; const top: Record<string, Card | null> = {}; const p: Record<string, HalliPlayer> = {}
    players.forEach((id, i) => { decks[id] = sh.filter((_, j) => j % 2 === i); top[id] = null; p[id] = { score: 0, streak: 0, correct: 0, wrong: 0, lockUntil: 0 } })
    return { players, decks, top, turn: players[0], lastFlip: 0, pauseUntil: 1000, clearPending: false, locked: false, flips: 0, p, bell: null, revealAt: 0, prevTop: { ...top }, lastBy: null, judge: null }
  },
  apply(s, pid, a, t) {
    if (t >= HALLI_TIME || !s.p[pid]) return null
    if (a.type === 'flip') {
      if (s.turn !== pid || t < s.pauseUntil || s.judge || !s.decks[pid].length) return null
      const n = clone(s); flip(n, pid, t); return n
    }
    // 종: 누른 사람 폰의 시각(ct)을 최대 MAX_LAG_MS까지 인정해서, 그 순간 화면에 보이던 카드로 판정
    if (t < s.p[pid].lockUntil || s.locked) return null
    const ct = typeof a.ct === 'number' && Number.isFinite(a.ct) ? a.ct : t
    const at = Math.max(t - MAX_LAG_MS, Math.min(t, ct))
    const f = fiveFruit(visibleTop(s, at))
    if (s.judge) {
      // 판정 대기 중: 더 먼저 누른 정답 종이면 주인 교체, 아니면 무시 (늦은 정답은 감점 안 함)
      if (f >= 0 && at < s.judge.at && s.judge.pid !== pid) { const n = clone(s); n.judge = { ...s.judge, pid, at, fruit: f }; return n }
      return null
    }
    const n = clone(s)
    if (f >= 0) {
      n.judge = { pid, at, fruit: f, until: t + JUDGE_MS }
    } else {
      const me = n.p[pid]
      me.score -= 1; me.streak = 0; me.wrong++; me.lockUntil = t + 800
      n.bell = { pid, ok: false, t, fruit: -1 }
    }
    return n
  },
  tick(s, t) {
    if (s.judge) {
      if (t < s.judge.until) return null
      // 판정: 가장 먼저 누른 사람에게 점수
      const n = clone(s); const j = s.judge; const me = n.p[j.pid]
      me.score += 1; me.streak++; me.correct++
      if (me.streak % 3 === 0) me.score += 1
      n.judge = null; n.locked = true; n.clearPending = true; n.pauseUntil = t + 1300
      n.bell = { pid: j.pid, ok: true, t, fruit: j.fruit }
      return n
    }
    if (t < s.pauseUntil) return null
    if (s.clearPending) {
      const n = clone(s); n.clearPending = false
      for (const k of n.players) n.top[k] = null
      n.prevTop = { ...n.top }; n.revealAt = t; n.lastBy = null
      n.lastFlip = t
      return n
    }
    if (t - s.lastFlip > AUTO_FLIP_MS && s.decks[s.turn]?.length) { const n = clone(s); flip(n, s.turn, t); return n }
    return null
  },
  isOver: (s, t) => t >= HALLI_TIME || (s.players.every((id) => !s.decks[id].length) && !s.clearPending && !s.judge && t - s.lastFlip > 3000),
  result(s) {
    const scores: Record<string, number> = {}; const stats: Record<string, Record<string, number>> = {}
    for (const [id, p] of Object.entries(s.p)) { scores[id] = p.score; stats[id] = { correct: p.correct, wrong: p.wrong } }
    return { scores, stats }
  },
}
