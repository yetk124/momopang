// 웹(frontend/src) 코드를 타입 검사할 때 필요한 선언 (Vite 타입 대체)
interface ImportMeta {
  glob<T = unknown>(pattern: string, opts?: { eager?: boolean; import?: string }): Record<string, T>
  readonly env: Record<string, string | boolean | undefined>
}
declare module '*.webp' { const src: string; export default src }
declare module '*.mp3' { const src: string; export default src }

