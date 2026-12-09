// 그림 맞히기 — 웹 games/draw/DrawGame.tsx 를 RN으로 옮김
// 웹 canvas 대신 react-native-svg 경로로 그림. 획은 eph('stroke')로 실시간 전송 (웹과 같은 형식이라 웹↔앱 호환)
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, Pressable, TextInput, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { ROUNDS, ROUND_MS, chosung, type DrawState } from '@shared/games/draw/engine';
import { cleanStroke, filterGuessInput } from '@shared/net/validate';
import { PopIn, T } from '@/components/ui';
import { C, F, R, SHADOW } from '@/design/theme';
import { sfx } from '@/lib/sound';
import { onEph, useRoom } from '@/store/room';
import type { GameProps } from './OmokGame';

const COLORS = ['#3B3541', '#F2554A', '#FFCF4D', '#6CBF5B', '#5F8EF2', '#A897F5'];
const SIZES = [3, 6, 12];
interface Stroke { sid: string; color: string; size: number; pts: number[]; fill?: boolean }

/** 0~1 좌표 → SVG 경로 */
const toPath = (pts: number[], W: number) => {
  if (pts.length < 2) return '';
  let d = `M${pts[0] * W} ${pts[1] * W}`;
  if (pts.length === 2) d += ` L${pts[0] * W + 0.1} ${pts[1] * W}`;
  for (let i = 2; i < pts.length; i += 2) d += ` L${pts[i] * W} ${pts[i + 1] * W}`;
  return d;
};

