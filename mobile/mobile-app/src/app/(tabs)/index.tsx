// 홈 화면 — 웹 screens/Home.tsx 와 같은 구성·디자인
// 게임 목록·코드 정규화는 웹 코드(@shared)를 그대로 사용, 화면만 RN으로 새로 그림
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GAMES, type GameMeta } from '@shared/games/registry';
import { useLiveCounts } from '@shared/lib/live';
import { normalizeCode } from '@shared/lib/rng';
import { Avatar } from '@/components/Avatar';
import { MatchSheet } from '@/components/MatchSheet';
import { GameGuide, GameRules } from '@/components/GameInfo';
import { GameIcon, IcBot, IcDice, IcNext, IcUsers } from '@/components/Icons';
import { ProfileForm } from '@/components/ProfileForm';
import { Button, Hero, LiveDot, Sheet, T, Toast } from '@/components/ui';
import { IMG } from '@/design/assets';
import { C, F, R, SHADOW } from '@/design/theme';
import { takePendingJoin, useProfile, useToast } from '@/store/app';
import { useRoom } from '@/store/room';

export default function Home() {
  const { width } = useWindowDimensions();
  const profile = useProfile((s) => s.profile);
  const kid = useProfile((s) => s.kid === true);
  const showToast = useToast((s) => s.show);
  const router = useRouter();
  const createBotRoom = useRoom((s) => s.createBotRoom);
  // 봇이랑 연습: 서버 없이 폰 안에서 말랑봇과 2인 방 → 대기실에서 게임 고르기 (웹과 동일)
  const startBot = async () => { if (await createBotRoom()) router.push('/room'); };
  const busy = useRoom((s) => s.busy);
  const roomError = useRoom((s) => s.error);
  // 친구와 게임하기: 웹과 같은 Supabase 실시간 방 → 코드를 친구에게 보내면 웹·앱 어디서든 입장
  const startOnline = async () => { if (await useRoom.getState().createRoom('supabase')) router.push('/room'); };
  const join = async () => { if (await useRoom.getState().joinRoom(code)) { setJoinOpen(false); setCode(''); router.push('/room'); } };
  // 초대 링크로 들어왔다가 온보딩을 먼저 한 경우 → 이어서 입장
  useEffect(() => { const c = takePendingJoin(); if (c) router.push(`/join?code=${c}` as Href); }, [router]);
  const [matchOpen, setMatchOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [info, setInfo] = useState<GameMeta | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [code, setCode] = useState('');

  // 실시간 플레이 인원: 웹 lib/live.ts 그대로 사용 (같은 Supabase presence 채널 → 웹·앱 인원 합산)
  const live = useLiveCounts();
  // 방 만들기·입장·매칭: 다음 단계에서 웹 store·net(방장 판정, Realtime) 연결
  // 방 연결 실패 메시지는 토스트로
  useEffect(() => { if (roomError && !joinOpen) { showToast(roomError); useRoom.getState().setError(null); } }, [roomError, joinOpen, showToast]);

  const contentW = Math.min(width, 440) - 40;
  const cardW = (contentW - 20) / 3;
  const ctas = [
    { key: 'join', label: '코드로 참여', bg: '#ECE6FF', fg: '#7562D6', Icon: IcUsers, onPress: () => setJoinOpen(true) },
    // 어린이 모드에서는 랜덤 매칭 숨김 (웹과 동일)
    ...(kid ? [] : [{ key: 'match', label: '랜덤 매칭', bg: '#FFF1C9', fg: '#C98A00', Icon: IcDice, onPress: () => setMatchOpen(true) }]),
    { key: 'bot', label: '봇이랑 연습', bg: '#DFF3D8', fg: '#4E9A3F', Icon: IcBot, onPress: startBot },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.lav50 }} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32, alignSelf: 'center', width: Math.min(width, 440) }}>
        {/* 상단: 프로필 */}
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 20, paddingTop: 16 }}>
          <Pressable onPress={() => setProfileOpen(true)}
            style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,.8)', borderRadius: 999, paddingLeft: 4, paddingRight: 12, paddingVertical: 4 }, SHADOW.soft]}>
            {profile && <Avatar id={profile.avatar} size={32} />}
            <T w="bold" style={{ fontSize: 14 }}>{profile?.nickname}</T>
          </Pressable>
        </View>

        {/* 히어로 */}
        <View style={{ paddingHorizontal: 20, paddingTop: 8, alignItems: 'center' }}>
          <Image source={IMG.wordmark} style={{ height: 36, aspectRatio: 520 / 230, marginBottom: 6 }} contentFit="contain" accessibilityLabel="모모팡" />
          <T w="round" style={{ fontSize: 38, lineHeight: 42 }}>함께놀자!</T>
          <T w="bold" style={{ marginTop: 8, fontSize: 15, color: C.inkSoft }}>전화하면서, 게임도 하고 더 가까워져요 💜</T>
          <View style={{ marginTop: 8, marginBottom: 16 }}><Hero width={Math.min(285, contentW)} /></View>

          <View style={{ width: '100%', gap: 8 }}>
            <Button onPress={() => void startOnline()} disabled={busy} style={{ minHeight: 58 }}>
              <T w="bold" style={{ color: C.white, fontSize: 17 }}>친구와 게임하기</T>
              <IcNext color={C.white} />
            </Button>
            <T style={{ fontSize: 12, color: C.inkMute, textAlign: 'center', marginTop: -2 }}>가입 없이 무료 · 방 만들고 링크 보내면 끝</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {ctas.map(({ key, label, bg, fg, Icon, onPress }) => (
                <Pressable key={key} onPress={onPress}
                  style={({ pressed }) => ({ flex: 1, borderRadius: R['2xl'], paddingVertical: 12, alignItems: 'center', gap: 6, backgroundColor: bg, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                  <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,.9)', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon color={fg} />
                  </View>
                  <T w="bold" style={{ fontSize: 13, color: fg }}>{label}</T>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        {/* 게임 목록 */}
        <View style={{ paddingHorizontal: 20, marginTop: 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 10 }}>
            <T w="heavy" style={{ fontSize: 17 }}>게임 목록</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <LiveDot on={live.total > 0} />
              <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>{`지금 ${live.total}명 플레이 중`}</T>
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
            {GAMES.map((g) => {
              const n = live.counts[g.id] ?? 0;
              return (
                <Pressable key={g.id} onPress={() => { setGuideOpen(false); setInfo(g); }}
                  style={({ pressed }) => ({
                    width: cardW, borderRadius: R['2xl'], paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center', gap: 4, backgroundColor: C.white,
                    shadowColor: '#BA8C64', shadowOpacity: 0.1, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 1,
                    transform: [{ scale: pressed ? 0.96 : 1 }],
                  })}>
                  <View style={{ position: 'absolute', top: 6, right: 6, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, backgroundColor: C.white, paddingLeft: 6, paddingRight: 7, paddingVertical: 3}}>
                    <LiveDot on={n > 0} small />
                    <T w="heavy" style={{ fontSize: 11, lineHeight: 13, color: n > 0 ? '#2F9E44' : C.inkMute }}>{String(n)}</T>
                  </View>
                  <View style={{ width: 48, height: 48, borderRadius: R['2xl'], alignItems: 'center', justifyContent: 'center', backgroundColor: g.tint }}>
                    <GameIcon id={g.id} size={36} />
                  </View>
                  <T w="bold" style={{ fontSize: 14 }}>{g.name}</T>
                  <T w="bold" style={{ fontSize: 11, color: C.inkMute, marginTop: -4 }}>{g.kind}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* 방 코드로 참여 */}
      <Sheet open={joinOpen} onClose={() => setJoinOpen(false)} title="방 코드로 참여">
        <TextInput
          value={code} onChangeText={(v) => { setCode(normalizeCode(v)); if (roomError) useRoom.getState().setError(null); }} autoCapitalize="characters" autoCorrect={false} autoFocus
          placeholder="A7K3P9" placeholderTextColor={C.inkMute} accessibilityLabel="방 코드 6자리"
          style={{ height: 64, borderRadius: R['2xl'], backgroundColor: C.white, borderWidth: 1, borderColor: C.lav100, textAlign: 'center', fontSize: 28, letterSpacing: 8, fontFamily: F.heavy, color: C.ink }}
        />
        {roomError && <T w="bold" style={{ marginTop: 8, fontSize: 14, color: '#C9433A', textAlign: 'center' }}>{roomError}</T>}
        <Button style={{ marginTop: 16 }} disabled={code.length !== 6 || busy} onPress={() => void join()}>{busy ? '입장하는 중…' : '입장하기'}</Button>
      </Sheet>

      {/* 게임 소개 / 자세히 보기 */}
      <Sheet open={!!info} onClose={() => setInfo(null)}>
        {info && (guideOpen
          ? <GameGuide g={info} onDone={() => setInfo(null)} />
          : (
            <>
              <GameRules g={info} />
              <Button style={{ marginTop: 16 }} onPress={() => setGuideOpen(true)}>
                <T w="bold" style={{ color: C.white, fontSize: 16 }}>자세히 보기</T>
                <IcNext color={C.white} />
              </Button>
            </>
          ))}
      </Sheet>

      {/* 프로필 */}
      <Sheet open={profileOpen} onClose={() => setProfileOpen(false)} title="프로필">
        <ProfileForm submitLabel="저장" onDone={() => setProfileOpen(false)} />
      </Sheet>

      <MatchSheet open={matchOpen} onClose={() => setMatchOpen(false)} />
      <Toast />
    </SafeAreaView>
  );
}
