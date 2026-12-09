// 숫자 합치기(2048) — 웹 games/merge/MergeGame.tsx 를 RN으로 옮김
// 스와이프는 PanResponder, 이동 판정·점수는 웹 엔진 그대로
import { useEffect, useRef, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import { SIZE, slide, type Dir, type MergeState } from '@shared/games/merge/engine';
import { Fit, PopIn, Shake, T } from '@/components/ui';
import { C, R, SHADOW } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

const TILE: Record<number, [string, string]> = {
  2: ['#FBF4EC', '#5A4F5F'], 4: ['#F6E3CF', '#5A4F5F'], 8: ['#FFC48A', '#5A3A2A'], 16: ['#FF9FB4', '#fff'], 32: ['#FF7F96', '#fff'], 64: ['#F2675B', '#fff'],
  128: ['#C9B6FA', '#fff'], 256: ['#A897F5', '#fff'], 512: ['#8F7BEA', '#fff'], 1024: ['#FFD24D', '#5A3A2A'], 2048: ['#FFB800', '#fff'],
};
const tileColor = (v: number) => TILE[v] ?? ['#3B3541', '#fff'];

export function MergeGame({ state, meId, oppId }: GameProps<MergeState>) {
  const act = useRoom((s) => s.act);
  const me = state.p[meId]; const opp = state.p[oppId];
  const [nudge, setNudge] = useState(0);
  const meRef = useRef(me);
  useEffect(() => { meRef.current = me; });

  const move = (dir: Dir) => {
    const m = meRef.current;
    if (!m || m.over) return;
    if (!slide(m.board, dir)) { setNudge((x) => x + 1); return; } // 안 움직이는 방향: 살짝 흔들림
    sfx.tap(); act({ dir });
  };
  const moveRef = useRef(move);
  useEffect(() => { moveRef.current = move; });
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderRelease: (_, g) => {
      if (Math.max(Math.abs(g.dx), Math.abs(g.dy)) < 24) return;
      moveRef.current(Math.abs(g.dx) > Math.abs(g.dy) ? (g.dx > 0 ? 'right' : 'left') : (g.dy > 0 ? 'down' : 'up'));
    },
  })).current;

  if (!me) return null;
  const arrow = (label: string, dir: Dir, ch: string) => (
    <Pressable accessibilityLabel={label} onPress={() => move(dir)} style={({ pressed }) => [{ width: 48, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.lav100 : C.white }, SHADOW.soft]}>
      <T w="bold" style={{ fontSize: 16, color: C.inkSoft }}>{ch}</T>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 66, height: 66, borderRadius: 8, backgroundColor: '#CDBFEA', padding: 3, flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
          {(opp?.board ?? Array(16).fill(0)).map((v, i) => <View key={i} style={{ width: 13.5, height: 13.5, borderRadius: 3, backgroundColor: v ? tileColor(v)[0] : '#EDE6FA' }} />)}
        </View>
        <View style={{ flex: 1 }}>
          <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>상대 최대 <T w="heavy">{String(opp?.best ?? 0)}</T>{opp?.over ? <T w="bold" style={{ color: '#C9433A' }}> · 막힘</T> : null}</T>
          <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>내 최대 타일 <T w="heavy" style={{ fontSize: 16, color: C.lav500 }}>{String(me.best)}</T>{` · 이동 ${me.moves}`}</T>
        </View>
      </View>
      <Fit max={340}>
        {(w) => {
          const cell = (w - 16) / SIZE;
          return (
            <Shake k={nudge} silent style={{ flex: 1 }}>
              <View {...pan.panHandlers} style={[{ flex: 1, borderRadius: R['3xl'], backgroundColor: '#CDBFEA', padding: 8 }, SHADOW.card]}>
                {me.board.map((v, i) => {
                  const [bg, fg] = tileColor(v);
                  return (
                    <View key={i} style={{ position: 'absolute', left: 8 + (i % SIZE) * cell, top: 8 + Math.floor(i / SIZE) * cell, width: cell, height: cell, padding: 4 }}>
                      <View style={{ flex: 1, borderRadius: 12, backgroundColor: '#EDE6FA' }} />
                      {v > 0 && (
                        <PopIn k={`${v}-${i === me.spawned ? me.moves : 0}`} style={{ position: 'absolute', inset: 4, borderRadius: 12, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                          <T w="heavy" style={{ color: fg, fontSize: v >= 1024 ? 20 : v >= 128 ? 24 : 28 }}>{String(v)}</T>
                        </PopIn>
                      )}
                    </View>
                  );
                })}
                {me.over && <View style={{ position: 'absolute', inset: 0, borderRadius: R['3xl'], backgroundColor: 'rgba(59,53,65,.55)', alignItems: 'center', justifyContent: 'center' }}><T w="round" style={{ fontSize: 26, color: C.white }}>더 움직일 수 없어요</T><T style={{ fontSize: 14, color: C.white, opacity: 0.8, marginTop: 4 }}>상대가 끝날 때까지 기다려요</T></View>}
              </View>
            </Shake>
          );
        }}
      </Fit>
      <View style={{ alignSelf: 'center', gap: 6 }}>
        <View style={{ alignItems: 'center' }}>{arrow('위', 'up', '▲')}</View>
        <View style={{ flexDirection: 'row', gap: 6 }}>{arrow('왼쪽', 'left', '◀')}{arrow('아래', 'down', '▼')}{arrow('오른쪽', 'right', '▶')}</View>
      </View>
      <T w="bold" style={{ textAlign: 'center', fontSize: 13, color: C.inkSoft }}>스와이프로 같은 숫자를 합쳐요! 합친 숫자만큼 점수</T>
    </View>
  );
}
