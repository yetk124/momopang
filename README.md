# 모모팡 🎮

<img src="frontend/public/og.png" alt="모모팡" width="640" />

**통화하면서 둘이 같이 하는 실시간 미니게임**
앱 설치 없이 링크 하나로 시작하는 **웹(PWA)**, 그리고 같은 방에서 함께 플레이할 수 있는 **React Native 앱**.

| | 링크 |
|---|---|
| 🌐 웹 | https://momopang.vercel.app |
| 🤖 Android APK | [Expo 빌드 페이지](https://expo.dev/accounts/yetk124/projects/momopang/builds/a76cfb95-8a5f-426d-98e8-077d62550354) |
| 📱 iOS | Expo Go로 실행 (아래 실행 방법 참고) |

<!-- 시연 GIF: 웹↔앱 크로스플레이 / 카카오톡 초대 / 게임 화면 -->

---

## 왜 만들었나
친구·연인과 통화하다 심심할 때, **앱을 깔 필요 없이 링크만 보내면 바로 같이 할 수 있는 게임**이 있었으면 좋겠다는 생각에서 시작했습니다.
웹으로 먼저 만들고, 이후 같은 서버·같은 게임 로직을 공유하는 React Native 앱으로 확장했습니다.

## 주요 기능
- **미니게임 15종**: 사과게임 · 과일땡! · 그림 맞히기 · 숫자 찾기 · 블록 퍼즐 · 다른 그림 찾기 · 끝말잇기 · 스피드 퀴즈 · 폭탄 돌리기 · 기억력 게임 · 짝 맞추기 · 숫자 합치기 · 수박게임 · 오목 · 밸런스 게임
- **함께 하기**: 방 만들기 · 6자리 코드/초대 링크로 입장 · 랜덤 매칭 · 봇이랑 연습
- **웹 ↔ 앱 크로스플레이**: 웹 사용자와 앱 사용자가 같은 방에서 실시간 플레이
- **카카오**: 카카오 로그인(기록 계정 저장), 카카오톡 초대 카드
- **기록**: 명예의 전당(랭킹), 전적, 한정판 아바타 해금
- **안전**: 랜덤 매칭 상대 신고·차단, 신고 누적 시 매칭 제한, 어린이 모드(만 14세 미만)
- **분석**: GA4 커스텀 이벤트(화면 체류·버튼 클릭·게임 시작/종료 등)

## 기술 스택
| 영역 | 사용 기술 |
|---|---|
| 웹 | React · TypeScript · Vite · Tailwind CSS · Zustand · PWA |
| 앱 | React Native · Expo (SDK 58, Expo Router) · react-native-svg · Animated · expo-audio · expo-notifications |
| 백엔드 | Supabase (PostgreSQL · Realtime · Auth · RLS · RPC) |
| 인증·공유 | 카카오 로그인(Supabase OAuth + PKCE), 카카오 공유(웹 JS SDK · 네이티브 SDK) |
| 배포 | Vercel(웹), EAS Build(Android APK) |
| 분석 | GA4 (웹 gtag.js · 앱 Measurement Protocol) |

## 구조
```
duo-play/
├─ frontend/            웹 (React + Vite)  ← 게임 엔진·네트워크·서버 연동 코드의 원본
│   └─ src/
│       ├─ games/       게임 15종 (engine.ts 규칙 + *Game.tsx 화면)
│       ├─ net/         실시간 통신 · 방장 판정 · 입력 검증 · DB 기록
│       ├─ lib/         계정 · 매칭 · 신고/차단 · 해금 · GA4 · 카카오 공유
│       └─ screens/     화면
├─ mobile/mobile-app/   앱 (React Native + Expo)
│   └─ src/
│       ├─ app/         화면 (Expo Router)
│       ├─ games/       게임 15종 화면 (RN으로 새로 구현)
│       ├─ components/  공용 UI
│       └─ lib/         소리 · 알림 · 카카오 · GA4 · 페인트통
└─ backend/             Supabase 마이그레이션 · Edge Functions
```

### 웹과 앱이 코드를 나누는 방식
```
                 ┌──────── frontend/src (공유) ────────┐
                 │ 게임 엔진 · 방장 로직 · 봇 · 검증    │
                 │ 서버 호출 · 매칭 · 신고/차단 · 해금 │
                 └──────────────┬──────────────────────┘
          import               │               @shared 별칭 (Metro)
   ┌────────────────┐          │          ┌──────────────────────┐
   │ 웹 화면 (DOM)  │◀─────────┴─────────▶│ 앱 화면 (React Native) │
   └───────┬────────┘                     └──────────┬───────────┘
           └────── Supabase Realtime 채널 "duo:방코드" ──────┘
                      (웹·앱이 같은 방에서 플레이)
```
- **화면은 플랫폼별로 따로**, 화면이 아닌 TypeScript 로직은 **한 벌**로 관리합니다.
- 게임 판정은 방장 기기가 하고(`net/host.ts`), 상태를 채널로 브로드캐스트합니다. 참가자는 입력을 먼저 화면에 반영(낙관적 업데이트)한 뒤 방장 상태로 맞춥니다.

## 웹 → React Native 전환에서 해결한 문제
| 문제 | 해결 |
|---|---|
| Vite 전용 `import.meta.glob` · `import.meta.env`가 Metro에서 동작하지 않음 | 빌드 때 `require` 목록·모바일 값으로 바꾸는 **Babel 플러그인 직접 작성** → 웹 코드 수정 없이 공유 |
| 웹 코드가 동기 `localStorage`·`crypto.randomUUID`를 사용 | AsyncStorage 기반 메모리 polyfill + expo-crypto polyfill, `index.js` 진입점에서 가장 먼저 로드 |
| RN엔 WebAudio가 없음 | 웹이 실시간 합성하던 효과음을 **같은 파라미터로 WAV 렌더링**, 진동은 expo-haptics |
| `<canvas>` 게임(수박게임·그림 맞히기) | 물리 엔진은 그대로, 렌더링만 이미지 배치·SVG 경로로 교체 (획 전송 형식이 같아 웹↔앱 호환) |
| 그림 맞히기 페인트통 — SVG엔 픽셀이 없음 | 획을 400×400 격자에 래스터화해 웹과 같은 규칙으로 flood fill → 줄 단위 사각형 경로로 렌더 |
| React Compiler가 ref 기반 게임 루프 상태를 메모이제이션해 화면이 멈춤 | 컴파일러 비활성화 (웹과 동일 조건) |
| 카카오 공유는 등록된 웹 도메인·네이티브 앱에서만 가능 | 빌드한 앱은 **네이티브 SDK로 바로 공유**, Expo Go는 웹 중계 페이지(`/share`)로 자동 전환 |

## 실행
### 웹
```bash
cd frontend
npm install
npm run dev        # http://localhost:5173  (키가 없으면 봇 연습·같은 브라우저 탭끼리 대전)
```
### 앱
```bash
cd mobile/mobile-app
npm install
npx expo start     # 폰에 Expo Go 설치 후 QR 스캔
```
### Android APK 빌드
```bash
cd mobile/mobile-app
eas build -p android --profile preview
```

자세한 내용: [`frontend/README.md`](frontend/README.md) · [`mobile/mobile-app/README.md`](mobile/mobile-app/README.md) · [`backend/README.md`](backend/README.md)

## 보안
- 모든 네트워크 입력을 게임별 스키마로 검증, 입력 칸 화이트리스트, 초당 입력 횟수 제한
- Supabase **RLS 기본 차단** + 랭킹·신고는 RPC로만 처리
- CSP 등 보안 헤더, 비밀 키 빌드 차단(secret-guard)

> 남은 한계: 게임 판정을 방장 기기가 하므로, 공정성이 중요한 랭킹·보상이 생기면 `net/host.ts`의 순수 리듀서를 서버(Edge Function)로 옮길 계획입니다.
