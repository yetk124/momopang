import { useState, type ReactNode } from 'react'
import { Avatar } from '../components/Avatar'
import { IcNext } from '../components/Icons'
import { ConfirmSheet, Sheet, TopBar } from '../components/ui'
import { useSettings, type Settings as S } from '../lib/settings'
import { sfx } from '../lib/sfx'
import { supabaseConfigured } from '../net/transports'
import { useStore } from '../store'
import { ProfileForm } from './Onboarding'
import { kakaoAvailable, signInWithKakao, signOut } from '../lib/auth'
import { deleteAccount } from '../lib/account'
import { getLoginType, setLoginType } from '../lib/storage'
import { unblockPlayer, useBlocks } from '../lib/safety'
import { DOCS, type Doc } from '../lib/legalDocs'

const ic = (d: string) => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 text-lav-500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
)
const ICONS = {
  bgm: ic('M9 18V6l10-2v12M9 18a3 3 0 11-6 0 3 3 0 016 0zM19 16a3 3 0 11-6 0 3 3 0 016 0z'),
  sfx: ic('M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11'),
  vibe: ic('M8 4h8v16H8zM4 8v8M20 8v8M2 10v4M22 10v4'),
  bell: ic('M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0'),
  lang: ic('M4 5h9M8.5 3v2M6 5c0 4 3 7 6 8M11 5c0 4-3 7-6 8M13 21l4-9 4 9M14.5 18h5'),
  chart: ic('M4 20V10M10 20V4M16 20v-7M22 20H2'),
  block: ic('M12 3a9 9 0 100 18 9 9 0 000-18zM5.6 5.6l12.8 12.8'),
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`w-12 h-7 rounded-full p-[3px] transition shrink-0 ${on ? 'bg-lav-400' : 'bg-[#E3DDEE]'}`}>
      <span className={`block w-[22px] h-[22px] rounded-full bg-white shadow transition ${on ? 'translate-x-5' : ''}`} />
    </button>
  )
}
function Slider({ value, onChange, disabled, label }: { value: number; onChange: (v: number) => void; disabled?: boolean; label: string }) {
  return (
    <div className={`flex items-center gap-3 px-4 pb-3 -mt-1 ${disabled ? 'opacity-40' : ''}`}>
      <span className="w-5" />
      <input type="range" min={0} max={100} step={5} value={value} disabled={disabled} aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="vol flex-1 cursor-pointer disabled:cursor-default" style={{ ['--p' as string]: `${value}%` }} />
      <span className="w-9 text-right text-[13px] font-bold text-ink-soft tabular-nums">{value}%</span>
    </div>
  )
}
function Row({ icon, label, right, onClick }: { icon?: ReactNode; label: string; right?: ReactNode; onClick?: () => void }) {
  const inner = (
    <>
      {icon}
      <span className="flex-1 text-left text-[15px] font-semibold">{label}</span>
      {right ?? <IcNext className="w-5 h-5 text-ink-mute" />}
    </>
  )
  return onClick
    ? <button onClick={onClick} className="w-full min-h-[52px] flex items-center gap-3 px-4 active:bg-lav-50">{inner}</button>
    : <div className="min-h-[52px] flex items-center gap-3 px-4">{inner}</div>
}
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[13px] font-extrabold text-ink-soft px-1 mb-1.5">{title}</h2>
      <div className="rounded-3xl bg-white/85 shadow-soft divide-y divide-lav-50 overflow-hidden">{children}</div>
    </section>
  )
}

