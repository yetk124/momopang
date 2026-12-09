import '@/polyfills';
import { Jua_400Regular, useFonts } from '@expo-google-fonts/jua';
import { NotoSansKR_400Regular, NotoSansKR_500Medium, NotoSansKR_700Bold, NotoSansKR_800ExtraBold } from '@expo-google-fonts/noto-sans-kr';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { C } from '@/design/theme';
import { useHydrated } from '@/store/app';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // 웹과 같은 글꼴: 제목 Jua, 본문 Noto Sans KR
  const [fonts] = useFonts({ Jua_400Regular, NotoSansKR_400Regular, NotoSansKR_500Medium, NotoSansKR_700Bold, NotoSansKR_800ExtraBold });
  // 저장된 프로필(AsyncStorage)까지 불러온 뒤에 첫 화면 결정
  const hydrated = useHydrated();
  const ready = fonts && hydrated;
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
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
