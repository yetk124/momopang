// 게임 방 — 웹 screens/Room.tsx 의 대기실 · 카운트다운 · 게임 · 결과 흐름을 RN으로 옮김
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Animated, Easing, Pressable, ScrollView, Share, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ENGINES, GAMES, META } from '@shared/games/registry';
import type { GameId } from '@shared/games/types';
import type { PlayerSlot, RoomState } from '@shared/net/protocol';
import { Avatar } from '@/components/Avatar';
import { GameIcon, IcClock, IcClose, IcCopy, IcLink } from '@/components/Icons';
import { SafetyActions } from '@/components/SafetyActions';
import { Button, ConfirmSheet, Pill, T, Toast, TopBar, useNow } from '@/components/ui';
import { IMG } from '@/design/assets';
import { C, R, SHADOW } from '@/design/theme';
import { AppleGame } from '@/games/AppleGame';
import { BalanceGame } from '@/games/BalanceGame';
import { BlockGame } from '@/games/BlockGame';
import { BombGame } from '@/games/BombGame';
import { DrawGame } from '@/games/DrawGame';
import { HalliGame } from '@/games/HalliGame';
import { MemoryGame } from '@/games/MemoryGame';
import { MergeGame } from '@/games/MergeGame';
import { OmokGame, type GameProps } from '@/games/OmokGame';
import { PairsGame } from '@/games/PairsGame';
import { QuizGame } from '@/games/QuizGame';
import { RushGame } from '@/games/RushGame';
import { SpotGame } from '@/games/SpotGame';
import { SuikaGame } from '@/games/SuikaGame';
import { WordGame } from '@/games/WordGame';
import { balanceMatch } from '@shared/games/balance/engine';
import { shareRoomToKakao } from '@/lib/kakaoShare';
import { askNotifyPermission } from '@/lib/notify';
import { sfx } from '@/lib/sound';
import { useProfile, useToast } from '@/store/app';
import { MOBILE_GAMES, gameView, useRoom } from '@/store/room';

/** 게임 id → 모바일 화면 (웹 Room.tsx GAME_VIEWS 와 같은 구성) */
const GAME_VIEWS = {
  rush: RushGame, halli: HalliGame, apple: AppleGame, block: BlockGame, draw: DrawGame, spot: SpotGame, word: WordGame, quiz: QuizGame,
  bomb: BombGame, memory: MemoryGame, pairs: PairsGame, merge: MergeGame, suika: SuikaGame, omok: OmokGame, balance: BalanceGame,
} as unknown as Record<GameId, ComponentType<GameProps<unknown>>>;

export default function RoomScreen() {
  const router = useRouter();
  const room = useRoom((s) => s.room);
  const busy = useRoom((s) => s.busy);
  // 방을 나가면 홈으로
  const had = useRef(false);
  useEffect(() => { if (room) had.current = true; else if (had.current && !busy) router.back(); }, [room, busy, router]);
  // 뒤로가기 등으로 화면이 닫히면 방도 정리
  useEffect(() => () => { if (useRoom.getState().room) useRoom.getState().leaveRoom(); }, []);

  const away = useRoom((s) => s.hostAwaySince);
  if (!room) return <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.lav50 }}><T w="bold" style={{ color: C.inkSoft }}>방에 연결하는 중…</T></SafeAreaView>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.lav50 }}>
      {(room.phase === 'lobby' || room.phase === 'countdown') && <Lobby room={room} />}
      {room.phase === 'playing' && <GameScreen room={room} />}
      {room.phase === 'result' && <Result room={room} />}
      {room.phase === 'countdown' && <Countdown room={room} />}
      {away && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 60, left: 16, right: 16, alignItems: 'center' }}>
          <Pill bg="#FFE4E1" color="#C9433A">방장 연결이 끊겼어요 · 다시 연결되길 기다리는 중…</Pill>
        </View>
      )}
      <Toast />
    </SafeAreaView>
  );
}

function usePlayers(room: RoomState) {
  const meId = useRoom((s) => s.me?.id ?? '');
  return { meId, me: room.players.find((p) => p.id === meId), opp: room.players.find((p) => p.id !== meId) };
}

