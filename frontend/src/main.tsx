import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { SharePage } from './screens/SharePage'
import './index.css'

// /share: 모바일 앱의 카카오톡 초대 중계 페이지 (게임 화면 없이 이것만)
const isShare = location.pathname.replace(/\/$/, '') === '/share'
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{isShare ? <SharePage /> : <App />}</React.StrictMode>)

// PWA: 서비스워커 등록 (지원·허용되는 환경에서만)
if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol === 'https:' && import.meta.env.MODE !== 'single') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
