// 웹 components/ui.tsx(Button·Sheet·Hero·Toast)를 RN으로 옮긴 공용 컴포넌트
import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated, Easing, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView,
  Text, View, useWindowDimensions, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IMG } from '@/design/assets';
import { C, F, R, SHADOW } from '@/design/theme';
import { track } from '@/lib/analytics';
import { sfx } from '@/lib/sound';
import { useToast } from '@/store/app';
import { IcBack } from './Icons';

/** 폰트 굵기별 글꼴 (RN은 굵기마다 글꼴 파일이 따로라 fontWeight 대신 fontFamily로 지정) */
type W = 'regular' | 'medium' | 'bold' | 'heavy' | 'round';
export function T({ w = 'regular', style, ...rest }: TextProps & { w?: W }) {
  return <Text {...rest} style={[{ fontFamily: F[w], color: C.ink }, style]} />;
}

type BtnVariant = 'primary' | 'secondary' | 'danger';
const BTN: Record<BtnVariant, { bg: string; fg: string; border?: string; shadow?: ViewStyle }> = {
  primary: { bg: C.lav400, fg: C.white, shadow: SHADOW.pop },
  secondary: { bg: C.white, fg: C.ink, border: C.lav100, shadow: SHADOW.soft },
  danger: { bg: '#FFE4E1', fg: '#C9433A' },
};

export function Button({ variant = 'primary', onPress, disabled, children, style, textStyle }: {
  variant?: BtnVariant; onPress?: () => void; disabled?: boolean; children: ReactNode;
  style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>;
}) {
  const v = BTN[variant];
  const off = disabled && variant === 'primary';
  return (
    <Pressable
      onPress={onPress ? () => { sfx.tap(); if (typeof children === 'string') track('ui_click', { label: children.slice(0, 40) }); onPress(); } : undefined} disabled={disabled}
      style={({ pressed }) => [{
        minHeight: 52, borderRadius: R['2xl'], paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        backgroundColor: off ? C.lav200 : v.bg, borderWidth: v.border ? 1 : 0, borderColor: v.border,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      }, !off && v.shadow, style]}
    >
      {typeof children === 'string'
        ? <T w="bold" style={[{ fontSize: 16, color: disabled && variant !== 'primary' ? C.inkMute : v.fg }, textStyle]}>{children}</T>
        : children}
    </Pressable>
  );
}

/**
 * 아래에서 올라오는 시트 (웹 Sheet와 같은 크림색·둥근 상단·손잡이)
 * - 손잡이·제목 영역을 아래로 끌어내리면 닫힘 (웹과 같은 기준: 110px 이상, 또는 40px 이상 빠르게)
 * - 열고 닫을 때 직접 애니메이션 → 끄는 도중 손가락을 따라 움직임
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [visible, setVisible] = useState(open);
  const y = useRef(new Animated.Value(height)).current;
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (open) {
      setVisible(true);
      y.setValue(height);
      Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 16 }).start();
    } else if (visible) {
      Animated.timing(y, { toValue: height, duration: 200, easing: Easing.in(Easing.ease), useNativeDriver: true }).start(() => setVisible(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => g.dy > 4,
    onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 110 || (g.dy > 40 && g.vy > 0.6)) closeRef.current();
      else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: true }).start(),
  })).current;

  const backdrop = y.interpolate({ inputRange: [0, 400], outputRange: [1, 0.2], extrapolate: 'clamp' });

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={{ position: 'absolute', inset: 0, opacity: backdrop }}>
          <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(59,53,65,.3)' }} accessibilityLabel="닫기" />
        </Animated.View>
        <Animated.View style={[{ backgroundColor: C.cream, borderTopLeftRadius: R['4xl'], borderTopRightRadius: R['4xl'], maxHeight: '92%', transform: [{ translateY: y }] }, SHADOW.card]}>
          <View {...pan.panHandlers} style={{ paddingTop: 12, paddingBottom: 12, paddingHorizontal: 24 }}>
            <View style={{ alignSelf: 'center', height: 6, width: 40, borderRadius: 3, backgroundColor: C.lav200 }} />
            {title && <T w="heavy" style={{ fontSize: 20, marginTop: 12 }}>{title}</T>}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 6, paddingBottom: Math.max(32, insets.bottom + 16) }}>{children}</ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** 게임기를 든 곰돌이와 고양이 — 웹의 floaty 애니메이션(위아래로 둥실) 재현 */