// ───────── 대기실 ─────────
function Lobby({ room }: { room: RoomState }) {
  const { me, opp } = usePlayers(room);
  const intent = useRoom((s) => s.intent);
  const leaveRoom = useRoom((s) => s.leaveRoom);
  const showToast = useToast((s) => s.show);
  const [leaving, setLeaving] = useState(false);
  const mode = useRoom((s) => s.mode);
  const isHost = useRoom((s) => s.isHost);
  const g = room.game ? META[room.game] : null;
  // 초대: 방 코드 + 웹 초대 링크 (웹 친구는 링크로, 앱 친구는 코드로 입장)
  const invite = () => { void Share.share({ message: `모모팡에서 같이 게임하자! 방 코드 ${room.code}\nhttps://momopang.vercel.app/join?code=${room.code}` }); };
  const kid = useProfile((s) => s.kid === true);
  const kakaoInvite = () => { void shareRoomToKakao({ code: room.code, nickname: me?.nickname ?? '친구', game: room.game }); };
  const copyCode = () => { void Clipboard.setStringAsync(room.code).then(() => showToast('복사했어요!')); };
  const sq = { width: 40, height: 40, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const };
  // 친구 입장·준비 알림을 통화 앱 위에서도 받을 수 있게 (온라인 방에서 1번만 물어봄)
  useEffect(() => { if (mode === 'supabase') void askNotifyPermission(); }, [mode]);
  const canReady = !!g && !!opp && opp.connected;
  const status = !opp ? '친구를 기다리는 중…' : !g ? '어떤 게임을 할까요?' : opp.ready && me?.ready ? '곧 시작해요!' : opp.ready ? `${opp.nickname}님은 준비 완료!` : '상대방이 준비 중이에요';
  const pick = (id: GameId) => {
    if (!MOBILE_GAMES.includes(id)) { showToast(`${META[id].name}은(는) 앱에서 곧 열려요`); return; }
    intent({ type: 'select', game: id });
  };
  const { width } = useWindowDimensions();
  const cell = (Math.min(width, 440) - 32 - 18) / 4;

  return (
    <View style={{ flex: 1 }}>
      <TopBar title="게임 방" onBack={() => setLeaving(true)} right={<Pill bg="rgba(255,255,255,.8)" color={C.inkSoft}>{mode === 'bot' ? '봇 연습' : room.code}</Pill>} />
      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 4 }}>
          <PlayerBubble p={me} label="나" />
          <Heart />
          {opp ? <PlayerBubble p={opp} /> : <View style={{ width: 96 }} />}
        </View>
        <View style={{ alignItems: 'center' }}><Pill>{status}</Pill></View>
        {/* 방 코드 · 복사 · 카톡 · 초대 — 웹 대기실과 같은 한 줄 카드 */}
        {mode === 'supabase' && (
          <View style={[{ borderRadius: R['2xl'], backgroundColor: C.white, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }, SHADOW.soft]}>
            <T w="bold" style={{ fontSize: 12, color: C.inkMute }}>방 코드</T>
            <T w="heavy" selectable numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, fontSize: 22, letterSpacing: 3.5 }}>{room.code}</T>
            <Pressable onPress={copyCode} accessibilityLabel="방 코드 복사" style={({ pressed }) => [sq, { backgroundColor: C.lav50 }, pressed && { transform: [{ scale: 0.95 }] }]}>
              <IcCopy size={20} color={C.lav600} />
            </Pressable>
            {!kid && !opp && (
              <Pressable onPress={kakaoInvite} accessibilityLabel="카카오톡으로 초대" style={({ pressed }) => [sq, { backgroundColor: '#FEE500' }, pressed && { transform: [{ scale: 0.95 }] }]}>
                <Svg width={20} height={20} viewBox="0 0 24 24"><Path fill="#3A1D1D" d="M12 3.5C6.75 3.5 2.5 6.86 2.5 11c0 2.66 1.76 5 4.4 6.33l-.9 3.3c-.08.3.26.54.52.37l3.92-2.6c.51.07 1.03.1 1.56.1 5.25 0 9.5-3.36 9.5-7.5S17.25 3.5 12 3.5z" /></Svg>
              </Pressable>
            )}
            <Pressable onPress={invite} accessibilityLabel="초대 링크 보내기" style={({ pressed }) => [{ height: 40, paddingHorizontal: 12, borderRadius: 12, backgroundColor: C.lav400, flexDirection: 'row', alignItems: 'center', gap: 4 }, pressed && { transform: [{ scale: 0.95 }] }]}>
              <IcLink size={16} color={C.white} />
              <T w="bold" style={{ fontSize: 14, color: C.white }}>초대</T>
            </Pressable>
          </View>
        )}

        <View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
            <T w="heavy" style={{ fontSize: 15 }}>게임 선택</T>
            <T style={{ fontSize: 11, color: C.inkMute }}>바꾸면 둘 다 준비가 풀려요</T>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Pressable onPress={() => { const pool = MOBILE_GAMES.filter((x) => x !== room.game); pick(pool[Math.floor(Math.random() * pool.length)] ?? MOBILE_GAMES[0]); }}
              style={{ width: cell, borderRadius: 12, paddingVertical: 10, alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,.7)', borderWidth: 2, borderStyle: 'dashed', borderColor: C.lav200 }}>
              <GameIcon id="any" size={34} />
              <T w="bold" style={{ fontSize: 12, color: C.lav500 }}>아무거나</T>
            </Pressable>
            {GAMES.map((x) => {
              const on = room.game === x.id;
              const ready = MOBILE_GAMES.includes(x.id);
              return (
                <Pressable key={x.id} onPress={() => pick(x.id)}
                  style={[{ width: cell, borderRadius: 12, paddingVertical: 10, alignItems: 'center', gap: 4, backgroundColor: x.tint, opacity: on ? 1 : ready ? 0.85 : 0.45, borderWidth: on ? 3 : 0, borderColor: C.lav400 }, on && SHADOW.card]}>
                  <GameIcon id={x.id} size={34} />
                  <T w="bold" style={{ fontSize: 12 }}>{x.name}</T>
                  {!ready && <View style={{ position: 'absolute', top: 4, right: 4, backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 5 }}><T w="bold" style={{ fontSize: 9, color: C.inkMute }}>곧</T></View>}
                </Pressable>
              );
            })}
          </View>
        </View>

        {g ? (
          <View style={{ borderRadius: R['2xl'], padding: 12, backgroundColor: g.tint }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <GameIcon id={g.id} size={32} />
              <T w="heavy" style={{ fontSize: 16 }}>{g.name}</T>
              <View style={{ backgroundColor: 'rgba(255,255,255,.7)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><T w="bold" style={{ fontSize: 11, color: C.inkSoft }}>{g.kind}</T></View>
              <T w="bold" style={{ marginLeft: 'auto', fontSize: 12, color: C.inkSoft }}>{g.time}</T>
            </View>
            <View style={{ marginTop: 6, gap: 2 }}>
              {g.rules.map((r, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 6 }}>
                  <T w="heavy" style={{ fontSize: 13, color: C.lav500 }}>{String(i + 1)}</T>
                  <T style={{ flex: 1, fontSize: 13, lineHeight: 19, color: C.inkSoft }}>{r}</T>
                </View>
              ))}
            </View>
            <View style={{ marginTop: 6, flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
              {g.scoring.map((x) => <View key={x} style={{ backgroundColor: 'rgba(255,255,255,.8)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><T w="bold" style={{ fontSize: 11 }}>{x}</T></View>)}
            </View>
          </View>
        ) : <T style={{ textAlign: 'center', fontSize: 13, color: C.inkMute, paddingVertical: 12 }}>게임을 고르면 규칙이 여기에 보여요</T>}
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 }}>
        <Button variant={me?.ready ? 'secondary' : 'primary'} disabled={!canReady} onPress={() => intent({ type: 'ready', v: !me?.ready })}>
          {!opp ? '친구가 들어오면 준비할 수 있어요' : !g ? '게임을 먼저 골라주세요' : me?.ready ? '준비 취소' : '준비 완료'}
        </Button>
        {canReady && <T style={{ textAlign: 'center', fontSize: 11, color: C.inkMute, marginTop: 4 }}>둘 다 준비하면 3초 뒤에 시작해요</T>}
      </View>
      <ConfirmSheet open={leaving} title="방에서 나갈까요?" desc={isHost ? '방장이 나가면 방이 닫혀요.' : '언제든 같은 코드로 다시 들어올 수 있어요.'} confirm="나가기" onClose={() => setLeaving(false)} onConfirm={() => { setLeaving(false); leaveRoom(); }} />
    </View>
  );
}

function Heart() {
  return <Svg width={24} height={24} viewBox="0 0 24 24"><Path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z" fill="#FF8FA3" /></Svg>;
}

function PlayerBubble({ p, label }: { p?: PlayerSlot; label?: string }) {
  if (!p) return null;
  return (
    <View style={{ alignItems: 'center', gap: 4, width: 96 }}>
      <View style={{ borderRadius: 999, borderWidth: 3, borderColor: p.ready ? C.mint500 : C.white }}>
        <Avatar id={p.avatar} size={80} dim={!p.connected} />
      </View>
      {p.ready && <View style={{ position: 'absolute', top: 72, backgroundColor: C.mint500, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><T w="heavy" style={{ fontSize: 11, color: C.white }}>READY</T></View>}
      <T w="bold" numberOfLines={1} style={{ fontSize: 14 }}>{p.nickname}{label ? <T style={{ color: C.inkMute }}>{` (${label})`}</T> : null}</T>
    </View>
  );
}

// ───────── 카운트다운 ─────────
function Countdown({ room }: { room: RoomState }) {
  const now = useNow(100);
  const n = Math.ceil(Math.max(0, (room.countdownEnd ?? 0) - now) / 1000);
  const g = room.game ? META[room.game] : null;
  const s = useRef(new Animated.Value(0.6)).current;
  useEffect(() => { if (n > 0) sfx.count(); else sfx.go(); }, [n]);
  useEffect(() => { s.setValue(0.6); Animated.timing(s, { toValue: 1, duration: 300, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start(); }, [n, s]);
  return (
    <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(59,53,65,.25)', alignItems: 'center', justifyContent: 'center' }}>
      <View style={[{ width: 300, borderRadius: R['4xl'], backgroundColor: 'rgba(255,255,255,.95)', padding: 28, alignItems: 'center' }, SHADOW.card]}>
        {g && <GameIcon id={g.id} size={56} />}
        <T w="heavy" style={{ marginTop: 8, fontSize: 22 }}>{g?.name}</T>
        <T w="bold" style={{ color: C.inkSoft }}>게임이 곧 시작돼요!</T>
        <Animated.Text style={{ fontFamily: 'Jua_400Regular', fontSize: 72, lineHeight: 80, color: C.lav500, marginTop: 12, transform: [{ scale: s }] }}>{n > 0 ? String(n) : 'GO!'}</Animated.Text>
      </View>
    </View>
  );
}

// ───────── 게임 화면 ─────────
function GameScreen({ room }: { room: RoomState }) {
  const now = useNow(100);
  const view = gameView(room, now);
  const { meId, me, opp } = usePlayers(room);
  const leaveRoom = useRoom((s) => s.leaveRoom);
  const [leaving, setLeaving] = useState(false);
  if (!view || !me) return null;
  const scores = view.engine.result(view.state).scores;
  const remain: number | null = view.engine.timer ? view.engine.timer(view.state, view.t) : view.meta.durationMs - view.t;
  const View_ = GAME_VIEWS[view.game];
  const sec = remain === null ? 0 : Math.max(0, Math.ceil(remain / 1000));
  const low = remain !== null && remain <= 10_000;
  return (
    // userSelect: 드래그하는 게임에서 글자·그림이 선택되지 않게 (웹 미리보기용, 앱에는 영향 없음)
    <View style={{ flex: 1, userSelect: 'none' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 8 }}>
        <View style={{ width: 44 }} />
        {remain === null ? <View style={{ height: 36 }} /> : (
          <Pill bg={low ? '#FFE4E1' : C.lav100} color={low ? '#C9433A' : C.lav600}>
            <IcClock size={16} color={low ? '#C9433A' : C.lav600} />
            <T w="bold" style={{ fontSize: 14, color: low ? '#C9433A' : C.lav600 }}>{`${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`}</T>
          </Pill>
        )}
        <Pressable onPress={() => setLeaving(true)} accessibilityLabel="게임 나가기" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><IcClose size={24} color={C.inkSoft} /></Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
        <ScoreSide p={me} score={scores[meId] ?? 0} />
        <T w="round" style={{ fontSize: 18, color: C.inkMute }}>VS</T>
        {opp && (
          <SafetyActions variant="wrap" style={{ flex: 1 }} oppName={opp.nickname} game={view.game} room={room.code}>
            <ScoreSide p={opp} score={scores[opp.id] ?? 0} right />
          </SafetyActions>
        )}
      </View>
      <View style={{ flex: 1, paddingHorizontal: 16, paddingBottom: 16 }}>
        <View_ key={room.session?.id} state={view.state} t={view.t} meId={meId} oppId={opp?.id ?? ''} />
      </View>
      <ConfirmSheet open={leaving} title="게임을 그만둘까요?" desc="지금 나가면 상대방의 승리로 처리돼요." confirm="나가기" onClose={() => setLeaving(false)} onConfirm={() => { setLeaving(false); leaveRoom(); }} />
    </View>
  );
}

function ScoreSide({ p, score, right }: { p: PlayerSlot; score: number; right?: boolean }) {
  return (
    <View style={[{ flex: 1, flexDirection: right ? 'row-reverse' : 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,.8)', borderRadius: 999, padding: 6 }, SHADOW.soft]}>
      <Avatar id={p.avatar} size={40} dim={!p.connected} />
      <View style={{ flex: 1, alignItems: right ? 'flex-end' : 'flex-start' }}>
        <T w="bold" numberOfLines={1} style={{ fontSize: 11, color: C.inkMute }}>{p.nickname}</T>
        <T w="heavy" style={{ fontSize: 22, lineHeight: 26 }}>{String(score)}</T>
      </View>
    </View>
  );
}

// ───────── 결과 화면 ─────────
function Result({ room }: { room: RoomState }) {
  const { meId, me, opp } = usePlayers(room);
  const intent = useRoom((s) => s.intent);
  const leaveRoom = useRoom((s) => s.leaveRoom);
  const r = room.result!;
  const meta = META[r.game];
  // 상대가 나가도 신고할 수 있게 마지막 이름 기억 (웹과 동일)
  const lastOppName = useRef(opp?.nickname ?? '상대');
  if (opp) lastOppName.current = opp.nickname;
  const oppId = opp?.id ?? Object.keys(r.scores).find((k) => k !== meId) ?? '';
  const win = r.winnerId === meId, draw = r.winnerId === null;
  // 밸런스 게임은 승패 대신 궁합 % (웹과 동일)
  const isBalance = r.game === 'balance';
  const bSame = r.stats[meId]?.same ?? 0, bTotal = bSame + (r.stats[meId]?.diff ?? 0);
  const pct = balanceMatch(bSame, bTotal);
  const title = isBalance ? `우리 궁합 ${pct}%` : draw ? '무승부!' : win ? `${me?.nickname ?? '나'}님 승리!` : `${opp?.nickname ?? '상대'}님 승리!`;
  const balanceNote = pct >= 80 ? '거의 한 몸! 생각이 정말 잘 통해요 💕' : pct >= 50 ? '통하는 듯 다른 듯, 얘깃거리가 많은 사이 😆' : '정반대 취향! 그래서 더 재밌는 사이 🔥';
  const reasonNote = r.endReason === 'left' || r.endReason === 'disconnect' ? (win ? '상대가 나가서 승리로 처리됐어요' : '연결이 끊겨 게임이 끝났어요') : null;
  const labels = ENGINES[r.game].statLabels as Record<string, string>;
  const rm = room.rematch;
  const sec = Math.round(r.durationMs / 1000);
  const trophy = win ? IMG.trophy_crown : draw ? IMG.trophy_moon : IMG.trophy_bear;

  return (
    <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24 }}>
      <View style={{ alignItems: 'center' }}>
        {isBalance ? <T style={{ fontSize: 72, lineHeight: 84 }}>{pct >= 80 ? '💞' : pct >= 50 ? '💗' : '🔥'}</T> : <Image source={trophy} style={{ width: 96, height: 96 }} contentFit="contain" />}
        <T w="bold" style={{ fontSize: 14, color: C.inkSoft, marginTop: 8 }}>{`${meta.name} 종료`}</T>
        <T w="round" style={{ fontSize: 30, lineHeight: 38, textAlign: 'center' }}>{title}{win && !isBalance ? ' 🎉' : ''}</T>
        {isBalance && !reasonNote && <T w="bold" style={{ fontSize: 14, color: C.inkSoft, marginTop: 4 }}>{balanceNote}</T>}
        {reasonNote && <T style={{ fontSize: 13, color: C.inkMute, marginTop: 4 }}>{reasonNote}</T>}
      </View>
      {!isBalance && <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
        <ScoreCard name={me?.nickname ?? '나'} avatar={me?.avatar ?? 'rabbit'} score={r.scores[meId] ?? 0} best={r.winnerId === meId} />
        <ScoreCard name={opp?.nickname ?? '상대'} avatar={opp?.avatar ?? 'tiger'} score={r.scores[oppId] ?? 0} best={r.winnerId === oppId} />
      </View>}
      <View style={[{ marginTop: 12, borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.8)', paddingHorizontal: 16, paddingVertical: 12 }, SHADOW.soft]}>
        <View style={{ flexDirection: 'row', paddingBottom: 4 }}>
          <T w="bold" style={{ flex: 1, fontSize: 12, color: C.inkMute }}>기록</T>
          <T w="bold" style={{ width: 56, textAlign: 'right', fontSize: 12, color: C.inkMute }}>나</T>
          <T w="bold" style={{ width: 56, textAlign: 'right', fontSize: 12, color: C.inkMute }}>상대</T>
        </View>
        {Object.entries(labels).map(([k, label]) => (
          <View key={k} style={{ flexDirection: 'row', paddingVertical: 4, borderTopWidth: 1, borderTopColor: C.lav50 }}>
            <T w="bold" style={{ flex: 1, fontSize: 14 }}>{label}</T>
            <T w="bold" style={{ width: 56, textAlign: 'right', fontSize: 14 }}>{String(r.stats[meId]?.[k] ?? 0)}</T>
            <T w="bold" style={{ width: 56, textAlign: 'right', fontSize: 14 }}>{String(r.stats[oppId]?.[k] ?? 0)}</T>
          </View>
        ))}
        <View style={{ flexDirection: 'row', paddingVertical: 4, borderTopWidth: 1, borderTopColor: C.lav50 }}>
          <T w="bold" style={{ flex: 1, fontSize: 14 }}>플레이 시간</T>
          <T w="bold" style={{ fontSize: 14 }}>{`${Math.floor(sec / 60)}분 ${sec % 60}초`}</T>
        </View>
      </View>

      <View style={{ marginTop: 'auto', paddingTop: 16, gap: 8 }}>
        {rm && rm.from !== meId ? (
          <View style={{ borderRadius: R['3xl'], backgroundColor: C.lav100, padding: 16 }}>
            <T w="bold" style={{ textAlign: 'center' }}>{`${opp?.nickname}님이 한 판 더 하고 싶대요!`}</T>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Button variant="secondary" style={{ flex: 1 }} onPress={() => intent({ type: 'rematchDecline' })}>거절</Button>
              <Button style={{ flex: 1 }} onPress={() => intent({ type: 'rematchAccept' })}>수락</Button>
            </View>
          </View>
        ) : (
          <Button onPress={() => intent({ type: 'rematch' })} disabled={!opp || rm?.from === meId}>
            {!opp ? '상대가 방을 나갔어요' : rm?.from === meId ? '상대의 수락을 기다리는 중…' : '다시하기'}
          </Button>
        )}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button variant="secondary" style={{ flex: 1 }} onPress={() => intent({ type: 'toLobby' })}>다른 게임</Button>
          <Button variant="secondary" style={{ flex: 1 }} onPress={() => leaveRoom()}>홈으로 가기</Button>
        </View>
        <SafetyActions oppName={opp?.nickname ?? lastOppName.current} game={r.game} room={room.code} />
      </View>
    </ScrollView>
  );
}

function ScoreCard({ name, avatar, score, best }: { name: string; avatar: PlayerSlot['avatar']; score: number; best: boolean }) {
  return (
    <View style={[{ flex: 1, borderRadius: R['3xl'], padding: 12, alignItems: 'center', gap: 2, backgroundColor: best ? C.white : 'rgba(255,255,255,.7)', borderWidth: best ? 3 : 0, borderColor: C.butter400 }, best && SHADOW.card]}>
      <Avatar id={avatar} size={44} />
      <T w="bold" numberOfLines={1} style={{ fontSize: 13, color: C.inkSoft }}>{name}</T>
      <T w="heavy" style={{ fontSize: 28, lineHeight: 32 }}>{String(score)}</T>
    </View>
  );
}
