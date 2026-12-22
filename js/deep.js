// 입체 분석: 3차원 관절로 돌려 보기 · 기준 동작과 시간을 맞춰 비교 · 한 판 동안의 고르기
// 숫자는 카메라 한 대로 어림한 값입니다. 사람끼리의 우열이 아니라 '같은 자리에서 찍은 내 동작끼리' 견주는 데 씁니다.
import { BONES } from "./angles.js";
import { median, std } from "./moves/util.js";
const D = 180 / Math.PI, mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2 });
const sub = (a, b) => [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)], len = (v) => Math.hypot(...v);
const ang = (a, b, c) => { const u = sub(a, b), v = sub(c, b), m = len(u) * len(v); return m ? Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / m))) * D : NaN; };

// 비교할 값: 이름, 단위, 견줄 때의 크기(이만큼 다르면 '크게 다름'), 말로 풀기 [작을 때, 클 때]
export const FEATS = [
  { id: "hip", name: "엉덩이 높이", unit: "%", scale: 25, say: ["엉덩이가 더 낮아요", "엉덩이가 더 높아요"] },
  { id: "kneeF", name: "더 굽힌 무릎", unit: "°", scale: 35, say: ["무릎을 더 굽혔어요", "무릎을 덜 굽혔어요"] },
  { id: "kneeB", name: "더 편 무릎", unit: "°", scale: 35, say: ["뒷다리가 더 굽었어요", "뒷다리를 더 폈어요"] },
  { id: "lean", name: "상체 기울기", unit: "°", scale: 22, say: ["상체를 더 세웠어요", "상체를 더 숙였어요"] },
  { id: "hipA", name: "엉덩이 접힘", unit: "°", scale: 35, say: ["엉덩이 관절을 더 접었어요", "엉덩이 관절을 덜 접었어요"] },
  { id: "reach", name: "손 뻗기", unit: "%", scale: 40, say: ["손을 덜 뻗었어요", "손을 더 뻗었어요"] },
];
// 장면 하나 → 값. world(실제 길이 좌표)가 있으면 입체로, 없으면 화면 좌표로
function measure(f, aspect) {
  const w = f.world, l = f.lms; if (!l) return null;
  if ([11, 12, 23, 24].some((i) => (l[i].visibility ?? 1) < 0.4) || (Math.max(l[27].visibility ?? 1, l[28].visibility ?? 1) < 0.4)) return null;
  const P = w || l.map((p) => ({ x: p.x * aspect, y: p.y, z: 0 })), sh = mid(P[11], P[12]), hp = mid(P[23], P[24]), kL = ang(P[23], P[25], P[27]), kR = ang(P[24], P[26], P[28]);
  const leg = Math.max(len(sub(P[23], P[25])) + len(sub(P[25], P[27])), len(sub(P[24], P[26])) + len(sub(P[26], P[28]))), low = Math.max(...[25, 26, 27, 28, 29, 30, 31, 32].map((i) => P[i].y));
  const arm = (s, e, h) => len(sub(P[h], P[s])) / (len(sub(P[e], P[s])) + len(sub(P[h], P[e])) || 1), t = sub(sh, hp);
  return { t: f.t, leg, rise: low - hp.y, kneeF: Math.min(kL, kR), kneeB: Math.max(kL, kR), lean: Math.acos(Math.max(-1, Math.min(1, -t[1] / (len(t) || 1)))) * D, hipA: Math.min(ang(P[11], P[23], P[25]), ang(P[12], P[24], P[26])), reach: Math.max(arm(11, 13, 15), arm(12, 14, 16)) * 100 };
}
export function series(r) {
  if (r.ser) return r.ser; const M = r.frames.map((f) => measure(f, r.aspect)), ok = M.filter(Boolean); if (ok.length < 5) return (r.ser = { ok: false, rows: [] });
  const leg = median(ok.map((m) => m.leg)) || 1; const rows = [];
  M.forEach((m, i) => { if (m && FEATS.every((q) => q.id === "hip" || Number.isFinite(m[q.id]))) rows.push({ i, t: m.t - r.frames[0].t, hip: (Math.max(0, m.rise) / leg) * 100, kneeF: m.kneeF, kneeB: m.kneeB, lean: m.lean, hipA: m.hipA, reach: m.reach }); });
  if (rows.length < 5) return (r.ser = { ok: false, rows: [] });
  // 튀는 값 누르기 (세 장면 가운데값)
  const sm = rows.map((x, i) => { const y = { ...x }; for (const q of FEATS) y[q.id] = median([rows[Math.max(0, i - 1)][q.id], x[q.id], rows[Math.min(rows.length - 1, i + 1)][q.id]]); return y; });
  let drop = 0; for (let i = 0; i < sm.length; i++) for (let j = i + 1; j < sm.length && sm[j].t - sm[i].t < 0.45; j++) if (sm[j].t - sm[i].t > 0.12) drop = Math.max(drop, (sm[i].hip - sm[j].hip) / (sm[j].t - sm[i].t));
  return (r.ser = { ok: true, solid: r.frames.some((f) => f.world), rows: sm, low: Math.min(...sm.map((x) => x.hip)), drop, dur: sm[sm.length - 1].t - sm[0].t });
}
// 빠르기가 달라도 같은 순간끼리 짝을 지어(동적 시간 맞춤) 비교
export function align(A, B) {
  const n = A.length, m = B.length, cost = (a, b) => FEATS.reduce((s, q) => s + Math.abs(a[q.id] - b[q.id]) / q.scale, 0) / FEATS.length, band = Math.max(Math.abs(n - m) + 3, Math.ceil(Math.max(n, m) * 0.35)), G = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity)); G[0][0] = 0;
  for (let i = 1; i <= n; i++) { const c = Math.round((i * m) / n); for (let j = Math.max(1, c - band); j <= Math.min(m, c + band); j++) G[i][j] = cost(A[i - 1], B[j - 1]) + Math.min(G[i - 1][j - 1], G[i - 1][j] + 0.02, G[i][j - 1] + 0.02); }
  const path = []; let i = n, j = m; while (i > 0 && j > 0) { path.push([i - 1, j - 1]); const d = G[i - 1][j - 1], u = G[i - 1][j], l = G[i][j - 1]; if (d <= u && d <= l) { i--; j--; } else if (u <= l) i--; else j--; }
  return path.reverse();
}
export function compare(ser, ref) {
  if (!ser.ok || !ref || !ref.rows || ref.rows.length < 5) return null; const A = ser.rows, B = ref.rows, path = align(A, B), mate = new Map(path.map(([a, b]) => [A[a].i, b])); let tot = 0;
  const gaps = FEATS.map((q) => { let sum = 0, best = { v: 0, a: 0 }; path.forEach(([a, b], k) => { const d = A[a][q.id] - B[b][q.id]; sum += Math.abs(d) / q.scale; // 이웃 장면까지 고른 차이
      const near = path.slice(Math.max(0, k - 1), k + 2), v = near.reduce((s, [x, y]) => s + A[x][q.id] - B[y][q.id], 0) / near.length; if (Math.abs(v) > Math.abs(best.v)) best = { v, a }; }); const avg = sum / path.length; tot += avg; return { q, avg, v: best.v, i: A[best.a].i, at: Math.round((A[best.a].t / (ser.dur || 1)) * 100), big: Math.abs(best.v) / q.scale }; });
  return { score: Math.round(100 * Math.exp(-tot / FEATS.length)), gaps: gaps.sort((a, b) => b.big - a.big), mate, faster: ref.dur - ser.dur };
}
export const packRef = (r, who) => { const s = series(r); return s.ok ? { v: 1, who, dur: s.dur, low: s.low, drop: s.drop, rows: s.rows.map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, +v.toFixed(2)]))), pts: s.rows.map((x) => { const w = r.frames[x.i].world; return w ? w.map((p) => [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)]) : null; }), yaw: +facing(r).toFixed(3) } : null; };
// 한 판: 번마다의 고르기와 뒤로 갈수록의 변화
export function setReport(list) {
  const S = list.map(series).map((s, k) => ({ s, k })).filter((x) => x.s.ok); if (S.length < 3) return null; const lows = S.map((x) => x.s.low), drops = S.map((x) => x.s.drop), h = Math.floor(S.length / 2), m = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  return { n: S.length, low: [m(lows), std(lows)], drop: [m(drops), std(drops)], late: { low: m(lows.slice(-h)) - m(lows.slice(0, h)), drop: ((m(drops.slice(-h)) - m(drops.slice(0, h))) / (m(drops.slice(0, h)) || 1)) * 100 } };
}

