// 기본자세 · 신호 스텝 (정면 촬영): 3초마다 한 묶음으로 판정하고 바른 자세로 버틴 시간을 셉니다.
import { median, std, grade, skeleton, pt } from "./util.js";

export const CHECKS = [
  { id: "low",     name: "무릎 굽히기",     joints: ["hip", "knee"] },
  { id: "wide",    name: "발 넓게",         joints: ["ankle"] },
  { id: "arms",    name: "손 앞·팔꿈치 붙이기", joints: ["elbow", "wrist"] },
  { id: "head",    name: "고개 들기",       joints: ["nose"] },
  { id: "noCross", name: "발 모으지 않기",  joints: ["ankle"] },
  { id: "level",   name: "높이 유지",       joints: ["nose"] },
];
export const MSGS = {
  low:     { fix: "무릎을 더 굽혀 낮춰요",            good: "자세가 낮아서 좋아요" },
  wide:    { fix: "발을 어깨보다 조금 넓게 벌려요",     good: "발 너비가 좋아요" },
  arms:    { fix: "팔꿈치를 붙이고 두 손을 앞에 둬요",  good: "손을 앞에 잘 두었어요" },
  head:    { fix: "고개를 들고 상대를 봐요",           good: "고개를 잘 들었어요" },
  noCross: { fix: "움직일 때 두 발을 모으지 마요",      good: "발을 모으지 않고 잘 움직였어요" },
  level:   { fix: "머리 높이를 그대로 두고 움직여요",   good: "높이가 일정해요" },
};
export const CORR = {
  low:     { title: "무릎 굽히기", why: "자세가 낮아야 상대가 다리를 잡기 어렵고 바로 태클에 들어갈 수 있어요.", how: "허리만 숙이지 말고 무릎을 굽혀 엉덩이를 낮춰요. 무게는 앞꿈치에 실어요.", drill: "기본자세로 10초 버티기 × 5번", arrow: "무릎을 굽혀 낮게" },
  wide:    { title: "발 넓게", why: "발이 넓어야 밀려도 넘어지지 않고 어느 쪽으로든 출발해요.", how: "발을 어깨너비보다 조금 넓게 벌려요. 한 발을 살짝 앞에 두어도 좋아요.", drill: "매트에 테이프로 발 자리를 표시하고 기본자세", arrow: "발을 넓게" },
  arms:    { title: "손 앞·팔꿈치 붙이기", why: "팔꿈치가 벌어지면 겨드랑이와 다리로 가는 길이 열려요.", how: "팔꿈치를 옆구리 가까이 붙이고, 두 손은 가슴과 배 사이 앞에 둬요.", drill: "팔꿈치로 수건을 끼운 채 기본자세 20초", arrow: "팔꿈치를 안으로" },
  head:    { title: "고개 들기", why: "고개가 숙여지면 등이 굽고 상대의 움직임을 못 봐요.", how: "턱을 살짝 들고 상대의 가슴께를 봐요. 등은 곧게 펴요.", drill: "벽에 붙인 점을 보며 기본자세 20초 × 3번", arrow: "앞을 봐요" },
  noCross: { title: "발 모으지 않기", why: "두 발이 붙거나 엇갈리는 순간 균형이 무너져 태클에 걸려요.", how: "가는 쪽 발을 먼저 옮기고 다른 발이 따라와요. 발 사이는 늘 어깨너비.", drill: "선을 따라 옆으로 스텝 왕복 3번", arrow: "" },
  level:   { title: "높이 유지", why: "통통 튀면 몸이 떠오르는 순간을 상대가 노려요.", how: "뛰지 말고 매트를 미끄러지듯 짧게 움직여요.", drill: "머리 위에 손바닥이 있다고 생각하고 스텝 20초", arrow: "" },
};
export const PHASES = { idle: "준비", active: "기본자세" };

export class StanceJudge {
  constructor(cfg) { this.cfg = cfg; this.level = cfg.defaultLevel; this.reset(); }
  setLevel(l) { this.level = l; }
  get th() { const t = this.cfg.stance.levels[this.level]; return this.greco ? { ...t, kneeMax: t.kneeMax + this.cfg.greco.kneeAdd } : t; }
  reset() { this.phase = "idle"; this.block = []; this.blockStart = null; this.goodSecs = 0; this.blocks = []; this.lastT = null; this.up = null; this.down = null; this.cue = null; this.cues = { hit: 0, n: 0 }; this.recent = []; }
  get count() { return Math.floor(this.goodSecs); }

  frame(b) {
    const th = this.th, T = b.torso, shW = Math.abs(b.L.sh.x - b.R.sh.x) || 1e-6;
    const knee = (b.L.knee + b.R.knee) / 2, ankW = Math.abs(b.L.an.x - b.R.an.x) / shW, head = (b.shMid.y - b.nose.y) / T;
    const c = b.shMid.x, out = Math.max(...[b.L, b.R].map((s) => Math.abs(s.el.x - c) - Math.abs(s.sh.x - c))) / shW;
    const hands = [b.L, b.R].every((s) => s.wr.y < b.hpMid.y + 0.15 * T && s.wr.y > b.nose.y - 0.1 * T);
    const cross = Math.sign(b.L.an.x - b.R.an.x) === Math.sign(b.L.sh.x - b.R.sh.x) && ankW >= th.crossMin;
    return { b, knee, ankW, head, out, cross, noseY: b.nose.y / T,
      ok: { low: knee <= th.kneeMax, wide: ankW >= th.widthMin, arms: hands && out <= th.armOut, head: head >= th.headUpMin, noCross: cross } };
  }

