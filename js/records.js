// 선수별 기록: 이 기기의 브라우저에만 저장. 선수 이름(별명)과 숫자만 (영상은 저장하지 않음)
// cls 칸에 선수 이름을 넣고 no는 1로 둠
const KEY = "wrcoach.records.v1", APP = "wrcoach";
export const TYPES = ["stance", "step", "drop", "tackle", "lockup", "sprawl", "react", "standup"];
export const NAMES = { stance: "기본자세", step: "신호 스텝", drop: "레벨 낮추기", tackle: "태클 들어가기", lockup: "허리 잡기", sprawl: "스프롤", react: "반응 스프롤", standup: "파테르 일어나기" };
export const isSec = (t) => t === "stance" || t === "step";
export const clsName = (c) => c;
const pct = (a, b) => (b ? Math.round((a / b) * 100) : null), pad = (n) => String(n).padStart(2, "0"), cell = (v) => String(v ?? "").replace(/[\t\n\r]/g, " ");
export const stamp = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const score = (r) => pct(r.pass, r.n);
export const repText = (r) => `${r.reps}${isSec(r.type) ? "초" : "번"}`;

export class Records {
  constructor() {
    try { localStorage.setItem("__wr", "1"); localStorage.removeItem("__wr"); this.store = localStorage; } catch { this.store = null; }
    let d = {}; try { d = JSON.parse((this.store && this.store.getItem(KEY)) || "{}"); } catch {}
    this.db = { classes: Array.isArray(d.classes) ? d.classes : [], records: Array.isArray(d.records) ? d.records : [] };
  }
  get persistent() { return !!this.store; }
  _save() { try { this.store && this.store.setItem(KEY, JSON.stringify(this.db)); } catch {} }
  get classes() { return [...this.db.classes].sort((a, b) => a.localeCompare(b, "ko", { numeric: true })); }
  addClass(n) { n = String(n || "").trim().slice(0, 20); if (!n || this.db.classes.includes(n)) return false; this.db.classes.push(n); this._save(); return true; }
  removeClass(n) { this.db.classes = this.db.classes.filter((c) => c !== n); this.db.records = this.db.records.filter((r) => r.cls !== n); this._save(); }
  add(x) {
    if (!x || !x.cls || !(x.no > 0) || !(x.n > 0) || !TYPES.includes(x.type)) return null;
    const S = (v, n) => String(v || "").slice(0, n), num = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => /^\w+$/.test(k) && Number.isFinite(v)));
    const r = { id: S(x.id, 40) || Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(x.at) ? x.at : stamp(new Date()), cls: S(x.cls, 20), no: Math.round(x.no), type: x.type, reps: x.reps | 0, pass: x.pass | 0, n: x.n | 0, tech: S(x.tech, 20), style: x.style === "greco" ? "greco" : "free", mode: x.mode === "file" ? "file" : "camera", fails: num(x.fails), stats: num(x.stats),
      fb: x.fb ? { ai: S(x.fb.ai, 300), teacher: S(x.fb.teacher, 500), claude: S(x.fb.claude, 1500) } : null };
    if (!this.db.classes.includes(r.cls)) this.db.classes.push(r.cls);
    const i = this.db.records.findIndex((y) => y.id === r.id); if (i >= 0) { r.at = this.db.records[i].at; this.db.records[i] = r; } else this.db.records.push(r); this._save(); return r;
  }
  remove(id) { this.db.records = this.db.records.filter((r) => r.id !== id); this._save(); }
  of(c) { return this.db.records.filter((r) => r.cls === c); }
  history(c, no) { return this.of(c).filter((r) => r.no === no).sort((a, b) => (a.at < b.at ? 1 : -1)); }
  challenge(c, days) {
    const since = stamp(new Date(Date.now() - days * 864e5)), R = this.of(c).filter((r) => r.at >= since), sum = (...t) => R.reduce((a, r) => a + (t.includes(r.type) ? r.reps : 0), 0);
    return { stance: sum("stance", "step"), tackle: sum("tackle"), lockup: sum("lockup"), sprawl: sum("sprawl", "react"), standup: sum("standup"), n: R.length, who: new Set(R.map((r) => r.no)).size };
  }
  badges(c, no) {
    const h = this.history(c, no), sum = (...t) => h.reduce((a, r) => a + (t.includes(r.type) ? r.reps : 0), 0), B = (icon, name, desc, v, goal) => ({ icon, name, desc, got: v >= goal, prog: `${Math.min(v, goal)}/${goal}` });
    const best = Math.min(9, ...h.map((r) => r.stats.reactBest || 9)), up = TYPES.some((k) => { const t = h.filter((r) => r.type === k); return t.length > 1 && score(t[0]) - score(t[t.length - 1]) >= 20; });
    return [B("🌱", "첫걸음", "첫 기록", h.length, 1), B("🧱", "흔들리지 않는 자세", "바른 자세 120초", sum("stance", "step"), 120), B("⚡", "공격 본능", "태클·허리 잡기 50번", sum("tackle", "lockup"), 50), B("🛡️", "철벽 방어", "스프롤 50번", sum("sprawl", "react"), 50),
      { icon: "🚨", name: "번개 반응", desc: "반응 0.45초 이하", got: best <= 0.45, prog: best < 9 ? `${best}초` : "아직" }, B("🎒", "만능 선수", "기술 5가지", new Set(h.map((r) => r.type)).size, 5), B("⭐", "완벽한 한 판", "한 판 모두 별 3개", h.filter((r) => r.n >= 5 && r.pass === r.n).length, 1), { icon: "📈", name: "성장왕", desc: "같은 기술 20점 상승", got: up, prog: "" }, B("🤝", "스포츠맨", "선생님 칭찬 3번", h.filter((r) => r.fb && r.fb.teacher).length, 3)];
  }
  toTSV(c, CN) {
    return [["선수", "날짜", "형", "기술", "세부 기술", "방식", "횟수(초·번)", "자세 통과", "판정 수", "통과율(%)", "평균 반응(초)", "신호 성공", "가장 많은 조언", "AI 코치", "선생님 칭찬", "클로드"], ...this.of(c).sort((a, b) => a.at < b.at ? -1 : 1).map((r) => [r.cls, r.at, r.style === "greco" ? "그레코로만형" : "자유형", NAMES[r.type], r.tech, r.mode === "file" ? "영상" : "카메라", r.reps, r.pass, r.n, score(r), r.stats.reactAvg || "", r.stats.cueN ? `${r.stats.cueHit}/${r.stats.cueN}` : "", CN[Object.entries(r.fails).sort((a, b) => b[1] - a[1])[0]?.[0]] || "", r.fb?.ai, r.fb?.teacher, r.fb?.claude])].map((x) => x.map(cell).join("\t")).join("\n");
  }
  exportJSON() { return JSON.stringify({ app: APP, v: 1, ...this.db }); }
  importJSON(t) { let d; try { d = JSON.parse(t); } catch { return { ok: false, msg: "글자가 올바른 기록이 아니에요" }; } if (!d || d.app !== APP || !Array.isArray(d.records)) return { ok: false, msg: "이 앱의 기록이 아니에요" }; let n = 0; for (const r of d.records) if (r && !this.db.records.some((x) => x.id === r.id) && this.add(r)) n++; return { ok: true, msg: `기록 ${n}개를 더했어요` }; }
}
