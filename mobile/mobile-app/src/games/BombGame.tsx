// 폭탄 돌리기 — 웹 games/bomb/BombGame.tsx 를 RN으로 옮김
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { BOMB_ROUNDS, type BombState } from '@shared/games/bomb/engine';
import { Avatar } from '@/components/Avatar';
import { PopIn, Shake, T } from '@/components/ui';
import { IMG } from '@/design/assets';
import { C, R, SHADOW } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

/** 시간이 갈수록 빠르게 흔들리는 폭탄 */
function BombArt({ tension, size }: { tension: number; size: number }) {
  const rot = useRef(new Animated.Value(0)).current;
  const dur = Math.max(120, 600 - tension * 450);
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(rot, { toValue: -1, duration: dur / 4, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(rot, { toValue: 1, duration: dur / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(rot, { toValue: 0, duration: dur / 4, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]));
    loop.start(); return () => loop.stop();
  }, [dur, rot]);
  const rotate = rot.interpolate({ inputRange: [-1, 1], outputRange: ['-6deg', '6deg'] });
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ rotate }] }}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Ellipse cx={56} cy={110} rx={34} ry={6} fill="#3B3541" opacity={0.12} />
        <Circle cx={56} cy={70} r={36} fill="#3B3541" />
        <Circle cx={44} cy={58} r={9} fill="#fff" opacity={0.28} />
        <Rect x={66} y={28} width={18} height={16} rx={4} transform="rotate(40 75 36)" fill="#6E6775" />
        <Path d="M82 30c6-8 10-10 16-12" stroke="#B9871E" strokeWidth={3.5} fill="none" strokeLinecap="round" />
        <G>
          <Circle cx={100} cy={16} r={7} fill="#FF9B4A" /><Circle cx={100} cy={16} r={3.5} fill="#FFE27A" />
          <Path d="M100 4v-3M110 10l3-2M112 19l3 1M90 8l-3-2" stroke="#FF9B4A" strokeWidth={2.5} strokeLinecap="round" />
        </G>
      </Svg>
    </Animated.View>
  );
}

export function BombGame({ state, t, meId, oppId }: GameProps<BombState>) {
  const act = useRoom((s) => s.act);
  const players = useRoom((s) => s.room?.players ?? []);
  const me = players.find((p) => p.id === meId); const opp = players.find((p) => p.id === oppId);
  const mine = state.holder === meId;
  const tension = Math.min(1, Math.max(0, t - state.roundStart) / 22_000);
  const locked = t < (state.p[meId]?.lockUntil ?? 0);
  const [areaH, setAreaH] = useState(0);
  const bs = Math.max(60, Math.min(150, areaH * 0.9));
  // 폭탄이 내 쪽(아래)·상대 쪽(위)으로 이동
  const top = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(top, { toValue: mine ? Math.max(0, areaH - bs) : 0, duration: 500, easing: Easing.out(Easing.ease), useNativeDriver: true }).start(); }, [mine, areaH, bs, top]);

  if (state.phase === 'boom' || state.phase === 'done') {
    const loserMe = state.loser === meId;
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <PopIn k={state.round}><Image source={IMG.boom} style={{ width: 200, height: 200 }} contentFit="contain" accessibilityLabel="펑!" /></PopIn>
        <T w="round" style={{ fontSize: 26, textAlign: 'center' }}>{loserMe ? '내 손에서 터졌어요…' : `${opp?.nickname ?? '상대'}님 손에서 터졌어요!`}</T>
        <T w="bold" style={{ color: C.inkSoft }}>{`${loserMe ? '상대 +1' : '내가 +1'} · 라운드 ${state.round + 1}/${BOMB_ROUNDS}`}</T>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, gap: 8 }}>
      <T w="bold" style={{ textAlign: 'center', fontSize: 13, color: C.inkMute }}>{`라운드 ${state.round + 1} / ${BOMB_ROUNDS} · 언제 터질지 몰라요!`}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: mine ? 0.4 : 1 }}>
        {opp && <Avatar id={opp.avatar} size={40} />}<T w="bold" style={{ fontSize: 14 }}>{opp?.nickname}</T>
      </View>
      <View style={{ flex: 1, minHeight: 0 }} onLayout={(e) => setAreaH(e.nativeEvent.layout.height)}>
        {areaH > 0 && <Animated.View style={{ position: 'absolute', alignSelf: 'center', transform: [{ translateY: top }] }}><BombArt tension={tension} size={bs} /></Animated.View>}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: mine ? 1 : 0.4 }}>
        {me && <Avatar id={me.avatar} size={40} />}<T w="bold" style={{ fontSize: 14 }}>나</T>
      </View>
      {mine ? (
        <Shake k={locked ? state.taskSeq + 1 : 0}>
          <PopIn k={state.taskSeq} style={[{ borderRadius: R['3xl'], backgroundColor: C.white, padding: 16 }, SHADOW.card]}>
            <T w="bold" style={{ textAlign: 'center', color: C.inkSoft, fontSize: 14 }}>폭탄이 곧 터져요! 정답을 골라서 넘겨요</T>
            <T w="round" style={{ textAlign: 'center', fontSize: 34, lineHeight: 42, marginVertical: 2 }}>{`${state.task.text} = ?`}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {state.task.opts.map((o) => (
                <Pressable key={o} disabled={locked} onPress={() => { sfx.flip(); act({ choice: o }); }}
                  style={({ pressed }) => ({ flex: 1, height: 56, borderRadius: R['2xl'], backgroundColor: C.peach100, alignItems: 'center', justifyContent: 'center', opacity: locked ? 0.4 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                  <T w="heavy" style={{ fontSize: 24 }}>{String(o)}</T>
                </Pressable>
              ))}
            </View>
          </PopIn>
        </Shake>
      ) : (
        <View style={{ borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.7)', padding: 16, alignItems: 'center' }}>
          <T w="round" style={{ fontSize: 22 }}>{`휴~ 지금은 ${opp?.nickname ?? '상대'}님 차례`}</T>
          <T w="bold" style={{ color: C.inkSoft, fontSize: 14 }}>폭탄이 넘어오면 빨리 문제를 풀어서 넘겨요!</T>
        </View>
      )}
    </View>
  );
}
