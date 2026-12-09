// 웹 components/Avatar.tsx 와 같은 모양 — 데이터(AVATARS·이름·배경색)는 웹 파일을 그대로 import
import { Image } from 'expo-image';
import { View } from 'react-native';
import { AVATARS, toAvatarId, type AvatarId } from '@shared/components/Avatar';
import { CHAR_IMG, IMG } from '@/design/assets';

const LIMITED_IMG: Record<string, number> = { unicorn: IMG.limited_unicorn, wizard: IMG.limited_wizard };
export const avatarSrc = (id: AvatarId) => {
  const aid = toAvatarId(id);
  return aid === 'bot' ? IMG.bot : LIMITED_IMG[aid] ?? (CHAR_IMG as Record<string, number>)[aid];
};

/** 원 배경 위에 캐릭터 전신을 잘리지 않게 올림 */
export function Avatar({ id, size = 48, dim }: { id: AvatarId; size?: number; dim?: boolean }) {
  const aid = toAvatarId(id);
  const bg = AVATARS.find((a) => a.id === aid)?.bg ?? '#fff';
  const special = aid === 'bot' || !!LIMITED_IMG[aid];
  return (
    <View style={{ width: size, height: size, opacity: dim ? 0.5 : 1 }}>
      {!special && <View style={{ position: 'absolute', inset: 0, borderRadius: size / 2, backgroundColor: bg, borderWidth: 1.5, borderColor: 'rgba(59,53,65,.06)' }} />}
      <Image
        source={avatarSrc(aid)}
        contentFit={special ? 'cover' : 'contain'}
        style={special
          ? { width: size, height: size, borderRadius: aid === 'bot' ? 0 : size / 2 }
          : { position: 'absolute', left: size * 0.04, bottom: size * 0.02, width: size * 0.92, height: size * 0.92 }}
      />
    </View>
  );
}
