// 다른 그림 찾기 — 웹 games/spot/SpotGame.tsx 를 RN으로 옮김
// 손가락 크기만큼 가까운 정답으로 보정(snapTap)·판정은 웹 엔진 그대로
import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { markSpotPlayed, puzzleOf, snapTap, type SpotState } from '@shared/games/spot/engine';
import { PopIn, Shake, T } from '@/components/ui';
import { C, R, SHADOW } from '@/design/theme';
import { useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

export function SpotGame({ state, t, meId }: GameProps<SpotState>) {
  const act = useRoom((s) => s.act);
  const pz = puzzleOf(state);
  useEffect(() => { markSpotPlayed(state.puzzle); }, [state.puzzle]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [miss, setMiss] = useState<{ id: number; x: number; y: number } | null>(null);
  const [shake, setShake] = useState(0);
  const refs = [useRef<ComponentRef<typeof View>>(null), useRef<ComponentRef<typeof View>>(null)];

  const lastT = useRef(state.last?.t ?? -1);
  useEffect(() => {
    const l = state.last;
    if (!l || l.t === lastT.current) return;
    lastT.current = l.t;
    if (l.idx < 0 && l.pid === meId) { setShake((x) => x + 1); const id = l.t; setMiss({ id, x: l.x, y: l.y }); setTimeout(() => setMiss((m) => (m?.id === id ? null : m)), 900); }
  }, [state.last, meId]);

  // 세로 2단 vs 가로 2단 중 그림이 더 크게 보이는 배치
  const gap = 10, ar = pz.aspect;
  const stackedW = Math.min(box.w, ((box.h - gap) / 2) * ar);
  const sideW = Math.min((box.w - gap) / 2, box.h * ar);
  const side = sideW > stackedW;
  const pw = Math.floor(side ? sideW : stackedW), ph = Math.floor(pw / ar);
  const locked = t < (state.p[meId]?.lockUntil ?? 0);
  const total = pz.diffs.length;
  const foundN = Object.keys(state.found).length;
  const mx = (x: number) => (state.mirror ? 1 - x : x); // 화면 좌표 ↔ 원본 좌표

  const tap = (k: number, px: number, py: number) => {
    if (locked) { setShake((x) => x + 1); return; }
    refs[k].current?.measureInWindow((bx: number, by: number, bw: number, bh: number) => {
      const sx = (px - bx) / bw, y = (py - by) / bh;
      if (sx < 0 || sx > 1 || y < 0 || y > 1) return;
      act(snapTap(state, mx(sx), y, bw, bh));
    });
  };

  const panel = (k: number, src: string, label: string) => (
    <Pressable ref={refs[k]} onPress={(e) => tap(k, e.nativeEvent.pageX, e.nativeEvent.pageY)} accessibilityLabel={`${label} 그림에서 다른 곳 누르기`}
      style={[{ width: pw, height: ph, borderRadius: R['2xl'], overflow: 'hidden', backgroundColor: C.white }, SHADOW.card]}>
      <Image source={src} style={{ width: '100%', height: '100%', transform: state.mirror ? [{ scaleX: -1 }] : undefined }} contentFit="fill" />
      {pz.diffs.map((d, i) => {
        const who = state.found[i];
        if (who === undefined) return null;
        const color = who === meId ? '#8F7BEA' : '#FF8A4C';
        return (
          <PopIn key={i} k={i} style={{ position: 'absolute', left: mx(d.x) * pw - 18, top: d.y * ph - 18 }}>
            <Svg width={36} height={36} viewBox="0 0 32 32">
              <Path d="M7 16.5l6 6L25.5 9" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
              <Path d="M7 16.5l6 6L25.5 9" fill="none" stroke={color} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </PopIn>
        );
      })}
      {miss && (
        <View pointerEvents="none" style={{ position: 'absolute', left: mx(miss.x) * pw - 18, top: miss.y * ph - 18 }}>
          <Svg width={36} height={36} viewBox="0 0 24 24"><Path d="M6 6l12 12M18 6L6 18" stroke="#fff" strokeWidth={6} strokeLinecap="round" /><Path d="M6 6l12 12M18 6L6 18" stroke="#E5483D" strokeWidth={3.2} strokeLinecap="round" /></Svg>
        </View>
      )}
      {locked && <View pointerEvents="none" style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(255,255,255,.25)' }} />}
    </Pressable>
  );

  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>{pz.title}</T>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {pz.diffs.map((_, i) => {
            const who = state.found[i];
            return <View key={i} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: who === undefined ? '#E7E1F5' : who === meId ? '#8F7BEA' : '#FF8A4C' }} />;
          })}
        </View>
        <T w="heavy" style={{ fontSize: 13 }}>{`${foundN}/${total}`}</T>
      </View>
      <View style={{ flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {box.w > 0 && (
          <Shake k={shake} style={{ flexDirection: side ? 'row' : 'column', alignItems: 'center', gap }}>
            {panel(0, pz.a, '위쪽')}
            {panel(1, pz.b, '아래쪽')}
          </Shake>
        )}
      </View>
      <T w="bold" style={{ textAlign: 'center', fontSize: 13, color: C.inkSoft }}>
        {locked ? '앗, 틀렸어요! 잠깐만 기다려요…' : '두 그림에서 다른 곳을 먼저 누르면 +1 · 어느 쪽을 눌러도 돼요'}
      </T>
    </View>
  );
}
