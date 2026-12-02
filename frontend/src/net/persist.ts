// [백엔드 연결] Supabase DB 기록·조회 — 테이블 정의: backend/supabase/migrations
import { getSupabase } from './transports'
import type { PlayerInfo, ResultData } from './protocol'
import type { Json } from '../lib/database.types'

/** DB jsonb 칸에 넣을 수 있게 순수 JSON으로 변환 (undefined·함수 제거) */
const toJson = (v: unknown): Json => JSON.parse(JSON.stringify(v ?? null))

/**
 * Supabase DB 기록 (선택). 실시간 동기화는 Realtime 채널만으로 동작하고,
 * 테이블이 없거나 RLS로 막혀도 게임 진행에는 영향 없음.
 */
export async function persistRoom(code: string, host: PlayerInfo) {
  const sb = getSupabase(); if (!sb) return
  // 플레이어 + 방을 서버 함수 하나로 기록 (한 트랜잭션, 검증·횟수 제한 포함)
  try { await sb.rpc('log_room', { p_code: code, p_host: host.id, p_nickname: host.nickname, p_avatar: host.avatar }) } catch { /* optional */ }
}

export async function persistResult(code: string, r: ResultData) {
  const sb = getSupabase(); if (!sb) return
  try { await sb.rpc('log_session', { p_code: code, p_session: r.sessionId, p_game: r.game, p_winner: r.winnerId ?? undefined, p_result: toJson(r) }) } catch { /* optional */ }
}

export interface RankRow { nickname: string; avatar: string; wins: number; games: number; me?: boolean }

/** 서버가 판마다 1번만, 승리는 한 사람만, 시간당 횟수 제한을 걸어서 반영 (20261125010000_anticheat.sql) */
export async function recordGame(deviceId: string, nickname: string, avatar: string, win: boolean, game: string, sessionId: string) {
  const sb = getSupabase(); if (!sb) return
  try { await sb.rpc('record_game', { p_device: deviceId, p_nickname: nickname, p_avatar: avatar, p_win: win, p_game: game, p_session: sessionId }) } catch { /* optional */ }
}

/** 전체 사용자 승리 TOP N (기기 ID는 받지 않고, 내 기록인지만 받음) */
export async function fetchTop(deviceId: string, n = 3): Promise<RankRow[] | null> {
  const sb = getSupabase(); if (!sb) return null
  try {
    const { data, error } = await sb.rpc('top_players', { p_device: deviceId, p_n: n })
    if (error || !Array.isArray(data)) return null
    return (data as RankRow[]).map((r) => ({ nickname: r.nickname, avatar: r.avatar, wins: r.wins, games: r.games, me: !!r.me }))
  } catch { return null }
}
