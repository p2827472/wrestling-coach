// 내 영상 코치: 어떤 기술이든 내 영상에서 한 동작을 골라 ① 클로드 코치 ② 스스로 점검 ③ 지난번과 나란히 보기
import * as Claude from "./claude.js";
import { TECHS } from "./techs.js";
import { STEPS } from "./course.js";
const $ = (id) => document.getElementById(id), KEY = "wrcoach.coach.v1", el = (n, c, t) => { const e = document.createElement(n); if (c) e.className = c; if (t != null) e.textContent = t; return e; };
let O = null, notes = [], url = null, url2 = null, file = null, busy = false, box = null, d0 = null, last = null;
try { const x = JSON.parse(localStorage.getItem(KEY) || "[]"); if (Array.isArray(x)) notes = x; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(notes.slice(-200))); } catch {} };
const v = $("vcVid"), w = $("vcVid2"), cv = $("vcBox"), g = cv.getContext("2d"), say = (t, bad) => { $("vcMsg").textContent = t; $("vcMsg").classList.toggle("err", !!bad); };
export function init(o) { O = o; $("vcSelf").addEventListener("change", selfOut); }

// 기술 목록: 카메라 판정 기술 + 짝 기술 + 과정에만 있는 기술 + 스파링
const HAND = { n: "손싸움과 틈 만들기", w: "손목과 목덜미를 잡아 상대를 움직여 틈을 만들어요.", h: STEPS.find((s) => s.id === "hand").how, d: "" }, FALL = { n: "안전하게 넘어지기", w: "뒤로 넘어질 때 머리와 손목을 지켜요.", h: STEPS.find((s) => s.id === "fall").how }, SPAR = { n: "스파링 · 경기 장면", w: "짧은 한 장면에서 자세와 판단을 봐요.", h: ["자세가 낮고 손이 앞에 있어요", "공격이 막히면 바로 다음 동작으로 이어요", "막고 나서 뒤로 돌거나 다시 일어서요"] };
function skills() { const gr = O.style() === "greco", T = TECHS.filter((t) => !(gr && t.s === "자유형") && !/수플렉스/.test(t.n) && t.n !== "스프롤"); return [...O.skills().filter((t) => t !== "react").map((t) => ({ n: O.names[t], t, h: O.points(t).map((p) => `${p.name}: ${p.how}`), P: O.points(t) })), FALL, HAND, ...T, SPAR]; }
const cur = () => skills().find((s) => s.n === $("vcSkill").value) || skills()[0];
export function open() { const s = $("vcSkill"), was = s.value; s.replaceChildren(...skills().map((x) => new Option(x.n, x.n))); if ([...s.options].some((o) => o.value === was)) s.value = was; fresh(); }
export function pick(n) { const s = $("vcSkill"); if ([...s.options].some((o) => o.value === n)) s.value = n; fresh(); }
export const stop = () => { v.pause(); w.pause(); };
const mineNotes = () => notes.filter((x) => x.who === (O.who() || "") && x.skill === cur().n);
function fresh() {
  const c = cur(); $("vcJudge").hidden = !(c.t && file); { const V = c.t ? O.view(c.t) : null; $("vcAngle").textContent = V && V[0] === "정면" ? `이 기술은 정면 ${V[1]}에서,` : `이 기술은 옆 ${V ? V[1] : "4~5m"}에서,`; } $("vcWhat").textContent = c.w || "카메라 판정도 받을 수 있는 기술이에요."; last = null; $("vcOut").textContent = ""; $("vcSelfOut").textContent = "";
  $("vcSelf").replaceChildren(...c.h.map((x, i) => { const r = el("div", "vc-row"), s = el("span", "", x); r.append(s); for (const [k, t] of [["o", "됐어요"], ["x", "아직"]]) { const l = el("label", "vc-" + k), b = document.createElement("input"); b.type = "radio"; b.name = "vc" + i; b.value = k; l.append(b, el("span", "", t)); r.append(l); } return r; })); history();
}
$("vcSkill").onchange = fresh;
function selfOut() { const c = cur(), A = c.h.map((_, i) => document.querySelector(`input[name=vc${i}]:checked`)?.value), o = $("vcSelfOut"); o.textContent = ""; if (A.some((x) => !x)) return; const i = A.indexOf("x"), card = el("div", "vc-card"); if (i < 0) card.append(el("b", "", "모두 됐어요!"), el("p", "", "이제 조금 더 빠르게, 짝이 가볍게 버티게 해서 다시 찍어 봐요.")); else { card.append(el("small", "", "다음에는 이것 하나만"), el("b", "", c.P ? c.P[i].name : c.h[i]), el("p", "", c.P ? c.P[i].how : "이 부분만 멈춰 가며 천천히 5번 한 뒤, 이어서 5번 해요."), ...(c.P ? [el("p", "", "연습: " + c.P[i].drill)] : [])); } o.append(card); save({ by: "나", good: A.filter((x) => x === "o").length + "가지가 됐어요", fix: i < 0 ? "" : c.P ? c.P[i].name : c.h[i] }); }

