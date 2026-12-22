// 태클 들어가기 (옆에서 촬영, 상대 없이 혼자): 기본자세 → 레벨 낮추기 → 깊이 들어가기
import { median, lean, near, grade, unclear, skeleton, pt } from "./util.js";

export const CHECKS = [
  { id: "order", name: "낮추고 들어가기", joints: ["hip"] },
  { id: "deep",  name: "낮게 들어가기",   joints: ["hip", "knee"] },
  { id: "travel", name: "깊이 들어가기",  joints: ["ankle"] },
  { id: "headUp", name: "머리 들기",      joints: ["nose"] },
  { id: "back",  name: "등 세우기",       joints: ["shoulder", "hip"] },
  { id: "reach", name: "손 앞으로",       joints: ["wrist"] },
];
export const MSGS = {
  order:  { fix: "먼저 낮추고, 그다음 들어가요",     good: "낮춘 다음 잘 들어갔어요" },
  deep:   { fix: "무릎을 굽혀 더 낮게 들어가요",     good: "아주 낮게 들어갔어요" },
  travel: { fix: "한 발을 더 깊이 내디뎌요",         good: "깊이 잘 들어갔어요" },
  headUp: { fix: "머리를 들고 앞을 봐요",            good: "머리를 잘 들었어요" },
  back:   { fix: "허리를 숙이지 말고 등을 세워요",    good: "등이 곧아서 좋아요" },
  reach:  { fix: "두 손을 앞으로 뻗어 다리를 잡아요", good: "손이 앞으로 잘 나갔어요" },
};
export const CORR = {
  order:  { title: "낮추고 들어가기", why: "높은 자세로 들어가면 상대가 미리 보고 막아요. 레벨을 먼저 낮춰야 상대 다리에 닿아요.", how: "'하나'에 엉덩이를 낮추고 '둘'에 앞으로 들어가요.", drill: "제자리에서 레벨 낮추기만 10번 → 한 발 들어가기 10번", arrow: "먼저 아래로" },
  deep:   { title: "낮게 들어가기", why: "엉덩이가 상대보다 낮아야 밀고 들어올릴 힘이 생겨요.", how: "허리가 아니라 무릎을 굽혀요. 뒤 무릎은 매트를 스치고 바로 일어나요.", drill: "머리 높이에 줄을 치고 그 밑으로 들어가기 10번", arrow: "더 낮게" },
  travel: { title: "깊이 들어가기", why: "발이 상대 다리 사이까지 들어가야 상대를 끌어안을 수 있어요.", how: "뒷발로 매트를 힘껏 밀고, 앞발을 상대 두 발 사이까지 내디뎌요.", drill: "테이프 두 줄을 넘어 들어가기, 조금씩 넓히기 10번", arrow: "더 깊이" },
  headUp: { title: "머리 들기", why: "머리를 숙이면 등이 굽어 힘이 빠지고, 머리나 목을 다칠 수 있어요.", how: "눈은 상대 가슴을 봐요. 머리로 받지 말고 옆에 붙여요.", drill: "앞 벽의 점을 보며 태클 들어가기 10번", arrow: "앞을 봐요" },
  back:   { title: "등 세우기", why: "등이 곧아야 다리 힘이 상대에게 그대로 전해져요.", how: "가슴을 펴고 엉덩이를 몸 밑으로 밀어 넣어요.", drill: "막대를 등에 대고 레벨 낮추기 10번", arrow: "가슴을 세워요" },
  reach:  { title: "손 앞으로", why: "손이 늦으면 다리를 잡기 전에 상대가 빠져나가요.", how: "들어가면서 두 손을 상대 무릎 뒤로 뻗고, 팔꿈치는 모아요.", drill: "더미 다리를 감싸 잡고 2초 버티기 10번", arrow: "손을 앞으로" },
};
export const PHASES = { idle: "준비", ready: "기본자세", shoot: "들어가기!", back: "돌아오기" };

