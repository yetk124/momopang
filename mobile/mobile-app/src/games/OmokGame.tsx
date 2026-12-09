// 오목 화면 — 웹 games/omok/OmokGame.tsx 를 RN으로 옮김
// 판정·턴·시간 초과는 웹 엔진(games/omok/engine.ts)이 방장 폰에서 그대로 처리, 여기는 그리기·입력만
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, RadialGradient, Rect, Stop } from 'react-native-svg';
import { OMOK_MAX_TIMEOUTS, OMOK_N, type OmokState } from '@shared/games/omok/engine';
import { T } from '@/components/ui';
import { C, R, SHADOW } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { useRoom } from '@/store/room';

export interface GameProps<S> { state: S; t: number; meId: string; oppId: string }

const M = 10, GAP = 10, SIZE = M * 2 + GAP * (OMOK_N - 1); // 160
const STARS = [[3, 3], [3, 11], [11, 3], [11, 11], [7, 7]];
const pos = (i: number) => ({ x: M + (i % OMOK_N) * GAP, y: M + Math.floor(i / OMOK_N) * GAP });

/** 첫 탭은 미리보기, 같은 자리를 한 번 더 탭하면 착수 (웹과 같은 조작) */
export function OmokGame({ state, t, meId, oppId }: GameProps<OmokState>) {
  const act = useRoom((s) => s.act);
  const oppName = useRoom((s) => s.room?.players.find((p) => p.id === oppId)?.nickname ?? '상대');
  const myTurn = state.turn === meId && !state.winner && t >= state.turnStart;
  const myColor = state.color[meId] ?? 1;
  const [ghost, setGhost] = useState<number | null>(null);
  const [box, setBox] = useState(0);
  const boardRef = useRef<ComponentRef<typeof View>>(null);

  // 돌이 놓이거나 차례가 바뀌면 미리보기 지움
  const lastMoves = useRef(state.moves);
  useEffect(() => { if (state.moves !== lastMoves.current) { lastMoves.current = state.moves; setGhost(null); } }, [state.moves]);

  // 화면 좌표(pageX/Y) − 판의 화면 위치 = 판 안에서의 위치 (플랫폼마다 locationX 기준이 달라서 이렇게 계산)
  const onPress = (px: number, py: number) => {
    boardRef.current?.measureInWindow((bx: number, by: number) => onTap(px - bx, py - by));
  };
  const onTap = (lx: number, ly: number) => {
    if (!myTurn || !box || !Number.isFinite(lx) || !Number.isFinite(ly)) return;
    const x = (lx / box) * SIZE, y = (ly / box) * SIZE;
    const c = Math.round((x - M) / GAP), row = Math.round((y - M) / GAP);
    if (c < 0 || row < 0 || c >= OMOK_N || row >= OMOK_N) return;
    const cell = row * OMOK_N + c;
    if (state.board[cell]) return;
    if (ghost === cell) { sfx.tap(); act({ cell }); setGhost(null); }
    else { sfx.count(); setGhost(cell); }
  };

  const colorName = (v: number) => (v === 1 ? '흑' : '백');
  const status = state.winner
    ? (state.winner === meId ? '오목 완성! 🎉' : `${oppName}님이 오목을 완성했어요`)
    : t < state.turnStart ? '곧 시작해요'
    : myTurn ? (ghost !== null ? '한 번 더 누르면 착수!' : `내 차례 · ${colorName(myColor)}돌을 둘 자리를 두 번 탭`)
    : `${oppName}님 차례 · 생각 중…`;
  const winSet = new Set(state.line ?? []);

  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Stone v={myColor} /><T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>{`나 ${colorName(myColor)}`}</T></View>
        <T w="bold" style={{ fontSize: 13, color: C.inkMute }}>{`시간 초과 ${state.timeouts[meId] ?? 0}/${OMOK_MAX_TIMEOUTS}`}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>{`상대 ${colorName(myColor === 1 ? 2 : 1)}`}</T><Stone v={myColor === 1 ? 2 : 1} /></View>
      </View>
      <View style={[{ borderRadius: R['2xl'], paddingHorizontal: 16, paddingVertical: 10, backgroundColor: myTurn ? C.lav400 : C.peach100 }, myTurn && SHADOW.pop]}>
        <T w="heavy" style={{ fontSize: 15, textAlign: 'center', color: myTurn ? C.white : C.ink }}>{status}</T>
      </View>

      {/* 남은 공간 안에서 정사각형으로 최대한 크게 */}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
        onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setBox(Math.min(width, height, 420)); }}>
        {box > 0 && (
          <Pressable ref={boardRef} onPress={(e) => onPress(e.nativeEvent.pageX, e.nativeEvent.pageY)} style={{ width: box, height: box }} accessibilityLabel="오목판">
            <Svg width={box} height={box} viewBox={`0 0 ${SIZE} ${SIZE}`}>
              <Defs>
                <RadialGradient id="omok-b" cx="35%" cy="30%" r="75%"><Stop offset="0%" stopColor="#6B6B6B" /><Stop offset="55%" stopColor="#2E2E2E" /><Stop offset="100%" stopColor="#151515" /></RadialGradient>
                <RadialGradient id="omok-w" cx="35%" cy="30%" r="80%"><Stop offset="0%" stopColor="#FFFFFF" /><Stop offset="70%" stopColor="#F1F1F1" /><Stop offset="100%" stopColor="#CFCFCF" /></RadialGradient>
              </Defs>
              <Rect x={1} y={1} width={SIZE - 2} height={SIZE - 2} rx={7} fill="#F9CF8E" stroke="#7A4419" strokeWidth={1.6} />
              <Rect x={M - 3} y={M - 3} width={GAP * (OMOK_N - 1) + 6} height={GAP * (OMOK_N - 1) + 6} rx={1.5} fill="none" stroke="#9B5A2A" strokeWidth={0.6} />
              {Array.from({ length: OMOK_N }, (_, i) => (
                <G key={i} stroke="#9B5A2A" strokeWidth={0.45}>
                  <Line x1={M} x2={SIZE - M} y1={M + i * GAP} y2={M + i * GAP} />
                  <Line y1={M} y2={SIZE - M} x1={M + i * GAP} x2={M + i * GAP} />
                </G>
              ))}
              {STARS.map(([r, c]) => <Circle key={`${r}-${c}`} cx={M + c * GAP} cy={M + r * GAP} r={1.2} fill="#7A4419" />)}
              {state.board.map((v, i) => {
                if (!v) return null;
                const p = pos(i);
                return <StoneSvg key={i} x={p.x} y={p.y} v={v} win={winSet.has(i)} last={i === state.last && !state.winner} />;
              })}
              {ghost !== null && !state.board[ghost] && (() => { const p = pos(ghost); return <G opacity={0.55}><StoneSvg x={p.x} y={p.y} v={myColor} /></G>; })()}
            </Svg>
          </Pressable>
        )}
      </View>

      <View style={{ alignSelf: 'center', borderRadius: R['2xl'], backgroundColor: C.lav50, paddingHorizontal: 16, paddingVertical: 10 }}>
        <T w="bold" style={{ fontSize: 13, color: C.lav600, textAlign: 'center' }}>
          {myTurn && ghost !== null ? '같은 자리를 한 번 더 누르면 돌을 둬요 · 다른 곳을 누르면 옮겨져요' : '가로·세로·대각선 5개를 먼저 이으면 승리 · 한 수 20초'}
        </T>
      </View>
    </View>
  );
}

function StoneSvg({ x, y, v, win, last }: { x: number; y: number; v: number; win?: boolean; last?: boolean }) {
  return (
    <G>
      {win && <Circle cx={x} cy={y} r={5.6} fill="none" stroke="#FF8A3D" strokeWidth={1.2} />}
      <Circle cx={x} cy={y} r={4.4} fill={v === 1 ? 'url(#omok-b)' : 'url(#omok-w)'} stroke="#2B1D14" strokeWidth={0.7} />
      <Circle cx={x - 1.4} cy={y - 1.5} r={0.9} fill="#fff" opacity={v === 1 ? 0.55 : 0.9} />
      {last && <Circle cx={x} cy={y} r={1.1} fill="#FF5A4E" />}
    </G>
  );
}

function Stone({ v }: { v: number }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 12 12">
      <Circle cx={6} cy={6} r={5} fill={v === 1 ? '#262626' : '#FAFAFA'} stroke="#2B1D14" strokeWidth={1} />
    </Svg>
  );
}
