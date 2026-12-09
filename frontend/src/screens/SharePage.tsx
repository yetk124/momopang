// /share — 모바일 앱(React Native)에서 카카오톡 초대 카드를 보내기 위한 중계 페이지
// 카카오 JS SDK 공유는 등록된 웹 도메인에서만 동작해서, 앱은 인앱 브라우저로 이 페이지를 열고 여기서 sendDefault 를 호출
// 주소: /share?code=ABC123&name=닉네임&game=omok
import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/ui'
import { GAMES } from '../games/registry'
import { kakaoShareAvailable, shareRoomToKakao } from '../lib/kakaoShare'
import { cleanNickname } from '../net/validate'

function readParams() {
  try {
    const q = new URLSearchParams(location.search)
    const code = (q.get('code') ?? '').toUpperCase()
    if (!/^[A-Z0-9]{6}$/.test(code)) return null
    const game = GAMES.find((g) => g.id === q.get('game'))?.name
    return { code, nickname: cleanNickname(q.get('name')) ?? '친구', game }
  } catch { return null }
}

export function SharePage() {
  const p = useRef(readParams()).current
  const [state, setState] = useState<'idle' | 'sent' | 'fail'>('idle')
  const send = async () => {
    if (!p) return
    const ok = await shareRoomToKakao({ ...p, url: `${location.origin}/join?code=${p.code}` })
    setState(ok ? 'sent' : 'fail')
  }
  useEffect(() => { if (p && kakaoShareAvailable()) void send() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-[100dvh] flex justify-center">
      <div className="app-bg w-full max-w-[440px] min-h-[100dvh] flex flex-col items-center justify-center gap-4 px-8 text-center">
        <p className="font-round text-[26px] text-ink">카카오톡으로 초대하기</p>
        {!p ? (
          <p className="text-[15px] text-ink-soft">초대 정보가 올바르지 않아요. 앱에서 다시 시도해 주세요.</p>
        ) : (
          <>
            <p className="text-[15px] text-ink-soft">방 코드 <b className="text-ink tracking-widest">{p.code}</b>{p.game ? ` · ${p.game}` : ''}</p>
            <Button className="w-full" onClick={() => void send()}>{state === 'idle' ? '카카오톡 열기' : '다시 보내기'}</Button>
            <p className="text-[13px] text-ink-mute">
              {state === 'fail' ? '카카오톡을 열지 못했어요. 앱의 "초대 보내기"로 링크를 보내 주세요.' : '보낸 뒤 이 창을 닫고 모모팡 앱으로 돌아가요.'}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
