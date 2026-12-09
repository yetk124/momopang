// 웹 screens/Home.tsx 의 GameRules·GameGuide 를 RN으로 옮김
import { Image } from 'expo-image';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import type { GameMeta } from '@shared/games/registry';
import { GUIDE_IMG, IMG } from '@/design/assets';
import { C, R } from '@/design/theme';
import { GameIcon } from './Icons';
import { Button, T } from './ui';

const guideImg = (id: string, n: number) => (GUIDE_IMG as Record<string, number>)[`${id}-${n}`];

function Chip({ children }: { children: string }) {
  return (
    <View style={{ backgroundColor: 'rgba(255,255,255,.7)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
      <T w="bold" style={{ fontSize: 12, color: C.inkSoft }}>{children}</T>
    </View>
  );
}

/** 게임 목록에서 누르면 나오는 짧은 소개 */
export function GameRules({ g }: { g: GameMeta }) {
  return (
    <View style={{ borderRadius: R['3xl'], padding: 16, backgroundColor: g.tint }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 56, height: 56, borderRadius: R['2xl'], backgroundColor: 'rgba(255,255,255,.8)', alignItems: 'center', justifyContent: 'center' }}>
          <GameIcon id={g.id} size={40} />
        </View>
        <View style={{ flex: 1 }}>
          <T w="heavy" style={{ fontSize: 19 }}>{g.name}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 2 }}>
            <Chip>{g.kind}</Chip><Chip>{`⏱ ${g.time}`}</Chip>
          </View>
        </View>
      </View>
      <T style={{ marginTop: 12, fontSize: 15, lineHeight: 24 }}>{g.desc}</T>
    </View>
  );
}

/** 실제 게임 화면을 폰 모양 틀에 담아서 보여줌 */
function PhoneShot({ src }: { src?: number }) {
  return (
    <View style={{ height: 300, aspectRatio: 360 / 779, borderRadius: 22, backgroundColor: C.white, padding: 5, shadowColor: '#7562D6', shadowOpacity: 0.22, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 6 }}>
      {src
        ? <Image source={src} style={{ width: '100%', height: '100%', borderRadius: 17 }} contentFit="cover" />
        : <View style={{ flex: 1, borderRadius: 17, backgroundColor: C.lav50 }} />}
    </View>
  );
}

/** 자세히 보기: 넘겨보는 가이드 (실제 게임 화면 3장 + 점수) */
export function GameGuide({ g, onDone }: { g: GameMeta; onDone: () => void }) {
  const [w, setW] = useState(0);
  const [page, setPage] = useState(0);
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const pages = [
    { key: 'intro', img: guideImg(g.id, 1), title: g.tagline, body: g.desc as string | null },
    ...g.guide.map((p, i) => ({ key: 'how' + i, img: guideImg(g.id, i + 2), title: p.t, body: p.d as string | null })),
    { key: 'score', img: undefined as number | undefined, title: '점수는 이렇게!', body: null },
  ];
  const go = (i: number) => ref.current?.scrollTo({ x: i * w, animated: true });
  const last = page === pages.length - 1;

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <GameIcon id={g.id} size={24} />
        <T w="heavy" style={{ flex: 1, fontSize: 15 }}>{g.name}</T>
        <T w="bold" style={{ fontSize: 12, color: C.inkMute }}>{`${page + 1} / ${pages.length}`}</T>
      </View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <ScrollView showsVerticalScrollIndicator={false}
            ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / w))}
          >
            {pages.map((p) => (
              <View key={p.key} style={{ width: w }}>
                <View style={{ borderRadius: R['3xl'], padding: 16, alignItems: 'center', backgroundColor: g.tint }}>
                  {p.key === 'score' ? (
                    <View style={{ height: 371, width: '100%', alignItems: 'center', justifyContent: 'center' }}>
                      <Image source={IMG.trophy_crown} style={{ width: 96, height: 96 }} contentFit="contain" />
                      <T w="heavy" style={{ marginTop: 8, fontSize: 18 }}>{p.title}</T>
                      <View style={{ marginTop: 12, width: '100%', maxWidth: 260, gap: 8 }}>
                        {g.scoring.map((sc) => (
                          <View key={sc} style={{ borderRadius: R['2xl'], backgroundColor: 'rgba(255,255,255,.85)', paddingHorizontal: 12, paddingVertical: 8 }}>
                            <T w="bold" style={{ fontSize: 14, textAlign: 'center' }}>{sc}</T>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : <PhoneShot src={p.img} />}
                  {p.key !== 'score' && <T w="heavy" style={{ marginTop: 12, fontSize: 18, textAlign: 'center' }}>{p.title}</T>}
                  {p.body && <T style={{ marginTop: 4, fontSize: 14, lineHeight: 22, color: C.inkSoft, textAlign: 'center', minHeight: 42 }}>{p.body}</T>}
                </View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 }}>
        {pages.map((p, i) => (
          <Pressable key={p.key} onPress={() => go(i)} hitSlop={6} accessibilityLabel={`${i + 1}페이지로`}
            style={{ height: 8, width: i === page ? 20 : 8, borderRadius: 4, backgroundColor: i === page ? C.lav500 : C.lav200 }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Button variant="secondary" style={{ flex: 1 }} onPress={() => (page === 0 ? onDone() : go(page - 1))}>{page === 0 ? '닫기' : '이전'}</Button>
        <Button style={{ flex: 1 }} onPress={() => (last ? onDone() : go(page + 1))}>{last ? '알겠어요!' : '다음'}</Button>
      </View>
    </View>
  );
}
