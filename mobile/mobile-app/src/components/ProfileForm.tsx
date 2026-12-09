// 웹 screens/Onboarding.tsx 의 ProfileForm 을 RN으로 옮김
// 닉네임 검사(filterNickInput·hasBadWord)와 아바타·해금 조건 데이터는 웹 코드를 그대로 사용
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { AVATARS, LIMITED_AVATARS, type AvatarId } from '@shared/components/Avatar';
import { loadProgress, UNLOCKS } from '@shared/lib/unlocks';
import { filterNickInput, hasBadWord } from '@shared/net/validate';
import { IMG } from '@/design/assets';
import { C, F, R } from '@/design/theme';
import { useProfile, useToast } from '@/store/app';
import { Avatar } from './Avatar';
import { IcLock } from './Icons';
import { Button, T } from './ui';

const LIMITED_IMG: Record<string, number> = { unicorn: IMG.limited_unicorn, wizard: IMG.limited_wizard };

export function ProfileForm({ submitLabel, onDone }: { submitLabel: string; onDone?: () => void }) {
  const kidMode = useProfile((s) => s.kid === true);
  const profile = useProfile((s) => s.profile);
  const setProfile = useProfile((s) => s.setProfile);
  const showToast = useToast((s) => s.show);
  const [name, setName] = useState(profile?.nickname ?? '');
  const [avatar, setAvatar] = useState<AvatarId>(profile?.avatar ?? 'rabbit');
  const [focus, setFocus] = useState(false);
  const trimmed = name.trim();
  const bad = hasBadWord(trimmed);
  const valid = trimmed.length >= 1 && !bad;
  // 한정판 해금 진행도 (웹 lib/unlocks 그대로 — localStorage polyfill 위에서 동작)
  const progress = useMemo(() => loadProgress(), []);
  const unlocked: string[] = progress.unlocked;
  // 6칸 격자: 실제 너비로 칸 크기 계산 (퍼센트+scale로 하면 선택 테두리가 잘림)
  const [gw, setGw] = useState(0);
  const GAP = 8;
  const size = gw ? Math.floor((gw - GAP * 5) / 6) : 0;
  const img = Math.min(46, size - 10);

  const cell = (selected: boolean) => ({
    width: size, height: size, borderRadius: R['2xl'], alignItems: 'center' as const, justifyContent: 'center' as const,
    backgroundColor: selected ? C.white : 'rgba(255,255,255,.6)', borderWidth: 3, borderColor: selected ? C.lav400 : 'transparent',
  });

  return (
    <View style={{ gap: 24 }}>
      <View style={{ alignItems: 'center' }}><Avatar id={avatar} size={112} /></View>
      <View>
        <T w="bold" style={{ fontSize: 14, color: C.inkSoft, marginBottom: 8 }}>닉네임</T>
        <TextInput
          value={name} onChangeText={(v) => setName(filterNickInput(v))} maxLength={10} autoCorrect={false} autoCapitalize="none"
          placeholder="친구에게 보일 이름" placeholderTextColor={C.inkMute} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          style={{ height: 56, borderRadius: R['2xl'], backgroundColor: C.white, borderWidth: 1, borderColor: focus ? C.lav400 : C.lav100, paddingHorizontal: 16, fontSize: 17, fontFamily: F.bold, color: C.ink }}
        />
        <View style={{ marginTop: 6, flexDirection: 'row', justifyContent: 'space-between' }}>
          <T w={bad ? 'bold' : 'regular'} style={{ fontSize: 13, color: bad ? '#C9433A' : C.inkMute }}>{bad ? '사용할 수 없는 단어가 있어요' : kidMode ? '실명 대신 별명을 써요 · 한글·영문·숫자만' : '한글·영문·숫자만 쓸 수 있어요'}</T>
          <T style={{ fontSize: 13, color: C.inkMute }}>{`${name.length}/10`}</T>
        </View>
      </View>
      <View>
        <T w="bold" style={{ fontSize: 14, color: C.inkSoft, marginBottom: 8 }}>아바타</T>
        <View onLayout={(e) => setGw(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
          {size > 0 && AVATARS.map((a) => (
            <Pressable key={a.id} onPress={() => setAvatar(a.id)} accessibilityLabel={a.name} style={cell(avatar === a.id)}>
              <Avatar id={a.id} size={img} />
            </Pressable>
          ))}
        </View>
        <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T w="bold" style={{ fontSize: 14, color: C.inkSoft }}>한정판</T>
          <View style={{ backgroundColor: C.butter300, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
            <T w="heavy" style={{ fontSize: 11 }}>LIMITED</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: GAP, marginTop: 8 }}>
          {size > 0 && LIMITED_AVATARS.map((a) => {
            const u = UNLOCKS.find((x) => x.id === a.id)!;
            const open = unlocked.includes(a.id);
            const [cur, need] = u.step(progress);
            return (
              <Pressable key={a.id} accessibilityLabel={open ? a.name : `${a.name} (잠김, ${u.how})`}
                onPress={() => (open ? setAvatar(a.id) : showToast(`${a.name}: ${u.how}하면 열려요 (지금 ${cur}/${need})`))}
                style={cell(avatar === a.id)}>
                <Image source={LIMITED_IMG[a.id]} style={{ width: img, height: img, borderRadius: img / 2, opacity: open ? 1 : 0.6 }} />
                {!open && (
                  <View style={{ position: 'absolute', bottom: -4, right: -4, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(59,53,65,.8)', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.white }}>
                    <IcLock />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
        <View style={{ marginTop: 10, gap: 6 }}>
          {UNLOCKS.map((u) => {
            const [cur, need] = u.step(progress);
            const open = unlocked.includes(u.id);
            return (
              <View key={u.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <T w="bold" style={{ width: 68, fontSize: 12.5 }}>{u.name}</T>
                <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: C.lav100, overflow: 'hidden' }}>
                  <View style={{ width: `${(cur / need) * 100}%`, height: '100%', borderRadius: 4, backgroundColor: open ? '#40C057' : C.lav400 }} />
                </View>
                <T w="bold" style={{ fontSize: 12.5, color: open ? '#2F9E44' : C.inkMute }}>{open ? '해금 완료' : `${u.how} ${cur}/${need}`}</T>
              </View>
            );
          })}
        </View>
      </View>
      <Button disabled={!valid} onPress={() => { if (!valid) return; setProfile(trimmed, avatar); onDone?.(); }}>{submitLabel}</Button>
    </View>
  );
}
