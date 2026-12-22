// AI 심판: 스파링·경기 영상에서 한 장면(약 6초)을 골라 장면 24장을 클로드에게 보이고 점수를 판정받음
// 최종 판정은 사람. 지도자가 확인한 결과(맞음/틀림)를 이 기기에 모아 정확도를 보여 줌
import * as Claude from "./claude.js";
import { addScore } from "./tools.js";
const $ = (id) => document.getElementById(id), KEY = "wrcoach.ref.stat.v1", SIDE = { red: "빨강", blue: "파랑" }, tick = (ms) => new Promise((r) => setTimeout(r, ms));
let url = null, box = null, now = null, busy = false, cfg = () => ({}), stat = { ok: 0, no: 0, side: 0, log: [] };
try { stat = { ...stat, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch {}
export const setConfig = (f) => (cfg = f);
const v = $("rfVid"), cv = $("rfBox"), g = cv.getContext("2d"), say = (t, bad) => { $("rfMsg").textContent = t; $("rfMsg").classList.toggle("err", !!bad); };
const seek = (t) => new Promise((ok) => { let d = false; const f = () => { if (d) return; d = true; setTimeout(ok, 40); }; v.addEventListener("seeked", f, { once: true }); v.currentTime = Math.max(0, Math.min(v.duration - 0.05, t)); setTimeout(f, 3000); });
function load(f) { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); v.src = url; v.load(); box = null; now = null; $("rfWork").hidden = false; $("rfOut").textContent = ""; say("득점이 난 순간까지 옮긴 뒤 ‘이 장면 판정’을 눌러요."); }
$("rfPick").onclick = () => $("rfIn").click(); $("rfIn").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) load(f); };
v.addEventListener("error", () => { if (v.getAttribute("src")) say("이 영상은 열 수 없어요. 다른 영상을 골라 주세요.", true); });
v.addEventListener("loadedmetadata", () => { $("rfSeek").max = v.duration || 0; cv.width = v.videoWidth; cv.height = v.videoHeight; paint(); }); v.addEventListener("timeupdate", () => { if (!busy) $("rfSeek").value = v.currentTime; $("rfTime").textContent = `${Math.floor(v.currentTime / 60)}:${(v.currentTime % 60).toFixed(1).padStart(4, "0")}`; });
$("rfSeek").oninput = (e) => { v.pause(); v.currentTime = +e.target.value; }; $("rfPlay").onclick = () => (v.paused ? v.play().catch(() => {}) : v.pause()); v.addEventListener("play", () => ($("rfPlay").textContent = "⏸ 멈춤")); v.addEventListener("pause", () => ($("rfPlay").textContent = "▶ 재생"));
document.querySelectorAll("[data-rf]").forEach((b) => (b.onclick = () => { v.pause(); v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + +b.dataset.rf)); }));
// 확대할 곳: 화면을 끌어 네모를 그림
let d0 = null; const at = (e) => { const b = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))]; };
function paint() { g.clearRect(0, 0, cv.width, cv.height); $("rfFull").hidden = !box; if (!box) return; const [x, y, w, h] = box, W = cv.width, H = cv.height; g.fillStyle = "rgba(0,20,60,.5)"; g.fillRect(0, 0, W, H); g.clearRect(x * W, y * H, w * W, h * H); g.strokeStyle = "#ffd83b"; g.lineWidth = W / 220; g.strokeRect(x * W, y * H, w * W, h * H); }
cv.addEventListener("pointerdown", (e) => { d0 = at(e); cv.setPointerCapture(e.pointerId); }); cv.addEventListener("pointermove", (e) => { if (!d0) return; const p = at(e), w = Math.abs(p[0] - d0[0]), h = Math.abs(p[1] - d0[1]); if (w < 0.08 || h < 0.08) return; box = [Math.min(p[0], d0[0]), Math.min(p[1], d0[1]), w, h]; paint(); }); ["pointerup", "pointercancel"].forEach((n) => cv.addEventListener(n, () => (d0 = null))); $("rfFull").onclick = () => { box = null; paint(); };

