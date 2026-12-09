import { storageReady } from '@/polyfills';
import { Jua_400Regular, useFonts } from '@expo-google-fonts/jua';
import { NotoSansKR_400Regular, NotoSansKR_500Medium, NotoSansKR_700Bold, NotoSansKR_800ExtraBold } from '@expo-google-fonts/noto-sans-kr';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { C } from '@/design/theme';
import { setPlaying } from '@shared/lib/live';
import { reloadBlocks } from '@shared/lib/safety';
import { trackScreen } from '@/lib/analytics';
import { bootKakao } from '@/lib/kakao';
import { setMusicMode } from '@/lib/sound';
import { useHydrated } from '@/store/app';
import { useRoom } from '@/store/room';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // 웹과 같은 글꼴: 제목 Jua, 본문 Noto Sans KR
  const [fonts] = useFonts({ Jua_400Regular, NotoSansKR_400Regular, NotoSansKR_500Medium, NotoSansKR_700Bold, NotoSansKR_800ExtraBold });
  // 저장된 프로필(AsyncStorage)까지 불러온 뒤에 첫 화면 결정
  const hydrated = useHydrated();
  const [storage, setStorage] = useState(false);
  useEffect(() => { void storageReady.then(() => { reloadBlocks(); setStorage(true); }); }, []); // 차단 목록은 저장소를 불러온 뒤 다시 읽음
  const ready = fonts && hydrated && storage;
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
  // 카카오 세션 확인 (저장소를 다 불러온 뒤 1번)
  useEffect(() => { if (ready) void bootKakao(); }, [ready]);
  // 배경음: 게임 중(카운트다운 포함)엔 게임 음악, 나머지는 오르골 — 웹 App.tsx 와 같은 규칙
  const phase = useRoom((s) => s.room?.phase);
  useEffect(() => { if (ready) setMusicMode(phase === 'playing' || phase === 'countdown' ? 'game' : 'menu'); }, [phase, ready]);
  // 실시간 플레이 인원: 게임 중일 때 "○○ 하는 중"에 나도 집계 (웹 App.tsx 와 같은 규칙 — 앱 사용자도 웹 홈 숫자에 잡힘)
  const liveGame = useRoom((s) => (s.room?.phase === 'playing' || s.room?.phase === 'countdown' ? s.room.session?.game ?? s.room.game : null));
  useEffect(() => { if (ready) setPlaying(liveGame ?? null); }, [liveGame, ready]);
  // GA 화면 이름: 웹과 같은 규칙 (home, history, settings, onboard, lobby, game_apple, result_apple …)
  const path = usePathname();
  const game = useRoom((s) => s.room?.session?.game ?? s.room?.result?.game ?? s.room?.game);
  useEffect(() => {
    if (!ready) return;
    const name = path === '/room' ? (phase === 'playing' ? `game_${game}` : phase === 'result' ? `result_${game}` : 'lobby')
      : path === '/' ? 'home' : path === '/onboarding' ? 'onboard' : path.replace(/^\//, '') || 'home';
    trackScreen(name);
  }, [path, phase, game, ready]);
  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.lav50 } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="room" options={{ gestureEnabled: false }} />
        <Stack.Screen name="join" options={{ animation: 'fade' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