export function Settings() {
  const st = useSettings()
  const profile = useStore((s) => s.profile)
  const [sheet, setSheet] = useState<'profile' | 'notify' | 'lang' | 'withdraw' | 'blocks' | Doc | null>(null)
  const blocks = useBlocks()
  const [loginType, setLoginTypeState] = useState(getLoginType())
  const set = (p: Partial<S>) => { st.set(p); if (p.sfx || p.vibe) sfx.tap() }
  const doc = sheet && sheet in DOCS ? DOCS[sheet as Doc] : null

  return (
    <div className="flex-1 flex flex-col">
      <TopBar title="설정" />
      <div className="px-5 pb-8 flex flex-col gap-5">
        <Group title="내 계정">
          <button onClick={() => setSheet('profile')} className="w-full p-4 flex items-center gap-3 text-left active:bg-lav-50">
            {profile && <Avatar id={profile.avatar} size={52} />}
            <div className="flex-1 min-w-0">
              <p className="flex items-center gap-1.5 font-extrabold text-[17px]">
                <span className="truncate">{profile?.nickname}</span>
                {loginType === 'kakao'
                  ? <span className="shrink-0 text-[11px] font-bold rounded-full px-2 py-0.5" style={{ background: '#FEE500' }}>kakao</span>
                  : <span className="shrink-0 text-[11px] font-bold rounded-full px-2 py-0.5 bg-lav-50 text-ink-soft">게스트</span>}
              </p>
              <p className="text-[13px] text-ink-mute">닉네임 · 아바타 바꾸기</p>
            </div>
            <IcNext className="w-5 h-5 text-ink-mute" />
          </button>
          {loginType === 'kakao' ? (
            <>
              <Row label="로그아웃" onClick={async () => { await signOut(); setLoginType('guest'); setLoginTypeState('guest'); useStore.getState().showToast('로그아웃했어요 · 게스트로 계속 이용해요') }} />
              <Row label="회원 탈퇴" onClick={() => setSheet('withdraw')} right={<span className="text-[13px] text-[#C9433A] font-semibold">탈퇴</span>} />
            </>
          ) : st.kid ? null : (
            <Row label="카카오로 기록 저장하기" onClick={async () => {
              if (!kakaoAvailable) { useStore.getState().showToast('카카오 로그인은 정식 버전에서 열려요'); return }
              try { await signInWithKakao() } catch (e) { useStore.getState().showToast((e as Error).message) }
            }} />
          )}
          {loginType !== 'kakao' && (
            <Row label="어린이 모드 (만 14세 미만)" right={<Toggle label="어린이 모드" on={st.kid === true} onChange={(v) => { set({ kid: v }); useStore.getState().showToast(v ? '어린이 모드를 켰어요 · 카카오 로그인·랜덤 매칭·이용 통계가 꺼져요' : '어린이 모드를 껐어요') }} />} />
          )}
        </Group>

        <Group title="환경 설정">
          <div>
            <Row icon={ICONS.bgm} label="배경음 설정" right={<Toggle label="배경음" on={st.bgm} onChange={(v) => set({ bgm: v })} />} />
            {st.bgm && <Slider label="배경음 크기" value={st.bgmVol} onChange={(v) => st.set({ bgmVol: v })} />}
          </div>
          <div>
            <Row icon={ICONS.sfx} label="효과음 설정" right={<Toggle label="효과음" on={st.sfx} onChange={(v) => set({ sfx: v })} />} />
            {st.sfx && <Slider label="효과음 크기" value={st.sfxVol} onChange={(v) => { st.set({ sfxVol: v }); sfx.tap() }} />}
          </div>
          <Row icon={ICONS.vibe} label="진동 설정" right={<Toggle label="진동" on={st.vibe} onChange={(v) => set({ vibe: v })} />} />
          <Row icon={ICONS.bell} label="알림 설정" onClick={() => setSheet('notify')} />
          {(!st.kid || blocks.length > 0) && <Row icon={ICONS.block} label="차단 목록" onClick={() => setSheet('blocks')} right={<span className="flex items-center gap-1 text-[14px] text-ink-mute tabular-nums">{blocks.length}명<IcNext className="w-5 h-5" /></span>} />}
          {st.kid
            ? <Row icon={ICONS.chart} label="사용 통계 보내기" right={<span className="text-[13px] text-ink-mute">어린이 모드라 꺼져 있어요</span>} />
            : <Row icon={ICONS.chart} label="사용 통계 보내기" right={<Toggle label="사용 통계" on={st.analytics !== 'denied'} onChange={(v) => set({ analytics: v ? 'granted' : 'denied' })} />} />}
          <Row icon={ICONS.lang} label="언어 설정" onClick={() => setSheet('lang')} right={<span className="flex items-center gap-1 text-[14px] text-ink-mute">한국어<IcNext className="w-5 h-5" /></span>} />
        </Group>

        <Group title="고객 지원">
          <Row label="개인정보 처리 방침" onClick={() => setSheet('privacy')} />
          <Row label="이용 약관" onClick={() => setSheet('terms')} />
          <Row label="환불 정책" onClick={() => setSheet('refund')} />
        </Group>

        <Group title="앱 정보">
          <Row label="연결 방식" right={<span className="text-[14px] text-ink-mute">{supabaseConfigured ? '온라인' : '데모 (같은 브라우저)'}</span>} />
          <Row label="버전" right={<span className="text-[14px] text-ink-mute tabular-nums">0.1.0</span>} />
        </Group>
        <p className="text-center text-[12px] text-ink-mute">통화는 카카오톡·전화·디스코드로, 게임은 모모팡에서!</p>
      </div>

      <Sheet open={sheet === 'profile'} onClose={() => setSheet(null)} title="프로필">
        <ProfileForm submitLabel="저장" onDone={() => setSheet(null)} />
      </Sheet>
      <ConfirmSheet open={sheet === 'withdraw'} title="정말 탈퇴할까요?" desc="카카오 계정 연결과 저장된 프로필·게임 기록·랭킹이 모두 삭제되고 되돌릴 수 없어요." confirm="탈퇴하기"
        onClose={() => setSheet(null)}
        onConfirm={async () => {
          setSheet(null)
          try {
            await deleteAccount()
            useStore.setState({ profile: null, screen: 'onboard' })
            useStore.getState().showToast('탈퇴했어요 · 그동안 고마웠어요')
          } catch (e) { useStore.getState().showToast((e as Error).message) }
        }} />
      <Sheet open={sheet === 'blocks'} onClose={() => setSheet(null)} title="차단 목록">
        <p className="text-[13.5px] text-ink-soft -mt-1 mb-3">차단한 사람은 랜덤 매칭에서 다시 만나지 않아요.{loginType === 'kakao' ? ' 카카오 계정에 저장돼요.' : ' 이 기기에만 저장돼요.'}</p>
        {blocks.length === 0
          ? <p className="py-8 text-center text-[14px] text-ink-mute">차단한 사람이 없어요</p>
          : <div className="rounded-3xl bg-white/85 divide-y divide-lav-50 overflow-hidden">
              {blocks.map((b) => (
                <div key={b.mid} className="min-h-[52px] flex items-center gap-3 px-4">
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-semibold truncate">{b.name || '알 수 없음'}</span>
                    <span className="block text-[12px] text-ink-mute">{new Date(b.at).toLocaleDateString('ko-KR')} 차단</span>
                  </span>
                  <button className="h-8 px-3 rounded-full bg-lav-50 text-[13px] font-bold text-ink-soft active:scale-95" onClick={() => { void unblockPlayer(b.mid); useStore.getState().showToast(`${b.name || '상대'}님 차단을 풀었어요`) }}>차단 해제</button>
                </div>
              ))}
            </div>}
      </Sheet>
      <Sheet open={sheet === 'notify'} onClose={() => setSheet(null)} title="알림 설정">
        <p className="text-[13px] text-ink-mute mb-3">앱을 보고 있을 때 화면 위에 짧게 알려드려요.</p>
        <div className="rounded-3xl bg-white divide-y divide-lav-50">
          <Row label="친구 입장·퇴장 알림" right={<Toggle label="입장 알림" on={st.notifyJoin} onChange={(v) => set({ notifyJoin: v })} />} />
          <Row label="상대 준비 완료 알림" right={<Toggle label="준비 알림" on={st.notifyReady} onChange={(v) => set({ notifyReady: v })} />} />
          <Row label="재경기 요청 알림" right={<Toggle label="재경기 알림" on={st.notifyRematch} onChange={(v) => set({ notifyRematch: v })} />} />
        </div>
      </Sheet>
      <Sheet open={sheet === 'lang'} onClose={() => setSheet(null)} title="언어 설정">
        <div className="rounded-3xl bg-white divide-y divide-lav-50">
          {([['ko', '한국어', true], ['en', 'English', false], ['ja', '日本語', false]] as const).map(([k, label, ok]) => (
            <button key={k} disabled={!ok} onClick={() => { set({ lang: k }); setSheet(null) }} className="w-full min-h-[52px] flex items-center px-4 gap-3 disabled:opacity-50">
              <span className="flex-1 text-left font-semibold">{label}</span>
              {!ok ? <span className="text-[12px] font-bold bg-butter-100 rounded-full px-2 py-0.5">준비중</span> : st.lang === k ? <span className="text-lav-500 font-extrabold">✓</span> : null}
            </button>
          ))}
        </div>
      </Sheet>
      <Sheet open={!!doc} onClose={() => setSheet(null)} title={doc?.title}>
        <div className="max-h-[62vh] overflow-y-auto -mx-1 px-1 space-y-4 text-[14px] leading-relaxed">
          {doc?.body.map(([h, p]) => <div key={h}><h3 className="font-extrabold mb-1">{h}</h3><p className="text-ink-soft whitespace-pre-line">{p}</p></div>)}
          <p className="text-[12px] text-ink-mute pt-2 border-t border-lav-50">시행일: 2026년 12월 1일 (초안 · 정식 출시 전 법률 검토가 필요해요)</p>
        </div>
      </Sheet>
    </div>
  )
}
