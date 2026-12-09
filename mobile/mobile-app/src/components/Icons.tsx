// 웹 components/Icons.tsx 의 라인 아이콘을 react-native-svg로 옮김 (path 데이터 동일)
import { Image } from 'expo-image';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { GAME_ICON_IMG } from '@/design/assets';
import { C } from '@/design/theme';

type P = { size?: number; color?: string };
const line = (d: string) =>
  function LineIcon({ size = 20, color = C.ink }: P) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <Path d={d} />
      </Svg>
    );
  };

export const IcBack = line('M15 5l-7 7 7 7');
export const IcNext = line('M9 5l7 7-7 7');
export const IcClose = line('M6 6l12 12M18 6L6 18');
export const IcUsers = line('M9 11a3 3 0 100-6 3 3 0 000 6zM3 19c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 010 6M17 14c2 .5 4 2 4 5');
export const IcBot = line('M12 3v3M6 8h12a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2v-7a2 2 0 012-2zM9 13h.01M15 13h.01M9 16h6');
export const IcHome = line('M4 11l8-7 8 7v9h-5v-6H9v6H4z');
export const IcTrophy = line('M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 20h8');
export const IcGear = line('M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-1-3-2 .2-1.3-1.3L17 5l-3-1-1 2h-2L10 4 7 5l.3 1.9L6 8.2 4 8l-1 3 2 1v0l-2 1 1 3 2-.2 1.3 1.3L7 19l3 1 1-2h2l1 2 3-1-.3-1.9 1.3-1.3 2 .2 1-3z');
export const IcCopy = line('M9 9h10v10H9zM5 15V5h10');
export const IcLink = line('M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1');
export const IcClock = line('M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2');

export function IcDice({ size = 20, color = C.ink }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={3.5} y={3.5} width={17} height={17} rx={4.5} />
      {[[8.5, 8.5], [15.5, 8.5], [12, 12], [8.5, 15.5], [15.5, 15.5]].map(([cx, cy]) => (
        <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={1.1} fill={color} stroke="none" />
      ))}
    </Svg>
  );
}

export function IcLock({ size = 14, color = '#fff' }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={5} y={11} width={14} height={10} rx={2} />
      <Path d="M8 11V8a4 4 0 018 0v3" />
    </Svg>
  );
}

/** 게임 아이콘: 웹과 같은 픽셀 아이콘 이미지 (src/assets/icons) */
export function GameIcon({ id, size = 40 }: { id: string; size?: number }) {
  const src = (GAME_ICON_IMG as Record<string, number>)[id];
  if (!src) return null;
  return <Image source={src} style={{ width: size, height: size }} contentFit="contain" />;
}
