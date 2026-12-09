# 모모팡 모바일 (React Native · Expo)

웹 모모팡(`../../frontend`)을 React Native로 옮기는 앱입니다.
**화면은 RN으로 새로 그리고, 게임 데이터·로직·이미지는 웹 코드를 그대로 공유**합니다.

## 실행
```bash
npm install
npx expo start -c     # 폰에 Expo Go 설치 후 QR 스캔
npm run typecheck     # 타입 검사
```

## 구조
```
duo-play/
├─ frontend/            웹 (Vite) — 게임 엔진·registry·이미지의 원본
└─ mobile/mobile-app/   이 앱
   ├─ src/app/          화면 (Expo Router: 파일 = 화면)
   ├─ src/components/   공용 컴포넌트 (Button·Sheet·Avatar·GameIcon …)
   ├─ src/design/       디자인 토큰(theme.ts)·웹 이미지 목록(assets.ts)
   ├─ src/store/        zustand 상태 (저장소: AsyncStorage)
   ├─ metro.config.js   @shared → frontend/src 연결
   └─ babel-plugin-vite-shim.js
```

## 웹 → RN 전환에서 바꾼 것
| 웹 | 앱 | 방법 |
|---|---|---|
| `div` · Tailwind | `View` · StyleSheet | 화면 새로 구현, 색·그림자·폰트는 `design/theme.ts`로 동일하게 |
| `import.meta.glob` (Vite 전용) | `require` 목록 | Babel 플러그인이 빌드 때 펼침 → 웹 코드 수정 없음 |
| `import.meta.env` | 모바일 기본값 | 같은 Babel 플러그인 |
| `localStorage` | AsyncStorage | zustand `persist` 저장소 교체 |
| `<img>` | `expo-image` | 웹 `assets/` 폴더를 복사 없이 참조 |
| SVG 아이콘·오목판 | `react-native-svg` | path 데이터 그대로 |
| `<canvas>` (수박게임·그림 맞히기) | 이미지 절대 배치 · SVG 경로 | 물리 엔진·획 전송 형식은 웹 그대로 |
| pointer 이벤트 드래그 | `PanResponder` + `measureInWindow` | 화면 좌표 − 요소 위치로 칸 계산 |
| CSS 애니메이션 | `Animated` | 팝·흔들기·종 흔들기 등 |
| `WebAudio` 효과음 | WAV 파일 + expo-audio | 웹과 같은 파라미터로 미리 렌더링, 진동은 expo-haptics |
| `localStorage`(웹 공유 코드) | 메모리 Storage + AsyncStorage | `src/polyfills.ts`, `index.js`에서 가장 먼저 로드 |
| canvas 페인트통 | 격자 flood fill → SVG 경로 | `src/lib/floodFill.ts` |
| 카카오 JS SDK 공유 | 카카오 네이티브 SDK | Expo Go에선 웹 `/share` 페이지로 자동 전환 (`src/lib/kakaoShare.ts`) |
| gtag.js | GA4 Measurement Protocol | `src/lib/analytics.ts` (`EXPO_PUBLIC_GA_API_SECRET` 필요) |

## 기능
- [x] 홈 · 온보딩 · 하단 탭(홈·기록·설정)
- [x] 미니게임 15종 (봇 연습 · 온라인)
- [x] 친구와 방 만들기 · 코드/초대 링크 입장(`momopang://join?code=`) · 랜덤 매칭 — 웹↔앱 크로스플레이
- [x] 카카오 로그인 · 기록 서버 저장 · 명예의 전당 · 한정판 아바타 해금
- [x] 카카오톡 초대 (빌드한 앱: 네이티브 SDK / Expo Go: 웹 중계)
- [x] 신고 · 차단 · 차단 목록 · 회원 탈퇴 · 매칭 제한
- [x] 효과음 · 배경음 · 진동 · 볼륨 조절, 앱이 뒤에 있을 때 폰 알림
- [x] GA4 이벤트 (웹과 같은 이름)

## 빌드 (EAS)
```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview   # 설치용 APK
```
- 패키지명 `com.yetk124.momopang`
- 카카오 디벨로퍼스 > 네이티브 앱 키 > Android 플랫폼에 패키지명 + 키 해시 등록 필요 (키 해시는 빌드한 앱의 설정 > 앱 정보에서 복사 가능)
- Supabase Redirect URLs에 `momopang://**` (Expo Go 개발용은 `exps://**`)
