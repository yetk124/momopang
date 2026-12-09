// 수박게임 — 웹 games/suika/SuikaGame.tsx 를 RN으로 옮김
// 물리 엔진(physics.ts)은 웹 그대로 각자 폰에서 돌리고 점수만 방장에게 보고. 웹 canvas 대신 과일 이미지를 절대 위치로 배치
import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';
import { SUIKA_TIME, type SuikaState } from '@shared/games/suika/engine';
import { BOX_H, BOX_W, DANGER_Y, DROP_Y, FRUITS, RADIUS, drop, newWorld, nextKind, snapshot, step, type World } from '@shared/games/suika/physics';
import { Fit, T } from '@/components/ui';
import { FRUIT_IMG } from '@/design/assets';
import { C, R, SHADOW } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { onEph, useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

const fruitSrc = (k: number) => (FRUIT_IMG as Record<string, number>)[FRUITS[k]];
const IMG_SCALE = 1.08;
const DROP_GAP_MS = 450;
type DrawFruit = { x: number; y: number; k: number };

/** 상대 스냅샷 검증: [x, y, k] 정수 묶음, 최대 80개 (웹과 동일) */
function cleanSnap(d: unknown): { f: number[]; s: number } | null {
  if (!d || typeof d !== 'object') return null;
  const o = d as { f?: unknown; s?: unknown };
  if (!Array.isArray(o.f) || o.f.length > 240 || o.f.length % 3 || typeof o.s !== 'number') return null;
  if (!o.f.every((v, i) => Number.isInteger(v) && (i % 3 === 2 ? v >= 0 && v < FRUITS.length : v >= -50 && v <= 600))) return null;
  return { f: o.f as number[], s: o.s };
}

/** 과일통 그리기 (scale = 화면 px / 물리 좌표) */
function Box({ fruits, scale, danger, guide, held }: { fruits: DrawFruit[]; scale: number; danger?: boolean; guide?: number; held?: { k: number; x: number; dim: boolean } }) {
  const fr = (f: DrawFruit, key: string | number, opacity = 1) => {
    const s = RADIUS[f.k] * IMG_SCALE;
    const cx = Math.max(s, Math.min(BOX_W - s, f.x)), cy = Math.min(BOX_H - s, f.y);
    return <Image key={key} source={fruitSrc(f.k)} style={{ position: 'absolute', left: (cx - s) * scale, top: (cy - s) * scale, width: s * 2 * scale, height: s * 2 * scale, opacity }} contentFit="contain" />;
  };
  return (
    <View style={{ flex: 1, backgroundColor: '#FFF7EA', overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: DANGER_Y * scale, borderTopWidth: 2, borderStyle: 'dashed', borderColor: danger ? '#F05A4E' : 'rgba(240,90,78,.35)' }} />
      {guide !== undefined && <View style={{ position: 'absolute', left: guide * scale - 1, top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(143,123,234,.35)' }} />}
      {fruits.map((f, i) => fr(f, i))}
      {held && fr({ x: held.x, y: DROP_Y, k: held.k }, 'held', held.dim ? 0.35 : 1)}
    </View>
  );
}

export function SuikaGame({ state, t, meId, oppId }: GameProps<SuikaState>) {
  const act = useRoom((s) => s.act);
  const eph = useRoom((s) => s.eph);
  const me = state.p[meId]; const opp = state.p[oppId];
  const world = useRef<World>(newWorld());
  const aim = useRef(BOX_W / 2);
  const shown = useRef(BOX_W / 2);
  const lastDrop = useRef(0);
  const [, setFrame] = useState(0);
  const [oppFruits, setOppFruits] = useState<DrawFruit[]>([]);
  const timeUp = t >= SUIKA_TIME;
  const timeUpRef = useRef(timeUp);
  useEffect(() => { timeUpRef.current = timeUp; }, [timeUp]);
  const boxW = useRef(1);

  // 물리 + 그리기 루프 (requestAnimationFrame)
  useEffect(() => {
    let raf = 0, prev = Date.now(), lastReport = 0, lastSnap = 0;
    let sent = { score: -1, best: -1, n: -1, over: -1 };
    const loop = () => {
      const now = Date.now();
      const w = world.current;
      step(w, (now - prev) / 1000); prev = now; w.pops = [];
      if (!w.over && !timeUpRef.current) shown.current += (aim.current - shown.current) * 0.3;
      const cur = { score: w.score, best: w.best, n: w.drops, over: w.over ? 1 : 0 };
      if ((cur.score !== sent.score || cur.best !== sent.best || cur.n !== sent.n || cur.over !== sent.over) && now - lastReport > 250) {
        lastReport = now; sent = cur; act({ type: 'report', ...cur });
      }
      if (now - lastSnap > 400) { lastSnap = now; eph('suika', { f: snapshot(w), s: w.score }); }
      setFrame((x) => x + 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [state.seed]); // eslint-disable-line react-hooks/exhaustive-deps

  // 상대 과일통 미리보기
  useEffect(() => onEph((from, k, d) => {
    if (k !== 'suika' || from !== oppId) return;
    const snap = cleanSnap(d); if (!snap) return;
    const fruits: DrawFruit[] = []; for (let i = 0; i < snap.f.length; i += 3) fruits.push({ x: snap.f[i], y: snap.f[i + 1], k: snap.f[i + 2] });
    setOppFruits(fruits);
  }), [oppId]);

  const dropNow = () => {
    const w = world.current, now = Date.now();
    if (w.over || timeUpRef.current || now - lastDrop.current < DROP_GAP_MS) return;
    lastDrop.current = now; shown.current = aim.current;
    sfx.tap(); drop(w, nextKind(state.seed, w.drops), aim.current);
  };
  const dropRef = useRef(dropNow);
  useEffect(() => { dropRef.current = dropNow; });
  // 끄는 동안 좌우 조준, 손을 떼면 떨어뜨리기 (화면 좌표 − 과일통 위치)
  const boxRef = useRef<ComponentRef<typeof View>>(null);
  const originX = useRef(0);
  const toX = (px: number) => Math.max(0, Math.min(BOX_W, ((px - originX.current) / boxW.current) * BOX_W));
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => { const px = e.nativeEvent.pageX; boxRef.current?.measureInWindow((x: number) => { originX.current = x; aim.current = toX(px); }); },
    onPanResponderMove: (_, g) => { aim.current = toX(g.moveX); },
    onPanResponderRelease: () => dropRef.current(),
  })).current;

  const w = world.current;
  const aiming = !w.over && !timeUp;
  const k = nextKind(state.seed, w.drops), r = RADIUS[k];
  const hx = Math.max(r, Math.min(BOX_W - r, shown.current));
  const upcoming = nextKind(state.seed, w.drops + 1);

  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 8 }}>
        <View style={[{ borderRadius: R['2xl'], backgroundColor: 'rgba(255,255,255,.85)', paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', minWidth: 72 }, SHADOW.soft]}>
          <T w="bold" style={{ fontSize: 11, color: C.inkMute }}>다음 과일</T>
          <Image source={fruitSrc(upcoming)} style={{ width: 36, height: 36 }} contentFit="contain" />
        </View>
        <View style={[{ flex: 1, borderRadius: R['2xl'], backgroundColor: 'rgba(255,255,255,.85)', paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' }, SHADOW.soft]}>
          <T w="bold" style={{ fontSize: 11, color: C.inkMute }}>내 점수</T>
          <T w="round" style={{ fontSize: 26, lineHeight: 30, color: C.lav500 }}>{String(me?.score ?? w.score)}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><T w="bold" style={{ fontSize: 11, color: C.inkMute }}>최고</T><Image source={fruitSrc(me?.best ?? 0)} style={{ width: 16, height: 16 }} /></View>
        </View>
        <View style={[{ borderRadius: R['2xl'], backgroundColor: 'rgba(255,255,255,.85)', padding: 6, alignItems: 'center' }, SHADOW.soft]}>
          <View style={{ width: 66, height: 92, borderRadius: 8, overflow: 'hidden' }}><Box fruits={oppFruits} scale={66 / BOX_W} /></View>
          <T w="bold" style={{ fontSize: 11, color: C.inkSoft, marginTop: 2 }}>{`상대 ${opp?.score ?? 0}${opp?.over ? ' · 끝' : ''}`}</T>
        </View>
      </View>
      <Fit aspect={BOX_W / BOX_H} max={360}>
        {(bw) => {
          boxW.current = bw;
          return (
            <View style={{ flex: 1 }}>
              <View ref={boxRef} {...pan.panHandlers} style={[{ flex: 1, borderRadius: R['3xl'], overflow: 'hidden', borderWidth: 3, borderColor: '#E8C79A' }, SHADOW.card]}
                onLayout={(e: LayoutChangeEvent) => { boxW.current = e.nativeEvent.layout.width; }}>
                <View pointerEvents="none" style={{ flex: 1 }}>
                  <Box fruits={w.fruits} scale={(bw - 6) / BOX_W} danger={w.dangerSince !== null} guide={aiming ? hx : undefined}
                    held={aiming ? { k, x: hx, dim: Date.now() - lastDrop.current < DROP_GAP_MS } : undefined} />
                </View>
              </View>
              {(w.over || me?.over) && (
                <View style={{ position: 'absolute', inset: 0, borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.7)', alignItems: 'center', justifyContent: 'center' }}>
                  <T w="round" style={{ fontSize: 26, color: C.peach400 }}>과일통이 꽉 찼어요!</T>
                  <T w="bold" style={{ fontSize: 13, color: C.inkSoft, marginTop: 4 }}>상대가 끝날 때까지 기다려요</T>
                </View>
              )}
            </View>
          );
        }}
      </Fit>
      <T w="bold" style={{ textAlign: 'center', fontSize: 13, color: C.inkSoft }}>좌우로 끌어서 조준하고 손을 떼면 떨어져요</T>
    </View>
  );
}
