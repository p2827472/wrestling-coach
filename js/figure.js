// 움직이는 시범 그림: 옆모습 선수를 관절 좌표로 그립니다 (사진·영상 없이 이 앱에서 직접 그림)
// 단위: 몸통 길이 = 1, x는 앞쪽(+), y는 위쪽(+), 매트 = 0
const LEN = { thigh: 0.86, shank: 0.86, upper: 0.58, fore: 0.54 };
const RAD = Math.PI / 180;

// 두 마디(허벅지·정강이, 위팔·아래팔)의 가운데 관절. side: +1이면 앞쪽으로 굽음
function mid(a, b, l1, l2, side) {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-6;
  const D = Math.min(d, (l1 + l2) * 0.999), k = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  dx /= d; dy /= d;
  return { m: [a[0] + dx * k - dy * h * side, a[1] + dy * k + dx * h * side], e: [a[0] + dx * D, a[1] + dy * D] };
}

// 자세: h 엉덩이, l 상체 기울기(도), n 고개(도, +면 위를 봄), an/af 앞·뒤 발목(가까운 쪽/먼 쪽), wn/wf 손
export const P = {
  stand:  { h: [0, 1.66], l: 6,  n: 0, an: [0.14, 0.08], af: [-0.16, 0.08], wn: [0.35, 1.75], wf: [0.3, 1.8] },
  stance: { h: [-0.12, 1.47], l: 38, n: 32, an: [0.4, 0.08], af: [-0.5, 0.1], wn: [1.08, 1.62], wf: [1.0, 1.74] },
  stanceB:{ h: [-0.1, 1.39], l: 40, n: 34, an: [0.4, 0.08], af: [-0.5, 0.1], wn: [1.12, 1.5], wf: [1.05, 1.62] },
  level:  { h: [0.1, 0.92], l: 30, n: 26, an: [0.46, 0.08], af: [-0.46, 0.1], wn: [1.15, 1.2], wf: [1.1, 1.3] },
  shoot:  { h: [1.05, 0.74], l: 36, n: 32, an: [1.72, 0.08], af: [-0.1, 0.1], wn: [2.3, 0.85], wf: [2.25, 0.98] },
  drive:  { h: [1.75, 0.95], l: 24, n: 22, an: [2.05, 0.08], af: [1.0, 0.1], wn: [2.75, 1.05], wf: [2.7, 1.15] },
  drop:   { h: [-0.35, 0.85], l: 58, n: 48, an: [-1.1, 0.4], af: [-0.95, 0.5], wn: [0.75, 0.55], wf: [0.7, 0.6] },
  sprawl: { h: [-0.62, 0.3], l: 58, n: 55, an: [-2.25, 0.08], af: [-2.1, 0.08], wn: [0.42, 0.06], wf: [0.36, 0.06] },
  tall:   { h: [-0.05, 1.58], l: 20, n: 16, an: [0.36, 0.08], af: [-0.42, 0.08], wn: [0.95, 1.85], wf: [0.88, 1.98] },
  lock1:  { h: [0.95, 1.4], l: 14, n: 10, an: [1.35, 0.08], af: [0.35, 0.1], wn: [2.05, 1.75], wf: [2.0, 1.95] },
  lock2:  { h: [1.35, 1.5], l: -4, n: -4, an: [1.55, 0.08], af: [0.95, 0.08], wn: [2.35, 1.95], wf: [2.3, 2.1] },
  held:   { h: [0.1, 1.72], l: -8, n: 0, an: [0.2, 0.25], af: [0.0, 0.3], wn: [0.75, 2.3], wf: [0.7, 2.2] },
  par:    { h: [0, 0.94], l: 84, n: 60, an: [-0.84, 0.08], af: [-0.78, 0.08], wn: [1.06, 0.06], wf: [0.98, 0.06] },
  torso:  { h: [-0.12, 0.92], l: 30, n: 22, an: [-0.9, 0.08], af: [-0.86, 0.08], wn: [0.75, 1.15], wf: [0.7, 1.25] },
  foot:   { h: [-0.05, 0.96], l: 26, n: 22, an: [0.62, 0.08], af: [-0.86, 0.1], wn: [0.85, 1.3], wf: [0.8, 1.4] },
  grab:   { h: [0.12, 1.1], l: 48, n: 20, an: [0.42, 0.08], af: [-0.42, 0.08], wn: [0.95, 1.0], wf: [0.85, 1.1] },
  fallen: { h: [-0.5, 0.3], l: -70, n: -10, an: [0.75, 0.35], af: [0.6, 0.6], wn: [-0.9, 0.9], wf: [-1.0, 1.0] },
};

