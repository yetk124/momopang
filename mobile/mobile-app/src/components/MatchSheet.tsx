// 랜덤 매칭 — 웹 screens/Match.tsx 를 RN으로 옮김 (매칭 로직은 웹 lib/matchmaking.ts 그대로)
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View, useWindowDimensions } from 'react-native';
import { META } from '@shared/games/registry';
import { MATCH_GAMES, randomMatchGame, startMatch, type MatchGame } from '@shared/lib/matchmaking';
import { matchRestrictedUntil } from '@shared/lib/safety';
import { sfx } from '@/lib/sound';
import { C, R } from '@/design/theme';
import { playerId, useRoom } from '@/store/room';
import { GameIcon, IcBot } from './Icons';
import { Button, Sheet, T } from './ui';

const BOT_OFFER_SEC = 20;

/** 웹과 같은 회전 링 (연보라 테두리 + 진보라 한쪽) */
function Spinner({ size }: { size: number }) {
  const r = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(r, { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: true }));
    loop.start(); return () => loop.stop();
  }, [r]);
  const rotate = r.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return <Animated.View style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 4, borderColor: C.lav200, borderTopColor: C.lav500, transform: [{ rotate }] }} />;
}

export function MatchSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [game, setGame] = useState<MatchGame>('any');
  const [phase, setPhase] = useState<'pick' | 'wait' | 'found'>('pick');
  const [sec, setSec] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  const startedAt = useRef(0);
  const stop = () => { cancelRef.current?.(); cancelRef.current = null; };
  useEffect(() => () => stop(), []);
  useEffect(() => { if (!open) { stop(); setPhase('pick'); setErr(null); } }, [open]);
  useEffect(() => {
    if (phase !== 'wait') return;
    const id = setInterval(() => setSec(Math.floor((Date.now() - startedAt.current) / 1000)), 250);
    return () => clearInterval(id);
  }, [phase]);

  const begin = async () => {
    stop(); setErr(null); setSec(0); startedAt.current = Date.now(); setPhase('wait');
    let cancelled = false;
    cancelRef.current = () => { cancelled = true; };
    const until = await matchRestrictedUntil();
    if (cancelled) return;
    if (until) { cancelRef.current = null; setPhase('pick'); setErr('신고가 여러 번 접수돼서 잠시 랜덤 매칭을 쓸 수 없어요. 친구와 하기는 계속 할 수 있어요'); return; }
    // 매칭 대기열 ID는 방에서 쓸 내 플레이어 ID와 같아야 함
    const myId = playerId();
    cancelRef.current = startMatch(myId, game, (r) => {
      cancelRef.current = null; setPhase('found'); sfx.pop();
      setTimeout(async () => { onClose(); if (await useRoom.getState().enterMatch(r)) router.push('/room'); }, 700);
    }, (msg) => { cancelRef.current = null; setErr(msg); setPhase('pick'); });
  };
  const playBot = async () => { stop(); onClose(); if (await useRoom.getState().createBotRoom(game === 'any' ? randomMatchGame() : game)) router.push('/room'); };
  const cell = (Math.min(width, 440) - 48 - 24) / 4;

  return (
    <Sheet open={open} onClose={() => { stop(); onClose(); }} title={phase === 'pick' ? '랜덤 매칭' : undefined}>
      {phase === 'pick' ? (
        <View>
          <T style={{ fontSize: 13, color: C.inkMute, marginBottom: 12 }}>지금 접속한 사람과 바로 한 판! 하고 싶은 게임을 골라요.</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Pressable onPress={() => setGame('any')} style={{ width: cell, borderRadius: R['2xl'], paddingVertical: 10, alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,.7)', borderWidth: 2, borderStyle: 'dashed', borderColor: game === 'any' ? C.lav400 : C.lav200 }}>
              <GameIcon id="any" size={36} /><T w="bold" style={{ fontSize: 11.5, color: C.lav500 }}>아무거나</T>
            </Pressable>
            {MATCH_GAMES.map((g) => (
              <Pressable key={g.id} onPress={() => setGame(g.id)} style={{ width: cell, borderRadius: R['2xl'], paddingVertical: 10, alignItems: 'center', gap: 4, backgroundColor: g.tint, borderWidth: 2, borderColor: game === g.id ? C.lav400 : 'transparent' }}>
                <GameIcon id={g.id} size={36} /><T w="bold" style={{ fontSize: 11.5 }}>{g.name}</T>
              </Pressable>
            ))}
          </View>
          {err && <T w="bold" style={{ marginTop: 8, fontSize: 14, color: '#C9433A', textAlign: 'center' }}>{err}</T>}
          <Button style={{ marginTop: 12 }} onPress={() => void begin()}>매칭 시작</Button>
        </View>
      ) : (
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <View style={{ width: 112, height: 112, alignItems: 'center', justifyContent: 'center' }}>
            {phase === 'wait' && <Spinner size={112} />}
            <View style={{ width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: game === 'any' ? '#F1ECFF' : META[game].tint }}>
              <GameIcon id={game === 'any' ? 'any' : game} size={48} />
            </View>
          </View>
          {phase === 'found' ? <T w="round" style={{ marginTop: 12, fontSize: 24, color: C.lav500 }}>상대를 찾았어요!</T> : (
            <View style={{ width: '100%', alignItems: 'center' }}>
              <T w="heavy" style={{ marginTop: 12, fontSize: 18 }}>상대를 찾는 중…</T>
              <T style={{ fontSize: 13, color: C.inkMute }}>{`${game === 'any' ? '아무 게임' : META[game].name} · ${sec}초`}</T>
              {sec >= BOT_OFFER_SEC && (
                <View style={{ marginTop: 16, width: '100%', borderRadius: R['2xl'], backgroundColor: C.butter100, padding: 12 }}>
                  <T w="bold" style={{ fontSize: 14 }}>지금은 접속한 사람이 적어요</T>
                  <T style={{ fontSize: 12, color: C.inkSoft }}>말랑봇이랑 먼저 할래요? 계속 기다려도 돼요.</T>
                  <Button variant="secondary" style={{ marginTop: 8, minHeight: 44 }} onPress={() => void playBot()}>
                    <IcBot size={16} /><T w="bold" style={{ fontSize: 14 }}>말랑봇이랑 하기</T>
                  </Button>
                </View>
              )}
              <Button variant="secondary" style={{ marginTop: 12, alignSelf: 'stretch' }} onPress={() => { stop(); setPhase('pick'); }}>취소</Button>
            </View>
          )}
        </View>
      )}
    </Sheet>
  );
}
