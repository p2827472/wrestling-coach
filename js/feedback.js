// 한 줄 조언 · 음성 · 한 판 기록
const PERFECT = ["완벽해요! 이 느낌 그대로", "좋아요! 교과서 같은 자세예요", "깔끔해요! 한 번 더"];
export function oneLine(r, M) {
  if (r.unclear) return { text: r.early ? "신호보다 먼저 움직였어요. 다시 준비!" : "잘 안 보였어요. 다시 한 번 보여 줘요", tone: "neutral" };
  if (!r.fix) return { text: PERFECT[Math.floor(Math.random() * PERFECT.length)], tone: "good" };
  return { text: (r.praise ? M[r.praise.id].good + "! " : "") + M[r.fix.id].fix, tone: "fix" };
}
export class Voice {
  constructor(on) { this.on = on; this.ok = "speechSynthesis" in window; if (this.ok) { const p = () => (this.v = speechSynthesis.getVoices().find((v) => v.lang && v.lang.startsWith("ko"))); p(); speechSynthesis.onvoiceschanged = p; } }
  say(text, force = false) { if ((!this.on && !force) || !this.ok) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "ko-KR"; u.rate = 1.05; if (this.v) u.voice = this.v; speechSynthesis.speak(u); }
}
export class Session {
  constructor(cfg, attempts) { this.cfg = cfg; this.attempts = attempts; this.reset(); }
  reset() { this.results = []; this.best = 0; this.streak = 0; this.same = { id: null, n: 0 }; }
  get count() { return this.results.length; }
  get done() { return this.count >= this.attempts; }
  get passes() { return this.results.filter((r) => r.stars >= this.cfg.session.passStars).length; }
  add(r) {
    const out = {}; this.results.push(r);
    if (r.stars >= this.cfg.session.passStars) this.streak++; else this.streak = 0;
    if (this.streak >= 3 && this.streak > this.best) out.streakMsg = `${this.streak}번 연속 별 3개!`; this.best = Math.max(this.best, this.streak);
    const id = r.fix && r.fix.id; this.same = id && id === this.same.id ? { id, n: this.same.n + 1 } : { id, n: id ? 1 : 0 };
    if (id && this.same.n >= this.cfg.feedback.repeatForFocus) { out.focusId = id; this.same = { id: null, n: 0 }; }
    return out;
  }
  fails() { const f = {}; for (const r of this.results) for (const c of r.checks) if (!c.pass) f[c.id] = (f[c.id] || 0) + 1; return f; }
  summary(M) {
    const ok = {}; for (const r of this.results) for (const c of r.checks) if (c.pass && !c.unknown) ok[c.id] = (ok[c.id] || 0) + 1;
    const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0], f = top(this.fails()), g = top(ok);
    return { attempts: this.count, passes: this.passes, cleared: this.count > 0 && this.passes >= Math.ceil(this.attempts * this.cfg.session.passRate), best: this.best, good: g ? M[g].good : "끝까지 해낸 것", fix: f ? M[f].fix : null, fixId: f };
  }
}
