// 하단 탭 (홈 · 기록 · 설정) — 웹 App.tsx BottomNav 와 같은 모양
import { Redirect, Tabs } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { IcGear, IcHome, IcTrophy } from '@/components/Icons';
import { T } from '@/components/ui';
import { C } from '@/design/theme';
import { useProfile } from '@/store/app';

const ITEMS = [
  { name: 'index', label: '홈', Icon: IcHome },
  { name: 'history', label: '기록', Icon: IcTrophy },
  { name: 'settings', label: '설정', Icon: IcGear },
] as const;

function BottomNav({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: 'rgba(255,255,255,.95)', borderTopWidth: 1, borderTopColor: C.lav100, paddingBottom: insets.bottom }}>
      {ITEMS.map(({ name, label, Icon }) => {
        const route = state.routes.find((r) => r.name === name);
        const active = state.routes[state.index]?.key === route?.key;
        const color = active ? C.lav500 : C.inkMute;
        return (
          <Pressable key={name} onPress={() => route && navigateToTab(route.key)} accessibilityRole="tab" accessibilityState={{ selected: active }}
            style={{ flex: 1, height: 64, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <Icon size={24} color={color} />
            <T w="bold" style={{ fontSize: 12, color }}>{label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const profile = useProfile((s) => s.profile);
  // 프로필이 없으면 (첫 실행 · 초기화 후) 온보딩으로
  if (!profile) return <Redirect href="/onboarding" />;
  return (
    <Tabs tabBar={(p) => <BottomNav {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.lav50 } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
