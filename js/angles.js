// 각도 계산 · 흔들림 줄이기 · 사람 고르기
// 관절 번호는 MediaPipe Pose 33개 점 기준 (왼쪽/오른쪽은 학생 몸 기준)

export const LM = {
  nose: 0,
  left:  { shoulder: 11, elbow: 13, wrist: 15, pinky: 17, index: 19, thumb: 21, hip: 23, knee: 25, ankle: 27, heel: 29, foot: 31 },
  right: { shoulder: 12, elbow: 14, wrist: 16, pinky: 18, index: 20, thumb: 22, hip: 24, knee: 26, ankle: 28, heel: 30, foot: 32 },
};

// 뼈대 연결선
export const BONES = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [15, 19], [16, 20], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32],
];

// 정규화 좌표(0~1)를 화면 비율에 맞춘 좌표로 (가로세로 비율이 달라 각도가 틀어지지 않게)
export function toPx(p, aspect) {
  return { x: p.x * aspect, y: p.y, v: p.visibility ?? 1 };
}

// 세 점으로 가운데 점의 각도 (0~180°)
export function angle3(a, b, c) {
  const abx = a.x - b.x, aby = a.y - b.y;
  const cbx = c.x - b.x, cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const m = Math.hypot(abx, aby) * Math.hypot(cbx, cby);
  if (m === 0) return NaN;
  const cos = Math.max(-1, Math.min(1, dot / m));
  return (Math.acos(cos) * 180) / Math.PI;
}

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// 여러 명 중 "화면 가운데에 가까우면서 가장 큰 사람" 하나 고르기
export function pickMainPerson(people) {
  if (!people || people.length === 0) return null;
  if (people.length === 1) return people[0];
  let best = null, bestScore = -Infinity;
  for (const lms of people) {
    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    for (const p of lms) {
      if ((p.visibility ?? 1) < 0.3) continue;
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    const size = Math.max(0, maxX - minX) * Math.max(0, maxY - minY);
    const cx = (minX + maxX) / 2;
    const score = size - Math.abs(cx - 0.5) * 0.3;
    if (score > bestScore) { bestScore = score; best = lms; }
  }
  return best;
}

// 최근 몇 장면 좌표 평균 (흔들림 줄이기)
export class Smoother {
  constructor(n) { this.n = Math.max(1, n); this.hist = []; }
  reset() { this.hist = []; }
  push(lms) {
    this.hist.push(lms);
    if (this.hist.length > this.n) this.hist.shift();
    const k = this.hist.length;
    return lms.map((_, i) => {
      let x = 0, y = 0, z = 0, v = 1;
      for (const h of this.hist) { x += h[i].x; y += h[i].y; z += h[i].z ?? 0; v = Math.min(v, h[i].visibility ?? 1); }
      return { x: x / k, y: y / k, z: z / k, visibility: v };
    });
  }
}

// 양쪽 몸 전체 좌표 (드리블·패스용)
// 3차원 각도: 정면 촬영에서는 무릎·팔꿈치가 카메라 쪽으로 굽어 2차원 각도로는 안 보이므로 깊이(z)까지 씀
// world(실제 거리 좌표)가 있으면 그것을, 없으면 화면 좌표의 깊이 값을 씀
export function angle3d(a, b, c) {
  const u = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)], w = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)];
  const m = Math.hypot(...u) * Math.hypot(...w);
  if (!m) return NaN;
  return (Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / m))) * 180) / Math.PI;
}

export function body(lms, aspect, minVis, world = null) {
  const P = (i) => toPx(lms[i], aspect);
  const Q = world && world.length === 33 ? (i) => world[i] : (i) => ({ x: lms[i].x * aspect, y: lms[i].y, z: (lms[i].z || 0) * aspect });
  const side = (S) => ({ sh: P(S.shoulder), el: P(S.elbow), wr: P(S.wrist), ix: P(S.index), th: P(S.thumb), hp: P(S.hip), kn: P(S.knee), an: P(S.ankle) });
  const L = side(LM.left), R = side(LM.right);
  for (const [s, S] of [[L, LM.left], [R, LM.right]]) {
    s.elbow = angle3d(Q(S.shoulder), Q(S.elbow), Q(S.wrist));
    s.knee = angle3d(Q(S.hip), Q(S.knee), Q(S.ankle));
    s.elbow2d = angle3(s.sh, s.el, s.wr);
    s.knee2d = angle3(s.hp, s.kn, s.an);
    s.armVis = Math.min(s.sh.v, s.el.v, s.wr.v);
    s.legVis = Math.min(s.hp.v, s.kn.v, s.an.v);
    s.forearm = dist(s.el, s.wr);
    s.leg = dist(s.hp, s.kn) + dist(s.kn, s.an);
  }
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const shMid = mid(L.sh, R.sh), hpMid = mid(L.hp, R.hp);
  const torso = dist(shMid, hpMid);
  const nose = P(LM.nose);
  const ok = nose.v >= minVis * 0.6 && Math.max(L.armVis, R.armVis) >= minVis && Math.max(L.legVis, R.legVis) >= minVis && torso > 0;
  return { L, R, nose, shMid, hpMid, torso, ok };
}
