// 스프롤 · 반응 스프롤 (옆에서 촬영): 기본자세 → 다리를 뒤로 던지며 엉덩이 떨어뜨리기 → 바로 일어나기
import { median, near, grade, unclear, skeleton, pt } from "./util.js";
import { angle3 } from "../angles.js";

export const CHECKS = [
  { id: "react", name: "빠른 반응",       joints: [] },
  { id: "hips",  name: "엉덩이 낮추기",   joints: ["hip"] },
  { id: "legs",  name: "다리 뒤로 뻗기",  joints: ["knee", "ankle"] },
  { id: "chest", name: "가슴·머리 들기",  joints: ["nose", "shoulder"] },
  { id: "fast",  name: "빠르게 내려가기", joints: ["hip"] },
  { id: "up",    name: "바로 일어나기",   joints: ["hip", "knee"] },
];
export const MSGS = {
  react: { fix: "신호를 보면 바로 움직여요",         good: "반응이 아주 빨라요" },
  hips:  { fix: "엉덩이를 매트 가까이 떨어뜨려요",    good: "엉덩이가 잘 내려갔어요" },
  legs:  { fix: "두 다리를 뒤로 쭉 던져요",          good: "다리를 뒤로 잘 뻗었어요" },
  chest: { fix: "가슴과 머리를 들어요",              good: "가슴을 잘 들었어요" },
  fast:  { fix: "한 번에 빠르게 떨어져요",           good: "아주 빠르게 내려갔어요" },
  up:    { fix: "내려간 뒤 바로 일어나요",           good: "바로 일어나서 좋아요" },
};
export const CORR = {
  react: { title: "빠른 반응", why: "상대가 다리를 잡기 전에 다리가 빠져나가야 막을 수 있어요.", how: "무게를 앞꿈치에 싣고, 몸 전체를 넓게 보며 기다려요.", drill: "짝이 손뼉을 치면 스프롤 5번 × 3묶음", arrow: "" },
  hips:  { title: "엉덩이 낮추기", why: "엉덩이의 무게가 상대 어깨와 등을 눌러야 태클이 멈춰요.", how: "손부터 짚고 엎드리지 말고, 엉덩이를 아래로 툭 떨어뜨려요.", drill: "손을 짚은 채 엉덩이만 떨어뜨리기 10번", arrow: "엉덩이를 아래로" },
  legs:  { title: "다리 뒤로 뻗기", why: "다리가 멀리 있어야 상대 손이 닿지 않아요.", how: "두 다리를 뒤로 던지고 발끝으로 매트를 밀어요.", drill: "엎드려뻗친 자세로 다리 던지기 10번", arrow: "다리를 뒤로" },
  chest: { title: "가슴·머리 들기", why: "고개를 숙이면 상대 위에서 균형을 잃고 끌려가요.", how: "팔로 버티며 가슴을 펴고 앞을 봐요.", drill: "스프롤 바닥 자세로 가슴 들고 3초 버티기 10번", arrow: "가슴을 들어요" },
  fast:  { title: "빠르게 내려가기", why: "천천히 내려가면 상대가 이미 다리를 잡아요.", how: "두 발을 동시에 매트에서 떼며 한 번에 떨어져요.", drill: "'하나' 소리에 맞춰 한 박자로 스프롤 10번", arrow: "한 번에 아래로" },
  up:    { title: "바로 일어나기", why: "막은 다음 바로 움직여야 뒤로 돌아가 점수를 딸 수 있어요.", how: "손으로 밀며 두 발을 몸 밑으로 당겨 기본자세로 돌아와요.", drill: "스프롤 → 기본자세 왕복 5번 × 3묶음", arrow: "바로 위로" },
};
export const PHASES = { idle: "준비", ready: "기본자세", down: "스프롤!", back: "돌아오기" };

