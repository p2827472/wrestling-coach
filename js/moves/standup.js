// 파테르에서 일어나기 (옆에서 촬영): 손·무릎을 댄 자세 → 상체 세우기 → 한 발 세우기 → 기본자세
import { median, lean, near, grade, unclear, skeleton, pt } from "./util.js";

export const CHECKS = [
  { id: "torso", name: "상체 먼저 세우기", joints: ["shoulder", "hip"] },
  { id: "foot",  name: "한 발 세우기",     joints: ["knee", "ankle"] },
  { id: "quick", name: "빠르게 일어나기",   joints: ["hip"] },
  { id: "knee",  name: "무릎 굽혀 마치기",  joints: ["knee"] },
  { id: "base",  name: "발 벌려 마치기",    joints: ["ankle"] },
];
export const MSGS = {
  torso: { fix: "가슴부터 세우고 일어나요",        good: "상체를 먼저 잘 세웠어요" },
  foot:  { fix: "한 발을 앞에 단단히 세워요",      good: "한 발을 잘 세웠어요" },
  quick: { fix: "멈추지 말고 한 번에 일어나요",    good: "빠르게 일어났어요" },
  knee:  { fix: "일어나도 무릎은 굽힌 채로 있어요", good: "낮은 자세로 잘 마쳤어요" },
  base:  { fix: "일어나면서 두 발을 벌려요",       good: "발을 벌려 균형이 좋아요" },
};
export const CORR = {
  torso: { title: "상체 먼저 세우기", why: "숙인 채 일어나면 뒤에 있는 상대가 쉽게 눌러요.", how: "손으로 매트를 밀며 가슴을 세우고 고개를 들어요.", drill: "무릎 꿇은 채 상체 세우기만 10번", arrow: "가슴을 세워요" },
  foot:  { title: "한 발 세우기", why: "발바닥이 매트에 닿아야 밀고 일어날 힘이 생겨요.", how: "한쪽 발을 몸 앞에 발바닥까지 붙여 세워요.", drill: "파테르 자세 → 한 발 세우기 좌우 번갈아 10번", arrow: "발을 앞에" },
  quick: { title: "빠르게 일어나기", why: "중간에 멈추면 상대가 다시 눌러요.", how: "상체 세우기 → 발 세우기 → 일어나기를 끊지 않고 이어요.", drill: "호루라기에 일어나기 5번 × 3묶음", arrow: "한 번에 위로" },
  knee:  { title: "무릎 굽혀 마치기", why: "꼿꼿이 서면 다시 잡혀 넘어가요.", how: "일어나자마자 기본자세의 높이로 멈춰요.", drill: "일어나서 기본자세로 3초 멈추기 10번", arrow: "무릎을 굽혀요" },
  base:  { title: "발 벌려 마치기", why: "발이 모이면 살짝만 밀려도 넘어져요.", how: "두 발을 어깨너비로 벌려 단단히 서요.", drill: "테이프 발 자리 위로 일어나기 10번", arrow: "발을 벌려요" },
};
export const PHASES = { idle: "준비", ready: "파테르", rise: "일어나기!", back: "다시 준비" };

