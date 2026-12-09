// 기억력 게임 — 웹 games/memory/MemoryGame.tsx 를 RN으로 옮김 (색 순서 맞히기)
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { LIT_MS, MEM_COLORS, MEM_ROUNDS, STEP_MS, type MemState } from '@shared/games/memory/engine';
import { Fit, PopIn, T } from '@/components/ui';
import { C, R } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

const NAMES = ['빨강', '노랑', '파랑', '초록'];

export function MemoryGame({ state, t, meId, oppId }: GameProps<MemState>) {
  const act = useRoom((s) => s.act);
  const me = state.p[meId]; const opp = state.p[oppId];
  const [press, setPress] = useState<number | null>(null);
  const len = state.seq.length;
  // 보여주기 단계: 지금 켜진 색
  let lit: number | null = null;
  if (state.phase === 'show') {
    const e = t - state.showStart;
    const i = Math.floor(e / STEP_MS);
    if (e >= 0 && i < len && e - i * STEP_MS < LIT_MS) lit = state.seq[i];
  }
  if (!me) return null;
  const canInput = state.phase === 'input' && !me.done && !me.failed;
  const status = state.phase === 'show' ? '순서를 기억하세요!' : state.phase === 'input' ? (me.failed ? '앗, 틀렸어요! 이번 판은 여기까지' : me.done ? (state.firstDone === meId ? '1등 성공! +2' : '성공! +1') : '같은 순서로 눌러요!') : state.phase === 'reveal' ? '다음 라운드 준비…' : '';

  return (
    <View style={{ flex: 1, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T w="bold" style={{ fontSize: 13, color: C.inkMute }}>{`라운드 ${state.round + 1}/${MEM_ROUNDS} · ${len}개`}</T>
        <View style={{ borderRadius: 999, backgroundColor: 'rgba(255,255,255,.8)', paddingHorizontal: 12, paddingVertical: 4 }}>
          <T w="bold" style={{ fontSize: 13 }}>{`상대 ${opp?.failed ? '실패' : opp?.done ? '성공!' : `${opp?.idx ?? 0}/${len}`}`}</T>
        </View>
      </View>
      <PopIn k={status} style={{ alignItems: 'center' }}><T w="round" style={{ fontSize: 24, lineHeight: 30 }}>{status}</T></PopIn>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        {state.seq.map((_, i) => (
          <View key={i} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: state.phase === 'reveal' || me.failed ? MEM_COLORS[state.seq[i]] : i < me.idx ? '#8F7BEA' : '#E7E1F5' }} />
        ))}
      </View>
      <Fit max={320}>
        {(w) => {
          const s = (w - 16) / 2;
          return (
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
              {MEM_COLORS.map((c, i) => {
                const on = lit === i || press === i;
                return (
                  <Pressable key={i} accessibilityLabel={NAMES[i]} disabled={!canInput}
                    onPressIn={() => { setPress(i); setTimeout(() => setPress((p) => (p === i ? null : p)), 180); sfx.pop(); act({ c: i }); }}
                    style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: c, opacity: on ? 1 : state.phase === 'show' ? 0.45 : canInput ? 0.9 : 0.55, transform: [{ scale: on ? 1.06 : 1 }], borderWidth: on ? 6 : 0, borderColor: C.white, shadowColor: c, shadowOpacity: on ? 0.9 : 0.25, shadowRadius: on ? 20 : 8, shadowOffset: { width: 0, height: 6 }, elevation: on ? 10 : 3 }} />
                );
              })}
            </View>
          );
        }}
      </Fit>
      <View style={{ alignSelf: 'center', borderRadius: R['2xl'], backgroundColor: C.lav50, paddingHorizontal: 16, paddingVertical: 10 }}>
        <T w="bold" style={{ fontSize: 14, color: C.lav600, textAlign: 'center' }}>다 맞히면 +1 · 먼저 끝내면 +1 더 · 라운드마다 하나씩 길어져요</T>
      </View>
    </View>
  );
}
