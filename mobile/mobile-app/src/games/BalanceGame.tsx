// 밸런스 게임 — 웹 games/balance/BalanceGame.tsx 를 RN으로 옮김 (둘 다 고르면 공개 → 대화 → 다음 질문)
import { Pressable, View } from 'react-native';
import type { BalanceState } from '@shared/games/balance/engine';
import { Avatar } from '@/components/Avatar';
import { Button, PopIn, T } from '@/components/ui';
import { C, R } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

export function BalanceGame({ state, meId, oppId }: GameProps<BalanceState>) {
  const act = useRoom((s) => s.act);
  const players = useRoom((s) => s.room?.players ?? []);
  const me = players.find((p) => p.id === meId);
  const opp = players.find((p) => p.id === oppId);
  const q = state.qs[state.idx];
  const mine = state.votes[meId];
  const theirs = state.votes[oppId];
  const reveal = state.phase === 'reveal';
  const same = reveal && mine === theirs;
  if (!q) return null;

  const option = (v: 0 | 1, text: string) => {
    const picked = mine === v;
    const oppPicked = reveal && theirs === v;
    const tone = v === 0 ? { bg: '#EFEAFF', ring: '#8F7BEA', ink: '#5B47C2' } : { bg: '#FFEDE4', ring: '#FF9B6A', ink: '#C8562A' };
    return (
      <Pressable disabled={mine !== undefined || reveal} onPress={() => { sfx.tap(); act({ choice: v }); }}
        style={({ pressed }) => ({ flex: 1, minHeight: 0, borderRadius: R['3xl'], paddingHorizontal: 20, paddingVertical: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: tone.bg, borderWidth: picked || oppPicked ? 3 : 0, borderColor: tone.ring, opacity: mine !== undefined && !picked && !oppPicked ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
        <T w="round" style={{ fontSize: 22, color: tone.ink }}>{v === 0 ? 'A' : 'B'}</T>
        <T w="heavy" style={{ marginTop: 8, fontSize: 18, lineHeight: 26, textAlign: 'center' }}>{text}</T>
        {(picked || oppPicked) && (
          <View style={{ position: 'absolute', top: 10, right: 10, flexDirection: 'row' }}>
            {picked && me && <View style={{ borderRadius: 999, borderWidth: 2, borderColor: C.white }}><Avatar id={me.avatar} size={30} /></View>}
            {oppPicked && opp && <View style={{ marginLeft: -8, borderRadius: 999, borderWidth: 2, borderColor: C.white }}><Avatar id={opp.avatar} size={30} /></View>}
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        <View style={{ borderRadius: 999, backgroundColor: 'rgba(255,255,255,.8)', paddingHorizontal: 10, paddingVertical: 2 }}><T w="bold" style={{ fontSize: 12, color: C.inkSoft }}>{q.cat}</T></View>
        <T w="bold" style={{ fontSize: 13, color: C.inkMute }}>{`질문 ${state.idx + 1} / ${state.qs.length}`}</T>
      </View>
      <PopIn k={state.idx} style={{ flex: 1, gap: 8 }}>
        {option(0, q.a)}
        <T w="round" style={{ textAlign: 'center', fontSize: 18, color: C.inkMute }}>VS</T>
        {option(1, q.b)}
      </PopIn>
      <View style={{ minHeight: 96, justifyContent: 'flex-end' }}>
        {reveal ? (
          <View>
            <T w="round" style={{ textAlign: 'center', fontSize: 20, color: same ? C.lav500 : C.peach400 }}>{same ? '같은 선택! 💕' : '서로 달라요! 🔥'}</T>
            <T w="bold" style={{ textAlign: 'center', fontSize: 13, color: C.inkSoft, marginTop: 2 }}>{same ? '통했다! 왜 골랐는지 얘기해봐요' : '왜 그걸 골랐는지 서로 물어봐요'}</T>
            <Button style={{ marginTop: 8 }} onPress={() => act({ choice: -1 })}>{state.idx + 1 >= state.qs.length ? '결과 보기' : '다음 질문 →'}</Button>
          </View>
        ) : (
          <View style={{ borderRadius: R['2xl'], backgroundColor: 'rgba(255,255,255,.8)', paddingHorizontal: 16, paddingVertical: 12 }}>
            <T w="bold" style={{ textAlign: 'center', fontSize: 14, color: C.inkSoft }}>
              {mine === undefined ? '둘 중 하나를 골라요! 시간 제한은 없어요' : theirs === undefined ? `${opp?.nickname ?? '상대'}님이 고르는 중…` : '공개!'}
            </T>
          </View>
        )}
      </View>
    </View>
  );
}
