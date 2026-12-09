import { storageReady } from '@/polyfills';
import { Jua_400Regular, useFonts } from '@expo-google-fonts/jua';
import { NotoSansKR_400Regular, NotoSansKR_500Medium, NotoSansKR_700Bold, NotoSansKR_800ExtraBold } from '@expo-google-fonts/noto-sans-kr';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { C } from '@/design/theme';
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
  useEffect(() => { void storageReady.then(() => setStorage(true)); }, []);
  const ready = fonts && hydrated && storage;
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
  // 카카오 세션 확인 (저장소를 다 불러온 뒤 1번)
  useEffect(() => { if (ready) void bootKakao(); }, [ready]);
  // 배경음: 게임 중(카운트다운 포함)엔 게임 음악, 나머지는 오르골 — 웹 App.tsx 와 같은 규칙
  const phase = useRoom((s) => s.room?.phase);
  useEffect(() => { if (ready) setMusicMode(phase === 'playing' || phase === 'countdown' ? 'game' : 'menu'); }, [phase, ready]);
  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.lav50 } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="room" options={{ gestureEnabled: false }} />
      </Stack>
    </SafeAreaProvider>
  );
}
