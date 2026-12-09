// 사과게임 — 웹 games/apple/AppleGame.tsx 를 RN으로 옮김
// 드래그로 사각형을 그려 합이 10이 되면 제거. 드래그는 PanResponder, 상대 선택은 eph('sel')로 실시간 표시
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';
import { COLS, ROWS, normRect, rectCells, type AppleState, type Rect } from '@shared/games/apple/engine';
import { cleanRect } from '@shared/net/validate';
import { Fit, PopIn, Shake, T } from '@/components/ui';
import { C, R, SHADOW } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { onEph, useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

const inRect = (r: Rect, i: number) => { const rr = Math.floor(i / COLS), cc = i % COLS; return rr >= r.r1 && rr <= r.r2 && cc >= r.c1 && cc <= r.c2; };

function Apple({ x, y, s, v, hl, tint }: { x: number; y: number; s: number; v: number; hl?: boolean; tint?: string }) {
  const k = s / 40 * (hl ? 1.1 : 1);
  const off = hl ? -s * 0.05 : 0;
  return (
    <G transform={`translate(${x + off} ${y + off}) scale(${k})`}>
      <Path d="M20 10c-3-2-10-3-13 3s0 15 5 19c3 2 5 1 8 0 3 1 5 2 8 0 5-4 8-13 5-19s-10-5-13-3z" fill={tint ?? '#F2554A'} />
      <Path d="M20 11c0-3 1-5 2.5-7" stroke="#6B4A2F" strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path d="M22.5 7c2.5-3 6-3 8-1.6-1.6 3-5.5 3.6-8 1.6z" fill="#6CBF5B" />
      <SvgText x={20} y={27} textAnchor="middle" fontSize={15} fontWeight="800" fill="#fff">{String(v)}</SvgText>
    </G>
  );
}

export function AppleGame({ state, meId }: GameProps<AppleState>) {
  const act = useRoom((s) => s.act);
  const eph = useRoom((s) => s.eph);
  const board = useRef<ComponentRef<typeof View>>(null);
  const [sel, setSel] = useState<Rect | null>(null);
  const [opSel, setOpSel] = useState<Rect | null>(null);
  const [bad, setBad] = useState(0);
  const [fresh, setFresh] = useState(0);
  const prevRound = useRef(state.round ?? 0);
  useEffect(() => { const r = state.round ?? 0; if (r !== prevRound.current) { prevRound.current = r; setFresh(r); const id = setTimeout(() => setFresh(0), 1300); return () => clearTimeout(id); } }, [state.round]);
  useEffect(() => onEph((from, k, d) => { if (k === 'sel' && from !== meId) { const r = cleanRect(d); if (r !== undefined) setOpSel(r); } }), [meId]);

  // 드래그 상태는 ref로 (PanResponder 콜백이 최신 값을 보게)
  const g = useRef({ cell: 30, origin: { x: 0, y: 0 }, start: null as { r: number; c: number } | null, sel: null as Rect | null, lastSent: 0, board: state.board });
  useEffect(() => { g.current.board = state.board; }, [state.board]);
  const at = (px: number, py: number) => {
    const { cell, origin } = g.current;
    return { r: Math.max(0, Math.min(ROWS - 1, Math.floor((py - origin.y) / cell))), c: Math.max(0, Math.min(COLS - 1, Math.floor((px - origin.x) / cell))) };
  };
  const sendSel = (r: Rect | null, force = false) => { const now = Date.now(); if (force || now - g.current.lastSent > 90) { g.current.lastSent = now; eph('sel', r); } };
  const update = (r: Rect | null) => { g.current.sel = r; setSel(r); sendSel(r); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      board.current?.measureInWindow((x: number, y: number) => {
        g.current.origin = { x, y };
        const p = at(pageX, pageY); g.current.start = p; update({ r1: p.r, c1: p.c, r2: p.r, c2: p.c });
      });
    },
    onPanResponderMove: (_, gs) => { const st = g.current.start; if (!st) return; const p = at(gs.moveX, gs.moveY); update(normRect({ r1: st.r, c1: st.c, r2: p.r, c2: p.c })); },
    onPanResponderRelease: () => end(),
    onPanResponderTerminate: () => end(),
  })).current;
  const endRef = useRef(() => {});
  function end() { endRef.current(); }
  useEffect(() => {
    endRef.current = () => {
      const s = g.current.sel; g.current.start = null;
      if (!s) return;
      const b = g.current.board;
      const sum = rectCells(s).reduce((a, i) => a + b[i], 0);
      if (sum === 10) { sfx.pop(); act(s); }
      else if (rectCells(s).filter((i) => b[i] > 0).length > 1) setBad((x) => x + 1);
      g.current.sel = null; setSel(null); sendSel(null, true);
    };
  });

  const sum = sel ? rectCells(sel).reduce((a, i) => a + state.board[i], 0) : 0;
  const me = state.p[meId];
  const sumBg = sel ? (sum === 10 ? C.mint300 : sum > 10 ? '#FFE4E1' : C.white) : 'rgba(255,255,255,.6)';

  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>콤보 <T w="heavy" style={{ color: C.apple }}>{String(me?.combo ?? 0)}</T></T>
        <View style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: sumBg }}><T w="bold" style={{ fontSize: 13, color: sel && sum > 10 ? '#C9433A' : sel ? C.ink : C.inkMute }}>{`합 ${sum} / 10`}</T></View>
        <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>제거 <T w="heavy">{String(me?.removed ?? 0)}</T></T>
      </View>
      <Fit aspect={COLS / ROWS}>
        {(w, h) => {
          const cell = Math.floor(Math.min(w / COLS, h / ROWS));
          g.current.cell = cell;
          const W = cell * COLS, H = cell * ROWS;
          const box = (r: Rect) => ({ left: r.c1 * cell, top: r.r1 * cell, width: (r.c2 - r.c1 + 1) * cell, height: (r.r2 - r.r1 + 1) * cell });
          return (
            <Shake k={bad} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <View ref={board} {...pan.panHandlers} style={[{ width: W, height: H, borderRadius: R['3xl'], backgroundColor: '#F3FAE8' }, SHADOW.card]}>
                <Svg width={W} height={H}>
                  {state.board.map((v, i) => v > 0 && (
                    <Apple key={`${state.round ?? 0}-${i}`} v={v} x={(i % COLS) * cell} y={Math.floor(i / COLS) * cell} s={cell} hl={!!sel && inRect(sel, i)} />
                  ))}
                </Svg>
                {opSel && <View pointerEvents="none" style={{ position: 'absolute', ...box(opSel), borderRadius: 12, borderWidth: 3, borderColor: C.peach400, backgroundColor: 'rgba(255,217,196,.3)' }} />}
                {sel && <View pointerEvents="none" style={{ position: 'absolute', ...box(sel), borderRadius: 12, borderWidth: 3, borderColor: sum === 10 ? C.mint500 : C.lav500, backgroundColor: sum === 10 ? 'rgba(185,226,174,.3)' : 'rgba(220,211,255,.3)' }} />}
                {fresh > 0 && (
                  <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
                    <PopIn k={fresh} style={[{ borderRadius: 999, backgroundColor: 'rgba(255,255,255,.95)', paddingHorizontal: 20, paddingVertical: 8 }, SHADOW.card]}><T w="round" style={{ fontSize: 22, color: C.apple }}>새 사과판! 🍎</T></PopIn>
                  </View>
                )}
              </View>
            </Shake>
          );
        }}
      </Fit>
      <T w="bold" style={{ textAlign: 'center', fontSize: 13, color: C.inkSoft }}>드래그해서 합이 <T w="heavy" style={{ color: C.apple }}>10</T>이 되게 골라요 · <T w="bold" style={{ color: C.peach400 }}>주황 테두리</T>는 상대 선택</T>
    </View>
  );
}
