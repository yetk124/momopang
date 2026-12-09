// 웹 tailwind.config.js 색·그림자·폰트를 RN 값으로 옮긴 것 (웹과 같은 디자인 토큰)
export const C = {
  cream: '#FFF7EE', creamDeep: '#FCEBDD',
  lav50: '#F5F2FF', lav100: '#ECE7FF', lav200: '#DCD3FF', lav300: '#C4B7FB', lav400: '#A897F5', lav500: '#8F7BEA', lav600: '#7562D6',
  peach100: '#FFEDE2', peach200: '#FFD9C4', peach400: '#FFB08A',
  butter100: '#FFF5D6', butter300: '#FFE08A', butter400: '#FFCF4D',
  mint100: '#E6F5E1', mint300: '#B9E2AE', mint500: '#6CBF5B',
  ink: '#3B3541', inkSoft: '#6E6775', inkMute: '#A49DAA',
  apple: '#F2554A', appleDark: '#D93C33',
  white: '#FFFFFF',
} as const

// 웹 font-round(Jua) / 기본(Noto Sans KR)
export const F = {
  round: 'Jua_400Regular',
  regular: 'NotoSansKR_400Regular',
  medium: 'NotoSansKR_500Medium',
  bold: 'NotoSansKR_700Bold',
  heavy: 'NotoSansKR_800ExtraBold',
} as const

// 웹 boxShadow(card / soft / pop) 근사값
export const SHADOW = {
  card: { shadowColor: '#785AA0', shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  soft: { shadowColor: '#785AA0', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  pop: { shadowColor: '#8F7BEA', shadowOpacity: 0.55, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
} as const

export const R = { lg: 16, xl: 20, '2xl': 24, '3xl': 28, '4xl': 32 } as const
