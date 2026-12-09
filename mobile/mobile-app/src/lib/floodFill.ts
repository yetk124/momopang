// 그림 맞히기 페인트통 — 웹은 canvas 픽셀(getImageData)로 채우지만 RN(SVG)엔 픽셀이 없어서
// 지금까지의 획을 작은 격자(N×N)에 직접 그려 보고(래스터화), 웹과 같은 규칙(색 허용오차·가장자리 1칸 넓히기)으로 영역을 찾은 뒤
// 그 영역을 가로줄 단위 사각형 경로(SVG path)로 만들어 그림 → 웹과 같은 획 형식({fill:true, pts:[x,y]})이라 웹↔앱 서로 보임
export const N = 400; // 격자 크기 (칸이 화면 1px 안팎이라 선과 채운 색 사이 틈이 안 보임)

export interface Item { color: string; size: number; pts: number[]; fill?: boolean; mask?: Uint8Array | null }

const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16) || 0, parseInt(h.slice(3, 5), 16) || 0, parseInt(h.slice(5, 7), 16) || 0];
const dist = (a: number, b: number) => Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255));
const pack = ([r, g, b]: [number, number, number]) => (r << 16) | (g << 8) | b;
const WHITE = 0xffffff;

/** 획 하나를 격자에 그림: 점 사이를 촘촘히 원으로 찍음 (끊김 없이 막혀야 채우기가 새지 않음) */
function stamp(px: Int32Array, it: Item) {
  const c = pack(rgb(it.color));
  const r = Math.max(0.9, (it.size * N) / 320 / 2);
  const r2 = r * r;
  // 칸 중심이 선 안에 들어오는 칸만 칠함 (화면의 SVG 선 굵기와 맞춰야 채운 색과 선 사이에 흰 틈이 안 생김)
  const dot = (cx: number, cy: number) => {
    const xa = Math.floor(cx - r), xb = Math.floor(cx + r), ya = Math.floor(cy - r), yb = Math.floor(cy + r);
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy > r2 || x < 0 || y < 0 || x >= N || y >= N) continue;
      px[y * N + x] = c;
    }
  };
  const p = it.pts;
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i] * N, y = p[i + 1] * N;
    if (i === 0) { dot(x, y); continue; }
    const px0 = p[i - 2] * N, py0 = p[i - 1] * N;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - px0, y - py0) / Math.max(0.5, r * 0.5))); // 굵을수록 덜 촘촘해도 이어짐
    for (let s = 1; s <= steps; s++) dot(px0 + ((x - px0) * s) / steps, py0 + ((y - py0) * s) / steps);
  }
}

/** items(그려진 순서대로) 위에 (fx,fy)에서 채우기 → 채울 칸 표시(1) 또는 null(같은 색이라 할 일 없음) */
export function computeFill(items: Item[], fx: number, fy: number, hex: string): Uint8Array | null {
  const px = new Int32Array(N * N).fill(WHITE);
  for (const it of items) {
    if (it.fill) { if (it.mask) { const c = pack(rgb(it.color)); for (let p = 0; p < N * N; p++) if (it.mask[p]) px[p] = c; } }
    else stamp(px, it);
  }
  const x0 = Math.floor(fx * N), y0 = Math.floor(fy * N);
  if (x0 < 0 || y0 < 0 || x0 >= N || y0 >= N) return null;
  const target = px[y0 * N + x0], nc = pack(rgb(hex));
  if (dist(target, nc) < 12) return null;
  const TOL = 110; // 웹과 같은 허용오차
  const seen = new Uint8Array(N * N);
  const match = (p: number) => !seen[p] && dist(px[p], target) <= TOL;
  const stack = [y0 * N + x0];
  while (stack.length) {
    let p = stack.pop()!; const y = Math.floor(p / N);
    while (p % N > 0 && match(p - 1)) p--;
    let up = false, dn = false;
    for (; p < (y + 1) * N && match(p); p++) {
      seen[p] = 1;
      if (y > 0) { const q = p - N; if (match(q)) { if (!up) { stack.push(q); up = true; } } else up = false; }
      if (y < N - 1) { const q = p + N; if (match(q)) { if (!dn) { stack.push(q); dn = true; } } else dn = false; }
    }
  }
  // 선 가장자리 틈 메우기: 밝은 칸으로만 1칸 넓힘 (웹과 같은 규칙 — 검은 선은 안 덮음)
  const out = seen.slice();
  for (let p = 0; p < N * N; p++) if (!seen[p]) {
    const x = p % N;
    if ((x > 0 && seen[p - 1]) || (x < N - 1 && seen[p + 1]) || (p >= N && seen[p - N]) || (p < N * N - N && seen[p + N])) {
      const c = px[p]; if (((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255) > 300) out[p] = 1;
    }
  }
  return out;
}

/** 채울 칸 → SVG 경로 (줄마다 이어진 칸을 사각형 하나로)
 *  사방으로 0.5px씩 넓힘: 선의 흐린 가장자리와 채운 색의 흐린 가장자리가 겹치는 곳에 흰 실선이 비치는 것 방지 */
export function maskPath(mask: Uint8Array, W: number) {
  const s = W / N, O = 0.5; const parts: string[] = [];
  for (let y = 0; y < N; y++) {
    let x = 0;
    while (x < N) {
      if (!mask[y * N + x]) { x++; continue; }
      const start = x; while (x < N && mask[y * N + x]) x++;
      parts.push(`M${(start * s - O).toFixed(1)} ${(y * s - O).toFixed(1)}h${((x - start) * s + 2 * O).toFixed(1)}v${(s + 2 * O).toFixed(1)}h${(-(x - start) * s - 2 * O).toFixed(1)}z`);
    }
  }
  return parts.join('');
}