// ── 영상 ──
const seek = (t) => new Promise((ok) => { let d = false; const f = () => { if (d) return; d = true; setTimeout(ok, 40); }; v.addEventListener("seeked", f, { once: true }); v.currentTime = Math.max(0, Math.min(v.duration - 0.05, t)); setTimeout(f, 3000); });
function load(f) { if (!f) return; file = f; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); v.src = url; v.load(); box = null; $("vcWork").hidden = false; fresh(); say("동작이 시작되는 순간으로 옮긴 뒤 아래에서 골라요."); }
for (const [b, i] of [["vcShoot", "vcShootIn"], ["vcPick", "vcPickIn"]]) { $(b).onclick = () => $(i).click(); $(i).onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; load(f); }; }
v.addEventListener("error", () => { if (v.getAttribute("src")) say("이 영상은 열 수 없어요. 휴대폰 기본 카메라로 찍은 영상을 골라 주세요.", true); });
v.addEventListener("loadedmetadata", () => { $("vcSeek").max = v.duration || 0; cv.width = v.videoWidth; cv.height = v.videoHeight; paint(); v.currentTime = 0.01; });
v.addEventListener("timeupdate", () => { if (!busy) $("vcSeek").value = v.currentTime; $("vcTime").textContent = `${Math.floor(v.currentTime / 60)}:${(v.currentTime % 60).toFixed(1).padStart(4, "0")}`; });
$("vcSeek").oninput = (e) => { v.pause(); v.currentTime = +e.target.value; }; const rate = (r) => { v.playbackRate = w.playbackRate = r; };
$("vcPlay").onclick = () => (v.paused ? v.play().catch(() => {}) : v.pause()); v.addEventListener("play", () => ($("vcPlay").textContent = "⏸ 멈춤")); v.addEventListener("pause", () => ($("vcPlay").textContent = "▶ 재생"));
document.querySelectorAll("[data-vc]").forEach((b) => (b.onclick = () => { v.pause(); v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + +b.dataset.vc)); }));
$("vcSpeed").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; $("vcSpeed").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); rate(+b.dataset.v); };
const at = (e) => { const b = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))]; };
function paint() { g.clearRect(0, 0, cv.width, cv.height); $("vcFull").hidden = !box; if (!box) return; const [x, y, a, h] = box, W = cv.width, H = cv.height; g.fillStyle = "rgba(0,20,60,.5)"; g.fillRect(0, 0, W, H); g.clearRect(x * W, y * H, a * W, h * H); g.strokeStyle = "#ffd83b"; g.lineWidth = W / 220; g.strokeRect(x * W, y * H, a * W, h * H); }
cv.addEventListener("pointerdown", (e) => { d0 = at(e); cv.setPointerCapture(e.pointerId); }); cv.addEventListener("pointermove", (e) => { if (!d0) return; const p = at(e), a = Math.abs(p[0] - d0[0]), h = Math.abs(p[1] - d0[1]); if (a < 0.08 || h < 0.08) return; box = [Math.min(p[0], d0[0]), Math.min(p[1], d0[1]), a, h]; paint(); }); ["pointerup", "pointercancel"].forEach((n) => cv.addEventListener(n, () => (d0 = null))); $("vcFull").onclick = () => { box = null; paint(); };
$("vcJudge").onclick = () => { const c = cur(); stop(); O.judge(c.t, file); };