export class TackleJudge {
  constructor(cfg, key = "tackle") { this.key = key; this.cfg = cfg; this.level = cfg.defaultLevel; this.reset(); }
  setLevel(l) { this.level = l; }
  get th() { return this.cfg[this.key].levels[this.level]; }
  reset() { this.phase = "idle"; this.frames = []; this.base = null; this.still = null; this.backT = 0; }
  update(t, b) {
    const P = this.cfg[this.key], F = this.frames;
    if (b && b.ok) F.push({ t, b }); while (F.length && F[0].t < t - 5) F.shift();
    if (this.phase === "shoot" && t - this.t0 >= P.endSeconds) return this._finish(t);
    if (!b || !b.ok) return null;
    const s = b[near(b)], hipH = (s.an.y - b.hpMid.y) / b.torso;
    if (this.phase === "back") { // 다시 일어서면 다음 동작
      if ((b.hpMid.y - this.base.y) / this.base.T < 0.18 && t - this.backT > 0.4) { this.phase = "idle"; this.still = null; } else if (t - this.backT > 4) { this.phase = "idle"; this.still = null; }
      return null;
    }
    if (this.phase === "idle") {
      const stand = hipH >= 0.9 && lean(b) <= 65;
      const moved = this.still && Math.hypot(b.hpMid.x - this.still.x, b.hpMid.y - this.still.y) > 0.14 * b.torso;
      if (!stand) { this.still = null; return null; }
      if (!this.still || moved) { this.still = { x: b.hpMid.x, y: b.hpMid.y, t }; return null; }
      if (t - this.still.t >= P.readySeconds) { this.phase = "ready"; this._base(t); }
      return null;
    }
    if (this.phase === "ready") {
      const d = (b.hpMid.y - this.base.y) / this.base.T, m = Math.abs(b.hpMid.x - this.base.x) / this.base.T;
      if (m >= P.startMove && (d >= P.startDrop || m >= P.startMove * 1.8)) { this.phase = "shoot"; this.t0 = t; return null; }
      if (Math.abs(d) < 0.08 && m < 0.1) this._base(t); // 멈춰 있는 동안 기준을 계속 새로
      if (d < -0.35) { this.phase = "idle"; this.still = null; }
    }
    return null;
  }
  _base(t) { const f = this.frames.filter((x) => x.t >= t - 0.35); this.base = { t, x: median(f.map((x) => x.b.hpMid.x)), y: median(f.map((x) => x.b.hpMid.y)), T: median(f.map((x) => x.b.torso)) }; }
  _finish(t) { const r = this.evaluate(t); this.phase = "back"; this.backT = t; r.releaseT = this.t0; r.moments = [this.t0 - 0.3, this.t0 + 0.1, this.t0 + 0.45]; return r; }

