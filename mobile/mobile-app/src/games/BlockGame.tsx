// 블록 퍼즐 — 웹 games/block/BlockGame.tsx 를 RN으로 옮김
// 손에 든 블록을 끌어 보드에 놓기: PanResponder + measureInWindow 로 화면 좌표 → 보드 칸 계산
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, View, type PanResponderInstance } from 'react-native';
import { BLOCK_COLORS, N, SHAPES, fits, previewClear, type BlockState } from '@shared/games/block/engine';
import { PopIn, T } from '@/components/ui';
import { C, R, SHADOW } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

interface Drag { h: number; x: number; y: number; target: { r: number; c: number } | null }
const LIFT = 70; // 손가락 위로 블록을 띄워서 가리지 않게

export function BlockGame({ state, meId, oppId }: GameProps<BlockState>) {
  const act = useRoom((s) => s.act);
  const root = useRef<ComponentRef<typeof View>>(null);
  const boardEl = useRef<ComponentRef<typeof View>>(null);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const cell = Math.floor(Math.min(area.w, area.h) / N) || 30;
  const [drag, setDrag] = useState<Drag | null>(null);
  const [flash, setFlash] = useState<{ id: number; cells: number[]; n: number } | null>(null);
  const me = state.p[meId]; const opp = state.p[oppId];

  const lastClear = useRef(me?.lastClear?.t ?? -1);
  useEffect(() => {
    const lc = me?.lastClear;
    if (lc && lc.t !== lastClear.current) { lastClear.current = lc.t; setFlash({ id: lc.t, cells: lc.cells, n: lc.n }); setTimeout(() => setFlash((f) => (f?.id === lc.t ? null : f)), 650); }
  }, [me?.lastClear]);

  // 드래그 중 필요한 값 (PanResponder 콜백용)
  const live = useRef({ me, cell, rootO: { x: 0, y: 0 }, boardO: { x: 0, y: 0 }, drag: null as Drag | null });
  useEffect(() => { live.current.me = me; live.current.cell = cell; });
  const targetFor = (h: number, px: number, py: number) => {
    const { me: m, cell: cs, boardO } = live.current;
    const si = m?.hand[h]; if (si == null || !m) return null;
    const sh = SHAPES[si];
    const left = px - (sh.w * cs) / 2, top = py - LIFT - (sh.h * cs) / 2;
    const r = Math.round((top - boardO.y - 3) / cs), c = Math.round((left - boardO.x - 3) / cs);
    return fits(m.board, sh, r, c) ? { r, c } : null;
  };
  const setD = (d: Drag | null) => { live.current.drag = d; setDrag(d); };

  // 손패 3칸마다 드래그 핸들러
  const pans = useRef<PanResponderInstance[]>([0, 1, 2].map((h) => PanResponder.create({
    onStartShouldSetPanResponder: () => {
      const m = live.current.me; const si = m?.hand[h];
      return si != null && !!m && !m.over && canAny(m.board, si);
    },
    onPanResponderGrant: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      root.current?.measureInWindow((rx: number, ry: number) => {
        live.current.rootO = { x: rx, y: ry };
        boardEl.current?.measureInWindow((bx: number, by: number) => {
          live.current.boardO = { x: bx, y: by };
          setD({ h, x: pageX, y: pageY, target: targetFor(h, pageX, pageY) });
        });
      });
    },
    onPanResponderMove: (_, g) => { const d = live.current.drag; if (d) setD({ ...d, x: g.moveX, y: g.moveY, target: targetFor(d.h, g.moveX, g.moveY) }); },
    onPanResponderRelease: () => { const d = live.current.drag; if (d?.target) sfx.tap(); if (d?.target) act({ h: d.h, r: d.target.r, c: d.target.c }); setD(null); },
    onPanResponderTerminate: () => setD(null),
  }))).current;

  if (!me) return null;
  const dshape = drag && me.hand[drag.h] != null ? SHAPES[me.hand[drag.h]!] : null;
  const preview = drag?.target && dshape ? previewClear(me.board, dshape, drag.target.r, drag.target.c) : null;
  const ghostSet = new Set(preview && dshape && drag?.target ? dshape.cells.map(([dr, dc]) => (drag.target!.r + dr) * N + drag.target!.c + dc) : []);
  const clearSet = new Set<number>();
  preview?.rows.forEach((r) => { for (let j = 0; j < N; j++) clearSet.add(r * N + j); });
  preview?.cols.forEach((c) => { for (let j = 0; j < N; j++) clearSet.add(j * N + c); });
  const flashSet = new Set(flash?.cells ?? []);
  const rootO = live.current.rootO;

  return (
    <View ref={root} style={{ flex: 1, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <MiniBoard board={opp?.board ?? []} over={!!opp?.over} />
        <View style={{ flex: 1 }}>
          <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>상대 보드{opp?.over ? <T w="bold" style={{ color: '#C9433A' }}> · 더 놓을 곳 없음</T> : null}</T>
          <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>내 줄 <T w="heavy">{String(me.lines)}</T> · 콤보 <T w="heavy">{String(me.combo)}</T></T>
        </View>
      </View>
      <View style={{ flex: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width - 6, h: e.nativeEvent.layout.height - 6 })}>
        <View ref={boardEl} style={[{ padding: 3, borderRadius: R['2xl'], backgroundColor: '#3B3550', width: cell * N + 6, flexDirection: 'row', flexWrap: 'wrap' }, SHADOW.card]}>
          {me.board.map((v, i) => {
            const gh = ghostSet.has(i), cl = clearSet.has(i), fl = flashSet.has(i);
            const color = v ? BLOCK_COLORS[v] : gh ? BLOCK_COLORS[dshape!.color] : '';
            return (
              <View key={i} style={{ width: cell, height: cell, padding: 1.5 }}>
                <View style={{ flex: 1, borderRadius: 5, backgroundColor: fl ? C.white : color || '#4A4463', opacity: gh && !v ? 0.55 : 1, borderWidth: cl && color ? 2 : 0, borderColor: C.white }} />
              </View>
            );
          })}
          {flash && <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}><PopIn k={flash.id}><T w="round" style={{ fontSize: 34, color: C.white }}>{flash.n >= 2 ? `${flash.n}줄!` : 'Nice!'}</T></PopIn></View>}
          {me.over && <View style={{ position: 'absolute', inset: 0, borderRadius: R['2xl'], backgroundColor: 'rgba(59,53,65,.6)', alignItems: 'center', justifyContent: 'center' }}><T w="round" style={{ fontSize: 26, color: C.white }}>더 놓을 곳이 없어요</T><T style={{ fontSize: 14, color: C.white, opacity: 0.8, marginTop: 4 }}>상대가 끝날 때까지 기다려요</T></View>}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, height: 108 }}>
        {me.hand.map((si, h) => {
          const sh = si == null ? null : SHAPES[si];
          const can = sh && !me.over && canAny(me.board, si!);
          const mini = 18;
          return (
            <View key={`${me.set}-${h}`} {...pans[h].panHandlers} style={{ flex: 1, borderRadius: R['2xl'], backgroundColor: 'rgba(255,255,255,.7)', alignItems: 'center', justifyContent: 'center' }}>
              {sh && (
                <View style={{ width: sh.w * mini, height: sh.h * mini, opacity: drag?.h === h ? 0.2 : can ? 1 : 0.3 }}>
                  {sh.cells.map(([r, c], k) => <View key={k} style={{ position: 'absolute', left: c * mini, top: r * mini, width: mini - 2, height: mini - 2, borderRadius: 4, backgroundColor: can ? BLOCK_COLORS[sh.color] : '#B8B3C4' }} />)}
                </View>
              )}
            </View>
          );
        })}
      </View>
      <T w="bold" style={{ textAlign: 'center', fontSize: 13, color: C.inkSoft }}>블록을 끌어다 놓아 줄을 채워요!</T>
      {drag && dshape && (
        <View pointerEvents="none" style={{ position: 'absolute', left: drag.x - rootO.x - (dshape.w * cell) / 2, top: drag.y - rootO.y - LIFT - (dshape.h * cell) / 2, width: dshape.w * cell, height: dshape.h * cell }}>
          {dshape.cells.map(([r, c], k) => <View key={k} style={[{ position: 'absolute', left: c * cell + 1.5, top: r * cell + 1.5, width: cell - 3, height: cell - 3, borderRadius: 5, backgroundColor: BLOCK_COLORS[dshape.color] }, SHADOW.soft]} />)}
        </View>
      )}
    </View>
  );
}

const canCache = new Map<string, boolean>();
function canAny(board: number[], si: number) {
  const key = si + ':' + board.join('');
  let v = canCache.get(key);
  if (v === undefined) {
    const sh = SHAPES[si]; v = false;
    for (let r = 0; r <= N - sh.h && !v; r++) for (let c = 0; c <= N - sh.w && !v; c++) if (fits(board, sh, r, c)) v = true;
    if (canCache.size > 500) canCache.clear();
    canCache.set(key, v);
  }
  return v;
}

function MiniBoard({ board, over }: { board: number[]; over: boolean }) {
  return (
    <View style={{ width: N * 8 + 5, flexDirection: 'row', flexWrap: 'wrap', gap: 1, borderRadius: 8, backgroundColor: '#3B3550', padding: 3, opacity: over ? 0.5 : 1 }}>
      {Array.from({ length: N * N }, (_, i) => <View key={i} style={{ width: 7, height: 7, borderRadius: 1.5, backgroundColor: board[i] ? BLOCK_COLORS[board[i]] : '#4A4463' }} />)}
    </View>
  );
}
