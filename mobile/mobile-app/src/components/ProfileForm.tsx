// 웹 screens/Onboarding.tsx 의 ProfileForm 을 RN으로 옮김
// 닉네임 검사(filterNickInput·hasBadWord)와 아바타·해금 조건 데이터는 웹 코드를 그대로 사용
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { AVATARS, LIMITED_AVATARS, type AvatarId } from '@shared/components/Avatar';
import { UNLOCKS } from '@shared/lib/unlocks';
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
  // 해금 진행도는 게임 기록 연결 후 반영 (지금은 모두 잠김)
  const unlocked: string[] = [];

  const cell = (selected: boolean) => ({
    flexBasis: '14%' as const, flexGrow: 1, aspectRatio: 1, borderRadius: R['2xl'], alignItems: 'center' as const, justifyContent: 'center' as const,
    backgroundColor: selected ? C.white : 'rgba(255,255,255,.6)', borderWidth: selected ? 3 : 0, borderColor: C.lav400,
    transform: [{ scale: selected ? 1.05 : 1 }],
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
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {AVATARS.map((a) => (
            <Pressable key={a.id} onPress={() => setAvatar(a.id)} accessibilityLabel={a.name} style={cell(avatar === a.id)}>
              <Avatar id={a.id} size={46} />
            </Pressable>
          ))}
        </View>
        <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T w="bold" style={{ fontSize: 14, color: C.inkSoft }}>한정판</T>
          <View style={{ backgroundColor: C.butter300, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
            <T w="heavy" style={{ fontSize: 11 }}>LIMITED</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          {LIMITED_AVATARS.map((a) => {
            const u = UNLOCKS.find((x) => x.id === a.id)!;
            const open = unlocked.includes(a.id);
            return (
              <Pressable key={a.id} onPress={() => (open ? setAvatar(a.id) : showToast(`${a.name}: ${u.how}하면 열려요`))}
                style={[cell(avatar === a.id), { flexGrow: 0, width: 52 }]}>
                <Image source={LIMITED_IMG[a.id]} style={{ width: 46, height: 46, borderRadius: 23, opacity: open ? 1 : 0.6 }} />
                {!open && (
                  <View style={{ position: 'absolute', bottom: -2, right: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(59,53,65,.8)', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.white }}>
                    <IcLock />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
      <Button disabled={!valid} onPress={() => { if (!valid) return; setProfile(trimmed, avatar); onDone?.(); }}>{submitLabel}</Button>
    </View>
  );
}