export class StandupJudge {
  constructor(cfg) { this.cfg = cfg; this.level = cfg.defaultLevel; this.reset(); }
  setLevel(l) { this.level = l; }
  get th() { return this.cfg.standup.levels[this.level]; }
  reset() { this.phase = "idle"; this.frames = []; this.still = null; this.T = null; this.floor = null; }
  update(t, b) {
    const P = this.cfg.standup, F = this.frames;
    if (b && b.ok) F.push({ t, b }); while (F.length && F[0].t < t - 7) F.shift();
    if (!b || !b.ok) return null;
    const T = this.T || b.torso, floor = this.floor ?? Math.max(b.L.an.y, b.R.an.y, b.L.kn.y, b.R.kn.y), hip = (floor - b.hpMid.y) / T, ln = lean(b);
    const down = ln >= P.readyLean && hip <= P.readyHip && Math.max(b.L.kn.y, b.R.kn.y) > floor - 0.45 * T;
    if (this.phase === "idle" || this.phase === "back") {
      const moved = this.still && Math.hypot(b.hpMid.x - this.still.x, b.shMid.y - this.still.y) > 0.16 * T;
      if (!down) { this.still = null; return null; }
      if (!this.still || moved) { this.still = { x: b.hpMid.x, y: b.shMid.y, t }; return null; }
      if (t - this.still.t >= P.readySeconds) {
        const f = F.filter((x) => x.t >= t - 0.4); this.phase = "ready"; this.T = median(f.map((x) => x.b.torso));
        this.floor = median(f.map((x) => Math.max(x.b.L.an.y, x.b.R.an.y, x.b.L.kn.y, x.b.R.kn.y))); this.shY = median(f.map((x) => x.b.shMid.y)); this.upT = null;
      }
      return null;
    }
    if (this.phase === "ready") { if ((this.shY - b.shMid.y) / T >= 0.22) { this.phase = "rise"; this.t0 = t; this.upT = null; } return null; }
    if (hip >= P.upHip) { this.upT = this.upT ?? t; if (t - this.upT >= P.afterSeconds) return this._finish(t); }
    if (t - this.t0 > P.timeout) { this.reset(); }
    return null;
  }
  _finish(t) { const r = this.evaluate(t); r.releaseT = this.t0; r.moments = [this.t0, (this.t0 + this.upT) / 2, t - 0.05]; this.phase = "back"; this.still = null; this.T = null; this.floor = null; return r; }
  evaluate(t) {
    const th = this.th, T = this.T, fs = this.frames.filter((f) => f.t >= this.t0 - 0.1 && f.t <= t), checks = {};
    const rise = fs.filter((f) => f.t <= this.upT), end = fs.filter((f) => f.t >= this.upT + 0.1);
    if (rise.length < 3 || end.length < 2) return unclear("standup");
    // 엉덩이가 올라가기 시작한 뒤(기립 중간)의 상체 기울기
    const midH = (this.floor - rise[rise.length - 1].b.hpMid.y) / T, h0 = (this.floor - rise[0].b.hpMid.y) / T;
    const midF = rise.find((f) => (this.floor - f.b.hpMid.y) / T >= h0 + (midH - h0) * 0.4) || rise[rise.length >> 1];
    checks.torso = { pass: lean(midF.b) <= th.leanMax, value: lean(midF.b), target: `≤ ${th.leanMax}°` };
    const gap = (f) => Math.abs(f.b.L.an.x - f.b.R.an.x) / T, kneeUp = (f) => Math.abs(f.b.L.kn.y - f.b.R.kn.y) / T;
    const ft = rise.reduce((a, f) => (gap(f) + kneeUp(f) > gap(a) + kneeUp(a) ? f : a), rise[0]);
    checks.foot = { pass: gap(ft) >= th.stepMin && kneeUp(ft) >= 0.12, value: gap(ft), target: `≥ ${th.stepMin}`, unit: "" };
    const sec = this.upT - this.t0; checks.quick = { pass: sec <= th.upSec, value: sec, target: `≤ ${th.upSec}초`, unit: "초" };
    const k = median(end.map((f) => f.b[near(f.b)].knee2d)); checks.knee = { pass: k <= th.kneeMax, value: k, target: `≤ ${th.kneeMax}°` };
    const w = median(end.map(gap)); checks.base = { pass: w >= th.widthMin, value: w, target: `≥ ${th.widthMin}`, unit: "" };
    const e = end[end.length >> 1], at = { torso: midF, foot: ft, quick: midF, knee: e, base: e };
    return grade(CHECKS, checks, this.cfg.standup.stars, { kind: "standup", level: this.level, correct: (id) => fixPicture(at[id].b, id) });
  }
  liveMarks(b) { const o = {}; if (b && b.ok && this.phase === "ready") [11, 12, 23, 24].forEach((i) => (o[i] = "good")); return o; }
}
function fixPicture(b, id) {
  const T = b.torso, s = skeleton(b), n = b[near(b)], h = b.hpMid, sh = b.shMid, dir = Math.sign(b.nose.x - h.x) || 1, up = pt(h.x + dir * 0.25 * T, h.y - 0.97 * T);
  const f = (b.L.an.x - b.R.an.x) * dir > 0 ? b.L.an : b.R.an;
  s.fix = { torso: [[sh, h]], foot: [[n.hp, n.kn, n.an]], quick: [[sh, h]], knee: [[n.hp, n.kn, n.an]], base: [[b.L.an, b.R.an]] }[id];
  s.target = id === "torso" ? [[h, up]] : [];
  s.arrows = { torso: [[sh, up]], foot: [[f, pt(f.x + dir * 0.6 * T, f.y)]], quick: [[h, pt(h.x, h.y - 0.6 * T)]], knee: [[h, pt(h.x, h.y + 0.35 * T)]], base: [[f, pt(f.x + dir * 0.45 * T, f.y)]] }[id];
  return s;
}
