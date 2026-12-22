// 레벨 낮추기 (옆에서 촬영, 혼자): 기본자세 → 무릎을 굽혀 엉덩이를 뚝 낮춤 → 다시 기본자세
import { median, lean, near, grade, unclear, skeleton, pt } from "./util.js";

export const CHECKS = [
  { id: "depth", name: "엉덩이 낮추기",     joints: ["hip", "knee"] },
  { id: "back",  name: "상체 세우기",       joints: ["shoulder", "hip"] },
  { id: "head",  name: "고개 들기",         joints: ["nose"] },
  { id: "hands", name: "손 앞에 두기",      joints: ["wrist"] },
  { id: "snap",  name: "한 박자에 낮추기",  joints: ["hip"] },
];
export const MSGS = {
  depth: { fix: "무릎을 더 굽혀 엉덩이를 낮춰요",   good: "충분히 낮췄어요" },
  back:  { fix: "허리는 숙이지 말고 가슴을 세워요",  good: "상체를 잘 세웠어요" },
  head:  { fix: "고개를 들고 앞을 봐요",             good: "고개를 잘 들었어요" },
  hands: { fix: "낮추는 동안 두 손은 앞에 둬요",     good: "손을 앞에 잘 두었어요" },
  snap:  { fix: "천천히 말고 뚝, 한 박자에 낮춰요",  good: "빠르게 낮췄어요" },
};
export const CORR = {
  depth: { title: "엉덩이 낮추기", why: "엉덩이가 상대보다 낮아야 다리나 허리로 들어갈 길이 생겨요.", how: "앞꿈치에 무게를 두고 무릎을 굽혀요. 의자에 앉듯 엉덩이가 곧게 내려가요.", drill: "벽을 등지고 엉덩이로 선 긋듯 내려가기 10번", arrow: "엉덩이를 아래로" },
  back:  { title: "상체 세우기", why: "허리만 숙이면 낮아 보여도 앞으로 끌려 넘어져요.", how: "가슴을 앞으로 보이면서 무릎으로만 내려가요.", drill: "거울을 보며 가슴의 글자가 보이게 낮추기 10번", arrow: "가슴을 세워요" },
  head:  { title: "고개 들기", why: "고개가 숙여지면 등이 굽고 목을 다치기 쉬워요.", how: "눈은 상대의 가슴 높이, 턱은 살짝 들어요.", drill: "앞 벽의 한 점을 보며 낮추기 10번", arrow: "앞을 봐요" },
  hands: { title: "손 앞에 두기", why: "손이 내려가면 상대가 팔과 겨드랑이로 먼저 들어와요.", how: "팔꿈치는 옆구리 가까이, 두 손은 배 앞에 그대로 둬요.", drill: "두 손으로 공을 가슴 앞에 든 채 낮추기 10번", arrow: "손을 앞에" },
  snap:  { title: "한 박자에 낮추기", why: "천천히 내려가면 상대가 태클을 알아채요.", how: "‘뚝’ 소리에 맞춰 힘을 빼며 단번에 내려가요.", drill: "짝의 박수에 맞춰 낮추기 10번", arrow: "단번에" },
};
export const PHASES = { idle: "준비", ready: "기본자세", down: "낮추기!", back: "다시 기본자세" };