  // 신호: left/right/low. 학생의 왼쪽은 (정면 촬영이라) 원래 영상에서 오른쪽
  setCue(id, t) { this.cue = { id, t, base: null, done: false }; if (id !== "stop") this.cues.n++; }
  _cue(t, b) {
    const c = this.cue; if (!c || c.done || c.id === "stop") return;
    if (!c.base) { c.base = { x: b.hpMid.x, y: b.hpMid.y, T: b.torso }; return; }
    const S = this.cfg.step, dx = (b.hpMid.x - c.base.x) / c.base.T, dy = (b.hpMid.y - c.base.y) / c.base.T;
    if ((c.id === "left" && dx >= S.moveMin) || (c.id === "right" && dx <= -S.moveMin) || (c.id === "low" && dy >= S.dropMin)) { c.done = true; this.cues.hit++; this.hitNow = true; }
  }

  update(t, b) {
    const dt = this.lastT == null ? 0 : Math.min(0.2, t - this.lastT); this.lastT = t;
    if (!b || !b.ok) return null;
    const f = this.frame(b);
    if (this.phase === "idle") {
      if (f.knee <= this.th.kneeMax + 12) { this.down = this.down ?? t; if (t - this.down >= 0.4) { this.phase = "active"; this.blockStart = t; this.block = []; this.up = null; } } else this.down = null;
      return null;
    }
    if (f.knee > 168) { this.up = this.up ?? t; if (t - this.up > 1.5) { this.phase = "idle"; this.down = null; return this.flush(); } } else this.up = null;
    this._cue(t, b);
    if (f.ok.low && f.ok.wide && f.ok.arms && f.ok.head) this.goodSecs += dt;
    this.block.push(f);
    if (t - this.blockStart >= this.cfg.stance.blockSeconds) { const r = this.evaluate(this.block); this.blocks.push(r); this.block = []; this.blockStart = t; return r; }
    return null;
  }
  flush() { const B = this.block; this.block = []; if (B.length < 10) return null; const r = this.evaluate(B); this.blocks.push(r); return r; }

  evaluate(fs) {
    const th = this.th, pct = (id) => fs.filter((f) => f.ok[id]).length / fs.length, checks = {};
    for (const id of ["low", "wide", "arms", "head", "noCross"]) checks[id] = { pass: pct(id) >= th.passPct, value: pct(id) * 100, target: `${Math.round(th.passPct * 100)}% 이상`, unit: "%" };
    // 높이: 천천히 낮추는 것은 빼고 통통 튀는 흔들림만 봄 (이동 평균과의 차이)
    const y = fs.map((f) => f.noseY), k = Math.max(3, Math.round(fs.length / 4));
    const lv = std(y.map((v, i) => v - median(y.slice(Math.max(0, i - k), i + k + 1))));
    checks.level = { pass: lv <= th.levelMax, value: lv, target: `흔들림 ≤ ${th.levelMax}`, unit: "" };
    const worst = (g) => fs.reduce((a, f) => (g(f) > g(a) ? f : a), fs[0]).b;
    const pick = { low: worst((f) => f.knee), wide: worst((f) => -f.ankW), arms: worst((f) => f.out), head: worst((f) => -f.head), noCross: worst((f) => -f.ankW), level: fs[0].b };
    return grade(CHECKS, checks, this.cfg.stance.stars, { kind: "stance", level: this.level, correct: (id) => fixPicture(pick[id], id) });
  }
  liveMarks(b) {
    const o = {}; if (!b || !b.ok) return o; const f = this.frame(b), m = (l, k) => l.forEach((i) => (o[i] = k ? "good" : "fix"));
    m([23, 24, 25, 26], f.ok.low); m([27, 28], f.ok.wide && f.ok.noCross); m([13, 14, 15, 16], f.ok.arms); m([0], f.ok.head); return o;
  }
  stats() {
    const n = this.blocks.length || 1, o = { secs: this.count, cueHit: this.cues.hit, cueN: this.cues.n };
    for (const c of CHECKS) o[c.id] = Math.round((this.blocks.filter((r) => r.checks.find((x) => x.id === c.id).pass).length / n) * 100);
    return o;
  }
}
function fixPicture(b, id) {
  const T = b.torso, s = skeleton(b), legs = [[b.L.hp, b.L.kn, b.L.an], [b.R.hp, b.R.kn, b.R.an]], arms = [[b.L.sh, b.L.el, b.L.wr], [b.R.sh, b.R.el, b.R.wr]];
  s.fix = { low: legs, wide: [[b.L.an, b.R.an]], noCross: [[b.L.an, b.R.an]], arms, head: [[b.nose, b.shMid]], level: [[b.nose, b.shMid]] }[id];
  const o = Math.sign(b.R.an.x - b.L.an.x) || 1;
  s.arrows = { low: [[b.hpMid, pt(b.hpMid.x, b.hpMid.y + 0.35 * T)]], wide: [[b.L.an, pt(b.L.an.x - o * 0.3 * T, b.L.an.y)], [b.R.an, pt(b.R.an.x + o * 0.3 * T, b.R.an.y)]],
    arms: [[b.L.el, pt(b.L.sh.x, b.L.el.y)], [b.R.el, pt(b.R.sh.x, b.R.el.y)]], head: [[b.nose, pt(b.nose.x, b.nose.y - 0.3 * T)]] }[id] || [];
  return s;
}