export class SprawlJudge {
  constructor(cfg) { this.cfg = cfg; this.level = cfg.defaultLevel; this.reactMode = false; this.reset(); }
  setLevel(l) { this.level = l; }
  get th() { return this.cfg.sprawl.levels[this.level]; }
  reset() { this.phase = "idle"; this.frames = []; this.base = null; this.still = null; this.sig = null; this.early = false; this.reacts = []; this.low = null; }
  signal(t) { this.sig = t; }
  drop(b) { return (b.hpMid.y - this.base.y) / this.base.T; }
  update(t, b) {
    const P = this.cfg.sprawl, F = this.frames;
    if (b && b.ok) F.push({ t, b }); while (F.length && F[0].t < t - 6) F.shift();
    if (this.phase === "down" && t - this.t0 > P.recoverTimeout) return this._finish(t, null);
    if (!b || !b.ok) return null;
    const hipH = (Math.max(b.L.an.y, b.R.an.y) - b.hpMid.y) / b.torso;
    if (this.phase === "back") { if (this.drop(b) < 0.2 || t - this.backT > 4) { this.phase = "idle"; this.still = null; } return null; }
    if (this.phase === "idle") {
      const moved = this.still && Math.hypot(b.hpMid.x - this.still.x, b.hpMid.y - this.still.y) > 0.16 * b.torso;
      if (hipH < 0.9 || b.shMid.y > b.hpMid.y - 0.3 * b.torso) { this.still = null; return null; }
      if (!this.still || moved) { this.still = { x: b.hpMid.x, y: b.hpMid.y, t }; return null; }
      if (t - this.still.t >= P.readySeconds) { this.phase = "ready"; this._base(t); }
      return null;
    }
    const d = this.drop(b);
    if (this.phase === "ready") {
      if (Math.abs(d) < 0.07) this._base(t);
      if (d >= P.downDrop) {
        // 내려가기 시작한 때: 거슬러 올라가며 처음으로 기준 높이에 가까웠던 장면
        let i = F.length - 1; while (i > 0 && this.drop(F[i].b) >= P.startDrop && t - F[i].t < 2) i--;
        this.t0 = F[i].t; this.phase = "down"; this.low = { t, b, d };
        if (this.reactMode && (this.sig == null || this.t0 < this.sig)) this.early = true;
      } else if (d < -0.35) { this.phase = "idle"; this.still = null; }
      return null;
    }
    if (d > this.low.d && t - this.t0 <= P.bottomWindow + 0.6) this.low = { t, b, d };
    if (d < 0.25 && t - this.low.t > 0.1) return this._finish(t, t);
    return null;
  }
  _base(t) { const f = this.frames.filter((x) => x.t >= t - 0.35); this.base = { x: median(f.map((x) => x.b.hpMid.x)), y: median(f.map((x) => x.b.hpMid.y)), T: median(f.map((x) => x.b.torso)), floor: median(f.map((x) => Math.max(x.b.L.an.y, x.b.R.an.y))) }; }
  _finish(t, upT) {
    const early = this.early, sig = this.sig, r = this.evaluate(upT);
    r.releaseT = this.t0; r.moments = [this.t0 - 0.1, this.low.t, (upT || t) - 0.05];
    this.phase = "back"; this.backT = t; this.sig = null; this.early = false;
    if (early && this.reactMode) return { unclear: true, kind: "react", early: true, checks: [], stars: 0 };
    if (r.reaction != null) this.reacts.push(r.reaction);
    return r;
  }
  evaluate(upT) {
    const th = this.th, B = this.base, L = this.low, fs = this.frames.filter((f) => f.t >= this.t0 && f.b), checks = {};
    const kind = this.reactMode ? "react" : "sprawl";
    const bot = fs.filter((f) => this.drop(f.b) >= L.d - 0.15 && f.t <= L.t + 0.5);
    if (bot.length < 2) return unclear(kind);
    let reaction = null;
    if (this.reactMode && this.sig != null) {
      reaction = Math.max(0, this.t0 - this.sig); const mx = this.cfg.react.reactMax[this.level];
      checks.react = { pass: reaction <= mx, value: reaction, target: `≤ ${mx}초`, unit: "초" };
    }
    const hip = (B.floor - L.b.hpMid.y) / B.T;
    checks.hips = { pass: hip <= th.hipMax, value: hip, target: `≤ ${th.hipMax}`, unit: "" };
    const ang = (f) => { const s = f.b[near(f.b)]; return angle3(f.b.shMid, f.b.hpMid, s.an); }, best = bot.reduce((a, f) => (ang(f) > ang(a) ? f : a), bot[0]);
    checks.legs = { pass: ang(best) >= th.bodyMin, value: ang(best), target: `≥ ${th.bodyMin}°` };
    const head = median(bot.map((f) => (f.b.shMid.y - f.b.nose.y) / B.T)), rise = median(bot.map((f) => (f.b.hpMid.y - f.b.shMid.y) / B.T));
    checks.chest = { pass: head >= th.headMin && rise >= 0.05, value: head, target: `≥ ${th.headMin}`, unit: "" };
    const td = (fs.find((f) => this.drop(f.b) >= L.d * 0.9) || L).t - this.t0;
    checks.fast = { pass: td <= th.downSec, value: td, target: `≤ ${th.downSec}초`, unit: "초" };
    const tu = upT == null ? 9 : upT - L.t;
    checks.up = { pass: tu <= th.upSec, value: Math.min(tu, 9), target: `≤ ${th.upSec}초`, unit: "초" };
    const S = this.reactMode ? this.cfg.react.stars : this.cfg.sprawl.stars;
    return grade(CHECKS, checks, S, { kind, level: this.level, reaction, correct: (id) => fixPicture(id === "legs" ? best.b : L.b, id, B) });
  }
  liveMarks(b) { const o = {}; if (b && b.ok && this.phase === "ready") [23, 24, 25, 26].forEach((i) => (o[i] = "good")); return o; }
  stats() { const a = this.reacts; return a.length ? { reactAvg: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), reactBest: +Math.min(...a).toFixed(2) } : null; }
}
function fixPicture(b, id, B) {
  const T = B.T, s = skeleton(b), n = b[near(b)], h = b.hpMid, sh = b.shMid, dir = Math.sign(sh.x - h.x) || 1;
  const hipT = pt(h.x, B.floor - 0.25 * T), foot = pt(h.x - dir * 1.5 * T, B.floor);
  s.fix = { react: [], hips: [[sh, h]], legs: [[n.hp, n.kn, n.an]], chest: [[b.nose, sh, h]], fast: [[sh, h]], up: [[n.hp, n.kn, n.an]] }[id];
  s.target = { hips: [[sh, hipT]], legs: [[h, foot]] }[id] || [];
  s.arrows = { hips: [[h, hipT]], legs: [[n.an, foot]], chest: [[b.nose, pt(b.nose.x, b.nose.y - 0.4 * T)]], up: [[h, pt(h.x, h.y - 0.7 * T)]] }[id] || [];
  return s;
}