export function joints(p, dx = 0, flip = 1) {
  const sh = [p.h[0] + Math.sin(p.l * RAD), p.h[1] + Math.cos(p.l * RAD)];
  const na = (p.l - p.n) * RAD, head = [sh[0] + Math.sin(na) * 0.44 + 0.05, sh[1] + Math.cos(na) * 0.44];
  const leg = (a) => mid(p.h, a, LEN.thigh, LEN.shank, 1), arm = (w) => mid(sh, w, LEN.upper, LEN.fore, -1);
  const N = leg(p.an), F = leg(p.af), AN = arm(p.wn), AF = arm(p.wf);
  const o = { hp: p.h, sh, head, kn: N.m, an: N.e, kf: F.m, af: F.e, en: AN.m, wn: AN.e, ef: AF.m, wf: AF.e };
  for (const k in o) o[k] = [o[k][0] * flip + dx, o[k][1]];
  return o;
}
export function mix(a, b, u) {
  const v = (x, y) => (Array.isArray(x) ? [x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u] : x + (y - x) * u), o = {};
  for (const k in a) o[k] = v(a[k], b[k]); return o;
}
const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
// 시간표 [[초, 자세이름], …]에서 t초의 자세
export function poseAt(seq, t) {
  const T = seq[seq.length - 1][0]; t = ((t % T) + T) % T;
  let i = 0; while (i < seq.length - 2 && t >= seq[i + 1][0]) i++;
  const [t0, a] = seq[i], [t1, b] = seq[i + 1];
  return mix(P[a], P[b], ease(Math.min(1, (t - t0) / (t1 - t0 || 1))));
}

// 기술별 시범 (자세 시간표, 상대가 있으면 상대 시간표)
export const DEMOS = {
  stance:  { seq: [[0, "stance"], [1, "stanceB"], [2, "stance"]], view: [-1.3, 2.3] },
  step:    { seq: [[0, "stance"], [0.6, "stanceB"], [1.2, "stance"], [1.8, "level"], [2.4, "level"], [3, "stance"]], sway: 0.55, view: [-1.7, 2.3] },
  drop:    { seq: [[0, "stance"], [0.9, "stance"], [1.2, "level"], [1.8, "level"], [2.3, "stance"], [2.8, "stance"]], view: [-1.3, 2.3] },
  fall:    { seq: [[0, "level"], [0.8, "level"], [1.4, "stance"], [2, "stance"]], view: [-1.7, 1.9] },
  hand:    { seq: [[0, "stance"], [1.2, "stanceB"], [1.8, "level"], [2.4, "level"], [3, "stance"]], view: [-1.2, 3.4], foe: { x: 2.75, seq: [[0, "stance"], [1.5, "tall"], [3, "stance"]] } },
  tackle:  { seq: [[0, "stance"], [0.9, "stance"], [1.3, "level"], [1.65, "shoot"], [2.1, "drive"], [2.8, "drive"], [3.6, "stance"]], view: [-1.2, 3.6],
             foe: { x: 2.95, seq: [[0, "stance"], [1.5, "stanceB"], [1.75, "grab"], [2.1, "stand"], [2.8, "stand"], [3.6, "stance"]] } },
  lockup:  { seq: [[0, "tall"], [0.9, "tall"], [1.4, "lock1"], [1.8, "lock2"], [2.7, "lock2"], [3.6, "tall"]], view: [-1.2, 3.4], foe: { x: 2.75, seq: [[0, "tall"], [1.7, "tall"], [2.0, "held"], [2.7, "held"], [3.6, "tall"]] } },
  sprawl:  { seq: [[0, "stance"], [0.9, "stance"], [1.15, "drop"], [1.4, "sprawl"], [2.0, "sprawl"], [2.5, "level"], [3, "stance"]], view: [-2.7, 1.9] },
  react:   { seq: [[0, "stance"], [1.4, "stanceB"], [1.65, "drop"], [1.9, "sprawl"], [2.3, "sprawl"], [2.8, "level"], [3.3, "stance"]], view: [-2.7, 1.9], signal: [1.2, 1.9] },
  standup: { seq: [[0, "par"], [0.9, "par"], [1.4, "torso"], [1.9, "foot"], [2.4, "stance"], [3.3, "stance"], [4, "par"]], view: [-1.5, 2.1] },
};

const NS = "http://www.w3.org/2000/svg";
const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
const SUITS = { red: ["#e0314b", "#a51f35"], blue: ["#2f7de1", "#1d549e"] };
const SKIN = ["#f0bf95", "#c98f66"];
let seqNo = 0;

