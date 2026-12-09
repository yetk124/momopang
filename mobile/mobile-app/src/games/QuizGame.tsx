// 스피드 퀴즈 — 웹 games/quiz/QuizGame.tsx 를 RN으로 옮김
import { Pressable, View } from 'react-native';
import type { QuizState } from '@shared/games/quiz/engine';
import { PopIn, T } from '@/components/ui';
import { C, R, SHADOW } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

export function QuizGame({ state, t, meId, oppId }: GameProps<QuizState>) {
  const act = useRoom((s) => s.act);
  const players = useRoom((s) => s.room?.players ?? []);
  const name = (id: string) => (id === meId ? '내가' : `${players.find((p) => p.id === id)?.nickname ?? '상대'}님이`);
  const q = state.qs[state.idx];
  const mine = state.answers[meId]; const opp = state.answers[oppId];
  const reveal = state.phase !== 'ask';
  const ready = t >= state.askAt;
  if (!q) return null;
  return (
    <View style={{ flex: 1, gap: 12 }}>
      <T w="bold" style={{ textAlign: 'center', fontSize: 13, color: C.inkMute }}>{`문제 ${state.idx + 1} / ${state.qs.length}`}</T>
      <PopIn k={state.idx} style={[{ borderRadius: R['3xl'], backgroundColor: C.white, paddingHorizontal: 20, paddingVertical: 28, alignItems: 'center' }, SHADOW.card]}>
        {ready && q.cat ? <View style={{ marginBottom: 6, borderRadius: 999, backgroundColor: C.lav50, paddingHorizontal: 10, paddingVertical: 2 }}><T w="bold" style={{ fontSize: 12, color: C.lav500 }}>{q.cat}</T></View> : null}
        <T w="heavy" style={{ fontSize: 22, lineHeight: 30, textAlign: 'center' }}>{ready ? q.q : '준비…'}</T>
      </PopIn>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {q.opts.map((o, i) => {
          const isAns = i === q.a;
          const pickedMe = mine?.choice === i, pickedOpp = opp?.choice === i;
          let bg: string = C.white, fg: string = C.ink, border = 0, bc: string = 'transparent';
          if (reveal && isAns) { bg = C.mint300; border = 3; bc = C.mint500; }
          else if (pickedMe && !mine.ok) { bg = '#FFE4E1'; fg = '#C9433A'; }
          else if (pickedMe) bg = C.lav200;
          return (
            <Pressable key={i} disabled={!ready || reveal || !!mine} onPress={() => { sfx.tap(); act({ choice: i }); }}
              style={({ pressed }) => [{ width: '48%', flexGrow: 1, minHeight: 72, borderRadius: R['2xl'], paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, borderWidth: border, borderColor: bc, transform: [{ scale: pressed ? 0.95 : 1 }] }, SHADOW.soft]}>
              <T w="heavy" style={{ fontSize: 18, color: fg, textAlign: 'center' }}>{o}</T>
              {reveal && pickedOpp && <View style={{ position: 'absolute', top: -8, right: -4, backgroundColor: C.peach400, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><T w="heavy" style={{ fontSize: 11, color: C.white }}>상대</T></View>}
              {pickedMe && <View style={{ position: 'absolute', top: -8, left: -4, backgroundColor: C.lav500, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><T w="heavy" style={{ fontSize: 11, color: C.white }}>나</T></View>}
            </Pressable>
          );
        })}
      </View>
      <View style={{ height: 40, alignItems: 'center', justifyContent: 'center' }}>
        {reveal ? (
          <PopIn k={state.idx} style={{ borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: state.winner === meId ? C.lav100 : state.winner ? C.peach100 : C.white }}>
            <T w="heavy" style={{ fontSize: 15, color: state.winner === meId ? C.lav600 : state.winner ? C.ink : C.inkSoft }}>{state.winner ? `${name(state.winner)} 먼저 맞혔어요! +1` : `정답은 ${q.opts[q.a]}`}</T>
          </PopIn>
        ) : mine && !mine.ok ? <T w="bold" style={{ fontSize: 14, color: '#C9433A' }}>땡! 이번 문제는 끝까지 못 골라요</T> : null}
      </View>
      <View style={{ marginTop: 'auto', alignSelf: 'center', borderRadius: R['2xl'], backgroundColor: C.butter100, paddingHorizontal: 16, paddingVertical: 10 }}>
        <T w="bold" style={{ fontSize: 14 }}>정답을 빠르게 선택하세요! 먼저 맞힌 사람만 +1</T>
      </View>
    </View>
  );
}
