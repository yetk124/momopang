// 설정 — 웹 screens/Settings.tsx 와 같은 구성
// 약관·개인정보 처리 방침 문구는 웹과 같은 파일(@shared/lib/legalDocs)을 사용
import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { PanResponder, Pressable, ScrollView, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DOCS, type Doc } from '@shared/lib/legalDocs';
import { Avatar } from '@/components/Avatar';
import { IcNext } from '@/components/Icons';
import { ProfileForm } from '@/components/ProfileForm';
import { Button, ConfirmSheet, Sheet, T, Toast, TopBar } from '@/components/ui';
import { unblockPlayer, useBlocks } from '@shared/lib/safety';
import { C, R, SHADOW } from '@/design/theme';
import { isKakao, kakaoDeleteAccount, kakaoSignOut, signInWithKakao } from '@/lib/kakao';
import { kakaoKeyHash } from '@/lib/kakaoShare';
import { sfx } from '@/lib/sound';
import { useProfile, useToast, type Settings as S } from '@/store/app';

const ic = (d: string) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={C.lav500} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d={d} /></Svg>
);
const ICONS = {
  bgm: ic('M9 18V6l10-2v12M9 18a3 3 0 11-6 0 3 3 0 016 0zM19 16a3 3 0 11-6 0 3 3 0 016 0z'),
  sfx: ic('M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11'),
  vibe: ic('M8 4h8v16H8zM4 8v8M20 8v8M2 10v4M22 10v4'),
  bell: ic('M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0'),
  lang: ic('M4 5h9M8.5 3v2M6 5c0 4 3 7 6 8M11 5c0 4-3 7-6 8M13 21l4-9 4 9M14.5 18h5'),
  chart: ic('M4 20V10M10 20V4M16 20v-7M22 20H2'),
  block: ic('M12 3a9 9 0 100 18 9 9 0 000-18zM5.6 5.6l12.8 12.8'),
};

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={() => onChange(!on)}
      style={{ width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: on ? C.lav400 : '#E3DDEE' }}>
      <View style={[{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.white, transform: [{ translateX: on ? 20 : 0 }] }, SHADOW.soft]} />
    </Pressable>
  );
}
/** 볼륨 슬라이더 (웹 input range 와 같은 0~100, 5단위) — 끌거나 눌러서 조절 */
function Slider({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const [w, setW] = useState(0);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const live = useRef({ x: 0, w: 0, onChange });
  useEffect(() => { live.current.w = w; live.current.onChange = onChange; });
  const pick = (px: number) => {
    const { x, w: tw } = live.current; if (!tw) return;
    const v = Math.round(Math.max(0, Math.min(1, (px - x) / tw)) * 20) * 5;
    live.current.onChange(v);
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { const px = e.nativeEvent.pageX; ref.current?.measureInWindow((x: number) => { live.current.x = x; pick(px); }); },
    onPanResponderMove: (_, g) => pick(g.moveX),
  })).current;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 48, paddingRight: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.lav50 }}>
      <View ref={ref} {...pan.panHandlers} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(Math.max(0, Math.min(100, value + (e.nativeEvent.actionName === 'increment' ? 10 : -10))))}
        style={{ flex: 1, height: 32, justifyContent: 'center' }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: C.lav100 }}>
          <View style={{ width: `${value}%`, height: '100%', borderRadius: 3, backgroundColor: C.lav400 }} />
        </View>
        {w > 0 && <View style={[{ position: 'absolute', left: (value / 100) * w - 11, width: 22, height: 22, borderRadius: 11, backgroundColor: C.white, borderWidth: 3, borderColor: C.lav400 }, SHADOW.soft]} />}
      </View>
      <T w="bold" style={{ width: 40, textAlign: 'right', fontSize: 13, color: C.inkSoft }}>{`${value}%`}</T>
    </View>
  );
}

function Row({ icon, label, right, onPress, last, noBorder }: { icon?: ReactNode; label: string; right?: ReactNode; onPress?: () => void; last?: boolean; noBorder?: boolean }) {
  const inner = (
    <>
      {icon}
      <T w="bold" style={{ flex: 1, fontSize: 15 }}>{label}</T>
      {right ?? <IcNext size={20} color={C.inkMute} />}
    </>
  );
  const style = { minHeight: 52, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 16, borderBottomWidth: last || noBorder ? 0 : 1, borderBottomColor: C.lav50 };
  return onPress
    ? <Pressable onPress={onPress} style={({ pressed }) => [style, pressed && { backgroundColor: C.lav50 }]}>{inner}</Pressable>
    : <View style={style}>{inner}</View>;
}
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <T w="heavy" style={{ fontSize: 13, color: C.inkSoft, paddingHorizontal: 4, marginBottom: 6 }}>{title}</T>
      <View style={[{ borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.85)', overflow: 'hidden' }, SHADOW.soft]}>{children}</View>
    </View>
  );
}