  evaluate(t) {
    const th = this.th, B = this.base, fs = this.frames.filter((f) => f.t >= B.t - 0.05 && f.t <= t);
    if (fs.filter((f) => f.t >= this.t0).length < 4) return unclear(this.key);
    const dir = Math.sign(fs[fs.length - 1].b.hpMid.x - B.x) || 1, drop = (f) => (f.b.hpMid.y - B.y) / B.T, mv = (f) => ((f.b.hpMid.x - B.x) * dir) / B.T;
    const low = fs.reduce((a, f) => (drop(f) > drop(a) ? f : a), fs[0]), far = fs.reduce((a, f) => (mv(f) > mv(a) ? f : a), fs[0]);
    const tD = fs.find((f) => drop(f) >= 0.18), tM = fs.find((f) => mv(f) >= 0.4), checks = {};
    const lag = tD && tM ? tD.t - tM.t : tM ? 9 : 0; // 0보다 작으면 낮추기가 먼저
    checks.order = { pass: lag <= th.orderSlack, value: Math.max(-1, Math.min(1, lag)), target: `낮추기가 먼저 (늦어도 ${th.orderSlack}초)`, unit: "초" };
    checks.deep = { pass: drop(low) >= th.dropMin, value: drop(low), target: `≥ ${th.dropMin}`, unit: "" };
    checks.travel = { pass: mv(far) >= th.travelMin, value: mv(far), target: `≥ ${th.travelMin}`, unit: "" };
    const mid = fs.filter((f) => mv(f) >= 0.4); if (mid.length < 2) return unclear(this.key); const head = median(mid.map((f) => (f.b.shMid.y - f.b.nose.y) / B.T)), ln = median(mid.map((f) => lean(f.b)));
    checks.headUp = { pass: head >= th.headMin, value: head, target: `≥ ${th.headMin}`, unit: "" };
    checks.back = { pass: ln <= th.leanMax, value: ln, target: `≤ ${th.leanMax}°` };
    const rc = (f) => { const s = f.b[near(f.b)]; return ((s.wr.x - s.sh.x) * dir) / B.T; }, rf = mid.reduce((a, f) => (rc(f) > rc(a) ? f : a), mid[0]);
    checks.reach = { pass: rc(rf) >= th.reachMin, value: rc(rf), target: `≥ ${th.reachMin}`, unit: "" };
    const at = { order: tM || low, deep: low, travel: far, headUp: mid[mid.length >> 1], back: mid[mid.length >> 1], reach: rf };
    if (this.key === "lockup") delete checks.order;
    return grade(this.key === "lockup" ? LOCK.CHECKS : CHECKS, checks, this.cfg[this.key].stars, { kind: this.key, level: this.level, correct: (id) => fixPicture(at[id].b, id, dir) });
  }
  liveMarks(b) { const o = {}; if (b && b.ok && this.phase === "ready") [23, 24, 25, 26].forEach((i) => (o[i] = "good")); return o; }
}
// ── 그레코로만형: 허리 잡기 들어가기 ──
export const LOCK = {
  CHECKS: [{ id: "back", name: "상체 세우기", joints: ["shoulder", "hip"] }, { id: "travel", name: "가슴 붙이러 들어가기", joints: ["ankle"] }, { id: "deep", name: "무릎으로 낮추기", joints: ["hip", "knee"] }, { id: "headUp", name: "머리 들기", joints: ["nose"] }, { id: "reach", name: "두 팔로 감싸기", joints: ["wrist"] }],
  MSGS: { back: { fix: "숙이지 말고 상체를 세워 들어가요", good: "상체를 잘 세웠어요" }, travel: { fix: "가슴이 닿을 만큼 더 들어가요", good: "가까이 잘 들어갔어요" }, deep: { fix: "들어가면서 무릎을 살짝 굽혀요", good: "무릎으로 잘 낮췄어요" }, headUp: { fix: "머리를 들고 상대 어깨 옆에 둬요", good: "머리를 잘 들었어요" }, reach: { fix: "두 팔을 허리 뒤까지 감싸요", good: "두 팔이 잘 나갔어요" } },
  CORR: {
    back: { title: "상체 세우기", why: "그레코로만형은 허리 위만 잡을 수 있어서, 숙이면 머리를 눌리고 잡을 곳이 없어요.", how: "가슴을 내밀고 엉덩이를 몸 밑으로 넣은 채 걸어 들어가요.", drill: "벽에 가슴을 붙이며 한 걸음 들어가기 10번", arrow: "가슴을 세워요" },
    travel: { title: "가슴 붙이러 들어가기", why: "가슴과 가슴 사이가 벌어지면 상대가 팔을 끼워 막아요.", how: "앞발을 상대 두 발 사이에 넣고 뒷발을 바로 끌어와요.", drill: "더미에 가슴 붙이기 10번", arrow: "더 가까이" },
    deep: { title: "무릎으로 낮추기", why: "내 엉덩이가 상대보다 낮아야 들어 올리거나 돌릴 힘이 생겨요.", how: "허리가 아니라 무릎을 살짝 굽히며 들어가요.", drill: "허리 잡기 자세로 앉았다 일어서기 10번", arrow: "무릎을 굽혀요" },
    headUp: { title: "머리 들기", why: "머리가 숙여지면 목을 눌리거나 다칠 수 있어요.", how: "귀를 상대 어깨 옆에 붙이고 앞을 봐요.", drill: "앞 벽의 점을 보며 들어가기 10번", arrow: "앞을 봐요" },
    reach: { title: "두 팔로 감싸기", why: "두 손이 등 뒤에서 만나야 상대가 빠져나가지 못해요.", how: "한 팔은 겨드랑이 밑, 한 팔은 팔 위로 감싸 손을 맞잡아요.", drill: "더미를 감싸 잡고 3초 버티기 10번", arrow: "팔을 앞으로" },
  },
  PHASES: { idle: "준비", ready: "기본자세", shoot: "들어가기!", back: "돌아오기" },
};
function fixPicture(b, id, dir) {
  const T = b.torso, s = skeleton(b), n = b[near(b)], h = b.hpMid, sh = b.shMid;
  const front = (b.L.an.x - b.R.an.x) * dir > 0 ? b.L.an : b.R.an;
  s.fix = { order: [[n.hp, n.kn, n.an]], deep: [[n.hp, n.kn, n.an]], travel: [[n.hp, n.kn, n.an]], headUp: [[b.nose, sh]], back: [[sh, h]], reach: [[n.sh, n.el, n.wr]] }[id];
  const up = pt(h.x + dir * 0.45 * T, h.y - 0.88 * T), hand = pt(n.sh.x + dir * 0.9 * T, n.sh.y + 0.35 * T);
  s.target = { back: [[h, up]], reach: [[n.sh, hand]] }[id] || [];
  s.arrows = { order: [[h, pt(h.x, h.y + 0.45 * T)]], deep: [[h, pt(h.x, h.y + 0.4 * T)]], travel: [[front, pt(front.x + dir * 0.5 * T, front.y)]], headUp: [[b.nose, pt(b.nose.x, b.nose.y - 0.35 * T)]], back: [[sh, up]], reach: [[n.wr, hand]] }[id];
  return s;
}
