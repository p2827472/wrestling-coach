// 한 판이 끝난 뒤 피드백: 항목별 통과율 · 고칠 점과 이유 · 앞뒤 비교 · 다음 목표
const LV = [[0, "기초 다지기", "아직 자세가 자리 잡는 중이에요. 한 가지씩 고치면 금방 좋아져요."], [1.7, "성장 중", "기본 자세가 생기고 있어요. 자주 틀리는 한두 가지만 잡으면 돼요."], [2.3, "안정", "대부분의 동작이 안정적이에요. 같은 자세를 반복하는 연습이 중요해요."], [2.75, "숙련", "거의 모든 항목을 지켰어요. 더 빠르게, 짝과 함께 도전해 봐요."]];
const has = (w) => { const c = String(w).slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; }, q = (w, a, b) => `'${w}'${has(w) ? a : b}`;
const NEXT = { stance: "신호 스텝으로", step: "신호를 더 빠르게", drop: "낮춘 다음 바로 태클로", tackle: "짝(또는 더미)과 함께", lockup: "짝과 가슴을 붙이며", sprawl: "반응 스프롤로", react: "반응 시간을 0.1초 줄여", standup: "짝이 등을 가볍게 누른 채" };
export function buildReport(type, name, results, checks, corr, unit, react) {
  const rs = results.filter((r) => !r.unclear), n = rs.length; if (!n) return null;
  const rate = (part, id) => { const s = part.map((r) => r.checks.find((c) => c.id === id)).filter((c) => c && !c.unknown); return s.length ? Math.round((s.filter((c) => c.pass).length / s.length) * 100) : null; };
  const rows = checks.map((c) => ({ id: c.id, name: c.name, rate: rate(rs, c.id) })).filter((r) => r.rate != null), avg = (a) => a.reduce((x, r) => x + r.stars, 0) / a.length, stars = +avg(rs).toFixed(1);
  const level = [...LV].reverse().find((l) => stars >= l[0]); let trend = null;
  if (n >= 4) { const h = n >> 1, a = rs.slice(0, h), b = rs.slice(-h), d = rows.map((r) => ({ name: r.name, d: (rate(b, r.id) ?? 0) - (rate(a, r.id) ?? 0) })).sort((x, y) => y.d - x.d); trend = { a: +avg(a).toFixed(1), b: +avg(b).toFixed(1), up: d[0].d >= 20 ? d[0] : null, down: d[d.length - 1].d <= -20 ? d[d.length - 1] : null }; }
  const good = rows.filter((r) => r.rate >= 70).sort((a, b) => b.rate - a.rate), fixes = rows.filter((r) => r.rate < 70).sort((a, b) => a.rate - b.rate).slice(0, 2).map((r) => ({ ...r, ...corr[r.id] }));
  const head = fixes[0] ? `${name} ${n}${unit} 분석: ${good[0] ? q(good[0].name, "은", "는") + " 좋고, " : ""}${q(fixes[0].name, "을", "를")} 고치면 한 단계 올라가요.` : `${name} ${n}${unit} 분석: 모든 항목을 70% 이상 지켰어요. 아주 안정적이에요.`;
  return { type, name, n, unit, stars, level, rows, good, fixes, trend, head, react, goal: fixes[0] ? `다음 판 목표: '${fixes[0].name}' ${fixes[0].rate}% → ${Math.min(100, Math.max(60, fixes[0].rate + 20))}%` : `다음 판 목표: ${NEXT[type]} 도전하기` };
}
export function praises(R) {
  const o = []; if (R.trend && R.trend.up) o.push(`뒤로 갈수록 ${q(R.trend.up.name, "이", "가")} 눈에 띄게 좋아졌어! 조언을 바로 몸으로 고쳐 낸 게 멋져.`);
  if (R.trend && R.trend.b > R.trend.a) o.push("처음보다 마지막이 더 좋았어. 끝까지 집중한 덕분이야."); if (R.good[0]) o.push(`${q(R.good[0].name, "은", "는")} ${R.good[0].rate}%나 지켰어. 이건 이미 네 강점이야!`);
  o.push(`${R.n}${R.unit}을 포기하지 않고 끝까지 해냈어. 그 꾸준함이 실력이 돼.`); return o;
}
export const asText = (R) => [`중학생의 레슬링 '${R.name}' 연습 결과예요. (카메라 관절 인식 앱으로 잰 값)`, `판정 수 ${R.n}, 평균 별 ${R.stars}/3`, ...R.rows.map((r) => `- ${r.name}: ${r.rate}%`), R.react ? `평균 반응 시간 ${R.react.reactAvg}초` : "", "", "가장 먼저 고칠 점 1가지와 이유, 연습 방법 2가지를 중학생이 이해하기 쉬운 말로 5줄 안에 써 주세요."].filter((x) => x !== "").join("\n");
