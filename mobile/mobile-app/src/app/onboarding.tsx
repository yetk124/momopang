// 첫 실행 온보딩 — 웹 screens/Onboarding.tsx 와 같은 흐름
// 나이 선택(어린이 모드) → 카카오/게스트 → 프로필(닉네임·캐릭터) → 홈
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProfileForm } from '@/components/ProfileForm';
import { Button, Hero, T, Toast, TopBar } from '@/components/ui';
import { IMG } from '@/design/assets';
import { C, R } from '@/design/theme';
import { signInWithKakao } from '@/lib/kakao';
import { useProfile, useToast } from '@/store/app';

/** 웹 animate-pop: 작게 시작해서 톡 튀어나오는 효과 */
function Pop({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 350, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
  }, [v]);
  return <Animated.View style={{ opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>{children}</Animated.View>;
}

export default function Onboarding() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [step, setStep] = useState<'welcome' | 'profile'>('welcome');
  const kid = useProfile((s) => s.kid);
  const setKid = useProfile((s) => s.setKid);
  const showToast = useToast((s) => s.show);
  const [busy, setBusy] = useState(false);
  // 카카오 로그인: 계정에 프로필이 있으면 바로 홈, 없으면 프로필 만들기로
  const kakao = async () => {
    setBusy(true);
    try {
      const r = await signInWithKakao();
      if (r === 'ok') { if (useProfile.getState().profile) router.replace('/'); else setStep('profile'); }
    } catch (e) { showToast((e as Error).message); }
    setBusy(false);
  };

  if (step === 'profile') return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.lav50 }}>
      <TopBar onBack={() => setStep('welcome')} />
      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <T w="round" style={{ fontSize: 30, lineHeight: 38 }}>{'반가워요!\n어떻게 불러드릴까요?'}</T>
        <T style={{ marginTop: 8, fontSize: 15, color: C.inkSoft }}>친구에게 보일 이름과 캐릭터를 골라주세요. 언제든 바꿀 수 있어요.</T>
        <View style={{ marginTop: 24 }}>
          <ProfileForm submitLabel="시작하기" onDone={() => router.replace('/')} />
        </View>
      </ScrollView>
      <Toast />
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.lav50 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 40, paddingBottom: 24 }}>
        <View style={{ alignItems: 'center' }}>
          <Pop><Image source={IMG.wordmark} style={{ height: 64, aspectRatio: 520 / 230 }} contentFit="contain" accessibilityLabel="모모팡" /></Pop>
          <T w="bold" style={{ marginTop: 12, fontSize: 15, color: C.inkSoft }}>전화하면서, 게임도 하고 더 가까워져요</T>
        </View>

        <Hero width={Math.min(340, width - 48)} />

        {kid === null ? (
          <View style={{ width: '100%', gap: 10 }}>
            <T w="heavy" style={{ fontSize: 17, textAlign: 'center' }}>시작하기 전에, 나이를 알려주세요</T>
            <Button onPress={() => setKid(false)}>만 14세 이상이에요</Button>
            <Button variant="secondary" onPress={() => setKid(true)}>만 14세 미만이에요</Button>
            <T style={{ fontSize: 12, color: C.inkMute, textAlign: 'center', marginTop: 4 }}>만 14세 미만은 개인정보를 모으지 않는 어린이 모드로 이용해요</T>
          </View>
        ) : kid ? (
          <View style={{ width: '100%', gap: 10 }}>
            <View style={{ borderRadius: R['2xl'], backgroundColor: 'rgba(230,245,225,.7)', paddingHorizontal: 16, paddingVertical: 12 }}>
              <T w="heavy" style={{ fontSize: 15 }}>🧒 어린이 모드로 시작해요</T>
              <T style={{ fontSize: 13, color: C.inkSoft, marginTop: 2 }}>아는 친구랑, 그리고 말랑봇이랑 놀 수 있어요. 카카오 로그인과 랜덤 매칭은 쓸 수 없어요.</T>
            </View>
            <Button onPress={() => setStep('profile')}>시작하기</Button>
            <Pressable onPress={() => setKid(null)} hitSlop={8}>
              <T w="bold" style={{ fontSize: 12, color: C.inkMute, textAlign: 'center', textDecorationLine: 'underline' }}>나이를 잘못 골랐어요</T>
            </Pressable>
          </View>
        ) : (
          <View style={{ width: '100%', gap: 10 }}>
            {/* 카카오 로그인: 앱용 OAuth(딥링크) 연결 전까지는 안내만 */}
            <Pressable disabled={busy} onPress={() => void kakao()}
              style={({ pressed }) => ({ minHeight: 54, borderRadius: R['2xl'], backgroundColor: '#FEE500', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              <Svg width={20} height={20} viewBox="0 0 24 24"><Path fill="#000" d="M12 3C6.48 3 2 6.48 2 10.78c0 2.78 1.86 5.22 4.66 6.6l-.95 3.48c-.08.3.26.54.52.37l4.13-2.73c.54.07 1.08.11 1.64.11 5.52 0 10-3.48 10-7.83S17.52 3 12 3z" /></Svg>
              <T w="bold" style={{ fontSize: 16, color: 'rgba(0,0,0,.85)' }}>{busy ? '로그인하는 중…' : '카카오로 시작하기'}</T>
            </Pressable>
            <Button variant="secondary" onPress={() => setStep('profile')}>가입 없이 게스트로 시작</Button>
            <T style={{ fontSize: 12, color: C.inkMute, textAlign: 'center', marginTop: 4 }}>카카오로 시작하면 폰을 바꿔도 기록이 남아요</T>
          </View>
        )}
      </View>
      <Toast />
    </SafeAreaView>
  );
}
