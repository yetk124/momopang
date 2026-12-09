// 끝말잇기 — 웹 games/word/WordGame.tsx 를 RN으로 옮김 (사전 검사는 웹 lib/dict 그대로)
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { TURN_MS, allowedStarts, type WordState } from '@shared/games/word/engine';
import { checkWord } from '@shared/lib/dict';
import { filterWordInput, filterWordTyping } from '@shared/net/validate';
import { PopIn, T } from '@/components/ui';
import { C, F, R } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

export function WordGame({ state, t, meId }: GameProps<WordState>) {
  const act = useRoom((s) => s.act);
  const oppName = useRoom((s) => s.room?.players.find((p) => p.id !== meId)?.nickname ?? '상대');
  const [text, setText] = useState('');
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const myTurn = state.turn === meId;
  const left = Math.max(0, TURN_MS - (t - state.turnStart));
  const starts = allowedStarts(state);
  const [checking, setChecking] = useState(false);
  const [local, setLocal] = useState<{ text: string; at: number } | null>(null);
  const submit = async () => {
    const w = filterWordInput(text);
    if (!w || !myTurn || checking) return;
    if (!/^[가-힣]{2,8}$/.test(w) || !starts.includes(w[0]) || state.used.includes(w)) { act({ word: w }); setText(''); return; }
    setChecking(true);
    const ok = await checkWord(w);
    setChecking(false);
    if (ok === false) { sfx.error(); setLocal({ text: `'${w}'은(는) 사전에 없는 단어예요`, at: Date.now() }); return; }
    sfx.pop(); act({ word: w }); setText(''); setLocal(null);
  };
  useEffect(() => { if (!local) return; const id = setTimeout(() => setLocal(null), 2200); return () => clearTimeout(id); }, [local]);
  useEffect(() => { setLocal(null); }, [state.turn]);
  useEffect(() => { setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50); }, [state.chain.length]);
  const fl0 = state.flash && t - state.flash.t < 2200 && (!state.flash.bad || state.flash.pid === meId) ? state.flash : null;
  const fl = local ? { pid: meId, text: local.text, t: 0, bad: true } : fl0;
  const barColor = left > 7000 ? C.butter400 : left > 5000 ? C.mint500 : left < 3000 ? C.apple : C.lav300;

  return (
    <View style={{ flex: 1, gap: 8 }}>
      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} ref={list} style={{ flex: 1, borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.6)' }} contentContainerStyle={{ padding: 12, gap: 8 }}>
        {state.chain.map((c, i) => c.start ? (
          <View key={i} style={{ alignSelf: 'center', marginVertical: 4, borderRadius: 999, backgroundColor: C.butter100, paddingHorizontal: 12, paddingVertical: 4 }}>
            <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>{`${i === 0 ? '시작 단어' : '새 출발'} · `}<T w="heavy">{c.word}</T></T>
          </View>
        ) : (
          <PopIn key={i} k={i} style={{ flexDirection: c.pid === meId ? 'row-reverse' : 'row', alignSelf: c.pid === meId ? 'flex-end' : 'flex-start', alignItems: 'flex-end', gap: 6 }}>
            <View style={{ maxWidth: 220, borderRadius: R['2xl'], paddingHorizontal: 16, paddingVertical: 8, backgroundColor: c.pid === meId ? C.lav200 : C.peach200, borderBottomRightRadius: c.pid === meId ? 6 : R['2xl'], borderBottomLeftRadius: c.pid === meId ? R['2xl'] : 6 }}>
              <T w="heavy" style={{ fontSize: 18 }}>{c.word}</T>
            </View>
            {c.pts !== undefined && (
              <View style={{ gap: 2, alignItems: c.pid === meId ? 'flex-end' : 'flex-start' }}>
                {!!c.speed && <View style={{ borderRadius: 999, backgroundColor: C.butter300, paddingHorizontal: 6 }}><T w="heavy" style={{ fontSize: 11 }}>{`${c.speed === 2 ? '번개' : '빠름'} +${c.speed}`}</T></View>}
                {!!c.len && <View style={{ borderRadius: 999, backgroundColor: C.mint300, paddingHorizontal: 6 }}><T w="heavy" style={{ fontSize: 11 }}>{`${c.word.length}글자 +${c.len}`}</T></View>}
                <T w="heavy" style={{ fontSize: 13, color: C.inkSoft }}>{`+${c.pts}`}</T>
              </View>
            )}
          </PopIn>
        ))}
      </ScrollView>
      <View style={{ height: 28, alignItems: 'center', justifyContent: 'center' }}>
        {fl ? (
          <View style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: fl.bad ? '#FFE4E1' : C.butter100 }}>
            <T w="bold" style={{ fontSize: 13, color: fl.bad ? '#C9433A' : C.ink }}>{fl.bad ? fl.text : `${fl.pid === meId ? '내가' : oppName + '님이'} 못 이었어요! 상대 +2`}</T>
          </View>
        ) : myTurn ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <T w="bold" style={{ fontSize: 14, color: C.inkSoft }}>내 차례 · <T w="heavy" style={{ fontSize: 17, color: C.lav500 }}>{starts.join(' / ')}</T>(으)로 시작</T>
            {left > 7000 ? <View style={{ borderRadius: 999, backgroundColor: C.butter300, paddingHorizontal: 8 }}><T w="bold" style={{ fontSize: 12 }}>번개 +2</T></View>
              : left > 5000 ? <View style={{ borderRadius: 999, backgroundColor: C.mint300, paddingHorizontal: 8 }}><T w="bold" style={{ fontSize: 12 }}>빠름 +1</T></View> : null}
          </View>
        ) : <T w="bold" style={{ fontSize: 14, color: C.inkSoft }}>{`${oppName}님 차례…`}</T>}
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: C.white, overflow: 'hidden' }}>
        <View style={{ height: '100%', width: `${(left / TURN_MS) * 100}%`, backgroundColor: barColor }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={text} onChangeText={(v) => setText(filterWordTyping(v))} editable={myTurn} maxLength={8} autoCorrect={false} autoCapitalize="none"
          returnKeyType="send" onSubmitEditing={() => void submit()} blurOnSubmit={false} placeholder={myTurn ? `${starts[0]}…` : '상대 차례예요'} placeholderTextColor={C.inkMute}
          style={{ flex: 1, minWidth: 0, height: 48, borderRadius: R['2xl'], backgroundColor: myTurn ? C.white : 'rgba(255,255,255,.6)', borderWidth: 1, borderColor: C.lav100, paddingHorizontal: 16, fontSize: 17, fontFamily: F.bold, color: C.ink }} />
        <Pressable disabled={!myTurn || !text.trim() || checking} onPress={() => void submit()} accessibilityLabel={checking ? '사전 확인 중' : '보내기'}
          style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: !myTurn || !text.trim() ? C.lav200 : C.lav400 }}>
          {checking ? <ActivityIndicator color={C.white} /> : <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"><Path d="M5 12h14M13 6l6 6-6 6" /></Svg>}
        </Pressable>
      </View>
    </View>
  );
}