// 장면 24장을 네 장씩 묶어 사진 여섯 장으로
export async function sheets(from, to, maxImg) {
  const nImg = Math.max(1, Math.min(6, maxImg || 6)), n = nImg * 4, [x, y, w, h] = box || [0, 0, 1, 1], W = v.videoWidth, H = v.videoHeight, cw = 640, ch = Math.round((cw * h * H) / (w * W)), out = [], back = v.currentTime; v.pause();
  for (let k = 0; k < nImg; k++) { const c = document.createElement("canvas"); c.width = cw * 2; c.height = ch * 2; const q = c.getContext("2d");
    for (let i = 0; i < 4; i++) { const m = k * 4 + i, t = from + ((to - from) * m) / (n - 1); await seek(t); const X = (i % 2) * cw, Y = (i >> 1) * ch; q.drawImage(v, x * W, y * H, w * W, h * H, X, Y, cw - 4, ch - 4); q.fillStyle = "rgba(0,0,0,.65)"; q.fillRect(X, Y, 96, 34); q.fillStyle = "#ffe14d"; q.font = "bold 24px sans-serif"; q.fillText(`${m + 1}`, X + 10, Y + 26); say(`장면을 뽑는 중… ${m + 1}/${n}`); }
    out.push(await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82))); }
  await seek(back); return { blobs: out, n, gap: (to - from) / (n - 1) };
}
export const RULES = (style) => `점수 규칙(세계레슬링연맹 2026):
- 1점: 상대가 기술 없이 먼저 매트 밖을 발 전체로 밟음(밀어내기). 밑에 있던 선수가 뒤집고 나와 위에서 제압(역전). ${style === "free" ? "소극적 선수가 30초 안에 득점 못 함(이건 동작만 보고 알 수 없으니 판정하지 말 것)." : ""}
- 2점: 상대를 매트로 데려가 뒤에서 제압(등이 90도 안쪽으로 기울지 않음). 또는 바닥에서 굴려 상대 등이 매트 쪽 90도 안으로 기욺(굴릴 때마다 2점).
- 4점: 선 자세에서 넘겨 상대를 곧바로 위험한 자세(등이 매트를 향함)로 만듦.
- 5점: 선 자세에서 크게 들어 던져 곧바로 위험한 자세로 만듦.
- 0점: 막기만 함, 넘겼지만 제압하지 못함, 둘이 함께 넘어져 누구도 제압 못 함.
- 폴: 두 어깨가 함께 매트에 눌려 멈춤.${style === "greco" ? "\n- 그레코로만형: 허리 아래를 잡거나 다리를 쓰면 득점이 아니라 반칙." : ""}`;
export function prompt(style, red, blue, s) {
  return `너는 레슬링 심판을 돕는 영상 판독관이야. ${style === "free" ? "자유형" : "그레코로만형"} 한 장면을 시간 순서로 ${s.n}장 뽑았어(사진 한 장에 네 장면, 왼쪽 위 숫자가 순서, 간격 ${s.gap.toFixed(2)}초). 빨강 선수: ${red || "빨간 경기복"}. 파랑 선수: ${blue || "파란 경기복"}.
${RULES(style)}
판독 방법: ① 장면 번호를 들어 보이는 것만 차례로 적는다 ② 누가 공격했고 끝에 누가 위·뒤에서 제압했는지 본다 ③ 넘어가는 순간 상대의 등이 매트를 향했는지 따로 확인한다. 2점과 4점은 여기서 갈리고 가장 자주 틀리는 곳이다. 확실하지 않으면 alt에 다른 점수를 꼭 적는다 ④ 심판의 손 신호가 보이면 참고했다고 적는다 ⑤ 두 선수가 화면 밖으로 나가거나 가려서 결정적 순간이 안 보이면 억지로 정하지 말고 side를 "unknown"으로 한다. 영상에 겹쳐진 점수판 숫자는 근거로 쓰지 않는다.
답은 JSON 하나만: {"seen":["장면 5~8: …", "…"],"side":"red|blue|none|unknown","points":0,"kind":"태클|뒤로 돌기|옆굴리기|넘기기|들어 던지기|역전|밖으로 밀기|폴|없음","why":"한 문장","alt":null 또는 {"side":"red|blue|none","points":4,"why":"한 문장"},"sure":"high|mid|low","check":"사람이 다시 볼 장면 번호와 볼 점"}. 쉬운 우리말로 짧게.`;
}
export function clean(j) { // 답 확인: 정해진 값만 받음
  const S = ["red", "blue", "none", "unknown"], P = [0, 1, 2, 4, 5], t = (x, n = 200) => String(x ?? "").slice(0, n); if (!j || typeof j !== "object" || !S.includes(j.side)) return null; let p = Number(j.points); if (!P.includes(p)) return null; if (j.side === "none" || j.side === "unknown") p = 0; const kind = t(j.kind, 12);
  if ((j.side === "red" || j.side === "blue") && p === 0 && kind !== "폴") return null; const a = j.alt && S.slice(0, 3).includes(j.alt.side) && P.includes(Number(j.alt.points)) ? { side: j.alt.side, points: Number(j.alt.points), why: t(j.alt.why) } : null;
  return { seen: (Array.isArray(j.seen) ? j.seen : []).slice(0, 8).map((x) => t(x)), side: j.side, points: p, kind, why: t(j.why), alt: a, sure: ["high", "mid", "low"].includes(j.sure) ? j.sure : "low", check: t(j.check) };
}
const el = (n, c, t) => { const e = document.createElement(n); if (c) e.className = c; if (t != null) e.textContent = t; return e; }, word = (s, p, k) => (s === "none" ? "득점 없음" : k === "폴" ? `${SIDE[s]} 폴` : `${SIDE[s]} ${p}점`);
async function judge(fine) {
  if (busy) return; if (!v.videoWidth) return say("먼저 영상을 골라 주세요.", true); busy = true; ["rfGo", "rfFine"].forEach((i) => ($(i).disabled = true)); const t = now && fine ? now.t : v.currentTime, style = document.querySelector("#rfStyle .on").dataset.v;
  try { const s = await sheets(fine ? t - 2 : t - 5, fine ? t + 0.6 : t + 1, await Claude.maxImages()); say("클로드 심판이 보고 있어요… (30초쯤)"); const txt = await Claude.see(cfg(), prompt(style, $("rfRed").value.trim(), $("rfBlue").value.trim(), s), s.blobs); let j = null; try { j = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1)); } catch {} const r = clean(j); if (!r) throw "판정을 읽지 못했어요. 한 번 더 눌러 주세요."; now = { t, r }; render(r); say(""); }
  catch (e) { say(typeof e === "string" ? e : "판정하지 못했어요. 잠시 뒤 다시 눌러 주세요.", true); } finally { busy = false; ["rfGo", "rfFine"].forEach((i) => ($(i).disabled = false)); }
}
$("rfGo").onclick = () => judge(false); $("rfFine").onclick = () => judge(true);
export function render(r) {
  const o = $("rfOut"); o.textContent = ""; const c = el("div", `rf-card ${r.side}`); c.append(el("small", "", { high: "꽤 분명해요", mid: "한 번 더 확인해 주세요", low: "자신 없어요. 꼭 직접 보세요" }[r.sure])); c.append(el("b", "", r.side === "unknown" ? "판정할 수 없어요" : word(r.side, r.points, r.kind))); if (r.side !== "unknown" && r.kind && r.kind !== "없음") c.append(el("span", "", r.kind)); c.append(el("p", "", r.why)); o.append(c);
  if (r.alt) o.append(el("p", "rf-alt", `다르게 볼 수도 있어요: ${word(r.alt.side, r.alt.points)} — ${r.alt.why}`)); if (r.seen.length) { const l = el("ol", "rf-seen"); r.seen.forEach((x) => l.append(el("li", "", x))); o.append(el("h3", "", "이렇게 봤어요"), l); } if (r.check) o.append(el("p", "muted", "다시 볼 곳: " + r.check));
  o.append(el("h3", "", "지도자 최종 판정")); const row = el("div", "rf-final"); const put = (s, p, k, main) => { const b = el("button", "btn" + (main ? " primary" : ""), word(s, p, k)); b.onclick = () => settle(r, s, p, k); row.append(b); };
  const used = new Set(), one = (s, p, k, m) => { const id = s + p + (k === "폴"); if (!used.has(id)) { used.add(id); put(s, p, k, m); } }; if (r.side !== "unknown") one(r.side, r.points, r.kind, true); if (r.alt) one(r.alt.side, r.alt.points, r.kind); for (const s of ["red", "blue"]) for (const p of [1, 2, 4, 5]) one(s, p, ""); one("none", 0, ""); o.append(row);
}
function settle(r, s, p, k) {
  if (r.done) return; r.done = true; const same = r.side === s && r.points === p; if (r.side !== "unknown") { stat[same ? "ok" : "no"]++; if (r.side === s) stat.side++; try { localStorage.setItem(KEY, JSON.stringify({ ok: stat.ok, no: stat.no, side: stat.side })); } catch {} } if (p > 0 && s !== "none" && k !== "폴") addScore(s === "red" ? "r" : "b", p, k && k !== "없음" ? k : "");
  $("rfOut").querySelectorAll(".rf-final button").forEach((b) => (b.disabled = true)); $("rfOut").append(el("p", "saved-note", (p > 0 && k !== "폴" ? `${SIDE[s]} ${p}점을 점수판에 넣었어요. ` : "확인했어요. ") + (r.side === "unknown" ? "" : same ? "AI 판정과 같아요." : "AI 판정이 틀렸어요."))); showStat();
}
function showStat() { const n = stat.ok + stat.no; $("rfStat").textContent = n ? `이 기기에서 지도자가 확인한 ${n}장면 중 ${stat.ok}장면 일치 (${Math.round((stat.ok / n) * 100)}%) · 누가 땄는지는 ${stat.side}장면 일치` : ""; } showStat();
$("rfBoard").onclick = () => document.querySelector('#toolTabs [data-t="board"]').click(); export const stopRef = () => v.pause();