export function Hero({ width }: { width: number }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(y, { toValue: -6, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(y, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [y]);
  return (
    <Animated.View style={{ transform: [{ translateY: y }] }}>
      <Image source={IMG.hero} style={{ width, aspectRatio: 760 / 413 }} contentFit="contain" accessibilityLabel="게임기를 든 곰돌이와 고양이" />
    </Animated.View>
  );
}

export function Toast() {
  const toast = useToast((s) => s.toast);
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 16, left: 16, right: 16, alignItems: 'center', zIndex: 60 }}>
      <View style={[{ backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 }, SHADOW.card]}>
        <T w="bold" style={{ color: C.white, fontSize: 15 }}>{toast.text}</T>
      </View>
    </View>
  );
}

/** 실시간 표시 불: 사람이 있으면 초록, 없으면 회색 */
export function LiveDot({ on, small = false }: { on: boolean; small?: boolean }) {
  const s = small ? 6 : 8;
  return <View style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: on ? '#40C057' : '#C9C4D6' }} />;
}

/** 상단 바 (뒤로가기 · 제목 · 오른쪽 버튼) */
export function TopBar({ onBack, title, right }: { onBack?: () => void; title?: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 56, paddingHorizontal: 8 }}>
      <View style={{ width: 96 }}>
        {onBack && (
          <Pressable onPress={onBack} accessibilityLabel="뒤로" hitSlop={6} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 }}>
            <IcBack size={24} />
          </Pressable>
        )}
      </View>
      <View style={{ flex: 1, alignItems: 'center' }}>{title && <T w="bold" style={{ fontSize: 17 }}>{title}</T>}</View>
      <View style={{ width: 96, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

/** 일정 간격 리렌더 (타이머용) — 웹 useNow 와 동일 */
export function useNow(interval = 100) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), interval); return () => clearInterval(id); }, [interval]);
  return now;
}

/** 작은 알약 모양 라벨 */
export function Pill({ children, bg = C.lav100, color = C.lav600 }: { children: ReactNode; bg?: string; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: bg }}>
      {typeof children === 'string' ? <T w="bold" style={{ fontSize: 13, color }}>{children}</T> : children}
    </View>
  );
}

/** 확인 시트 (취소 / 위험 동작) */
export function ConfirmSheet({ open, title, desc, confirm, onConfirm, onClose }: { open: boolean; title: string; desc?: string; confirm: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {desc && <T style={{ color: C.inkSoft, marginBottom: 20 }}>{desc}</T>}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button variant="secondary" style={{ flex: 1 }} onPress={onClose}>취소</Button>
        <Button variant="danger" style={{ flex: 1 }} onPress={onConfirm}>{confirm}</Button>
      </View>
    </Sheet>
  );
}

/** 남은 공간 안에서 비율을 지키며 최대한 크게 (웹 Fit 과 동일) — children 에 실제 크기 전달 */
export function Fit({ aspect = 1, max = 9999, children }: { aspect?: number; max?: number; children: (w: number, h: number) => ReactNode }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const width = Math.max(0, Math.min(max, box.w, box.h * aspect));
  return (
    <View style={{ flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {width > 0 && <View style={{ width, height: width / aspect }}>{children(width, width / aspect)}</View>}
    </View>
  );
}

/** 이 값이 바뀔 때마다 톡 튀어나오는 효과 (웹 animate-pop) */
export function PopIn({ k, children, style }: { k: unknown; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    v.setValue(0.6);
    Animated.timing(v, { toValue: 1, duration: 300, easing: Easing.out(Easing.back(1.8)), useNativeDriver: true }).start();
  }, [k, v]);
  return <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>;
}

/** 틀렸을 때 좌우로 흔들기 (웹 animate-shake) — k 가 바뀌면 흔듦 */
export function Shake({ k, children, style, silent }: { k: number; children: ReactNode; style?: StyleProp<ViewStyle>; silent?: boolean }) {
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!k) return;
    if (!silent) sfx.error(); // 틀렸을 때 소리·진동 (웹과 동일)
    Animated.sequence([-6, 6, -4, 4, 0].map((toValue) => Animated.timing(x, { toValue, duration: 50, useNativeDriver: true }))).start();
  }, [k, x]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Animated.View style={[style, { transform: [{ translateX: x }] }]}>{children}</Animated.View>;
}
