// 웹 코드가 브라우저 전역(crypto)을 쓰는 곳이 있어 RN에서 없을 때 빈 객체로 채움
// (lib/rng.ts uid(): crypto.randomUUID 가 없으면 Math.random 으로 대체하도록 이미 작성돼 있음)
const g = globalThis as unknown as { crypto?: object };
if (typeof g.crypto === 'undefined') g.crypto = {};
export {};
