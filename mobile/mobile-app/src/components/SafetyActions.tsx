// 랜덤 매칭 상대 신고 · 차단 — 웹 components/SafetyActions.tsx 를 RN으로 옮김
// 신고·차단 로직(서버 report_player, blocks 동기화)은 웹 lib/safety.ts 그대로
import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { Pressable, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { blockPlayer, isBlocked, REPORT_REASONS, reportPlayer, type ReportReason } from '@shared/lib/safety';
import { IMG } from '@/design/assets';
import { C, F, R } from '@/design/theme';
import { track } from '@/lib/analytics';
import { useToast } from '@/store/app';
import { useRoom } from '@/store/room';
import { Button, ConfirmSheet, Sheet, T } from './ui';

/** variant 'row': 결과 화면 버튼 두 개 / 'wrap': children(상대 점수판)을 누르면 메뉴 */
export function SafetyActions({ oppName, game, room, variant = 'row', children, style }: {
  oppName: string; game: string; room: string; variant?: 'row' | 'wrap'; children?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const oppMid = useRoom((s) => s.matchOpp);
  const leaveRoom = useRoom((s) => s.leaveRoom);
  const showToast = useToast((s) => s.show);
  const [sheet, setSheet] = useState<'menu' | 'report' | 'block' | null>(null);
  if (!oppMid) return variant === 'wrap' ? <View style={style}>{children}</View> : null;

  const doBlock = async (andLeave: boolean, msg = `${oppName}님을 차단했어요. 다시 매칭되지 않아요`) => {
    await blockPlayer(oppMid, oppName);
    track('player_block', { game });
    if (andLeave) leaveRoom(msg); else showToast(msg);
  };

  const menuRow = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, borderRadius: R['2xl'], backgroundColor: C.white, paddingHorizontal: 16, height: 56 };
  return (
    <>
      {variant === 'wrap' ? (
        <Pressable accessibilityLabel={`${oppName}님 신고 · 차단`} onPress={() => setSheet('menu')} style={({ pressed }) => [style, pressed && { transform: [{ scale: 0.97 }] }]}>
          {children}
        </Pressable>
      ) : (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          {([['report', IMG.ic_report, '신고하기'], ['block', IMG.ic_block, '차단하기']] as const).map(([k, icon, label]) => (
            <Pressable key={k} onPress={() => setSheet(k)} style={({ pressed }) => [{ height: 40, paddingHorizontal: 14, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 6 }, pressed && { backgroundColor: 'rgba(255,255,255,.7)' }]}>
              <Image source={icon} style={{ width: 24, height: 24 }} />
              <T w="bold" style={{ fontSize: 13.5, color: C.inkSoft }}>{label}</T>
            </Pressable>
          ))}
        </View>
      )}
      <Sheet open={sheet === 'menu'} onClose={() => setSheet(null)} title={`${oppName}님에게 문제가 있나요?`}>
        <T style={{ fontSize: 13.5, color: C.inkSoft, marginBottom: 12 }}>게임은 계속 진행 중이에요. 상대에게는 알려지지 않아요.</T>
        <View style={{ gap: 8 }}>
          <Pressable style={menuRow} onPress={() => setSheet('report')}><Image source={IMG.ic_report} style={{ width: 28, height: 28 }} /><T w="bold" style={{ fontSize: 15.5 }}>신고하기</T></Pressable>
          <Pressable style={menuRow} onPress={() => setSheet('block')}><Image source={IMG.ic_block} style={{ width: 28, height: 28 }} /><T w="bold" style={{ fontSize: 15.5 }}>차단하고 나가기</T></Pressable>
        </View>
      </Sheet>
      <ReportSheet open={sheet === 'report'} onClose={() => setSheet(null)} oppName={oppName}
        onSubmit={async (reason, detail, alsoBlock) => {
          const ok = await reportPlayer({ target: oppMid, name: oppName, reason, detail, game, room });
          track('player_report', { game, reason });
          setSheet(null);
          if (!ok) { showToast('신고를 보내지 못했어요. 잠시 후 다시 시도해 주세요'); return; }
          if (alsoBlock && !isBlocked(oppMid)) await doBlock(true, '신고가 접수됐고, 차단했어요');
          else showToast('신고가 접수됐어요. 확인 후 조치할게요');
        }} />
      <ConfirmSheet open={sheet === 'block'} onClose={() => setSheet(null)}
        title={`${oppName}님을 차단할까요?`}
        desc={'차단하면 이 방에서 나가고, 앞으로 랜덤 매칭에서 다시 만나지 않아요.\n설정 > 차단 목록에서 풀 수 있어요.'}
        confirm="차단하고 나가기" onConfirm={() => { setSheet(null); void doBlock(true); }} />
    </>
  );
}

function ReportSheet({ open, onClose, oppName, onSubmit }: { open: boolean; onClose: () => void; oppName: string; onSubmit: (r: ReportReason, detail: string, alsoBlock: boolean) => Promise<void> }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [detail, setDetail] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const resetForm = () => { setReason(null); setDetail(''); setAlsoBlock(true); };
  const close = () => { if (busy) return; onClose(); resetForm(); };
  return (
    <Sheet open={open} onClose={close} title={`${oppName}님 신고하기`}>
      <T style={{ fontSize: 13.5, color: C.inkSoft, marginBottom: 12 }}>어떤 문제가 있었나요? 신고한 사실은 상대에게 알려지지 않아요.</T>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup">
        {REPORT_REASONS.map((r) => {
          const on = reason === r.id;
          return (
            <Pressable key={r.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setReason(r.id)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: R['2xl'], paddingHorizontal: 16, height: 48, backgroundColor: on ? C.lav100 : C.white, borderWidth: 2, borderColor: on ? C.lav400 : 'transparent' }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? C.lav500 : C.lav200, alignItems: 'center', justifyContent: 'center' }}>
                {on && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.lav500 }} />}
              </View>
              <T w="bold" style={{ fontSize: 15, color: on ? C.ink : C.inkSoft }}>{r.label}</T>
            </Pressable>
          );
        })}
      </View>
      <TextInput value={detail} onChangeText={(v) => setDetail(v.slice(0, 200))} multiline numberOfLines={3} placeholder="자세한 내용 (선택)" placeholderTextColor={C.inkMute}
        style={{ marginTop: 12, minHeight: 84, borderRadius: R['2xl'], backgroundColor: C.white, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontSize: 15, fontFamily: F.regular, color: C.ink, textAlignVertical: 'top' }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: alsoBlock }} onPress={() => setAlsoBlock(!alsoBlock)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
          <View style={{ width: 18, height: 18, borderRadius: 4, borderWidth: 2, borderColor: alsoBlock ? C.lav500 : C.lav200, backgroundColor: alsoBlock ? C.lav500 : C.white, alignItems: 'center', justifyContent: 'center' }}>
            {alsoBlock && <T w="heavy" style={{ color: C.white, fontSize: 11, lineHeight: 13 }}>✓</T>}
          </View>
          <T w="bold" style={{ fontSize: 14, color: C.inkSoft }}>차단하고 방에서 나가기</T>
        </Pressable>
        <T style={{ fontSize: 12, color: C.inkMute }}>{`${detail.length}/200`}</T>
      </View>
      <Button style={{ marginTop: 16 }} disabled={!reason || busy}
        onPress={async () => { if (!reason) return; setBusy(true); try { await onSubmit(reason, detail.trim(), alsoBlock); } finally { setBusy(false); resetForm(); } }}>
        {busy ? '보내는 중…' : '신고하기'}
      </Button>
    </Sheet>
  );
}