export default function Settings() {
  const profile = useProfile((s) => s.profile);
  const kid = useProfile((s) => s.kid === true);
  const setKid = useProfile((s) => s.setKid);
  const st = useProfile((s) => s.settings);
  const set = useProfile((s) => s.setSettings);
  const reset = useProfile((s) => s.reset);
  const showToast = useToast((s) => s.show);
  const [sheet, setSheet] = useState<'profile' | 'notify' | 'lang' | 'reset' | 'logout' | 'withdraw' | 'blocks' | Doc | null>(null);
  const blocks = useBlocks();
  // 빌드한 안드로이드 앱에서만: 카카오 디벨로퍼스에 등록할 키 해시 (눌러서 복사)
  const [keyHash, setKeyHash] = useState<string | null>(null);
  useEffect(() => { void kakaoKeyHash().then(setKeyHash); }, []);
  // 카카오 로그인 상태 (웹 lib/account isKakao 와 같은 값)
  const [kakaoOn, setKakaoOn] = useState(isKakao());
  const [busy, setBusy] = useState(false);
  const kakao = async () => {
    setBusy(true);
    try { if ((await signInWithKakao()) === 'ok') { setKakaoOn(true); showToast('카카오 계정에 연결했어요'); } }
    catch (e) { showToast((e as Error).message); }
    setBusy(false);
  };
  const doc = sheet && sheet in DOCS ? DOCS[sheet as Doc] : null;
  const toggle = (key: keyof S, label: string) => <Toggle label={label} on={st[key] as boolean} onChange={(v) => set({ [key]: v } as Partial<S>)} />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.lav50 }} edges={['top']}>
      <TopBar title="설정" />
      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 20 }}>
        <Group title="내 계정">
          <Pressable onPress={() => setSheet('profile')} style={({ pressed }) => [{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: C.lav50 }, pressed && { backgroundColor: C.lav50 }]}>
            {profile && <Avatar id={profile.avatar} size={52} />}
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <T w="heavy" numberOfLines={1} style={{ fontSize: 17, flexShrink: 1 }}>{profile?.nickname}</T>
                {kakaoOn
                  ? <View style={{ borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: '#FEE500' }}><T w="bold" style={{ fontSize: 11 }}>kakao</T></View>
                  : <View style={{ borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: C.lav50 }}><T w="bold" style={{ fontSize: 11, color: C.inkSoft }}>게스트</T></View>}
              </View>
              <T style={{ fontSize: 13, color: C.inkMute }}>닉네임 · 아바타 바꾸기</T>
            </View>
            <IcNext size={20} color={C.inkMute} />
          </Pressable>
          {!kid && (kakaoOn
            ? <>
                <Row label="로그아웃" onPress={() => setSheet('logout')} right={<T w="bold" style={{ fontSize: 13, color: C.inkMute }}>카카오 연결됨</T>} />
                <Row label="회원 탈퇴" onPress={() => setSheet('withdraw')} right={<T w="bold" style={{ fontSize: 13, color: '#C9433A' }}>탈퇴</T>} />
              </>
            : <Row label="카카오로 기록 저장하기" onPress={() => void kakao()} right={<T w="bold" style={{ fontSize: 13, color: C.inkMute }}>{busy ? '로그인 중…' : '폰을 바꿔도 기록 유지'}</T>} />)}
          <Row last label="어린이 모드 (만 14세 미만)" right={<Toggle label="어린이 모드" on={kid} onChange={(v) => { setKid(v); showToast(v ? '어린이 모드를 켰어요 · 랜덤 매칭이 꺼져요' : '어린이 모드를 껐어요'); }} />} />
        </Group>

        <Group title="환경 설정">
          <Row icon={ICONS.bgm} label="배경음 설정" right={toggle('bgm', '배경음')} noBorder={st.bgm} />
          {st.bgm && <Slider label="배경음 크기" value={st.bgmVol} onChange={(v) => set({ bgmVol: v })} />}
          <Row icon={ICONS.sfx} label="효과음 설정" right={toggle('sfx', '효과음')} noBorder={st.sfx} />
          {st.sfx && <Slider label="효과음 크기" value={st.sfxVol} onChange={(v) => { if (v !== st.sfxVol) { set({ sfxVol: v }); sfx.tap(); } }} />}
          <Row icon={ICONS.vibe} label="진동 설정" right={toggle('vibe', '진동')} />
          <Row icon={ICONS.bell} label="알림 설정" onPress={() => setSheet('notify')} />
          {(!kid || blocks.length > 0) && (
            <Row icon={ICONS.block} label="차단 목록" onPress={() => setSheet('blocks')}
              right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T style={{ fontSize: 14, color: C.inkMute }}>{`${blocks.length}명`}</T><IcNext size={20} color={C.inkMute} /></View>} />
          )}
          {kid
            ? <Row icon={ICONS.chart} label="사용 통계 보내기" right={<T style={{ fontSize: 13, color: C.inkMute }}>어린이 모드라 꺼져 있어요</T>} />
            : <Row icon={ICONS.chart} label="사용 통계 보내기" right={toggle('analytics', '사용 통계')} />}
          <Row last icon={ICONS.lang} label="언어 설정" onPress={() => setSheet('lang')}
            right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T style={{ fontSize: 14, color: C.inkMute }}>한국어</T><IcNext size={20} color={C.inkMute} /></View>} />
        </Group>

        <Group title="고객 지원">
          <Row label="개인정보 처리 방침" onPress={() => setSheet('privacy')} />
          <Row label="이용 약관" onPress={() => setSheet('terms')} />
          <Row last label="환불 정책" onPress={() => setSheet('refund')} />
        </Group>

        <Group title="앱 정보">
          <Row label="연결 방식" right={<T style={{ fontSize: 14, color: C.inkMute }}>온라인</T>} />
          <Row label="버전" right={<T style={{ fontSize: 14, color: C.inkMute }}>0.1.0 (모바일)</T>} />
          {keyHash && <Row label="카카오 키 해시" onPress={() => { void Clipboard.setStringAsync(keyHash).then(() => showToast('키 해시를 복사했어요')); }} right={<T numberOfLines={1} style={{ fontSize: 12, color: C.inkMute, maxWidth: 170 }}>{keyHash}</T>} />}
          <Row last label="처음부터 다시 시작" onPress={() => setSheet('reset')} right={<T w="bold" style={{ fontSize: 13, color: '#C9433A' }}>초기화</T>} />
        </Group>
        <T style={{ textAlign: 'center', fontSize: 12, color: C.inkMute }}>통화는 카카오톡·전화·디스코드로, 게임은 모모팡에서!</T>
      </ScrollView>

      <Sheet open={sheet === 'profile'} onClose={() => setSheet(null)} title="프로필">
        <ProfileForm submitLabel="저장" onDone={() => setSheet(null)} />
      </Sheet>
      <Sheet open={sheet === 'notify'} onClose={() => setSheet(null)} title="알림 설정">
        <T style={{ fontSize: 13, color: C.inkMute, marginBottom: 12 }}>앱을 보고 있을 땐 화면 위에, 통화 앱 등으로 넘어가 있을 땐 폰 알림으로 알려드려요.</T>
        <View style={{ borderRadius: R['3xl'], backgroundColor: C.white, overflow: 'hidden' }}>
          <Row label="친구 입장·퇴장 알림" right={toggle('notifyJoin', '입장 알림')} />
          <Row label="상대 준비 완료 알림" right={toggle('notifyReady', '준비 알림')} />
          <Row last label="재경기 요청 알림" right={toggle('notifyRematch', '재경기 알림')} />
        </View>
      </Sheet>
      <Sheet open={sheet === 'blocks'} onClose={() => setSheet(null)} title="차단 목록">
        <T style={{ fontSize: 13.5, color: C.inkSoft, marginBottom: 12 }}>{`차단한 사람은 랜덤 매칭에서 다시 만나지 않아요.${kakaoOn ? ' 카카오 계정에 저장돼요.' : ' 이 기기에만 저장돼요.'}`}</T>
        {blocks.length === 0
          ? <T style={{ paddingVertical: 32, textAlign: 'center', fontSize: 14, color: C.inkMute }}>차단한 사람이 없어요</T>
          : <View style={{ borderRadius: R['3xl'], backgroundColor: 'rgba(255,255,255,.85)', overflow: 'hidden' }}>
              {blocks.map((b, i) => (
                <View key={b.mid} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.lav50 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T w="bold" numberOfLines={1} style={{ fontSize: 15 }}>{b.name || '알 수 없음'}</T>
                    <T style={{ fontSize: 12, color: C.inkMute }}>{`${new Date(b.at).toLocaleDateString('ko-KR')} 차단`}</T>
                  </View>
                  <Pressable onPress={() => { void unblockPlayer(b.mid); showToast(`${b.name || '상대'}님 차단을 풀었어요`); }}
                    style={{ height: 32, paddingHorizontal: 12, borderRadius: 999, backgroundColor: C.lav50, justifyContent: 'center' }}>
                    <T w="bold" style={{ fontSize: 13, color: C.inkSoft }}>차단 해제</T>
                  </Pressable>
                </View>
              ))}
            </View>}
      </Sheet>
      <ConfirmSheet open={sheet === 'withdraw'} title="정말 탈퇴할까요?" desc="카카오 계정 연결과 저장된 프로필·게임 기록·랭킹이 모두 삭제되고 되돌릴 수 없어요." confirm="탈퇴하기"
        onClose={() => setSheet(null)}
        onConfirm={async () => {
          setSheet(null);
          try { await kakaoDeleteAccount(); setKakaoOn(false); showToast('탈퇴했어요 · 그동안 고마웠어요'); }
          catch (e) { showToast((e as Error).message); }
        }} />
      <Sheet open={sheet === 'lang'} onClose={() => setSheet(null)} title="언어 설정">
        <View style={{ borderRadius: R['3xl'], backgroundColor: C.white, overflow: 'hidden' }}>
          {([['ko', '한국어', true], ['en', 'English', false], ['ja', '日本語', false]] as const).map(([k, label, ok], i) => (
            <Pressable key={k} disabled={!ok} onPress={() => { set({ lang: k }); setSheet(null); }}
              style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12, opacity: ok ? 1 : 0.5, borderBottomWidth: i < 2 ? 1 : 0, borderBottomColor: C.lav50 }}>
              <T w="bold" style={{ flex: 1, fontSize: 15 }}>{label}</T>
              {!ok
                ? <View style={{ backgroundColor: C.butter100, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><T w="bold" style={{ fontSize: 12 }}>준비중</T></View>
                : st.lang === k ? <T w="heavy" style={{ color: C.lav500 }}>✓</T> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>
      <Sheet open={sheet === 'reset'} onClose={() => setSheet(null)} title="처음부터 다시 시작할까요?">
        <T style={{ color: C.inkSoft, marginBottom: 20 }}>{'이 기기에 저장된 프로필과 설정을 지우고\n첫 화면(온보딩)으로 돌아가요.'}</T>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button variant="secondary" style={{ flex: 1 }} onPress={() => setSheet(null)}>취소</Button>
          <Button variant="danger" style={{ flex: 1 }} onPress={() => { setSheet(null); reset(); }}>초기화</Button>
        </View>
      </Sheet>
      <Sheet open={sheet === 'logout'} onClose={() => setSheet(null)} title="로그아웃할까요?">
        <T style={{ color: C.inkSoft, marginBottom: 20 }}>{'카카오 계정 연결을 끊고 게스트로 돌아가요.\n기록은 계정에 남아 있어서 다시 로그인하면 불러와요.'}</T>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button variant="secondary" style={{ flex: 1 }} onPress={() => setSheet(null)}>취소</Button>
          <Button variant="danger" style={{ flex: 1 }} onPress={() => { setSheet(null); void kakaoSignOut().then(() => { setKakaoOn(false); showToast('로그아웃했어요'); }); }}>로그아웃</Button>
        </View>
      </Sheet>
      <Sheet open={!!doc} onClose={() => setSheet(null)} title={doc?.title}>
        <View style={{ gap: 16 }}>
          {doc?.body.map(([h, p]) => (
            <View key={h}>
              <T w="heavy" style={{ fontSize: 14, marginBottom: 4 }}>{h}</T>
              <T style={{ fontSize: 14, lineHeight: 22, color: C.inkSoft }}>{p}</T>
            </View>
          ))}
          <T style={{ fontSize: 12, color: C.inkMute, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.lav50 }}>시행일: 2026년 12월 1일 (초안 · 정식 출시 전 법률 검토가 필요해요)</T>
        </View>
      </Sheet>
      <Toast />
    </SafeAreaView>
  );
}