// ── 클로드 코치 ──
async function sheets(from, to, maxImg) { // 장면을 네 장씩 묶음. 사진마다 번호를 적음
  const nImg = Math.max(1, Math.min(5, maxImg || 5)), n = nImg * 4, [x, y, a, h] = box || [0, 0, 1, 1], W = v.videoWidth, H = v.videoHeight, tall = h * H > a * W, cw = tall ? 460 : 640, ch = Math.round((cw * h * H) / (a * W)), out = [], T = [], back = v.currentTime; v.pause();
  for (let k = 0; k < nImg; k++) { const c = document.createElement("canvas"); c.width = cw * 2; c.height = ch * 2; const q = c.getContext("2d"); for (let i = 0; i < 4; i++) { const m = k * 4 + i, t = from + ((to - from) * m) / (n - 1); T.push(t); await seek(t); const X = (i % 2) * cw, Y = (i >> 1) * ch; q.drawImage(v, x * W, y * H, a * W, h * H, X, Y, cw - 4, ch - 4); q.fillStyle = "rgba(0,0,0,.65)"; q.fillRect(X, Y, 56, 34); q.fillStyle = "#ffe14d"; q.font = "bold 24px sans-serif"; q.fillText(`${m + 1}`, X + 10, Y + 26); say(`장면을 뽑는 중… ${m + 1}/${n}`); } out.push(await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82))); }
  await seek(back); return { blobs: out, T, gap: (to - from) / (n - 1) };
}
export function prompt(c, style, me, gap, n, prev) {
  return `너는 한국 중학교 레슬링부의 꼼꼼하고 따뜻한 코치야. 학생이 자기 영상에서 동작 하나를 골랐어. 시간 순서로 ${n}장이고 사진 한 장에 네 장면, 왼쪽 위 숫자가 장면 번호, 간격은 ${gap.toFixed(2)}초야.
기술: ${c.n} (${style === "greco" ? "그레코로만형: 허리 아래를 잡거나 다리를 쓰면 반칙" : "자유형"})
피드백 받을 학생: ${me || "혼자 있으면 그 사람, 둘이면 기술을 거는 사람"}
이 기술에서 볼 점:\n${c.h.map((x, i) => `${i + 1}. ${x}`).join("\n")}${prev ? `\n지난번에 이 학생이 고치기로 한 점: ${prev}. 이번에 나아졌는지도 봐.` : ""}
지킬 것: ① 사진에서 실제로 보이는 것만 말하고 장면 번호를 댄다 ② 가려지거나 흐려서 모르면 모른다고 한다 ③ 고칠 점은 가장 중요한 딱 하나만 ④ 머리가 숙여져 목이 눌리거나, 손을 뒤로 짚거나, 짝이 머리부터 떨어질 위험이 보이면 safe에 먼저 쓴다 ⑤ 몸무게·체형·외모는 말하지 않는다 ⑥ 기술 이름과 영상이 다르면 match를 false로 ⑦ 던지기는 지도자 옆에서만 하라고 한다.
답은 JSON 하나만: {"match":true|false,"safe":"위험이 보이면 한 문장, 없으면 빈 글","good":"잘한 점 한 문장(장면 번호 포함)","fix":{"scene":고칠 순간의 장면 번호,"what":"고칠 점을 12자 안팎으로","why":"왜 중요한지 한 문장","how":"어떻게 고치는지 한두 문장"},"drill":"혼자 또는 짝과 바로 할 연습 하나, 횟수 포함","cue":"동작할 때 속으로 외칠 짧은 말","better":"yes|some|no|unknown","sure":"high|mid|low"}. 중학생이 바로 알아듣는 쉬운 우리말, "~해요" 말투.`;
}
export function clean(j, n) { const t = (x, m = 220) => String(x ?? "").trim().slice(0, m); if (!j || typeof j !== "object" || !j.fix || !t(j.fix.what)) return null; const s = Math.round(+j.fix.scene); return { match: j.match !== false, safe: t(j.safe), good: t(j.good), fix: { scene: s >= 1 && s <= n ? s : null, what: t(j.fix.what, 60), why: t(j.fix.why), how: t(j.fix.how, 320) }, drill: t(j.drill), cue: t(j.cue, 40), better: ["yes", "some", "no"].includes(j.better) ? j.better : "", sure: ["high", "mid"].includes(j.sure) ? j.sure : "low" }; }
$("vcAsk").onclick = async () => {
  if (busy) return; if (!v.videoWidth) return say("먼저 영상을 골라 주세요.", true); if (!$("vcOk").checked) { say("영상에 나온 사람 모두의 동의를 확인하고 위 칸에 표시해 주세요.", true); return; }
  busy = true; $("vcAsk").disabled = true; const c = cur(), sec = +$("vcLen").value, t = v.duration <= sec + 0.5 ? 0 : v.currentTime, prev = mineNotes().filter((x) => x.fix).slice(-1)[0];
  try { const s = await sheets(t, Math.min(v.duration - 0.05, t + sec), await Claude.maxImages()); say("클로드 코치가 보고 있어요… (30초쯤)"); const txt = await Claude.see(O.cfg(), prompt(c, O.style(), $("vcMe").value.trim(), s.gap, s.T.length, prev && prev.fix), s.blobs); let j = null; try { j = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1)); } catch {} const r = clean(j, s.T.length); if (!r) throw "답을 읽지 못했어요. 한 번 더 눌러 주세요."; show(r, s.T, prev); save({ by: "클로드", good: r.good, fix: r.fix.what, cue: r.cue, drill: r.drill }); say(""); }
  catch (e) { say(typeof e === "string" ? e : "피드백을 받지 못했어요. 잠시 뒤 다시 눌러 주세요.", true); } finally { busy = false; $("vcAsk").disabled = false; }
};
export function show(r, T, prev) {
  const o = $("vcOut"); o.textContent = ""; last = r; if (!r.match) o.append(el("p", "cl-adv care", "고른 기술과 영상이 다른 것 같아요. 기술을 다시 골라 보세요.")); if (r.safe) o.append(el("p", "cl-adv stop", "⚠️ " + r.safe));
  if (prev && r.better) o.append(el("p", "vc-better " + r.better, { yes: `지난번 ‘${prev.fix}’, 좋아졌어요!`, some: `지난번 ‘${prev.fix}’, 조금 나아졌어요.`, no: `지난번 ‘${prev.fix}’는 아직이에요. 한 번 더!` }[r.better]));
  if (r.good) { const a = el("div", "vc-good"); a.append(el("small", "", "잘한 점"), el("p", "", r.good)); o.append(a); }
  const c = el("div", "vc-card"); c.append(el("small", "", "이번에는 이것 하나만"), el("b", "", r.fix.what), el("p", "", r.fix.how), el("p", "why", "왜? " + r.fix.why)); if (r.fix.scene && T) { const b = el("button", "btn small", `▶ ${r.fix.scene}번 장면 보기`); b.onclick = () => { v.pause(); v.currentTime = T[r.fix.scene - 1]; cv.scrollIntoView({ block: "center", behavior: "smooth" }); }; c.append(b); } o.append(c);
  if (r.drill) { const d = el("div", "vc-good drill"); d.append(el("small", "", "바로 할 연습"), el("p", "", r.drill)); if (r.cue) d.append(el("p", "cue", `“${r.cue}”`)); o.append(d); }
  o.append(el("p", "muted", ({ high: "", mid: "일부가 가려져 확실하지 않은 부분이 있어요. ", low: "잘 안 보여서 자신이 없어요. 옆에서 온몸이 나오게 다시 찍어 봐요. " }[r.sure]) + "연습한 뒤 다시 찍어 오면 이 점이 나아졌는지 봐 줘요. 마지막 판단은 지도자가 해요."));
}
// ── 지난 피드백 ──
function save(x) { O.done("coach", ""); notes.push({ at: new Date().toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" }), who: O.who() || "", skill: cur().n, ...x }); keep(); history(); }
function history() { const H = mineNotes().slice(-5).reverse(), o = $("vcHist"); $("vcHistP").hidden = !H.length; o.replaceChildren(...H.map((x) => { const l = el("li"); l.append(el("em", "", x.at), el("span", "", x.fix ? `고칠 점: ${x.fix}` : x.good), el("small", "", x.by)); return l; })); }
// ── 지난번 영상과 나란히 ──
$("vcTwoPick").onclick = () => $("vcTwoIn").click(); $("vcTwoIn").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; if (url2) URL.revokeObjectURL(url2); url2 = URL.createObjectURL(f); w.src = url2; w.load(); $("vcTwo").hidden = false; };
w.addEventListener("loadedmetadata", () => { $("vcSeek2").max = w.duration || 0; w.currentTime = 0.01; }); $("vcSeek2").oninput = (e) => { w.pause(); w.currentTime = +e.target.value; }; w.addEventListener("timeupdate", () => ($("vcSeek2").value = w.currentTime));
let mark = null; $("vcBoth").onclick = () => { if (!v.paused || !w.paused) { stop(); if (mark) { v.currentTime = mark[0]; w.currentTime = mark[1]; } $("vcBoth").textContent = "▶ 두 영상 함께 재생"; return; } mark = [v.currentTime, w.currentTime]; v.play().catch(() => {}); w.play().catch(() => {}); $("vcBoth").textContent = "↺ 처음 맞춘 자리로"; cv.scrollIntoView({ block: "start", behavior: "smooth" }); };