// 선수 한 명 (svg 묶음). set(관절)로 자세를 바꿈
export function wrestler(parent, suit = "red") {
  const g = el("g", { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" }, parent), [c, cd] = SUITS[suit];
  const L = (w, s) => el("path", { "stroke-width": w, stroke: s }, g), dot = (r, f) => el("circle", { r, fill: f }, g);
  const s = {
    af: L(0.2, SKIN[1]), wf: dot(0.11, SKIN[1]), lf: L(0.27, SKIN[1]), tf: L(0.33, cd), sf: L(0.2, "#111827"),
    ln: L(0.29, SKIN[0]), tn: L(0.37, c), sn: L(0.22, "#1f2937"),
    neck: L(0.2, SKIN[0]), body: L(0.52, c), chest: dot(0.27, c), stripe: L(0.07, "rgba(255,255,255,.75)"),
    head: dot(0.255, SKIN[0]), hair: el("path", { fill: "#1b1b22" }, g), ear: dot(0.09, c),
    an: L(0.21, SKIN[0]), wn: dot(0.12, SKIN[0]),
  };
  const f = (v) => v.toFixed(3), d = (...p) => "M" + p.map((q) => `${f(q[0])},${f(-q[1])}`).join("L"), at = (e, q) => { e.setAttribute("cx", f(q[0])); e.setAttribute("cy", f(-q[1])); };
  const mixp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  return { g, set(j) {
    const face = Math.sign(j.wn[0] - j.hp[0]) || 1, foot = (k, a) => { // 발: 무릎이 매트에 가깝고 발목이 뒤면 발끝이 뒤로
      const flat = k[1] > 0.35; return d(a, [a[0] + face * (flat ? 0.24 : -0.16), Math.max(0.03, a[1] - 0.05)]); };
    s.af.setAttribute("d", d(j.sh, j.ef, j.wf)); at(s.wf, j.wf);
    s.lf.setAttribute("d", d(j.kf, j.af)); s.tf.setAttribute("d", d(j.hp, mixp(j.hp, j.kf, 0.92))); s.sf.setAttribute("d", foot(j.kf, j.af));
    s.ln.setAttribute("d", d(j.hp, j.kn, j.an)); s.tn.setAttribute("d", d(j.hp, mixp(j.hp, j.kn, 0.68))); s.sn.setAttribute("d", foot(j.kn, j.an));
    s.neck.setAttribute("d", d(j.sh, j.head)); s.body.setAttribute("d", d(j.hp, mixp(j.hp, j.sh, 0.92))); at(s.chest, mixp(j.hp, j.sh, 0.88));
    s.stripe.setAttribute("d", d(mixp(j.hp, j.sh, 0.15), mixp(j.hp, j.sh, 0.85)));
    at(s.head, j.head); at(s.ear, [j.head[0] - face * 0.02, j.head[1] - 0.01]);
    // 머리카락: 머리 위·뒤쪽 반원
    const ux = j.head[0] - j.sh[0], uy = j.head[1] - j.sh[1], q = Math.hypot(ux, uy) || 1, a = Math.atan2(uy / q, ux / q) + face * 0.45, r = 0.262;
    const p1 = [j.head[0] + r * Math.cos(a - 1.45), j.head[1] + r * Math.sin(a - 1.45)], p2 = [j.head[0] + r * Math.cos(a + 1.45), j.head[1] + r * Math.sin(a + 1.45)];
    s.hair.setAttribute("d", `M${f(p1[0])},${f(-p1[1])}A${r},${r} 0 0 0 ${f(p2[0])},${f(-p2[1])}Q${f(j.head[0] + 0.07 * Math.cos(a))},${f(-j.head[1] - 0.07 * Math.sin(a))} ${f(p1[0])},${f(-p1[1])}Z`);
    s.an.setAttribute("d", d(j.sh, j.en, j.wn)); at(s.wn, j.wn);
  } };
}

// 매트 배경
function mat(svg, x0, w, top, h, dark) {
  const id = "mt" + ++seqNo, df = el("defs", {}, svg), lg = el("linearGradient", { id, x1: 0, y1: 0, x2: 0, y2: 1 }, df);
  (dark ? ["#c9dbf5", "#eef4fd"] : ["#dbe7f8", "#f4f8ff"]).forEach((c, i) => el("stop", { offset: i, "stop-color": c }, lg));
  el("rect", { x: x0, y: top, width: w, height: h, fill: `url(#${id})` }, svg);
  el("rect", { x: x0, y: -0.28, width: w, height: h, fill: "#1a56b8" }, svg);
  const cx = x0 + w / 2;
  el("ellipse", { cx, cy: 0.12, rx: w * 0.46, ry: 0.3, fill: "#d9363f" }, svg);
  el("ellipse", { cx, cy: 0.12, rx: w * 0.4, ry: 0.23, fill: "#f7d440" }, svg);
}

const live = new Set();
let raf = 0, speed = 1, clock = 0, lastNow = 0;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function loop(now) {
  clock += Math.min(0.1, (now - lastNow) / 1000) * speed; lastNow = now;
  for (const a of live) { if (!a.svg.isConnected) { live.delete(a); continue; } if (a.on) a.draw(clock); }
  raf = live.size ? requestAnimationFrame(loop) : 0;
}
const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((es) => es.forEach((e) => { const a = [...live].find((x) => x.svg === e.target); if (a) a.on = e.isIntersecting; }));
// 사람 모습의 애니메이션 (media/이름.mp4). 못 열면 아래의 그림이 그대로 보임
const vids = new Set();
export const setDemoSpeed = (v) => { speed = v; for (const x of vids) x.playbackRate = v; };
const vio = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((es) => es.forEach((e) => { const v = e.target; if (!v.isConnected) return; v._near = e.isIntersecting; run(v); }), { rootMargin: "120px" });
// 영상은 화면 가까이 왔을 때만 받음 (휴대폰 데이터와 속도). 첫 화면이 떠 있는 동안에는 받지 않음
const held = () => document.body.classList.contains("splash-on");
function run(v) { if (!v._near || held()) return v.pause(); if (!v.src) { v.src = v._src; v.playbackRate = speed; } if (!calm()) v.play().catch(() => {}); }
export const wakeDemos = () => { for (const v of vids) if (v.isConnected) run(v); };
function film(box, svg, a, id, label) {
  for (const x of vids) if (!x.isConnected) { vids.delete(x); if (vio) vio.unobserve(x); }
  const v = document.createElement("video"); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "auto", poster: `media/${id}.jpg` }); v._src = `media/${id}.mp4`;
  v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("role", "img"); v.setAttribute("aria-label", label); v.className = "demo-film"; v.tabIndex = -1;
  v.addEventListener("loadeddata", () => { if (!v.isConnected) return; live.delete(a); svg.remove(); v.playbackRate = speed; });
  v.addEventListener("error", () => { v.remove(); vids.delete(v); });
  vids.add(v); box.appendChild(v); if (vio) vio.observe(v); else { v._near = true; run(v); }
}

