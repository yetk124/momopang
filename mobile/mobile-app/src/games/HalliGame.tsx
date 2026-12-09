// 과일땡(할리갈리) — 웹 games/halli/HalliGame.tsx 를 RN으로 옮김
// 종 누른 시각은 방장 시계 기준(nowGameMs)으로 보내서 공정하게 판정 (웹과 같은 방식)
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { HALLI_CARDS } from '@shared/games/halli/cards';
import { AUTO_FLIP_MS, FRUITS, visibleTop, type Card, type HalliState } from '@shared/games/halli/engine';
import { PopIn, T } from '@/components/ui';
import { C, R, SHADOW } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { nowGameMs, useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

function FruitCard({ card, k, fresh, h }: { card: Card | null; k: number; fresh?: boolean; h: number }) {
  if (!card) return <View style={{ height: h, aspectRatio: 3 / 4, alignSelf: 'center', borderRadius: R['2xl'], borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,.8)', alignItems: 'center', justifyContent: 'center' }}><T w="bold" style={{ fontSize: 13, color: C.inkMute }}>빈 자리</T></View>;
  return (
    <PopIn k={k} style={{ height: h, aspectRatio: 3 / 4, alignSelf: 'center', borderRadius: 14, borderWidth: fresh ? 4 : 0, borderColor: C.butter400 }}>
      <Image source={HALLI_CARDS[card.f][card.n - 1]} style={{ width: '100%', height: '100%' }} contentFit="contain" accessibilityLabel={`${FRUITS[card.f]} ${card.n}개`} />
    </PopIn>
  );
}

function Bell({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * (110 / 120)} viewBox="0 0 120 110">
      <Ellipse cx={60} cy={100} rx={44} ry={7} fill="#3B3541" opacity={0.12} />
      <Path d="M60 10c-4 0-6 3-6 6v3C38 22 30 36 30 54c0 14-4 22-12 28v6h84v-6c-8-6-12-14-12-28 0-18-8-32-24-35v-3c0-3-2-6-6-6z" fill="#FFCF4D" stroke="#B9871E" strokeWidth={3} strokeLinejoin="round" />
      <Path d="M42 34c-5 6-7 14-7 22" stroke="#FFF1BF" strokeWidth={6} strokeLinecap="round" fill="none" />
      <Rect x={14} y={84} width={92} height={10} rx={5} fill="#F2B43A" stroke="#B9871E" strokeWidth={3} />
      <Circle cx={60} cy={98} r={7} fill="#F2B43A" stroke="#B9871E" strokeWidth={3} />
    </Svg>
  );
}

export function HalliGame({ state, t, meId, oppId }: GameProps<HalliState>) {
  const act = useRoom((s) => s.act);
  const players = useRoom((s) => s.room?.players ?? []);
  const { height } = useWindowDimensions();
  const name = (id: string) => (id === meId ? '내가' : `${players.find((p) => p.id === id)?.nickname ?? '상대'}님이`);
  const bellKey = useRef(state.bell?.t ?? -1);
  const [banner, setBanner] = useState<{ text: string; ok: boolean; id: number } | null>(null);
  useEffect(() => {
    const b = state.bell;
    if (b && b.t !== bellKey.current) {
      bellKey.current = b.t;
      setBanner({ id: b.t, ok: b.ok, text: b.ok ? `${name(b.pid)} 먼저 쳤어요! ${FRUITS[b.fruit]} 5개 +1` : `${name(b.pid)} 잘못 쳤어요 −1` });
      const id = b.t; setTimeout(() => setBanner((x) => (x?.id === id ? null : x)), 1400);
    }
  }, [state.bell]); // eslint-disable-line react-hooks/exhaustive-deps
  // 카드는 revealAt 시각에 두 사람 화면에 동시에 나타나요
  const revealed = t >= state.revealAt;
  const top = visibleTop(state, t);
  const fresh = revealed && state.lastBy && t < state.revealAt + 900 ? state.lastBy : null;
  const cardKey = (id: string) => (state.decks[id]?.length ?? 0) + (!revealed && state.lastBy === id ? 1 : 0);
  const myTurn = state.turn === meId && t >= state.pauseUntil && !state.judge && state.decks[meId]?.length > 0;
  const autoPct = Math.max(0, Math.min(100, ((t - state.lastFlip) / AUTO_FLIP_MS) * 100));
  const locked = t < (state.p[meId]?.lockUntil ?? 0);
  const cardH = Math.min(height * 0.22, 200);
  const bellSize = Math.min(height * 0.17, 160);

  // 종 흔들기
  const ring = useRef(new Animated.Value(0)).current;
  const hit = () => {
    if (locked) return;
    ring.setValue(0);
    Animated.sequence([-14, 12, -8, 5, 0].map((v) => Animated.timing(ring, { toValue: v, duration: 90, useNativeDriver: true }))).start();
    sfx.bell(); act({ type: 'bell', ct: Math.round(nowGameMs()) });
  };
  const rotate = ring.interpolate({ inputRange: [-14, 14], outputRange: ['-14deg', '14deg'] });

  const side = (id: string, mine?: boolean) => (
    <View style={{ flex: 1, borderRadius: R['3xl'], padding: 12, gap: 8, backgroundColor: mine ? C.peach100 : C.lav100, borderWidth: state.turn === id ? 3 : 0, borderColor: mine ? C.peach400 : C.lav300 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T w="heavy" style={{ fontSize: 13 }}>{mine ? '내 카드' : '상대방 카드'}</T>
        <T w="heavy" style={{ fontSize: 13, color: C.inkSoft }}>{`덱 ${state.decks[id]?.length ?? 0}`}</T>
      </View>
      <FruitCard card={top[id]} k={cardKey(id)} fresh={fresh === id} h={cardH} />
    </View>
  );

  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>{side(meId, true)}{side(oppId)}</View>
      <View style={{ height: 36, alignItems: 'center', justifyContent: 'center' }}>
        {banner ? (
          <PopIn k={banner.id} style={{ borderRadius: 999, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: banner.ok ? C.mint100 : '#FFE4E1' }}>
            <T w="heavy" style={{ fontSize: 14, color: banner.ok ? '#3E8A32' : '#C9433A' }}>{banner.text}</T>
          </PopIn>
        ) : state.flips === 0 && t < state.pauseUntil ? <T w="bold" style={{ color: C.inkSoft }}>준비…</T>
          : <View style={{ width: 160, height: 6, borderRadius: 3, backgroundColor: C.white, overflow: 'hidden' }}><View style={{ height: '100%', width: `${autoPct}%`, backgroundColor: C.lav300 }} /></View>}
      </View>
      <Pressable onPressIn={hit} accessibilityLabel="종 치기"
        style={({ pressed }) => ({ alignSelf: 'center', width: bellSize, height: bellSize, alignItems: 'center', justifyContent: 'center', opacity: locked ? 0.5 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
        <View style={{ position: 'absolute', inset: 12, borderRadius: bellSize, backgroundColor: C.butter100 }} />
        <Animated.View style={{ transform: [{ rotate }] }}><Bell size={bellSize * 0.82} /></Animated.View>
      </Pressable>
      <T w="bold" style={{ textAlign: 'center', fontSize: 15 }}>같은 과일이 <T w="heavy" style={{ color: C.apple }}>5개</T>가 되면 종을 눌러요!</T>
      <Pressable disabled={!myTurn} onPress={() => { sfx.flip(); act({ type: 'flip' }); }}
        style={[{ marginTop: 'auto', height: 56, borderRadius: R['2xl'], alignItems: 'center', justifyContent: 'center', backgroundColor: myTurn ? C.peach400 : 'rgba(255,255,255,.7)' }, myTurn && SHADOW.pop]}>
        <T w="heavy" style={{ fontSize: 16, color: myTurn ? C.white : C.inkMute }}>{myTurn ? '내 차례! 카드 뒤집기' : state.decks[meId]?.length ? '상대 차례예요' : '내 카드를 다 썼어요'}</T>
      </Pressable>
    </View>
  );
}
