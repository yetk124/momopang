// 기록 — 웹 screens/History.tsx 와 같은 구성
// 명예의 전당은 웹과 같은 Supabase RPC(top_players)를 그대로 호출 → 웹·앱 공통 랭킹
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AvatarId } from '@shared/components/Avatar';
import { fetchTop, type RankRow } from '@shared/net/persist';
import { META } from '@shared/games/registry';
import { Avatar } from '@/components/Avatar';
import { GameIcon } from '@/components/Icons';
import { T, TopBar } from '@/components/ui';
import { C, R, SHADOW } from '@/design/theme';
import { useProfile } from '@/store/app';

const MEDAL = ['#FFC93C', '#C9CFDB', '#E8A670'];

function Top3() {
  const deviceId = useProfile((s) => s.deviceId);
  const [rows, setRows] = useState<RankRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    void fetchTop(deviceId, 3).then((r) => { if (!alive) return; if (!r) { setFailed(true); setRows([]); } else setRows(r); });
    return () => { alive = false; };
  }, [deviceId]);

  // 시상대 순서: 2등 · 1등 · 3등
  const podium = rows ? [rows[1], rows[0], rows[2]] : [];
  const heights = [56, 80, 40];
  return (
    <View style={[{ borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.85)', padding: 16 }, SHADOW.soft]}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <T w="heavy" style={{ fontSize: 16 }}>명예의 전당 TOP 3</T>
        <T style={{ fontSize: 12, color: C.inkMute }}>{failed ? '연결 실패' : '전체 사용자 · 누적 승리'}</T>
      </View>
      {rows === null ? (
        <T style={{ paddingVertical: 32, textAlign: 'center', fontSize: 14, color: C.inkMute }}>불러오는 중…</T>
      ) : rows.length === 0 ? (
        <T style={{ paddingVertical: 32, textAlign: 'center', fontSize: 14, color: C.inkSoft }}>{failed ? '순위를 불러오지 못했어요' : '아직 순위가 없어요 · 첫 승리의 주인공이 되어 보세요!'}</T>
      ) : (
        <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          {podium.map((r, i) => {
            const rank = i === 1 ? 1 : i === 0 ? 2 : 3;
            if (!r) return <View key={i} style={{ flex: 1 }} />;
            return (
              <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                {rank === 1 && <T style={{ fontSize: 18, marginBottom: -4 }}>👑</T>}
                <View style={{ borderRadius: 999, borderWidth: 3, borderColor: MEDAL[rank - 1] }}>
                  <Avatar id={r.avatar as AvatarId} size={rank === 1 ? 58 : 46} />
                </View>
                <T w="bold" numberOfLines={1} style={{ marginTop: 6, fontSize: 13, color: r.me ? C.lav500 : C.ink }}>{r.nickname}{r.me ? ' (나)' : ''}</T>
                <T style={{ fontSize: 12, color: C.inkMute }}>{`${r.wins}승`}</T>
                <View style={{ marginTop: 4, width: '100%', height: heights[i], borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: MEDAL[rank - 1], alignItems: 'center', paddingTop: 4 }}>
                  <T w="round" style={{ fontSize: 20, color: C.white }}>{String(rank)}</T>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

export default function History() {
  const list = useProfile((s) => s.history);
  const wins = list.filter((x) => x.outcome === 'win').length;
  const stats: [string, string][] = [['플레이', String(list.length)], ['승리', String(wins)], ['승률', list.length ? Math.round((wins / list.length) * 100) + '%' : '-']];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.lav50 }} edges={['top']}>
      <TopBar title="기록" />
      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, gap: 16 }}>
        <Top3 />
        <View>
          <T w="heavy" style={{ fontSize: 16, marginBottom: 8 }}>내 기록</T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {stats.map(([k, v]) => (
              <View key={k} style={[{ flex: 1, borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.8)', padding: 12, alignItems: 'center' }, SHADOW.soft]}>
                <T w="bold" style={{ fontSize: 12, color: C.inkMute }}>{k}</T>
                <T w="heavy" style={{ fontSize: 24 }}>{v}</T>
              </View>
            ))}
          </View>
          <T style={{ fontSize: 12, color: C.inkMute, marginTop: 8 }}>최근 50판 · 이 기기에만 저장돼요</T>
          {list.length === 0 ? (
            <View style={{ marginTop: 40, alignItems: 'center' }}>
              <T w="round" style={{ fontSize: 22, color: C.inkSoft }}>아직 기록이 없어요</T>
              <T style={{ marginTop: 4, fontSize: 14, color: C.inkSoft }}>친구랑 한 판 하고 오면 여기에 쌓여요</T>
            </View>
          ) : (
            <View style={[{ marginTop: 12, borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.85)', overflow: 'hidden' }, SHADOW.soft]}>
              {list.map((h, i) => (
                <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.lav100 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: META[h.game]?.tint }}><GameIcon id={h.game} size={28} /></View>
                  <View style={{ flex: 1 }}>
                    <T w="bold" numberOfLines={1} style={{ fontSize: 15 }}>{META[h.game]?.name}<T w="bold" style={{ fontSize: 13, color: C.inkMute }}>{` vs ${h.oppName}`}</T></T>
                    <T style={{ fontSize: 12, color: C.inkMute }}>{new Date(h.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T w="heavy" style={{ fontSize: 12, color: h.outcome === 'win' ? C.lav500 : h.outcome === 'lose' ? C.inkMute : C.inkSoft }}>{h.outcome === 'win' ? '승리' : h.outcome === 'lose' ? '패배' : '무승부'}</T>
                    <T w="bold">{`${h.myScore} : ${h.oppScore}`}</T>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