// 상자 안에 시범 그림을 넣음. opt: { dark, ratio(가로/세로), label }
export function demo(box, id, opt = {}) {
  const D = DEMOS[id]; if (!box || !D) return;
  const ratio = opt.ratio || 16 / 9; let [x0, x1] = D.view, w = x1 - x0, h = w / ratio; const need = id === "lockup" ? 3.9 : 3.72;
  if (h < need) { h = need; const nw = h * ratio; x0 -= (nw - w) / 2; w = nw; }
  const svg = el("svg", { viewBox: `${x0} ${-(h - 0.5)} ${w} ${h}`, preserveAspectRatio: "xMidYMax slice", role: "img", "aria-label": opt.label || "동작 시범 그림", class: "demo-fig" });
  mat(svg, x0 - 6, w + 12, -(h + 3), h + 6, opt.dark);
  const sh1 = el("ellipse", { cy: 0.06, ry: 0.1, fill: "rgba(0,0,0,.28)" }, svg), foe = D.foe ? wrestler(svg, "blue") : null, me = wrestler(svg, "red");
  const sig = D.signal ? el("g", { opacity: 0 }, svg) : null;
  if (sig) { el("circle", { cx: 1.35, cy: -2.1, r: 0.3, fill: "#facc15" }, sig); const t = el("text", { x: 1.35, y: -1.98, "font-size": 0.38, "font-weight": 900, "text-anchor": "middle", fill: "#1b1b22" }, sig); t.textContent = "!"; }
  const a = { svg, on: true, draw(t) {
    const T = D.seq[D.seq.length - 1][0], dx = D.sway ? Math.sin((t / T) * Math.PI * 2) * D.sway : 0, j = joints(poseAt(D.seq, t), dx);
    me.set(j); const xs = [j.an[0], j.af[0], j.hp[0], j.sh[0]], a0 = Math.min(...xs), a1 = Math.max(...xs); sh1.setAttribute("cx", (a0 + a1) / 2); sh1.setAttribute("rx", (a1 - a0) / 2 + 0.25);
    if (foe) foe.set(joints(poseAt(D.foe.seq, t), D.foe.x, -1));
    if (sig) { const u = t % T; sig.setAttribute("opacity", u >= D.signal[0] && u <= D.signal[1] ? 1 : 0); }
  } };
  box.textContent = ""; box.appendChild(svg); film(box, svg, a, id, opt.label || "동작 시범 애니메이션");
  if (calm()) { a.draw(D.foe ? 1.8 : id === "standup" ? 1.9 : id === "sprawl" || id === "react" ? 1.5 : 0); return a; }
  a.draw(0); live.add(a); if (io) io.observe(svg); if (!raf) { lastNow = performance.now(); raf = requestAnimationFrame(loop); }
  return a;
}
