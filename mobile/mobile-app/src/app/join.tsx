// 초대 링크로 바로 입장: momopang://join?code=ABC123 (개발 중 Expo Go: exps://…/--/join?code=ABC123)
// 웹 초대 주소(/join?code=)와 같은 모양. 프로필이 없으면 온보딩을 먼저 하고, 끝나면 홈에서 이어서 입장
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { T } from '@/components/ui';
import { C } from '@/design/theme';
import { setPendingJoin, useProfile, useToast } from '@/store/app';
import { useRoom } from '@/store/room';

export default function Join() {
  const { code: raw } = useLocalSearchParams<{ code?: string }>();
  const code = String(raw ?? '').toUpperCase();
  const valid = /^[A-Z0-9]{6}$/.test(code);
  const profile = useProfile((s) => s.profile);
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (!valid || !profile || started.current) return;
    started.current = true;
    void (async () => {
      const st = useRoom.getState();
      if (st.room?.code === code) { router.replace('/room'); return; }
      if (st.room) st.leaveRoom();
      if (await useRoom.getState().joinRoom(code)) router.replace('/room');
      else { useToast.getState().show(useRoom.getState().error ?? '방에 들어가지 못했어요'); router.replace('/'); }
    })();
  }, [valid, profile, code, router]);

  if (!valid) return <Redirect href="/" />;
  if (!profile) { setPendingJoin(code); return <Redirect href="/onboarding" />; }
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: C.lav50 }}>
      <ActivityIndicator color={C.lav500} />
      <T w="bold" style={{ color: C.inkSoft }}>{`${code} 방에 들어가는 중…`}</T>
    </View>
  );
}