export class DropJudge {
  constructor(cfg) { this.cfg = cfg; this.level = cfg.defaultLevel; this.reset(); }
  setLevel(l) { this.level = l; }
  get th() { return this.cfg.drop.levels[this.level]; }
  reset() { this.phase = "idle"; this.frames = []; this.still = null; this.base = null; this.low = null; }
  _base(t) { const f = this.frames.filter((x) => x.t >= t - 0.35); this.base = { x: median(f.map((x) => x.b.hpMid.x)), y: median(f.map((x) => x.b.hpMid.y)), T: median(f.map((x) => x.b.torso)) }; }
  fall(b) { return (b.hpMid.y - this.base.y) / this.base.T; }
  update(t, b) {
    const P = this.cfg.drop, F = this.frames;
    if (b && b.ok) F.push({ t, b }); while (F.length && F[0].t < t - 6) F.shift();
    if (!b || !b.ok) return null;
    if (this.phase === "back") { if (this.fall(b) < 0.12 || t - this.backT > 3) { this.phase = "idle"; this.still = null; } return null; }
    if (this.phase === "idle") {
      const moved = this.still && Math.hypot(b.hpMid.x - this.still.x, b.hpMid.y - this.still.y) > 0.14 * b.torso;
      const hipH = (Math.max(b.L.an.y, b.R.an.y) - b.hpMid.y) / b.torso;
      if (hipH < 0.95 || b.shMid.y > b.hpMid.y - 0.3 * b.torso) { this.still = null; return null; }
      if (!this.still || moved) { this.still = { x: b.hpMid.x, y: b.hpMid.y, t }; return null; }
      if (t - this.still.t >= P.readySeconds) { this.phase = "ready"; this._base(t); }
      return null;
    }
    const d = this.fall(b);
    if (this.phase === "ready") {
      if (Math.abs(d) < 0.05) this._base(t);
      if (d >= P.startDrop) { let i = F.length - 1; while (i > 0 && this.fall(F[i].b) >= 0.06 && t - F[i].t < 2) i--; this.t0 = F[i].t; this.phase = "down"; this.low = { t, b, d }; }
      else if (d < -0.3) { this.phase = "idle"; this.still = null; }
      return null;
    }
    if (d > this.low.d + 0.01) this.low = { t, b, d };
    if (d <= Math.max(0.1, this.low.d * 0.45) && t - this.low.t > 0.1) return this._finish(t);
    if (t - this.t0 > P.timeout) return this._finish(t);
    return null;
  }
  _finish(t) { const r = this.evaluate(t); r.releaseT = this.t0; r.moments = [this.t0, this.low.t, t - 0.05]; this.phase = "back"; this.backT = t; return r; }
  evaluate(t) {
    const th = this.th, T = this.base.T, c = {}, near0 = this.frames.filter((f) => f.t >= this.t0 && f.t <= t && this.fall(f.b) >= this.low.d * 0.8);
    if (near0.length < 2) return unclear("drop");
    const med = (g) => median(near0.map((f) => g(f.b))), reach = (f) => this.fall(f.b) >= this.low.d * 0.9, first = this.frames.find((f) => f.t >= this.t0 && reach(f));
    const ln = med(lean), hd = med((b) => (b.shMid.y - b.nose.y) / T), hn = med((b) => { const s = b[near(b)], dir = Math.sign(b.nose.x - b.hpMid.x) || 1; return ((s.wr.x - s.sh.x) * dir) / T; }), sec = (first ? first.t : this.low.t) - this.t0;
    c.depth = { pass: this.low.d >= th.dropMin, value: this.low.d, target: `≥ ${th.dropMin}`, unit: "" };
    c.back = { pass: ln <= th.leanMax, value: ln, target: `≤ ${th.leanMax}°` };
    c.head = { pass: hd >= th.headMin, value: hd, target: `≥ ${th.headMin}`, unit: "" };
    c.hands = { pass: hn >= th.reachMin, value: hn, target: `≥ ${th.reachMin}`, unit: "" };
    c.snap = { pass: sec <= th.downSec, value: sec, target: `≤ ${th.downSec}초`, unit: "초" };
    return grade(CHECKS, c, this.cfg.drop.stars, { kind: "drop", level: this.level, correct: (id) => fixPicture(this.lowB || this.low.b, id) });
  }
  liveMarks(b) { const o = {}; if (b && b.ok && this.phase === "ready") [11, 12, 23, 24].forEach((i) => (o[i] = "good")); return o; }
}
function fixPicture(b, id) {
  const T = b.torso, s = skeleton(b), n = b[near(b)], h = b.hpMid, sh = b.shMid, dir = Math.sign(b.nose.x - h.x) || 1, up = pt(h.x + dir * 0.45 * T, h.y - 0.89 * T);
  s.fix = { depth: [[n.hp, n.kn, n.an]], back: [[sh, h]], head: [[b.nose, sh]], hands: [[n.sh, n.el, n.wr]], snap: [[n.hp, n.kn, n.an]] }[id];
  s.target = id === "back" ? [[h, up]] : [];
  s.arrows = { depth: [[h, pt(h.x, h.y + 0.35 * T)]], back: [[sh, up]], head: [[b.nose, pt(b.nose.x + dir * 0.05 * T, b.nose.y - 0.3 * T)]], hands: [[n.wr, pt(n.sh.x + dir * 0.7 * T, n.sh.y + 0.5 * T)]], snap: [[h, pt(h.x, h.y + 0.5 * T)]] }[id];
  return s;
}