// ── 입체 뼈대 ──
const yawOf = (w) => { const v = sub(w[24], w[23]); return Math.atan2(v[2], v[0]); }; // 골반 방향
export function facing(r) { const Y = r.frames.filter((f) => f.world).slice(0, 8).map((f) => yawOf(f.world)); if (!Y.length) return 0; return Math.atan2(Y.reduce((a, y) => a + Math.sin(y), 0), Y.reduce((a, y) => a + Math.cos(y), 0)); }
export class Solid {
  constructor(cv) { this.cv = cv; this.g = cv.getContext("2d"); this.yaw = 0.7; this.pitch = 0.18; this.a = this.b = null; let d = null;
    cv.addEventListener("pointerdown", (e) => { d = [e.clientX, e.clientY]; this.spin = false; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => { if (!d) return; this.yaw += (e.clientX - d[0]) * 0.011; this.pitch = Math.max(-0.1, Math.min(1.5, this.pitch + (e.clientY - d[1]) * 0.008)); d = [e.clientX, e.clientY]; this.draw(); }); ["pointerup", "pointercancel"].forEach((n) => cv.addEventListener(n, () => (d = null)));
    cv.addEventListener("keydown", (e) => { const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key]; if (!k) return; e.preventDefault(); this.yaw += k[0]; this.pitch = Math.max(-0.1, Math.min(1.5, this.pitch + k[1])); this.draw(); }); }
  // a: 내 동작, b: 기준 동작 (점 33개 [x,y,z]), 각각 처음 바라본 방향(yaw)을 맞춤
  set(a, ya, b, yb) { const N = (p, y) => { if (!p) return null; const c = Math.cos(y), s = Math.sin(y), Q = p.map((q) => (Array.isArray(q) ? q : [q.x, q.y, q.z])), low = Math.max(...Q.map((q) => q[1])); return Q.map(([x, h, z]) => [x * c + z * s, low - h, -x * s + z * c]); }; this.a = N(a, ya); this.b = N(b, yb); this.draw(); }
  view(k) { [this.yaw, this.pitch] = { front: [0, 0.08], side: [Math.PI / 2, 0.08], top: [0, 1.5] }[k]; this.spin = false; this.draw(); }
  turn(on) { this.spin = on; let last = performance.now(); const go = (n) => { if (!this.spin || !this.cv.isConnected || !this.cv.offsetParent) return; this.yaw += ((n - last) / 1000) * 0.8; last = n; this.draw(); requestAnimationFrame(go); }; if (on) requestAnimationFrame(go); }
  draw() {
    const { g, cv } = this, W = cv.width, H = cv.height, c = Math.cos(this.yaw), s = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), k = H * 0.56;
    const P = ([x, y, z]) => { const X = x * c + z * s, Z = -x * s + z * c, y2 = y - 0.75, Y = y2 * cp + Z * sp, D2 = -y2 * sp + Z * cp, f = 3.4 / (3.4 + D2); return [W / 2 + X * k * f, H * 0.55 - Y * k * f, f]; };
    g.fillStyle = "#0b1b3f"; g.fillRect(0, 0, W, H); const ring = (r, fill, line) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2, q = P([Math.cos(a) * r, 0, Math.sin(a) * r]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = 3; g.stroke(); } };
    ring(1.35, "#d9363f"); ring(1.2, "#f7d440"); ring(0.45, null, "#d9363f");
    const body = (Q, L, R, w, al) => { if (!Q) return; const q = Q.map(P); g.globalAlpha = al; g.lineCap = "round"; const seg = [...BONES.map(([a, b]) => ({ a: q[a], b: q[b], z: (q[a][2] + q[b][2]) / 2, c: a % 2 && b % 2 ? L : a % 2 === 0 && b % 2 === 0 ? R : "#ffffff" }))].sort((x, y) => x.z - y.z); for (const e of seg) { g.strokeStyle = "rgba(0,20,60,.55)"; g.lineWidth = (w + 5) * e.z; g.beginPath(); g.moveTo(e.a[0], e.a[1]); g.lineTo(e.b[0], e.b[1]); g.stroke(); g.strokeStyle = e.c; g.lineWidth = w * e.z; g.stroke(); }
      const h = q[0], e1 = q[7], e2 = q[8], hx = (e1[0] + e2[0]) / 2, hy = (e1[1] + e2[1]) / 2; g.fillStyle = "#ffffff"; g.beginPath(); g.arc(hx, hy, W * 0.026 * h[2], 0, 7); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = w * 0.7; g.beginPath(); g.moveTo(hx, hy); g.lineTo(h[0], h[1]); g.stroke(); g.globalAlpha = 1; };
    body(this.b, "#7fd1ff", "#7fd1ff", W / 95, 0.75); body(this.a, "#ff6a3d", "#ff2f55", W / 70, 1);
  }
}
