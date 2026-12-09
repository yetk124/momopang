// 숫자 찾기 — 웹 games/rush/RushGame.tsx 를 RN으로 옮김
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { rushProgress, type RushState } from '@shared/games/rush/engine';
import { Fit, PopIn, Shake, T } from '@/components/ui';
import { C, R, SHADOW } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

export function RushGame({ state, meId, oppId }: GameProps<RushState>) {
  const act = useRoom((s) => s.act);
  const me = state.p[meId]; const opp = state.p[oppId];
  const [shake, setShake] = useState(0);
  const lastErr = useRef(me?.errAt ?? -1);
  useEffect(() => { if (me && me.errAt !== lastErr.current) { lastErr.current = me.errAt; setShake((x) => x + 1); } }, [me?.errAt, me]);
  if (!me) return null;
  const oppPct = opp ? (rushProgress(opp) / 9) * 100 : 0;

  return (
    <View style={{ flex: 1, gap: 12 }}>
      <View style={[{ borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.8)', padding: 12 }, SHADOW.soft]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>상대 진행률</T>
          <T w="bold" style={{ fontSize: 13, color: C.inkMute }}>{`${opp?.sets ?? 0}세트 · ${opp ? rushProgress(opp) : 0}/9`}</T>
        </View>
        <View style={{ marginTop: 6, height: 10, borderRadius: 5, backgroundColor: C.peach100, overflow: 'hidden' }}>
          <View style={{ height: '100%', width: `${oppPct}%`, backgroundColor: C.peach400, borderRadius: 5 }} />
        </View>
      </View>
      <View style={{ alignItems: 'center' }}>
        <T w="bold" style={{ fontSize: 13, color: C.inkMute }}>다음 숫자</T>
        <PopIn k={me.next}><T w="round" style={{ fontSize: 38, lineHeight: 42, color: C.lav500 }}>{String(me.next)}</T></PopIn>
      </View>
      <Fit max={340}>
        {(w) => (
          <Shake k={shake} style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {me.board.map((v, i) => {
              const done = v < me.next;
              const s = (w - 24) / 3;
              return (
                <Pressable key={`${me.set}-${i}`} disabled={done} onPressIn={() => { sfx.tap(); act({ cell: i }); }} accessibilityLabel={`숫자 ${v}`}
                  style={({ pressed }) => [{ width: s, height: s, borderRadius: R['3xl'], alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C.lav100 : C.white, transform: [{ scale: done ? 0.95 : pressed ? 0.95 : 1 }] }, SHADOW.soft]}>
                  <T w="heavy" style={{ fontSize: 34, color: done ? C.lav300 : C.ink }}>{String(v)}</T>
                </Pressable>
              );
            })}
          </Shake>
        )}
      </Fit>
      <View style={{ alignSelf: 'center', borderRadius: R['2xl'], backgroundColor: C.lav50, paddingHorizontal: 16, paddingVertical: 10 }}>
        <T w="bold" style={{ fontSize: 14, color: C.lav600, textAlign: 'center' }}>{`숫자를 순서대로 빠르게 눌러요! 세트 완성 +3 · 내 세트 ${me.sets}`}</T>
      </View>
    </View>
  );
}