export function DrawGame({ state, t, meId }: GameProps<DrawState>) {
  const act = useRoom((s) => s.act);
  const eph = useRoom((s) => s.eph);
  const players = useRoom((s) => s.room?.players ?? []);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.nickname ?? '상대';
  const drawing = state.drawer === meId;
  const strokes = useRef(new Map<string, Stroke>());
  const [, setVer] = useState(0);
  const bump = () => setVer((v) => v + 1);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(1);
  const [eraser, setEraser] = useState(false);
  const [guess, setGuess] = useState('');
  const [W, setW] = useState(0);
  const pad = useRef<ComponentRef<typeof View>>(null);

  // 그리기 중 필요한 값 (PanResponder 콜백용)
  const live = useRef({ round: state.round, drawing, phase: state.phase, color, size, eraser, W: 0, origin: { x: 0, y: 0 }, cur: null as { s: Stroke; sent: number } | null, timer: null as ReturnType<typeof setInterval> | null });
  useEffect(() => { Object.assign(live.current, { round: state.round, drawing, phase: state.phase, color, size, eraser, W }); });

  // 라운드 변경/전체 지우기
  useEffect(() => { strokes.current.clear(); bump(); }, [state.round, state.clearSeq]);
  // 상대 획 수신
  useEffect(() => onEph((from, k, d) => {
    if (from === meId) return;
    if (k === 'clear' && typeof d === 'object' && d !== null && 'round' in d && (d as { round: number }).round === live.current.round) { strokes.current.clear(); bump(); return; }
    if (k !== 'stroke') return;
    const st = cleanStroke(d);
    if (!st || st.round !== live.current.round || st.fill) return; // 페인트통(채우기)은 앱에서 아직 미지원
    const s = strokes.current.get(st.sid);
    if (s) { if (s.pts.length < 6000) s.pts.push(...st.pts); }
    else if (strokes.current.size < 400) strokes.current.set(st.sid, { sid: st.sid, color: st.color, size: st.size, pts: [...st.pts] });
    bump();
  }), [meId]);

  const flush = (done = false) => {
    const c = live.current.cur; if (!c) return;
    if (!done && c.sent >= c.s.pts.length) return;
    eph('stroke', { round: live.current.round, sid: c.s.sid, color: c.s.color, size: c.s.size, pts: c.s.pts.slice(c.sent), done });
    c.sent = c.s.pts.length;
  };
  const flushRef = useRef(flush);
  useEffect(() => { flushRef.current = flush; });
  const pos = (px: number, py: number) => {
    const { origin, W: w } = live.current;
    return [Math.max(0, Math.min(1, (px - origin.x) / w)), Math.max(0, Math.min(1, (py - origin.y) / w))];
  };
  const end = () => { const L = live.current; if (!L.cur) return; if (L.timer) clearInterval(L.timer); flushRef.current(true); L.cur = null; };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => live.current.drawing && live.current.phase === 'draw',
    onMoveShouldSetPanResponder: () => live.current.drawing && live.current.phase === 'draw',
    onPanResponderGrant: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      pad.current?.measureInWindow((x: number, y: number) => {
        const L = live.current; L.origin = { x, y };
        const s: Stroke = { sid: `${meId}-${Date.now()}`, color: L.eraser ? '#FFFFFF' : L.color, size: L.eraser ? 26 : SIZES[L.size], pts: pos(pageX, pageY) };
        strokes.current.set(s.sid, s); L.cur = { s, sent: 0 }; bump();
        L.timer = setInterval(() => flushRef.current(), 60);
      });
    },
    onPanResponderMove: (_, g) => {
      const c = live.current.cur; if (!c) return;
      const [x, y] = pos(g.moveX, g.moveY); const p = c.s.pts;
      if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) > 0.004) { p.push(x, y); bump(); }
    },
    onPanResponderRelease: end,
    onPanResponderTerminate: end,
  })).current;
  useEffect(() => () => { if (live.current.timer) clearInterval(live.current.timer); }, []);

  const elapsed = t - state.roundStart;
  const showHint = !drawing && elapsed > 30_000;
  const solved = state.phase === 'reveal' && state.solvedAt !== null;
  const solver = solved ? state.guesses.find((g) => g.ok)?.pid : null;
  const sendGuess = () => { if (guess.trim() && state.phase === 'draw') { sfx.tap(); act({ type: 'guess', text: guess }); setGuess(''); } };

  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T w="bold" style={{ fontSize: 13, color: C.inkMute }}>{`라운드 ${state.round + 1}/${ROUNDS}`}</T>
        <View style={{ flexShrink: 1, borderRadius: 999, backgroundColor: C.lav100, paddingHorizontal: 14, paddingVertical: 6 }}>
          <T w="heavy" numberOfLines={1} style={{ fontSize: 15, color: C.lav600 }}>
            {drawing ? <>제시어: <T w="heavy">{state.word}</T></> : `${showHint ? `힌트: ${chosung(state.word)}` : `${[...state.word.replace(/\s/g, '')].length}글자`} · ${nameOf(state.drawer)}님이 그려요`}
          </T>
        </View>
        <T w="bold" style={{ fontSize: 13, color: C.inkMute }}>{`${Math.max(0, Math.ceil((ROUND_MS - elapsed) / 1000))}s`}</T>
      </View>

      <View style={{ flex: 1, minHeight: 220, alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setW(Math.min(e.nativeEvent.layout.width, e.nativeEvent.layout.height))}>
        {W > 0 && (
          <View ref={pad} {...pan.panHandlers} style={[{ width: W, height: W, borderRadius: R['3xl'], backgroundColor: C.white, overflow: 'hidden' }, SHADOW.card]}>
            <Svg width={W} height={W} pointerEvents="none">
              <Rect x={0} y={0} width={W} height={W} fill="#fff" />
              {[...strokes.current.values()].map((s) => (
                <Path key={s.sid} d={toPath(s.pts, W)} stroke={s.color} strokeWidth={(s.size * W) / 320} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              ))}
            </Svg>
            {state.phase === 'reveal' && (
              <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
                <PopIn k={state.round} style={[{ borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.95)', paddingHorizontal: 24, paddingVertical: 20, alignItems: 'center' }, SHADOW.card]}>
                  <T w="bold" style={{ fontSize: 14, color: C.inkSoft }}>{solved ? `${solver === meId ? '내가' : nameOf(solver ?? '') + '님이'} 맞혔어요!` : '시간 초과!'}</T>
                  <T w="round" style={{ fontSize: 32, lineHeight: 40, marginTop: 4 }}>{`정답: ${state.word}`}</T>
                </PopIn>
              </View>
            )}
          </View>
        )}
      </View>

      {drawing && (
        <View style={[{ borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.8)', padding: 8, gap: 6 }, SHADOW.soft]}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
            {COLORS.map((c) => (
              <Pressable key={c} accessibilityLabel={`색 ${c}`} onPress={() => { setColor(c); setEraser(false); }}
                style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c, borderWidth: !eraser && color === c ? 3 : 0, borderColor: C.lav400, transform: [{ scale: !eraser && color === c ? 1.1 : 1 }] }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            {SIZES.map((sz, i) => (
              <Pressable key={sz} accessibilityLabel={`굵기 ${i + 1}`} onPress={() => { setSize(i); setEraser(false); }}
                style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: size === i && !eraser ? C.lav100 : 'transparent' }}>
                <View style={{ width: sz + 3, height: sz + 3, borderRadius: 999, backgroundColor: C.ink }} />
              </Pressable>
            ))}
            <View style={{ width: 1, height: 24, backgroundColor: C.lav100, marginHorizontal: 4 }} />
            <Pressable accessibilityLabel="지우개" onPress={() => setEraser(!eraser)} style={{ height: 32, paddingHorizontal: 10, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: eraser ? C.lav100 : 'transparent' }}>
              <T w="bold" style={{ fontSize: 13, color: eraser ? C.lav600 : C.inkSoft }}>지우개</T>
            </Pressable>
            <Pressable accessibilityLabel="전체 지우기" onPress={() => { strokes.current.clear(); bump(); eph('clear', { round: state.round }); act({ type: 'clear' }); }} style={{ height: 32, paddingHorizontal: 10, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}>
              <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>전체 지우기</T>
            </Pressable>
          </View>
        </View>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', minHeight: 30 }}>
        {state.guesses.slice(-5).map((g, i, arr) => (
          <PopIn key={state.guesses.length - arr.length + i} k={state.guesses.length - arr.length + i} style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: g.ok ? C.mint300 : g.pid === meId ? C.lav100 : C.peach100 }}>
            <T w="bold" style={{ fontSize: 14 }}>{g.ok ? '정답!' : g.text}</T>
          </PopIn>
        ))}
      </View>

      {!drawing ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={guess} onChangeText={(v) => setGuess(filterGuessInput(v))} editable={state.phase === 'draw'} maxLength={20} placeholder="정답을 입력하세요" placeholderTextColor={C.inkMute}
            returnKeyType="send" onSubmitEditing={sendGuess} blurOnSubmit={false} autoCorrect={false}
            style={{ flex: 1, minWidth: 0, height: 48, borderRadius: R['2xl'], backgroundColor: C.white, borderWidth: 1, borderColor: C.lav100, paddingHorizontal: 16, fontSize: 16, fontFamily: F.bold, color: C.ink }} />
          <Pressable disabled={!guess.trim() || state.phase !== 'draw'} onPress={sendGuess}
            style={{ height: 48, paddingHorizontal: 20, borderRadius: R['2xl'], alignItems: 'center', justifyContent: 'center', backgroundColor: !guess.trim() || state.phase !== 'draw' ? C.lav200 : C.lav400 }}>
            <T w="bold" style={{ color: C.white }}>보내기</T>
          </Pressable>
        </View>
      ) : <T w="bold" style={{ textAlign: 'center', fontSize: 13, color: C.inkSoft }}>그림을 그려서 상대방이 정답을 맞히게 해요!</T>}
    </View>
  );
}
