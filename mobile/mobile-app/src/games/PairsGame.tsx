// 짝 맞추기 — 웹 games/pairs/PairsGame.tsx 를 RN으로 옮김 (카드 이미지는 웹 cards.ts 그대로)
import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';
import { CARD_BACK, CARD_FACES } from '@shared/games/pairs/cards';
import { PAIRS, TURN_MS, type PairsState } from '@shared/games/pairs/engine';
import { Fit, PopIn, T } from '@/components/ui';
import { C, R, SHADOW } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

export function PairsGame({ state, t, meId, oppId }: GameProps<PairsState>) {
  const act = useRoom((s) => s.act);
  const oppName = useRoom((s) => s.room?.players.find((p) => p.id === oppId)?.nickname ?? '상대');
  const myTurn = state.turn === meId;
  const waiting = state.open.length === 2;
  const peeking = t < (state.peekUntil ?? 0);
  const left = Math.max(0, TURN_MS - (t - state.turnStart));
  const found = Object.keys(state.owner).length / 2;
  const status = peeking ? '잘 봐두세요! 👀' : t < state.turnStart ? '곧 시작해요' : waiting
    ? (state.last && !state.last.ok ? '아쉽! 차례가 넘어가요' : '…')
    : myTurn ? (state.streak > 0 ? `연속 ${state.streak}번째! 한 번 더` : '내 차례! 두 장을 뒤집어요') : `${oppName}님 차례 · 잘 봐두세요`;
  const active = myTurn && !waiting;

  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        <T w="bold" style={{ fontSize: 13, color: C.inkMute }}>남은 짝 <T w="heavy">{String(PAIRS - found)}</T></T>
        <T w="bold" style={{ fontSize: 13, color: C.inkMute }}>{`시도 · 나 ${state.p[meId]?.attempts ?? 0} / 상대 ${state.p[oppId]?.attempts ?? 0}`}</T>
      </View>
      <View style={[{ borderRadius: R['2xl'], paddingHorizontal: 16, paddingVertical: 10, backgroundColor: active ? C.lav400 : C.peach100 }, active && SHADOW.pop]}>
        <T w="heavy" style={{ fontSize: 15, textAlign: 'center', color: active ? C.white : C.ink }}>{status}</T>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: C.white, overflow: 'hidden' }}>
        <View style={{ height: '100%', backgroundColor: myTurn ? C.lav400 : C.peach400, width: waiting || t < state.turnStart ? '0%' : `${(Math.min(left, TURN_MS) / TURN_MS) * 100}%` }} />
      </View>
      <Fit aspect={0.62} max={320}>
        {(w) => {
          const cw = (w - 3 * 8) / 4;
          return (
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignContent: 'center' }}>
              {state.board.map((face, i) => {
                const own = state.owner[i];
                const isOpen = state.open.includes(i);
                const up = !!own || isOpen || peeking;
                const wrong = isOpen && waiting && !own;
                const ring = own ? (own === meId ? C.lav500 : C.peach400) : wrong ? '#E5483D' : isOpen ? C.butter400 : null;
                return (
                  <Pressable key={i} disabled={!myTurn || waiting || up} onPressIn={() => { sfx.flip(); act({ cell: i }); }}
                    style={({ pressed }) => ({ width: cw, aspectRatio: 3 / 4, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                    <PopIn k={up ? 'f' : 'b'} style={{ flex: 1 }}>
                      <Image source={up ? CARD_FACES[state.faces[face]] : CARD_BACK} style={{ width: '100%', height: '100%', opacity: !up && !myTurn ? 0.85 : 1 }} contentFit="contain" />
                      {up && ring && <View style={{ position: 'absolute', inset: 0, borderRadius: 14, borderWidth: 3, borderColor: ring }} />}
                      {own && <View style={{ position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: own === meId ? C.lav500 : C.peach400 }}><T w="heavy" style={{ fontSize: 13, color: C.white }}>✓</T></View>}
                    </PopIn>
                  </Pressable>
                );
              })}
            </View>
          );
        }}
      </Fit>
      <View style={{ alignSelf: 'center', borderRadius: R['2xl'], backgroundColor: C.lav50, paddingHorizontal: 16, paddingVertical: 10 }}>
        <T w="bold" style={{ fontSize: 13, color: C.lav600, textAlign: 'center' }}>짝 +10 · 연속으로 맞히면 +5씩 더 · 틀리면 상대 차례</T>
      </View>
    </View>
  );
}
