// 판정에서 함께 쓰는 계산
export const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const std = (a) => { if (a.length < 2) return 0; const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
const deg = (r) => (r * 180) / Math.PI;
export const lean = (b) => deg(Math.atan2(Math.abs(b.shMid.x - b.hpMid.x), Math.max(1e-6, b.hpMid.y - b.shMid.y))); // 곧게 서면 0°, 엎드리면 90° 이상
export const near = (b) => (b.L.armVis + b.L.legVis >= b.R.armVis + b.R.legVis ? "L" : "R"); // 카메라 쪽
export const pt = (x, y) => ({ x, y });

export function grade(CHECKS, checks, S, extra) {
  const list = CHECKS.filter((c) => checks[c.id]).map((c) => ({ ...c, ...checks[c.id] }));
  const passCount = list.filter((c) => c.pass).length, must = S.must ? list.find((c) => c.id === S.must).pass : true; // must: 별 3개를 받으려면 꼭 통과할 항목
  return { unclear: false, checks: list, passCount, stars: passCount >= S.three && must ? 3 : passCount >= S.two ? 2 : 1,
    fix: list.find((c) => !c.pass) || null, praise: list.find((c) => c.pass && !c.unknown) || null, ...extra };
}
export const unclear = (kind) => ({ unclear: true, kind, checks: [], passCount: 0, stars: 0 });

// 고치기 그림에 쓸 온몸 선
export function skeleton(b) {
  return { t: b.t, nose: { ...b.nose }, torso: b.torso, lines: [[b.shMid, b.hpMid], [b.L.sh, b.R.sh], [b.L.hp, b.R.hp],
    [b.L.sh, b.L.el, b.L.wr], [b.R.sh, b.R.el, b.R.wr], [b.L.hp, b.L.kn, b.L.an], [b.R.hp, b.R.kn, b.R.an]] };
}

// 자리 잡기 안내
export function position(kind) {
  const side = kind !== "stance";
  return (lms, aspect) => {
    if (!lms) return { ok: false, msg: "카메라 앞에 서 주세요" };
    const vis = (i) => (lms[i].visibility ?? 1) >= 0.5, inF = (i) => lms[i].x > 0.02 && lms[i].x < 0.98 && lms[i].y > 0.02 && lms[i].y < 0.99;
    const one = (a, c) => (vis(a) && inF(a)) || (vis(c) && inF(c));
    const feet = side ? one(27, 28) : vis(27) && inF(27) && vis(28) && inF(28), head = vis(0) && inF(0);
    if (!feet && !head) return { ok: false, msg: "너무 가까워요 — 뒤로 가요" };
    if (!feet) return { ok: false, msg: "발끝까지 보이게 뒤로 가요" };
    if (!head) return { ok: false, msg: "머리까지 보이게 뒤로 가요" };
    if (side) {
      const w = Math.hypot((lms[11].x - lms[12].x) * aspect, lms[11].y - lms[12].y);
      const T = Math.hypot(((lms[11].x + lms[12].x - lms[23].x - lms[24].x) / 2) * aspect, (lms[11].y + lms[12].y - lms[23].y - lms[24].y) / 2);
      if (T > 0 && w / T > 0.62) return { ok: false, msg: "옆모습이 보이게 몸을 옆으로 돌려요" };
    }
    return { ok: true, msg: { stance: "좋아요! 무릎을 굽혀 기본자세를 잡아요", drop: "좋아요! 기본자세로 멈췄다가 뚝 낮춰요", tackle: "좋아요! 기본자세로 멈췄다가 들어가요", lockup: "좋아요! 자세를 세우고 멈췄다가 들어가요", sprawl: "좋아요! 기본자세로 멈췄다가 스프롤!", standup: "좋아요! 손과 무릎을 매트에 대고 준비해요" }[kind] };
  };
}
