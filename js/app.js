// 화면 연결 · 연습 진행
import { CONFIG, VERSION } from "../config.js";
import { createPose, startCamera, stopCamera, runLoop } from "./pose.js";
import { BONES, LM, Smoother, pickMainPerson, body } from "./angles.js";
import * as Stance from "./moves/stance.js";
import * as Drop from "./moves/drop.js";
import * as Tackle from "./moves/tackle.js";
import * as Sprawl from "./moves/sprawl.js";
import { LOCK } from "./moves/tackle.js";
import * as Standup from "./moves/standup.js";
import { position, near, lean } from "./moves/util.js";
import { oneLine, Voice, Session } from "./feedback.js";
import { drawFixCard, drawPicture } from "./correct.js";
import { ClipBuffer, shots } from "./clip.js";
import { Solid, FEATS, series, compare, packRef, setReport, facing } from "./deep.js";
import { openTv, stopTv } from "./tv.js";
import { demo, wrestler, joints, poseAt, setDemoSpeed, wakeDemos } from "./figure.js";
import { Records, TYPES, NAMES, isSec, clsName, score, repText } from "./records.js";
import { drawBars, drawTrend } from "./charts.js";
import { buildReport, praises, asText } from "./report.js";
import * as Claude from "./claude.js";
import { VIDEOS, LINKS } from "./videos.js";
import { TECHS } from "./techs.js";
import { LEGENDS } from "./legends.js";
import { NEXT } from "./next.js";
import { stopMirror } from "./tools.js";
import * as Referee from "./referee.js";
import * as Club from "./club.js";
import * as Course from "./course.js";
import * as Coach from "./coach.js";
import * as Fit from "./fit.js";
import * as Match from "./match.js";

const $ = (id) => document.getElementById(id), all = (q, r = document) => [...r.querySelectorAll(q)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LEVEL_NAMES = { strict: "엄격하게", normal: "보통", lenient: "너그럽게" };
let FRAMED = false; try { FRAMED = window.top !== window.self; } catch { FRAMED = true; }
document.body.classList.toggle("framed", FRAMED); $("frameNote").hidden = !FRAMED;

const state = { type: "tackle", level: CONFIG.defaultLevel, teacher: false, facing: CONFIG.camera.defaultFacing, mirror: true, model: CONFIG.pose.model, landmarker: null, stopLoop: null, source: "camera", cls: "", no: 0, log: [], attempts: { ...Object.fromEntries(TYPES.map((t) => [t, CONFIG[t].target])) } };

// ── 기술별 판정 묶음 ──
const mk = (M, kind, J) => ({ judge: new J(CONFIG), checks: M.CHECKS, msgs: M.MSGS, corr: M.CORR, phases: M.PHASES, position: position(kind) });
const noReact = Sprawl.CHECKS.filter((c) => c.id !== "react");
const ACTS = { stance: mk(Stance, "stance", Stance.StanceJudge), step: mk(Stance, "stance", Stance.StanceJudge), drop: mk(Drop, "drop", Drop.DropJudge), tackle: mk(Tackle, "tackle", Tackle.TackleJudge), lockup: { judge: new Tackle.TackleJudge(CONFIG, "lockup"), checks: LOCK.CHECKS, msgs: LOCK.MSGS, corr: LOCK.CORR, phases: LOCK.PHASES, position: position("lockup") }, sprawl: { ...mk(Sprawl, "sprawl", Sprawl.SprawlJudge), checks: noReact }, react: mk(Sprawl, "sprawl", Sprawl.SprawlJudge), standup: mk(Standup, "standup", Standup.StandupJudge) };
const CHECK_NAMES = {}; for (const a of Object.values(ACTS)) for (const c of a.checks) CHECK_NAMES[c.id] = CHECK_NAMES[c.id] || c.name;
// ── 자유형 · 그레코로만형, 기술 이름과 점수 (점수: 세계레슬링연맹 규정 제38조) ──
const STYLES = { free: "자유형", greco: "그레코로만형" }, SKILLS = { free: ["stance", "step", "drop", "tackle", "sprawl", "react", "standup"], greco: ["stance", "step", "drop", "lockup", "standup"] };
const T24 = "넘겨서 뒤에서 제압하면 2점, 바로 등이 매트를 향하면 4점";
const PTS = {
  stance: [["기본자세", "0", "점수는 없지만 모든 득점의 시작"]], step: [["신호 스텝", "0", "움직이며 득점 기회를 만드는 연습"]],
  drop: [["레벨 낮추기", "0", "점수는 없지만 모든 태클과 던지기가 여기서 시작해요"]],
  tackle: [["정면태클", "2~4", T24], ["싱글레그 태클", "2~4", T24], ["인사이드태클", "2~4", T24], ["아웃사이드태클", "2~4", T24], ["로우싱글", "2", "넘겨서 뒤에서 제압하면 2점"]],
  lockup: [["허리 잡아 넘기기", "2~4", T24], ["안아넘기기", "2~4", T24], ["리프트 들어가기", "4~5", "크게 들어 던지는 기술. 여기서는 들어가는 동작까지만 연습해요"]],
  sprawl: [["스프롤", "0→2", "막기만 하면 0점, 뒤로 돌아 제압하면 2점"]], react: [["반응 스프롤", "0→2", "막기만 하면 0점, 뒤로 돌아 제압하면 2점"]],
  standup: [["파테르 일어나기", "0", "굴리기로 2점씩 잃는 것을 막아요"], ["역전", "1", "밑에서 빠져나와 위를 차지하면 1점"]],
};
let A = ACTS.tackle, judge = A.judge;
const info = (t = state.type) => CONFIG[t], rounds = () => (isSec(state.type) ? Math.ceil((state.need || state.attempts[state.type]) / CONFIG.stance.blockSeconds) : state.need || state.attempts[state.type]);
const smoother = new Smoother(CONFIG.pose.smoothFrames), clip = new ClipBuffer(), voice = new Voice(CONFIG.feedback.voiceDefault), records = new Records();
let session = new Session(CONFIG, 10), claudeCfg = Claude.load();
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const segWire = (id, fn) => $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; all("button", $(id)).forEach((x) => x.classList.toggle("on", x === b)); fn(b.dataset.v ?? b.dataset.t ?? b.dataset.level, b); });
const segSet = (id, v) => all("button", $(id)).forEach((x) => x.classList.toggle("on", (x.dataset.v ?? x.dataset.t ?? x.dataset.level) === v));

// ───────────────────── 화면 이동 ─────────────────────
const SCREENS = { landing: "landing", home: "home", practice: "practice", compare: "compareScr", learn: "learnScr", rules: "rulesScr", tv: "tvScr", tools: "toolsScr", records: "recordsScr", club: "clubScr", course: "courseScr", coach: "coachScr", fit: "fitScr" };
let current = "landing", navPop = false, navDepth = 0;
function show(name) {
  if (!navPop && name !== current) { try { history.pushState({ s: name }, ""); navDepth++; } catch {} }
  for (const [k, id] of Object.entries(SCREENS)) $(id).hidden = k !== name;
  if (current === "tools" && name !== "tools") stopMirror(); if (current === "compare" && name !== "compare") cmpStop(); if (current === "tv" && name !== "tv") stopTv();
  $("siteNav").hidden = name === "practice" || name === "compare"; $("backFab").hidden = name === "landing"; $("tabBar").hidden = name === "practice" || name === "compare"; { const on = { landing: "landing", course: "course", home: "course", fit: "course", coach: "coach", records: "records" }[name]; all("[data-nav]").forEach((b) => (b.closest("#tabBar, .nav-links") ? (b.dataset.nav === on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")) : 0)); }
  current = name; document.body.dataset.screen = document.documentElement.dataset.screen = name;
  if (name === "landing") renderSide(); if (name === "records") renderRecords(); if (name === "learn") renderLearn(); if (name === "tv") openTv(); if (name === "course") Course.render(); if (name === "fit") Fit.render(); Course.quiet(); if (name === "coach") { Coach.open(); vcMode("one"); } else { Coach.stop(); Match.stop(); } if (name !== "practice") window.scrollTo(0, 0);
}
const leavePractice = () => { if (current === "practice") goHome(); };
try { history.replaceState({ s: "landing" }, ""); } catch {}
window.addEventListener("popstate", (e) => { const to = (e.state && e.state.s) || "landing"; navDepth = Math.max(0, navDepth - 1); navPop = true; try { all("dialog[open]").forEach((d) => { d.onclose = null; d.close(); }); leavePractice(); if (to === "practice" || to === "compare") show("home"); else show(to); if (e.state && e.state.q) quickShow(); } finally { navPop = false; } });
document.addEventListener("click", (e) => {
  const n = e.target.closest("[data-nav]"); if (n) { $("quickDlg").close(); show(n.dataset.nav); return; }
  if (e.target.closest("[data-back]")) { $("fabBack").click(); return; }
  if (e.target.closest("[data-next]")) { show("learn"); $("nextP").scrollIntoView({ block: "start" }); return; }
  if (e.target.closest("[data-legends]")) { show("learn"); $("legendP").scrollIntoView({ block: "start" }); return; }
  const cb = e.target.closest("[data-club]"); if (cb) { show("club"); segSet("clTabs", cb.dataset.club); Club.open(); Club.tab(cb.dataset.club); return; }
  if (e.target.closest("[data-match]")) { show("coach"); vcMode("match"); return; }
  const co = e.target.closest("[data-coach]"); if (co) { show("coach"); Coach.pick(co.dataset.coach); return; }
  const t = e.target.closest("[data-tool]"); if (t) { show("tools"); pickTool(t.dataset.tool); return; }
  const c = e.target.closest(".pick-card[data-type], .qs-tile[data-type]"); if (c) { $("quickDlg").close(); state.course = false; openSetup(c.dataset.type); }
});
const pickTool = (t) => { segSet("toolTabs", t); $("toolMirror").hidden = t !== "mirror"; $("toolBoard").hidden = t !== "board"; $("toolRef").hidden = t !== "ref"; if (t !== "mirror") stopMirror(); if (t !== "ref") Referee.stopRef(); };
Referee.setConfig(() => claudeCfg); Club.init({ players: () => records.classes, history: (n) => records.of(n), names: NAMES, go: (t) => { setType(t); show("home"); } }); segWire("clTabs", (t) => Club.tab(t));
segWire("toolTabs", pickTool);
$("navHome").onclick = $("fabHome").onclick = () => show("landing"); $("fabBack").onclick = () => (navDepth > 0 ? history.back() : show("landing"));
Course.init({ who: () => state.cls, style: () => state.style, players: () => records.classes, setWho: (n) => { state.cls = n; remember(); renderClassSel(); }, addPlayer, history: (n) => records.of(n), go: (t, c) => { state.course = true; openSetup(t); state.need = c || 0; }, fit: (id) => { show("fit"); Fit.openKind(id); $("ft-" + id).scrollIntoView({ block: "center" }); }, fits: Fit.names, fitName: Fit.label, fitMin: Fit.minutes, fitNext: () => Fit.suggest().id, fromMatch: () => Match.todo(), review: (t, c) => { state.course = true; openSetup(t); setReview(true); state.need = c; }, coach: (n) => { show("coach"); Coach.pick(n); }, demo, names: NAMES, say: (x) => voice.say(x, true), beep: (f, d) => beep(f, d), awake: keepAwake });
Fit.init({ who: () => state.cls, players: () => records.classes, setWho: (n) => { state.cls = n; remember(); renderClassSel(); }, done: Course.tick1 }); Course.planUI();
Coach.init({ done: Course.tick1, who: () => state.cls, style: () => state.style, cfg: () => claudeCfg, judge: (t, f) => { setType(t); renderClassSel(); show("home"); startPractice("file", f); }, points: (t) => ACTS[t].checks.map((c) => ({ name: c.name, how: ACTS[t].corr[c.id].how, drill: ACTS[t].corr[c.id].drill })), view: (t) => [info(t).view, info(t).cameraDistance], skills: () => SKILLS[state.style], names: NAMES });
Match.init({ who: () => state.cls, style: () => state.style, names: NAMES, go: (k, v) => { if (k === "go") { state.course = true; openSetup(v); } else if (k === "fit") { show("fit"); Fit.openKind(v); } else { show("course"); Course.openStep(v); } } }); segWire("vcMode", (v) => vcMode(v)); function vcMode(v) { segSet("vcMode", v); $("vcWrap").hidden = v !== "one"; $("mtWrap").hidden = v !== "match"; Coach.stop(); if (v === "match") Match.open(); else Match.stop(); }
$("quickCourse").onclick = () => { $("quickDlg").close(); show("course"); };
const quickOff = () => { $("quickDlg").close(); try { if (history.state && history.state.q) history.replaceState({ s: "landing" }, ""); } catch {} };
function quickShow() { Course.quick(); $("quickDlg").showModal(); $("quickDlg").querySelector(".dlg").scrollTop = 0; }
const openQuick = () => { try { if (!(history.state && history.state.q)) { history.pushState({ s: "landing", q: 1 }, ""); navDepth++; } } catch {} quickShow(); }; $("quickDlg").addEventListener("cancel", quickOff); $("quickStart").onclick = openQuick; $("quickClose").onclick = quickOff; $("quickDlg").addEventListener("click", (e) => { if (e.target.id === "quickDlg") quickOff(); });
$("openCredits").onclick = () => $("creditsDlg").showModal();
$("catChips").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const s = b.dataset.sec; all("button", $("catChips")).forEach((x) => x.classList.toggle("on", x === b)); all("#landing .sec").forEach((d) => (d.hidden = s !== "all" && d.dataset.sec !== s)); all("#landing .why, #installBox").forEach((d) => (d.hidden = s !== "all")); });

// ───────────────────── 시범 그림 · 배우기 ─────────────────────
all("[data-demo]").forEach((b) => demo(b, b.dataset.demo, { dark: !!b.dataset.dark, ratio: 16 / 9, label: NAMES[b.dataset.demo] + " 시범 그림" }));
["figSpeed", "learnSpeed"].forEach((id) => segWire(id, (v) => { setDemoSpeed(+v); segSet("figSpeed", v); segSet("learnSpeed", v); }));
const points = (t) => ACTS[t].checks.map((c) => `<div><b>${esc(c.name)}</b><p>${esc(ACTS[t].corr[c.id].how)}</p></div>`).join("");
const vidHtml = (L, btn) => L.map(([id, a, by, p]) => { const inner = `<i>▶</i><span><b>${esc(a)}</b><small>${esc(by)} · 볼 점: ${esc(p)}</small></span>`; return btn ? `<button data-yt="${id}">${inner}</button>` : `<a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">${inner}</a>`; }).join("");
const linkHtml = () => LINKS.map(([u, a, d]) => `<a href="${u}" target="_blank" rel="noopener"><i>↗</i><span><b>${esc(a)}</b><small>${esc(d)}</small></span></a>`).join("");
let learnT = "tackle";
function renderLearn() { segSet("learnTabs", learnT); demo($("learnFig"), learnT, { label: NAMES[learnT] + " 시범 그림" }); $("learnPoints").innerHTML = points(learnT); $("learnVidP").hidden = !VIDEOS[learnT].length; $("learnVids").innerHTML = vidHtml(VIDEOS[learnT]); }
segWire("learnTabs", (t) => { learnT = t; renderLearn(); }); $("learnGo").onclick = () => openSetup(learnT);
$("kwfLinks").innerHTML = linkHtml();
const SCORE = (p) => `<span class="pt">${p}</span>`;
function renderTech(k) {
  $("techs").innerHTML = TECHS.filter((t) => (k === "all" || t.k === k) && (state.style !== "greco" || t.s !== "자유형")).map((t) => `<details class="tech"><summary><b>${esc(t.n)}</b><span>${SCORE(t.p)}<small>${t.s}</small></span></summary><p>${esc(t.w)}</p><ol>${t.h.map((x) => `<li>${esc(x)}</li>`).join("")}</ol><p class="muted"><b>점수:</b> ${esc(t.pw)}</p><p class="muted"><b>막는 법:</b> ${esc(t.d)}</p></details>`).join("");
}
const legHtml = (l) => `<details class="leg"><summary><span><small>${esc(l.c)} · ${l.s === "greco" ? "그레코로만형" : "자유형"}</small><b>${esc(l.n)}</b><em>${esc(l.m)}</em></span></summary><p class="leg-r">${esc(l.r)}</p><p>${esc(l.w)}</p><h4>배울 점</h4><ol>${l.k.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>${l.safe ? `<p class="safe-note">⚠️ 들거나 던지거나 목을 감는 동작은 보기만 해요. 지도자가 직접 가르칠 때만 해요.</p>` : ""}<p class="leg-t"><small>오늘 하나만 따라 하기</small>${esc(l.t)}</p><div class="row">${l.fit ? `<button class="btn primary" data-legfit="${l.fit}">체력 훈련 하러 가기 →</button>` : l.go && SKILLS[l.s].includes(l.go) ? `<button class="btn primary" data-leg="${l.go}" data-ls="${l.s}">${esc(l.gw || NAMES[l.go])} 연습하기 →</button>` : ""}<a class="btn small" href="${l.u}" target="_blank" rel="noopener">자료: ${esc(l.ul)} ↗</a></div></details>`;
let nxG = "atk"; function renderNext() { $("nxList").innerHTML = NEXT.filter((x) => x.g === nxG && (!x.s || x.s === state.style)).map((x) => `<details class="tech"><summary><b>${esc(x.q)}</b></summary><p class="nx-a">${esc(x.a)}</p><ol>${x.h.map((y) => `<li>${esc(y)}</li>`).join("")}</ol><button class="btn small primary" data-nx="${x.k}:${x.v}">이 연습 하러 가기 →</button></details>`).join(""); }
segWire("nxTabs", (g) => { nxG = g; renderNext(); });
$("nxList").onclick = (e) => { const b = e.target.closest("[data-nx]"); if (!b) return; const [k, v] = b.dataset.nx.split(":"); if (k === "go") { state.course = false; openSetup(v); } else { show("course"); Course.openStep(v); } };
$("legends").innerHTML = LEGENDS.map(legHtml).join("");
$("legends").onclick = (e) => { const b = e.target.closest("[data-leg]"), f = e.target.closest("[data-legfit]"); if (b) { if (state.style !== b.dataset.ls) setStyle(b.dataset.ls); state.course = false; openSetup(b.dataset.leg); } else if (f) { show("fit"); Fit.openKind(f.dataset.legfit); } };
let techK = "all"; segWire("techTabs", (k) => renderTech((techK = k)));

// ───────────────────── 준비 화면 ─────────────────────
function setStyle(s) {
  state.style = s === "greco" ? "greco" : "free"; try { localStorage.setItem("wrcoach.style", state.style); } catch {} document.body.dataset.style = state.style; all("[data-style-pick]").forEach((b) => { const on = b.dataset.stylePick === state.style; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  ACTS.stance.judge.greco = ACTS.step.judge.greco = state.style === "greco"; const L = SKILLS[state.style]; all("[data-type]").forEach((b) => b !== document.body && (b.hidden = !L.includes(b.dataset.type))); all("#learnTabs button").forEach((b) => (b.hidden = !L.includes(b.dataset.t))); if (!L.includes(learnT)) learnT = "stance"; if (!L.includes(state.type)) setType("stance"); if (A) renderSkillBar(); all(".st-name").forEach((e) => (e.textContent = STYLES[state.style])); renderTech(techK); renderNext();
}
all("[data-style-pick]").forEach((b) => (b.onclick = () => { setStyle(b.dataset.stylePick); if (current === "learn") renderLearn(); }));
function pickTech(i) { state.tech = PTS[state.type][i]; const T = state.tech; $("techPick").innerHTML = PTS[state.type].map((x, k) => `<button data-i="${k}" class="${k === i ? "on" : ""}">${esc(x[0])} <span class="pt">${x[1]}점</span></button>`).join(""); $("techNote").innerHTML = `<b>${STYLES[state.style]} · ${esc(T[0])}</b> — ${esc(T[2])}`; }
$("techPick").onclick = (e) => { const b = e.target.closest("button"); if (b) pickTech(+b.dataset.i); };
function openSetup(t) { setType(t); renderClassSel(); if (current === "home") window.scrollTo({ top: 0, behavior: "smooth" }); show("home"); }
// 기술에서 기술로: 홈에 가지 않고 다음 기술로 이어 감
const nextType = () => { const L = SKILLS[state.style], i = L.indexOf(state.type); return L[(i + 1) % L.length]; };
function renderSkillBar() {
  const L = SKILLS[state.style], n = nextType(), first = n === L[0], word = first ? `처음부터: ${NAMES[n]}` : `다음 기술: ${NAMES[n]}`;
  $("skillBar").innerHTML = L.map((t, i) => `<button data-t="${t}" class="${t === state.type ? "on" : ""}"${t === state.type ? ' aria-current="true"' : ""}><i>${i + 1}</i>${NAMES[t]}</button>`).join("");
  $("nextSkill").textContent = $("resultNext").textContent = $("setupNext").textContent = word + " →"; const on = $("skillBar").querySelector(".on"); if (on) requestAnimationFrame(() => { $("skillBar").scrollLeft = on.offsetLeft - $("skillBar").clientWidth / 2 + on.clientWidth / 2; });
}
$("skillBar").onclick = (e) => { const b = e.target.closest("button"); if (b) openSetup(b.dataset.t); };
$("setupNext").onclick = () => openSetup(nextType());
const FRONT = ["stance", "step"];
function goNext() { // 카메라로 하던 중이면 카메라를 켠 채 바로 다음 기술, 영상 분석이었으면 준비 화면으로
  const was = state.type, n = nextType(), cam = state.source === "camera" && !!state.stopLoop; if (!cam) { if (current === "practice") goHome(); openSetup(n); return; }
  introStop(); saveRecord(); cueStop(); sigReset(); hideFix(); setType(n); newRound(); intro();
  if (FRONT.includes(was) !== FRONT.includes(n)) showAdvice(FRONT.includes(n) ? "이번에는 카메라를 정면으로 봐 주세요" : "이번에는 옆모습이 보이게 서 주세요", "neutral");
}
$("nextSkill").onclick = goNext;
// 다시 해 보기 시험: 시범과 조언을 감춤
function setReview(v) { state.review = v; document.body.classList.toggle("rv", v); if (v) $("rvNote").textContent = `시범 없이 ${isSec(state.type) ? "15초" : Course.RV + "번"}만 해 봐요. 끝나면 지난번과 견줘 줘요.`; }
const SIDED = ["tackle", "lockup"]; state.side = 0; try { state.side = +localStorage.getItem("wrcoach.side") || 0; } catch {}
function sideUI() { $("sideRow").hidden = !SIDED.includes(state.type); segSet("sideSeg", String(state.side)); const g = state.cls ? sides(records.history(state.cls, 1), state.type) : null; $("sideNote").textContent = g && g[1].n && g[2].n ? `오른발 ${g[1].p}% (${g[1].n}번) · 왼발 ${g[2].p}% (${g[2].n}번)` : "고르면 방향마다 따로 기록해요. 양쪽이 똑같을 필요는 없어요."; }
const sides = (h, t) => Object.fromEntries([1, 2].map((k) => { const x = h.filter((r) => r.type === t && r.stats.side === k), n = x.reduce((a, r) => a + r.n, 0); return [k, { n, p: n ? Math.round((x.reduce((a, r) => a + r.pass, 0) / n) * 100) : 0 }]; }));
segWire("sideSeg", (v) => { state.side = +v; try { localStorage.setItem("wrcoach.side", v); } catch {} });
function setType(t) {
  setReview(false); state.need = 0; state.type = t; A = ACTS[t]; judge = A.judge; document.body.dataset.type = t; if (t === "react" || t === "sprawl") judge.reactMode = t === "react";
  all(".typeName").forEach((e) => (e.textContent = NAMES[t])); demo($("setupFig"), t, { label: NAMES[t] + " 시범 그림" }); $("setupPoints").innerHTML = points(t); $("setupTop").innerHTML = ACTS[t].checks.slice(0, 3).map((c) => `<li>${esc(ACTS[t].msgs[c.id].fix.replace("더 굽혀", "굽혀"))}</li>`).join(""); $("setupPlace").innerHTML = `기기를 <b>${info(t).view === "정면" ? "정면" : "옆"} ${esc(info(t).cameraDistance || "3~4m")}</b> 떨어진 곳에 세우고, 머리부터 발끝까지 나오게 서요. ${info(t).view === "정면" ? "발 너비와 팔꿈치는 앞에서 봐야 보여요." : "엉덩이 높이와 등은 옆에서 봐야 보여요."}`;
  state.tech = null; pickTech(0); $("setupVidH").hidden = !VIDEOS[t].length; $("setupVids").innerHTML = vidHtml(VIDEOS[t].slice(0, 3)); renderSkillBar(); sideUI();
}
function renderClassSel() {
  const s = $("clsSel"); s.textContent = ""; for (const c of ["", ...records.classes]) s.add(new Option(c || "연습만 (기록 안 함)", c)); if (!records.classes.includes(state.cls)) state.cls = ""; s.value = state.cls; state.no = 1;
  $("whoNote").textContent = records.persistent ? "선수를 고르면 그 선수의 기록으로 이 기기에만 저장돼요. 이름 대신 별명을 써도 돼요." : "이 브라우저는 저장이 막혀 있어 화면을 닫으면 기록이 사라져요.";
}
const remember = () => { try { localStorage.setItem("wrcoach.last", state.cls); } catch {} }; try { state.cls = localStorage.getItem("wrcoach.last") || ""; } catch {}
$("clsSel").addEventListener("change", () => setTimeout(sideUI)); $("clsSel").onchange = (e) => { state.cls = e.target.value; remember(); renderClassSel(); };
function addPlayer(done) { const d = $("addClassDlg"); $("clsNameIn").value = ""; d.returnValue = ""; d.onclose = () => { if (d.returnValue !== "ok") return; const n = $("clsNameIn").value.trim(); if (n) { records.addClass(n); state.cls = n.slice(0, 20); remember(); renderClassSel(); done && done(); } }; d.showModal(); $("clsNameIn").focus(); }
$("addClassBtn").onclick = () => addPlayer();
// ───────────────────── 선생님 설정 ─────────────────────
const applyTeacher = () => { document.body.classList.toggle("teacher", state.teacher); $("teacherLog").hidden = !state.teacher; };
function setLevel(l) { state.level = l; Object.values(ACTS).forEach((a) => a.judge.setLevel(l)); segSet("levelSeg", l); $("levelChip").textContent = LEVEL_NAMES[l]; $("levelBtnText").textContent = `민감도 ${LEVEL_NAMES[l]}`; }
segWire("levelSeg", setLevel);
function openSettings() { $("teacherMode").checked = state.teacher; $("voiceOn").checked = voice.on; $("mirrorOn").checked = state.mirror; $("modelSel").value = state.model; $("facingSel").value = state.facing; $("attemptsIn").value = state.attempts.tackle; $("secsIn").value = state.attempts.stance; $("passStarsIn").value = CONFIG.session.passStars; $("verText").textContent = VERSION; $("settings").showModal(); }
$("openSettings1").onclick = $("openSettings2").onclick = openSettings;
$("teacherMode").onchange = (e) => { state.teacher = e.target.checked; applyTeacher(); }; $("mirrorOn").onchange = (e) => (state.mirror = e.target.checked);
const updateVoiceBtn = () => { $("soundBtnText").textContent = voice.on ? "소리 켬" : "소리 끔"; $("soundBtn").firstChild.textContent = voice.on ? "🔊" : "🔇"; };
$("voiceOn").onchange = (e) => { voice.on = e.target.checked; updateVoiceBtn(); }; $("soundBtn").onclick = () => { voice.on = !voice.on; updateVoiceBtn(); };
$("modelSel").onchange = (e) => { state.model = e.target.value; if (state.landmarker && current !== "practice") { try { state.landmarker.close(); } catch {} } state.landmarker = null; if (current === "practice") showAdvice("다음에 시작할 때부터 바뀌어요", "neutral"); };
$("facingSel").onchange = async (e) => { state.facing = e.target.value; if (current === "practice" && state.source === "camera") try { await startCamera($("cam"), state.facing, CONFIG); } catch (x) { showCamError(x); } };
const num = (id, f) => ($(id).onchange = (e) => { const v = parseInt(e.target.value, 10); if (v > 0) { f(v); session.attempts = rounds(); updateCounter(); } });
num("attemptsIn", (v) => ["drop", "tackle", "sprawl", "react", "standup"].forEach((t) => (state.attempts[t] = v))); num("secsIn", (v) => (state.attempts.stance = state.attempts.step = v)); num("passStarsIn", (v) => (CONFIG.session.passStars = Math.min(3, v)));

// ───────────────────── 연습 시작 · 끝 ─────────────────────
$("startBtn").onclick = () => startPractice("camera"); $("recordBtn").onclick = () => $("recordIn").click(); $("pickBtn").onclick = () => $("pickIn").click();
$("recordIn").onchange = $("pickIn").onchange = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) startPractice("file", f); };
$("backBtn").onclick = goHome;
const isMirror = () => state.source === "camera" && state.mirror && state.facing === "user";
let fileUrl = null, runNo = 0;
function newRound() {
  state.sessionId = newId(); state.fb = null; session = new Session(CONFIG, rounds()); session.rv = !!state.review; session.miss = 0; judge.reset(); if (state.type === "react") judge.reactMode = state.source !== "file"; smoother.reset(); clip.reset();
  state.focus = null; $("focusBanner").hidden = true; state.lastCount = 0; state.last = null; state.ready = false; $("cmpBtn").disabled = true; $("lastStars").textContent = ""; hideFix(); sigReset(); cueStop(); setPhase("idle"); updateCounter(); updateWhoChip();
}
// 시작 전에 형 · 기술 이름 · 점수를 크게 보여 주고 3·2·1
let introT = [];
function introStop() { introT.forEach(clearTimeout); introT = []; $("intro").hidden = true; state.wait = false; }
function intro() {
  introStop(); const T = state.tech, sec = CONFIG.introSeconds; state.wait = true; $("inStyle").textContent = STYLES[state.style]; $("inName").textContent = T[0]; $("inPt").textContent = T[1] + "점"; $("inPt").hidden = T[1] === "0"; $("inNote").textContent = T[2]; $("intro").hidden = false; $("inCount").textContent = "";
  voice.say(`${STYLES[state.style]}, ${T[0]}. ${T[1] === "0" ? "" : T[1].replace("~", "점에서 ").replace("0→", "막고 돌면 ") + "점"}`); const at = (s, f) => introT.push(setTimeout(f, s * 1000)); [3, 2, 1].forEach((n, i) => at(sec - 2.1 + i * 0.7, () => { $("inCount").textContent = n; beep(660, 0.08); })); at(sec, () => { introStop(); beep(1100, 0.2); judge.reset(); });
}
$("intro").onclick = () => { if (state.wait) { introStop(); judge.reset(); } };
$("resetSession").onclick = () => { saveRecord(); newRound(); };
async function startPractice(source, file) {
  const me = ++runNo; unlockAudio(); keepAwake(true); state.source = source; if (file) state.lastFile = file; document.body.classList.toggle("file", source === "file"); show("practice"); newRound(); state.fps = 0; state.lastVt = null; state.lastWall = 0; state.slowSince = 0;
  const say = (m, stop) => { $("loading").hidden = false; $("loading").classList.toggle("stopped", !!stop); $("loadingMsg").textContent = m; };
  say("관절 인식을 준비하고 있어요… (처음 한 번은 조금 걸려요)");
  try { if (!state.landmarker) state.landmarker = await createPose(CONFIG, state.model); } catch (e) { console.error(e); say("관절 인식 프로그램을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.", true); return; }
  if (me !== runNo || current !== "practice") return;
  const v = $("cam"); if (state.stopLoop) state.stopLoop();
  if (source === "camera") {
    say("카메라를 켜고 있어요…"); try { await startCamera(v, state.facing, CONFIG); } catch (e) { showCamError(e); return; } if (me !== runNo || current !== "practice") { stopCamera(v); return; }
    $("loading").hidden = true; state.stopLoop = runLoop(v, state.landmarker, onFrame); orientationTip(); intro(); return;
  }
  say("영상을 열고 있어요…"); stopCamera(v); if (fileUrl) URL.revokeObjectURL(fileUrl); fileUrl = URL.createObjectURL(file); v.muted = v.playsInline = true; v.loop = false; v.src = fileUrl;
  try { await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; }); } catch { say("이 영상을 열지 못했어요. 휴대폰 기본 카메라로 찍은 mp4 영상을 골라 주세요.", true); return; }
  if (me !== runNo) return; say("영상을 살펴보고 있어요…"); await new Promise((o) => setTimeout(o, 30));
  let ms = 0; try { for (let i = 0; i < 4; i++) { const a = performance.now(); state.landmarker.detectForVideo(v, a); ms = performance.now() - a; } } catch {} // 첫 장면은 느려서 미리 한 번 돌려 봄
  $("loading").hidden = true; v.playbackRate = Math.max(0.13, Math.min(+(all("#vidSpeed .on")[0]?.dataset.v || 1), 70 / (ms + 12))); state.stopLoop = runLoop(v, state.landmarker, onFrame, () => v.currentTime); v.onended = finishFile; playFile();
}
const playFile = () => { $("cam").play().catch(() => ($("vidPlay").textContent = "▶ 계속")); $("vidPlay").textContent = "⏸ 멈춤"; };
$("vidPlay").onclick = () => { const v = $("cam"); if (v.ended) return; if (v.paused) playFile(); else { v.pause(); $("vidPlay").textContent = "▶ 계속"; } };
segWire("vidSpeed", (v) => ($("cam").playbackRate = +v)); $("vidSpeed").querySelector("button").classList.add("on");
function finishFile() {
  const T = $("cam").duration, r = judge.flush ? judge.flush() : judge.phase === "down" ? judge._finish(T, null) : judge.phase === "shoot" ? judge._finish(T) : null; if (r) handleResult(r, T);
  setTimeout(() => { if (current !== "practice") return; if (!session.count) showAdvice(`영상에서 ${NAMES[state.type]} 동작을 찾지 못했어요. ${info().view === "정면" ? "정면" : "옆"}에서 온몸이 나오게, 시작 전에 잠깐 멈춘 영상인지 확인해 주세요`, "neutral"); else showResult(); }, 1800);
}
function goHome() { runNo++; introStop(); saveRecord(); keepAwake(false); cueStop(); sigReset(); hideFix(); if (state.stopLoop) state.stopLoop(); state.stopLoop = null; const v = $("cam"); v.onended = v.onerror = null; stopCamera(v); v.pause(); v.removeAttribute("src"); v.load(); if (fileUrl) { URL.revokeObjectURL(fileUrl); fileUrl = null; } show("home"); }
function showCamError(e) { console.error(e); $("loading").hidden = true; const h = camHelpHtml(e), d = $("camHelp"); $("camHelpTitle").textContent = h.t; $("camHelpBody").innerHTML = h.b; d.onclose = () => (d.returnValue === "retry" ? startPractice("camera") : goHome()); d.showModal(); }

// ───────────────────── 매 장면 처리 ─────────────────────
const canvas = $("view"), ctx = canvas.getContext("2d"); let lost = null;
function onFrame(people, t) {
  const v = $("cam"), W = v.videoWidth, H = v.videoHeight; if (!W) return; if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const asp = W / H, raw = pickMainPerson(people); let l = null, m = null;
  if (raw) { l = smoother.push(raw); m = body(l, asp, CONFIG.pose.minVisibility, raw.world || null); m.t = t; lost = null; } else { lost = lost ?? t; if (t - lost > 0.5) smoother.reset(); }
  // 느린 기기에서 영상을 분석할 때: 장면을 놓치지 않게 재생 속도를 스스로 늦춤
  if (state.source === "file" && !v.paused) { const d = t - (state.lastVt ?? t); state.lastVt = t; if (d > 0.09 && d < 1 && v.playbackRate > 0.13) { v.playbackRate = Math.max(0.13, v.playbackRate * 0.7); state.slowed = true; $("phaseChip").title = "기기 속도에 맞춰 천천히 분석해요"; } }

  clip.push(v, l, t, raw && raw.world);
  const now = performance.now(); if (state.lastWall) { const f = 1000 / Math.max(1, now - state.lastWall); state.fps = state.fps ? state.fps * 0.9 + f * 0.1 : f; } state.lastWall = now; state.slowSince = state.fps && state.fps < CONFIG.camera.slowFps ? state.slowSince || now : 0;
  const g = $("guide"), idle = judge.phase === "idle";
  if (idle) { const p = A.position(l, asp); let msg = p.msg, ok = p.ok; if (state.type === "standup" && raw) { ok = true; msg = "손과 무릎을 매트에 대고 잠깐 멈춰요"; } if (state.source === "camera" && state.slowSince && now - state.slowSince > 3000) { msg = state.model === "lite" ? "기기가 느려요 — 다른 앱을 닫고 다시 해 보세요" : "기기가 느려요 — 설정에서 관절 인식을 '빠르게'로 해 보세요"; ok = false; } g.textContent = msg; g.classList.toggle("ok", ok); g.hidden = !!(state.big && ok); } else g.hidden = true;
  const prev = judge.phase, live = !state.wait && !document.querySelector("dialog[open]") && (state.source === "file" || !session.done), r = live ? judge.update(t, m) : null;
  if (judge.phase !== prev) { setPhase(judge.phase); if (judge.phase === "ready") { beep(988, 0.08); hideFix(); } }
  if (state.source === "camera" && live) { if (state.type === "react") sigTick(t); if (state.type === "step") cueTick(t); }
  if (isSec(state.type) && judge.count !== state.lastCount) { state.lastCount = judge.count; updateCounter(); }
  if (judge.hitNow) { judge.hitNow = false; beep(1175, 0.08); updateCounter(); }
  if (r) handleResult(r, t); draw(l, m, t);
}
function setPhase(p) { const c = $("phaseChip"); c.textContent = A.phases[p] || p; c.className = "chip phase-" + p; }

// 반응 스프롤 신호: 기본자세로 멈추면 아무 때나 한 번
const sig = { at: null }; const box = $("cueBox"), cueShow = (t, bg, go) => { box.textContent = t; box.style.background = bg; box.classList.toggle("go", !!go); box.hidden = false; };
function sigReset() { sig.at = null; box.hidden = true; if (judge.sig !== undefined) judge.sig = null; }
function sigTick(t) {
  const R = CONFIG.react; if (judge.phase !== "ready") { if (judge.phase !== "down") { sig.at = null; } if (judge.phase !== "down") box.hidden = true; return; }
  if (sig.at == null) { sig.at = t + R.waitMin + Math.random() * (R.waitMax - R.waitMin); return; }
  if (judge.sig == null && t >= sig.at) { judge.signal(t); cueShow("스프롤!", "#facc15", true); beep(1320, 0.25); } else if (judge.sig != null && t - judge.sig > R.missSeconds) { judge.sig = null; sig.at = null; box.hidden = true; showAdvice("놓쳤어요! 신호가 나오면 바로 움직여요", "neutral"); }
}
// 신호 스텝
const CUES = [["left", "⬅ 왼쪽", "#1f5fbf"], ["right", "오른쪽 ➡", "#c62840"], ["low", "⬇ 낮춰!", "#7c3aed"], ["stop", "✋ 멈춰", "#15803d"]]; let cueAt = 0, cueLast = -1;
function cueStop() { cueAt = 0; box.hidden = true; }
function cueTick(t) {
  if (judge.phase !== "active") { cueStop(); return; } if (t < cueAt) return; if (!cueAt) { cueAt = t + 1.2; return; }
  let i; do i = Math.floor(Math.random() * 4); while (i === cueLast || (cueLast === -1 && i === 3)); cueLast = i; judge.setCue(CUES[i][0], t); cueShow(CUES[i][1], CUES[i][2]); beep(700, 0.06); cueAt = t + CONFIG.step.cueSeconds; updateCounter();
}

// ───────────────────── 결과 처리 ─────────────────────
// 카메라가 몸(어깨·엉덩이·무릎·발목)을 얼마나 또렷이 봤는지 0~1. 옆모습은 잘 보이는 쪽으로
const seen = (F) => F.reduce((a, f) => a + (f.lms ? Math.max(...[[11, 23, 25, 27], [12, 24, 26, 28]].map((I) => I.reduce((s, i) => s + (f.lms[i].visibility ?? 1), 0) / 4)) : 0), 0) / F.length;
function handleResult(r, t) {
  const F = clip.take(r.moments ? r.moments[0] - 0.7 : t - CONFIG.stance.blockSeconds, t + 0.05), blind = !r.unclear && F.length > 2 && seen(F) < CONFIG.pose.minVisibility;
  if (r.unclear || blind) { if (!r.early) session.miss++; if (blind) { showAdvice("몸이 가려져서 이번 것은 빼고 셀게요", "neutral"); voice.say("잘 안 보였어요. 이번 것은 뺄게요"); sigReset(); updateCounter(); return; } const l = oneLine(r, A.msgs); showAdvice(l.text, "neutral"); voice.say(l.text); sigReset(); return; }
  r.frames = F; r.at = t; r.aspect = canvas.width / canvas.height; r.mirror = isMirror(); state.last = r; $("cmpBtn").disabled = false;
  if (state.focus) { handleFocus(r, t); return; }
  if (session.rv) { session.add(r); showAdvice(`${session.count}번째`, "neutral"); voice.say(String(session.count)); updateCounter(); pushLog(r); if (state.source !== "file" && session.done) { cueStop(); setTimeout(() => current === "practice" && showResult(), 1500); } return; }
  const line = oneLine(r, A.msgs), { streakMsg, focusId } = session.add(r); let text = (streakMsg ? streakMsg + " " : "") + (r.reaction != null ? `반응 ${r.reaction.toFixed(2)}초! ` : "") + line.text;
  $("lastStars").textContent = "★".repeat(r.stars) + "☆".repeat(3 - r.stars); showAdvice(text, line.tone); voice.say(text); if (r.fix) { highlightCheck(r.fix.id, t); showFix(r, r.fix.id); } else hideFix(); updateCounter(); pushLog(r);
  if (state.source === "file") return; if (session.done) { cueStop(); setTimeout(() => current === "practice" && showResult(), 1900); } else if (focusId && !isSec(state.type)) setTimeout(() => current === "practice" && offerFocus(focusId), 1900);
}
function showAdvice(text, tone) { const a = $("advice"); a.textContent = text; a.className = "advice show " + (tone || ""); clearTimeout(state.adviceTimer); state.adviceTimer = setTimeout(() => (a.className = "advice"), CONFIG.feedback.showSeconds * 1000 + text.length * 25); }
function highlightCheck(id, t) { const c = A.checks.find((x) => x.id === id); state.hl = { j: c.joints.flatMap((j) => (j === "nose" ? [0] : [LM.left[j], LM.right[j]])), until: t + 2 }; }
function updateCounter() {
  const s = session, L = $("bigScoreLabel"), N = $("bigScoreNum");
  if (isSec(state.type)) { L.textContent = "버틴 시간"; N.textContent = `${judge.count}초`; $("counter").textContent = `좋은 묶음 ${s.passes}/${s.count}` + (state.source === "file" ? "" : ` · ${rounds()}묶음 한 판`) + (state.type === "step" ? ` · 신호 ${judge.cues.hit}/${judge.cues.n}` : ""); return; }
  if (session.rv) { L.textContent = "다시 해 보기"; N.textContent = `${s.count} / ${rounds()}`; $("counter").textContent = "끝나면 결과를 알려 줘요"; return; } L.textContent = "자세 통과"; N.textContent = `${s.passes} / ${s.count}`; const st = judge.stats && judge.stats(); $("counter").textContent = `${s.count}${state.source === "file" ? "번" : " / " + rounds() + "번"}` + (st ? ` · 평균 ${st.reactAvg}초` : "");
}
function updateWhoChip() { $("whoChip").textContent = (state.cls || "연습") + " · " + STYLES[state.style] + " " + (state.tech ? `${state.tech[0]}${state.tech[1] === "0" ? "" : ` (${state.tech[1]}점)`}` : NAMES[state.type]); }
// 집중 과제
function offerFocus(id) {
  const name = A.checks.find((c) => c.id === id).name;
  $("focusDrill").textContent = "연습 방법: " + A.corr[id].drill;
  $("focusText").textContent = `'${name}'에서 같은 조언이 ${CONFIG.feedback.repeatForFocus}번 나왔어요. 이것만 ${CONFIG.feedback.focusReps}번 연습해 볼까요?`;
  const dlg = $("focusDlg");
  dlg.onclose = () => {
    if (dlg.returnValue === "go") {
      state.focus = { id, done: 0, passed: 0 };
      updateFocusBanner();
    }
  };
  dlg.showModal();
}
function updateFocusBanner() {
  const f = state.focus, b = $("focusBanner");
  if (!f) { b.hidden = true; return; }
  const name = A.checks.find((c) => c.id === f.id).name;
  b.hidden = false;
  b.textContent = `집중 과제: ${name}만 · ${f.done} / ${CONFIG.feedback.focusReps}`;
}
function handleFocus(r, t) {
  const f = state.focus;
  const c = r.checks.find((x) => x.id === f.id);
  f.done++;
  let text;
  if (c.pass) { f.passed++; text = `${A.msgs[f.id].good}!`; }
  else { text = A.msgs[f.id].fix; highlightCheck(f.id, t); showFix(r, f.id); }
  if (f.done >= CONFIG.feedback.focusReps) {
    text += ` ${f.done}번 중 ${f.passed}번 됐어요.${f.before != null ? ` 고치기 전 ${f.before}%, 지금 ${Math.round((f.passed / f.done) * 100)}%.` : ""} 이제 한 판을 이어서 해요`;
    state.focus = null;
  }
  showAdvice(text, c.pass ? "good" : "fix");
  voice.say(text);
  updateFocusBanner();
}

// 동작 수정 카드: 잘못된 순간 내 뼈대 + 바른 위치 + 화살표 + 고치는 방법
let fixTimer = null;
function showFix(r, id) {
  if (!r.correct) return;
  const C = A.corr[id];
  if (!C) return;
  $("fixTitle").textContent = "고쳐 봐요: " + C.title;
  $("fixHow").textContent = C.how;
  drawFixCard($("fixCanvas"), r.correct(id), isMirror(), C.arrow);
  $("fixCard").hidden = false;
  $("stage").classList.add("has-fix");
  clearTimeout(fixTimer);
  fixTimer = setTimeout(hideFix, 10000);
}
function hideFix() { clearTimeout(fixTimer); $("fixCard").hidden = true; $("stage").classList.remove("has-fix"); }
$("fixClose").onclick = hideFix;

$("fixCmp").onclick = $("cmpBtn").onclick = () => state.last && openCompare(state.last, true);

function draw(l, m, t) {
  const W = canvas.width, H = canvas.height, mir = isMirror(); ctx.save(); if (mir) { ctx.translate(W, 0); ctx.scale(-1, 1); } ctx.drawImage($("cam"), 0, 0, W, H); ctx.restore(); if (!l) return;
  const mk = session.rv ? {} : judge.liveMarks(m); if (state.hl && t < state.hl.until) state.hl.j.forEach((i) => (mk[i] = "fix")); bones(ctx, l, W, H, mir, mk);
  if (state.teacher && m) { ctx.font = `bold ${Math.round(W / 42)}px sans-serif`; ctx.lineWidth = 4; for (const [i, a] of [[25, m.L.knee], [26, m.R.knee]]) { const x = (mir ? 1 - l[i].x : l[i].x) * W + 12, y = l[i].y * H; ctx.strokeStyle = "#000"; ctx.fillStyle = "#fff"; ctx.strokeText(Math.round(a) + "°", x, y); ctx.fillText(Math.round(a) + "°", x, y); } }
}
function bones(c, l, W, H, mir, mk = {}) {
  const X = (p) => (mir ? 1 - p.x : p.x) * W, Y = (p) => p.y * H, lw = Math.max(3, W / 240), col = (i) => (mk[i] ? CONFIG.colors[mk[i]] : CONFIG.colors.base), ok = (i) => (l[i].visibility ?? 1) >= 0.3; c.lineCap = "round"; c.lineWidth = lw;
  for (const [a, b] of BONES) if (ok(a) && ok(b)) { c.strokeStyle = mk[a] && mk[a] === mk[b] ? col(a) : CONFIG.colors.base; c.beginPath(); c.moveTo(X(l[a]), Y(l[a])); c.lineTo(X(l[b]), Y(l[b])); c.stroke(); }
  for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) if (ok(i)) { c.fillStyle = col(i); c.beginPath(); c.arc(X(l[i]), Y(l[i]), lw * 1.4, 0, 7); c.fill(); }
}

// ───────────────────── 결과 카드 ─────────────────────
let R = null;
function showResult() {
  const s = session.summary(A.msgs), T = info(), st = judge.stats ? judge.stats() : null, d = $("resultCard"), sec = isSec(state.type);
  $("resultTech").textContent = `${STYLES[state.style]} · ${state.tech[0]}${state.tech[1] === "0" ? "" : ` · ${state.tech[1]}점 기술`}`; $("resultTitle").textContent = state.source === "file" ? `${T.name} 영상 분석 결과` : s.cleared ? `${T.badge}! 🎉` : `${T.name} 한 판 끝!`; $("badgeName").textContent = T.badge; $("badge").hidden = !s.cleared || state.source === "file";
  $("resultBig").innerHTML = (sec ? `바른 자세 <b>${judge.count}</b>초 · ` : "") + `${sec ? "좋은 묶음" : "자세"} <span>${s.passes}</span> / ${s.attempts}${sec ? "" : " 통과"}`;
  const act = state.type === "react" && st ? ["반응 시간", `평균 ${st.reactAvg}초 · 최고 ${st.reactBest}초`, "카메라가 늦게 잡는 만큼 실제보다 조금 길 수 있어요. 내 기록끼리 비교해요"] : state.type === "step" && st.cueN ? ["신호 성공", `${st.cueHit} / ${st.cueN}`, "신호가 나온 뒤 제대로 움직인 횟수"] : null; $("resultActCard").hidden = !act; if (act) { $("resultActTitle").textContent = act[0]; $("resultAct").textContent = act[1]; $("resultActSub").textContent = act[2]; }
  $("resultGood").textContent = s.good; $("resultFixCard").hidden = !s.fix; $("resultFix").textContent = s.fix || ""; $("resultHow").textContent = s.fixId ? A.corr[s.fixId].how : ""; $("resultStreak").textContent = s.best >= 2 ? `가장 길게 이어진 별 3개: ${s.best}번` : "";
  d.querySelector("button[value=again]").textContent = state.source === "file" ? "다시 분석" : "한 판 더";
  { const f = !!s.fixId; $("resultRetry").hidden = !f; $("resultRetry").textContent = state.source === "file" ? "고쳐서 다시 찍기" : `이것만 고쳐서 ${CONFIG.feedback.focusReps}번 더`; $("resultNext").classList.toggle("primary", !f); } d.returnValue = ""; d.onclose = () => { const v = d.returnValue; if (v === "home") goHome(); else if (v === "fix") { if (state.source === "file") { goHome(); if (state.course) show("home"); $("startBtn").scrollIntoView({ block: "center" }); return; } const id = s.fixId, rw = R && R.rows.find((x) => x.id === id); newRound(); state.focus = { id, done: 0, passed: 0, before: rw ? rw.rate : null }; updateFocusBanner(); intro(); } else if (v === "course") { goHome(); show("course"); } else if (v === "next") goNext(); else if (v === "compare") openCompare(session.results.reduce((a, r) => (r.stars < a.stars ? r : a)), false); else if (state.source === "file") startPractice("file", state.lastFile); else { newRound(); intro(); } };
  renderFeedback(); const all0 = session.count + session.miss, poor = session.miss > 1 && session.miss / all0 > 0.3; $("resultSeen").hidden = !session.miss; $("resultSeen").classList.toggle("bad", poor); $("resultSeen").textContent = `카메라가 잘 본 동작 ${session.count}번 · 잘 안 보여 뺀 것 ${session.miss}번.` + (poor ? " 많이 가려졌으니 이번 결과는 참고만 하고, 밝은 곳에서 온몸이 나오게 다시 해 봐요." : "");
  const cp = session.rvOut || (session.rv ? (session.rvOut = poor ? { text: "잘 안 보인 동작이 많아 시험 결과로 남기지 않았어요" } : Course.review(state.type, s.passes, s.attempts)) : poor ? { text: "잘 안 보인 동작이 많아 단계 통과에는 넣지 않았어요" } : Course.result(state.type, s.passes, s.attempts, isSec(state.type) ? judge.count : session.count)); if (session.rv) { $("resultTitle").textContent = `${T.name} 다시 해 보기 끝`; $("badge").hidden = true; } $("resultCourse").hidden = !(cp || state.course); $("resultCourse").classList.toggle("ok", !!(cp && cp.now)); $("resultCourseT").textContent = cp ? cp.text : ""; const ok = saveRecord(); if (session.rv) setReview(false); $("savedNote").className = "saved-note" + (ok ? "" : " off"); $("savedNote").textContent = ok ? `${state.cls} 선수 기록에 저장했어요` : "선수를 고르지 않아 저장하지 않았어요"; if (session.rv) voice.say(cp.text); else if (s.cleared && state.source !== "file") voice.say(`${T.badge}!`); d.showModal();
}
function renderFeedback() {
  R = buildReport(state.type, NAMES[state.type], session.results, A.checks, A.corr, isSec(state.type) ? "묶음" : "번", state.type === "react" ? judge.stats() : null); $("fbAi").hidden = $("fbT").hidden = !R; if (!R) return; state.fb = state.fb || {}; state.fb.ai = R.head;
  $("fbLevel").textContent = `${R.level[1]} · 평균 별 ${R.stars}`; $("fbHead").textContent = R.head; $("fbBars").innerHTML = R.rows.map((r) => `<div class="fb-bar"><span>${esc(r.name)}</span><i><b style="width:${r.rate}%" class="${r.rate >= 70 ? "ok" : r.rate >= 40 ? "mid" : "low"}"></b></i><em>${r.rate}%</em></div>`).join("");
  $("fbFixes").innerHTML = R.fixes.map((f, i) => `<div class="fb-fix"><b>${i + 1}. ${esc(f.name)} (${f.rate}%)</b><p><span class="tag why">왜?</span> ${esc(f.why)}</p><p><span class="tag how">이렇게</span> ${esc(f.how)}</p><p><span class="tag drill">연습</span> ${esc(f.drill)}</p></div>`).join("") || `<div class="fb-fix"><b>고칠 점이 거의 없어요</b><p>${esc(R.level[2])}</p></div>`;
  const t = R.trend; $("fbTrend").textContent = t ? `흐름: 앞 절반 평균 별 ${t.a} → 뒤 절반 ${t.b}` + (t.up ? ` · '${t.up.name}' +${t.up.d}점` : "") + (t.down ? ` · '${t.down.name}'은(는) 뒤로 갈수록 떨어졌어요 (지친 신호일 수 있어요)` : "") : R.level[2]; $("fbGoal").textContent = "🎯 " + R.goal;
  $("fbSuggest").innerHTML = praises(R).map((x) => `<button type="button">${esc(x)}</button>`).join(""); $("fbText").value = state.fb.teacher || ""; $("fbSaved").textContent = ""; $("fbClaudeOut").hidden = !state.fb.claude; $("fbClaudeOut").textContent = state.fb.claude || "";
}
const addPraise = (e) => { const b = e.target.closest("button"); if (!b) return; const a = $("fbText"), x = b.textContent.trim(); if (!a.value.includes(x)) a.value = (a.value ? a.value.trim() + " " : "") + x; }; $("fbSuggest").addEventListener("click", addPraise); $("fbChips").addEventListener("click", addPraise);
$("fbSay").onclick = () => voice.say($("fbText").value.trim(), true); $("fbSave").onclick = () => { state.fb = state.fb || {}; state.fb.teacher = $("fbText").value.trim(); $("fbSaved").textContent = saveRecord() ? "기록에 칭찬을 함께 저장했어요" : "선수를 고르지 않아 저장하지 않았어요"; };
$("fbCopy").onclick = async () => { const t = asText(R); try { await navigator.clipboard.writeText(t); flashNote($("fbCopy"), "복사했어요!"); } catch { openMove(t, "아래 글을 길게 눌러 복사하세요."); } };

// ── 클로드 피드백 ──
async function claudeFor(r, out) {
  const show = (t, e) => { out.hidden = false; out.textContent = t; out.classList.toggle("err", !!e); }; show("클로드가 장면을 보고 있어요…");
  try { const t = r.at, im = await shots(r.frames, r.moments || [t - 2.4, t - 1.2, t - 0.1], claudeCfg.blur), text = await Claude.ask(claudeCfg, NAMES[state.type], r, im); show(text); state.fb = state.fb || {}; state.fb.claude = text; saveRecord(); return im; } catch (e) { show(typeof e === "string" ? e : "클로드 피드백을 받지 못했어요.", true); }
}
$("claudeBtn").onclick = () => { const o = $("claudeText"); $("claudeShots").textContent = ""; $("claudeDlg").showModal(); if (!state.last) { o.textContent = "먼저 동작을 한 번 해 주세요."; return; } claudeFor(state.last, o).then((im) => (im || []).forEach((s) => { const i = new Image(); i.src = s.url; $("claudeShots").append(i); })); };
$("claudeSay").onclick = () => voice.say($("claudeText").textContent, true); $("fbClaude").onclick = () => claudeFor(session.results.reduce((a, r) => (r.stars < a.stars ? r : a)), $("fbClaudeOut"));
Claude.MODELS.forEach(([v, n]) => $("claudeModel").add(new Option(n, v)));
const claudeUI = () => { $("claudeKey").value = claudeCfg.key; $("claudeModel").value = claudeCfg.model; $("claudeBlur").checked = claudeCfg.blur; document.body.classList.toggle("builtin", Claude.builtin()); $("claudeState").textContent = Claude.builtin() ? "이 화면에서는 열쇠 없이 쓸 수 있어요. 처음 누를 때 허용을 물어봐요." : claudeCfg.key ? "열쇠가 저장되어 있어요." : ""; };
["claudeKey", "claudeModel", "claudeBlur"].forEach((id) => ($(id).onchange = () => { claudeCfg = { key: $("claudeKey").value.trim(), model: $("claudeModel").value, blur: $("claudeBlur").checked }; Claude.save(claudeCfg); claudeUI(); })); claudeUI(); Claude.init(claudeUI);

// ── 선생님 모드 표 ──
const fmt = (c) => (c.unknown || !Number.isFinite(c.value) ? "-" : c.unit === "" ? c.value.toFixed(2) : c.unit === "초" ? c.value.toFixed(2) + "초" : c.unit === "%" ? Math.round(c.value) + "%" : Math.round(c.value) + "°");
function pushLog(r) { state.log.push({ r, type: state.type }); $("logTable").querySelector("tbody").innerHTML = r.checks.map((c) => `<tr><td>${esc(c.name)}</td><td>${fmt(c)}</td><td>${esc(c.target)}</td><td class="${c.pass ? "pass-y" : "pass-n"}">${c.pass ? "○" : "×"}</td></tr>`).join(""); $("logInfo").textContent = `${state.log.length}번째 동작 · 별 ${r.stars}개 · 판정 세기 ${LEVEL_NAMES[r.level]}`; }
const verdict = (v) => { const l = state.log[state.log.length - 1]; if (!l) return; l.v = v; const y = state.log.filter((x) => x.v === true).length, n = state.log.filter((x) => x.v === false).length; $("vStat").textContent = `맞음 ${y} · 틀림 ${n} (정확도 ${Math.round((y / (y + n)) * 100)}%)`; }; $("vOk").onclick = () => verdict(true); $("vNo").onclick = () => verdict(false);
$("clearLog").onclick = () => { state.log = []; $("logTable").querySelector("tbody").textContent = $("logInfo").textContent = $("vStat").textContent = ""; };
$("copyLog").onclick = async () => { const t = [["번호", "기술", "세기", "별", "선생님 확인", "항목", "값", "기준", "통과"], ...state.log.flatMap((l, i) => l.r.checks.map((c) => [i + 1, NAMES[l.type], LEVEL_NAMES[l.r.level], l.r.stars, l.v === true ? "맞음" : l.v === false ? "틀림" : "", c.name, Number.isFinite(c.value) ? c.value.toFixed(3) : "", c.target, c.pass ? 1 : 0]))].map((x) => x.join("\t")).join("\n"); try { await navigator.clipboard.writeText(t); showAdvice("판정 기록을 복사했어요", "neutral"); } catch { openMove(t, "아래 글을 길게 눌러 복사하세요."); } };

// ───────────────────── 영상 보며 고치기 ─────────────────────
const C = { r: null, i: 0, on: false, t: null, speed: 0.25, bone: true, flip: false, pen: false, ink: [], pic: null, back: null, run: 0 }, cc = $("cmpCv"), cx = cc.getContext("2d"), cache = new Map();
function openCompare(r, live) { C.back = live ? "practice" : "result"; const v = $("cam"); if (state.source === "file") v.pause(); else if (state.stopLoop) { state.stopLoop(); state.stopLoop = null; } hideFix(); show("compare"); $("cmpWho").textContent = `${STYLES[state.style]} · ${state.tech[0]} (${state.tech[1]}점)`; demo($("cmpFig"), state.type, { label: "시범 그림" }); $("cmpVids").innerHTML = vidHtml(VIDEOS[state.type], !FRAMED) + linkHtml(); $("cmpYt").hidden = true; $("cmpYt").textContent = ""; loadOwn(); cmpSelect(r); }
$("cmpBack").onclick = () => { cmpStop(); show("practice"); if (state.source === "file") { if (!$("cam").ended) playFile(); else showResult(); } else { state.stopLoop = runLoop($("cam"), state.landmarker, onFrame); if (session.done) showResult(); } };
function cmpStop() { C.on = false; $("cmpPlay").textContent = "▶ 재생"; const o = $("ownVid"); o.pause(); $("cmpYt").textContent = ""; $("cmpYt").hidden = true; }
function cmpSelect(r) {
  C.r = r; C.ink = []; C.flip = r.mirror; cache.forEach((b) => b.close && b.close()); cache.clear(); $("cmpFlip").classList.toggle("on", C.flip); $("cmpSeek").max = Math.max(0, r.frames.length - 1);
  const list = session.results.includes(r) ? session.results : [r, ...session.results]; $("cmpPick").textContent = ""; list.forEach((x, i) => { const b = document.createElement("button"); b.textContent = `${i + 1} ${"★".repeat(x.stars)}`; b.classList.toggle("on", x === r); b.setAttribute("aria-label", `${i + 1}번째 동작, 별 ${x.stars}개`); b.onclick = () => { cmpStop(); cmpSelect(x); }; $("cmpPick").append(b); }); solidSetup(); cmpCheckUI(r.fix ? r.fix.id : null);
}
function cmpCheckUI(id) {
  const r = C.r, btn = (c, on, fn) => { const b = document.createElement("button"); b.textContent = `${c.pass ? "○" : "×"} ${c.name}`; b.className = (c.pass ? "" : "no") + (on ? " on" : ""); b.onclick = fn; return b; };
  $("cmpChecks").replaceChildren(...r.checks.map((c) => btn(c, c.id === id, () => { cmpStopPlay(); cmpCheckUI(c.id); }))); $("cmpEdit").replaceChildren(...r.checks.map((c) => btn(c, false, () => teacherFix(r, c, id)))); C.pic = id ? r.correct(id) : null;
  if (id) { const k = A.corr[id], c = r.checks.find((x) => x.id === id); $("cmpHow").innerHTML = `<p><b>${esc(c.pass ? A.msgs[id].good : A.msgs[id].fix)}</b> <small class="muted">잰 값 ${fmt(c)} · 기준 ${esc(c.target)}</small></p><p>${esc(k.how)}</p><p class="muted">왜? ${esc(k.why)}</p><p><b>연습:</b> ${esc(k.drill)}</p>`; if (C.pic.t != null) C.i = nearF(C.pic.t); } else { $("cmpHow").textContent = "모든 항목을 통과했어요. 항목을 누르면 그 순간을 볼 수 있어요."; C.i = nearF(r.moments ? r.moments[1] : r.at - 1.5); } cmpDraw();
}
const nearF = (t) => C.r.frames.reduce((a, f, i, F) => (Math.abs(f.t - t) < Math.abs(F[a].t - t) ? i : a), 0), cmpStopPlay = () => { C.on = false; $("cmpPlay").textContent = "▶ 재생"; };
function teacherFix(r, c, id) {
  c.pass = !c.pass; c.edited = true; const S = info(state.type === "step" ? "stance" : state.type).stars, n = r.checks.filter((x) => x.pass).length, must = !S.must || r.checks.find((x) => x.id === S.must).pass; r.passCount = n; r.stars = n >= S.three && must ? 3 : n >= S.two ? 2 : 1; r.fix = r.checks.find((x) => !x.pass) || null; r.praise = r.checks.find((x) => x.pass) || null;
  const saved = saveRecord(); cmpSelect(r); if (id) cmpCheckUI(id); updateCounter(); flashMsg(saved ? "판정을 바꾸고 기록도 고쳤어요" : "판정을 바꿨어요");
}
const flashMsg = (t) => { const p = document.createElement("p"); p.className = "saved-note"; p.textContent = t; $("cmpEdit").append(p); };
// 동작 분석: 장면마다 무릎 각도·상체 기울기·엉덩이 높이 (엉덩이 높이는 이 동작에서 가장 높았을 때를 100으로)
const MET = [["hip", "엉덩이 높이", "", "#d92d45"], ["knee", "무릎 각도", "°", "#1f6fa8"], ["lean", "상체 기울기", "°", "#b45309"]];
function analyze(r) {
  if (r.met) return r.met; const B = r.frames.map((f) => { const b = f.lms && body(f.lms, r.aspect, 0.4); return b && b.ok ? b : null; }), ok = B.filter(Boolean); if (ok.length < 3) return (r.met = { m: [] });
  const floor = Math.max(...ok.map((b) => Math.max(b.L.an.y, b.R.an.y))), top = Math.max(...ok.map((b) => floor - b.hpMid.y)) || 1; r.met = { m: B.map((b) => b && { hip: Math.max(0, ((floor - b.hpMid.y) / top) * 100), knee: b[near(b)].knee2d, lean: lean(b) }) }; const m = r.met.m, F = r.frames, val = (k) => m.map((x, i) => [x ? x[k] : null, i]).filter((x) => x[0] != null);
  const lo = val("hip").reduce((a, x) => (x[0] < a[0] ? x : a)), kn = val("knee").reduce((a, x) => (x[0] < a[0] ? x : a)); let sp = 0; for (let i = 2; i < m.length; i++) if (m[i] && m[i - 2]) sp = Math.max(sp, (m[i - 2].hip - m[i].hip) / (F[i].t - F[i - 2].t || 1)); r.met.sum = { lo, kn, sp, dur: F[F.length - 1].t - F[0].t }; return r.met;
}
function cmpGraph() {
  const r = C.r, A2 = analyze(r), g = $("cmpGraph"), now = A2.m[C.i]; $("cmpNow").innerHTML = MET.map(([k, n, u, c]) => `<span style="--c:${c}"><small>${n}</small><b>${now ? Math.round(now[k]) + u : "-"}</b></span>`).join("");
  if (!A2.sum) { g.textContent = ""; $("cmpSum").textContent = "몸이 잘 안 보여 그래프를 그리지 못했어요."; return; } const W = 600, H = 150, F = r.frames, X = (i) => 6 + ((W - 12) * (F[i].t - F[0].t)) / (A2.sum.dur || 1), Y = (v, k) => H - 8 - (Math.min(v, k === "hip" ? 100 : 180) / (k === "hip" ? 100 : 180)) * (H - 20);
  g.innerHTML = `<line x1="0" x2="${W}" y1="${H - 8}" y2="${H - 8}" stroke="#c6cedb"/>` + MET.map(([k, , , c]) => { let d = "", pen = false; A2.m.forEach((x, i) => { if (!x) { pen = false; return; } d += `${pen ? "L" : "M"}${X(i).toFixed(1)} ${Y(x[k], k).toFixed(1)}`; pen = true; }); return `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>` + (now ? `<circle cx="${X(C.i)}" cy="${Y(now[k], k)}" r="5" fill="${c}"/>` : ""); }).join("") + `<line x1="${X(C.i)}" x2="${X(C.i)}" y1="4" y2="${H - 8}" stroke="#1e2430" stroke-dasharray="4 4"/>`;
  $("cmpSum").textContent = `가장 낮았을 때 엉덩이 높이 ${Math.round(A2.sum.lo[0])} (처음 100) · 가장 굽힌 무릎 ${Math.round(A2.sum.kn[0])}°` + (r.reaction != null ? ` · 반응 ${r.reaction.toFixed(2)}초` : "");
}
$("cmpGraph").addEventListener("pointerdown", (e) => { const b = $("cmpGraph").getBoundingClientRect(), F = C.r.frames; if (!F.length) return; cmpStopPlay(); C.i = nearF(F[0].t + ((e.clientX - b.left) / b.width) * (F[F.length - 1].t - F[0].t)); cmpDraw(); });
$("cmpLow").onclick = () => { const s = analyze(C.r).sum; if (!s) return; cmpStopPlay(); C.i = s.lo[1]; cmpDraw(); };
// ── 입체 분석: 돌려 보기 · 기준과 견주기 · 한 판의 고르기 ──
const solid = new Solid($("solidCv")), REF = "wrcoach.ref.v1", refs = (() => { try { return JSON.parse(localStorage.getItem(REF) || "{}") || {}; } catch { return {}; } })(), S3 = { ref: null, cmp: null, pick: "" }; const refKey = () => `${state.type}:${state.style}`;
const keepRefs = () => { try { localStorage.setItem(REF, JSON.stringify(refs)); return true; } catch { return false; } };
function solidSetup() {
  const r = C.r, saved = refs[refKey()], list = session.results.filter((x) => x !== r && series(x).ok).sort((a, b) => b.stars - a.stars), sel = $("refSel"); sel.replaceChildren(new Option("견주지 않기", "")); if (saved) sel.add(new Option(`⭐ 기준: ${saved.who}`, "saved")); list.slice(0, 5).forEach((x) => sel.add(new Option(`${session.results.indexOf(x) + 1}번째 동작 ${"★".repeat(x.stars)}`, "r" + session.results.indexOf(x))));
  S3.pick = [...sel.options].some((o) => o.value === S3.pick) && S3.pick ? S3.pick : saved ? "saved" : list.length ? "r" + session.results.indexOf(list[0]) : ""; sel.value = S3.pick; $("refDel").hidden = !saved; $("refMsg").textContent = ""; refApply(); setDraw();
}
function refApply() {
  const r = C.r, me = series(r), v = S3.pick; S3.ref = v === "saved" ? refs[refKey()] : v ? packRef(session.results[+v.slice(1)], `${+v.slice(1) + 1}번째 동작`) : null; S3.cmp = S3.ref ? compare(me, S3.ref) : null; const out = $("refOut");
  $("refSave").disabled = !me.ok; $("solidNote").textContent = !me.ok ? "온몸이 보인 장면이 적어 입체 분석을 못 했어요. 발끝까지 나오게 찍어 주세요." : me.solid ? "카메라 한 대로 어림한 입체예요. 가려진 팔다리는 틀릴 수 있어요." : "이 기기에서는 입체 좌표를 받지 못해 화면 좌표로 분석했어요.";
  $("solidRefKey").hidden = !S3.cmp; if (S3.ref) $("solidRefName").textContent = S3.ref.who; r.deepText = "";
  if (!S3.cmp) { out.innerHTML = `<p class="muted">${me.ok ? "동작을 두 번 넘게 하거나, 잘된 동작을 ⭐기준으로 저장하면 견줄 수 있어요." : ""}</p>`; return; }
  const c = S3.cmp, big = c.gaps.filter((g) => g.big >= 0.35).slice(0, 3), F2 = (g) => `${Math.abs(Math.round(g.v))}${g.q.unit}`, spd = Math.abs(c.faster) < 0.15 ? "걸린 시간은 비슷해요." : `기준보다 ${Math.abs(c.faster).toFixed(1)}초 ${c.faster > 0 ? "빨라요" : "느려요"}.`;
  out.innerHTML = `<div class="ref-score"><b>${c.score}</b><span>기준과 비슷한 정도 <small>(똑같으면 100)</small><br>${spd}</span></div><ol class="gap-list">${big.map((g) => `<li><button data-i="${g.i}"><b>${esc(g.q.say[g.v < 0 ? 0 : 1])}</b><span>기준과 ${F2(g)} 차이 · 동작의 ${g.at}% 지점</span><i style="--w:${Math.min(100, Math.round(g.big * 60))}%"></i></button></li>`).join("") || "<li class='same'>크게 다른 곳이 없어요. 기준과 거의 같아요!</li>"}</ol>`;
  r.deepText = `기준 동작과 비슷한 정도 ${c.score}/100. ` + big.map((g) => `${g.q.say[g.v < 0 ? 0 : 1]}(${F2(g)} 차이, 동작의 ${g.at}% 지점)`).join(", ");
}
function solidDraw() { const r = C.r, f = r.frames[C.i], w = f && f.world, ref = S3.ref, k = S3.cmp && S3.cmp.mate.get(C.i), b = ref && k != null && ref.pts ? ref.pts[k] : null; if (!w && solid.r === r && C.on) return; solid.r = r; solid.set(w || null, r.face ?? (r.face = facing(r)), b, ref ? ref.yaw : 0); }
function setDraw() {
  const L = session.results.includes(C.r) ? session.results : [], s = L.length >= 3 ? setReport(L) : null, o = $("setOut"); if (!s) { o.innerHTML = ""; return; } const best = L.reduce((a, r) => (r.stars > a.stars && series(r).ok ? r : a), L.find((r) => series(r).ok)), ref = packRef(best, ""), sc = L.map((r) => (r === best ? 100 : (compare(series(r), ref) || {}).score ?? null)), still = isSec(state.type);
  const tired = !still && s.n >= 6 && (s.late.low > 6 || s.late.drop < -15), msg = still ? "" : tired ? `뒤로 갈수록 ${[s.late.low > 6 && `엉덩이가 ${Math.round(s.late.low)}% 덜 내려가고`, s.late.drop < -15 && `내려가는 속도가 ${Math.round(-s.late.drop)}% 느려졌고`].filter(Boolean).join(" ").replace(/고$/, "어요").replace("려가어요", "려가요").replace("졌어요", "졌어요")}. 힘이 빠졌다는 신호일 수 있으니 쉬었다가 해요.` : s.n >= 6 ? "앞과 뒤의 동작이 고르게 유지됐어요." : "";
  o.innerHTML = `<h3>한 판 동안 얼마나 고르게 했나</h3><div class="set-bars">${sc.map((v, i) => `<button data-k="${i}" class="${L[i] === C.r ? "on" : ""}" aria-label="${i + 1}번째 동작, 비슷한 정도 ${v ?? "모름"}"><i style="height:${v == null ? 4 : Math.max(8, v)}%"></i><b>${v ?? "-"}</b><small>${i + 1}번</small></button>`).join("")}</div><p class="muted">가장 잘된 동작을 100으로 두고 견준 값이에요. 막대를 누르면 그 동작을 봐요.</p>${still ? "" : `<div class="met"><span style="--c:#d9370d"><small>가장 낮은 엉덩이</small><b>${Math.round(s.low[0])}%</b><small>들쭉날쭉 ±${Math.round(s.low[1])}</small></span><span style="--c:#002f87"><small>내려가는 빠르기</small><b>${Math.round(s.drop[0])}</b><small>1초에 다리 길이의 % · ±${Math.round(s.drop[1])}</small></span></div>`}${msg ? `<p><b>${msg}</b></p>` : ""}`;
}
$("refSel").onchange = (e) => { S3.pick = e.target.value; refApply(); cmpDraw(); }; $("refOut").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (!b) return; cmpStopPlay(); C.i = +b.dataset.i; cmpDraw(); $("solidCv").scrollIntoView({ block: "center", behavior: "smooth" }); });
$("setOut").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) { cmpStop(); cmpSelect(session.results[+b.dataset.k]); } });
$("refSave").onclick = () => { const x = packRef(C.r, state.cls || "연습 동작"); if (!x) return; refs[refKey()] = x; const ok = keepRefs(); S3.pick = "saved"; solidSetup(); cmpDraw(); $("refMsg").textContent = ok ? "이 기기에 기준으로 저장했어요. 영상은 빼고 관절 숫자만 담아요." : "지금은 쓸 수 있지만 이 브라우저에는 저장하지 못했어요."; };
$("refDel").onclick = () => { delete refs[refKey()]; keepRefs(); S3.pick = ""; solidSetup(); cmpDraw(); }; segWire("solidView", (v) => { spinUI(false); solid.view(v); }); const spinUI = (on) => { solid.turn(on); $("solidSpin").classList.toggle("on", on); $("solidSpin").setAttribute("aria-pressed", on); }; $("solidSpin").onclick = () => spinUI(!solid.spin); $("solidCv").addEventListener("pointerdown", () => spinUI(false)); solid.view("side");
async function cmpDraw() {
  const r = C.r, f = r && r.frames[C.i], n = ++C.run; $("cmpSeek").value = C.i; if (f) { cmpGraph(); solidDraw(); } if (!f) { cx.fillStyle = "#0b1222"; cx.fillRect(0, 0, cc.width, cc.height); return; }
  let b = cache.get(C.i); if (!b) { b = await createImageBitmap(await f.blob).catch(() => null); if (r !== C.r) { b && b.close(); return; } if (b) cache.set(C.i, b); } if (n !== C.run || !b) return;
  if (cc.width !== b.width * 2) { cc.width = b.width * 2; cc.height = b.height * 2; } const W = cc.width, H = cc.height; cx.save(); if (C.flip) { cx.translate(W, 0); cx.scale(-1, 1); } cx.drawImage(b, 0, 0, W, H); cx.restore();
  if (C.bone && f.lms) bones(cx, f.lms, W, H, C.flip);
  if (C.bone && C.pic && !C.on && C.pic.t != null && Math.abs(C.pic.t - f.t) < 0.12) drawPicture(cx, C.pic, (p) => { const x = (p.x / r.aspect) * W; return { x: C.flip ? W - x : x, y: p.y * H }; }, Math.max(5, W / 130), C.pic.torso * H, { body: false });
  cx.strokeStyle = "#facc15"; cx.lineWidth = W / 130; cx.lineCap = cx.lineJoin = "round"; for (const l of C.ink) { cx.beginPath(); l.forEach((p, i) => (i ? cx.lineTo(p[0] * W, p[1] * H) : cx.moveTo(p[0] * W, p[1] * H))); cx.stroke(); }
}
$("cmpPlay").onclick = () => { C.on = !C.on; $("cmpPlay").textContent = C.on ? "⏸ 멈춤" : "▶ 재생"; if (!C.on) return; const F = C.r.frames; if (F.length < 2) return cmpStopPlay(); if (C.i >= F.length - 1) C.i = 0; let t = F[C.i].t, last = performance.now(); const r = C.r; (function go(now) { if (!C.on || C.r !== r) return; t += (Math.max(0, now - last) / 1000) * C.speed; last = now; if (t > F[F.length - 1].t + 0.3) t = F[0].t; const i = nearF(t); if (i !== C.i) { C.i = i; cmpDraw(); } requestAnimationFrame(go); })(last); };
const cmpStep = (d) => { cmpStopPlay(); C.i = Math.max(0, Math.min(C.r.frames.length - 1, C.i + d)); cmpDraw(); }; $("cmpPrev").onclick = () => cmpStep(-1); $("cmpNext").onclick = () => cmpStep(1); $("cmpSeek").oninput = (e) => { cmpStopPlay(); C.i = +e.target.value; cmpDraw(); };
segWire("cmpSpeed", (v) => { C.speed = +v; $("ownVid").playbackRate = +v; setDemoSpeed(+v); }); const tog = (id, k, f) => ($(id).onclick = () => { C[k] = !C[k]; $(id).classList.toggle("on", C[k]); if (f) f(); cmpDraw(); }); tog("cmpBone", "bone"); tog("cmpFlip", "flip"); tog("cmpPen", "pen", () => cc.classList.toggle("pen", C.pen)); $("cmpWipe").onclick = () => { C.ink = []; cmpDraw(); };
const inkAt = (e) => { const b = cc.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; }; let ink = null;
cc.addEventListener("pointerdown", (e) => { if (!C.pen) return; cmpStopPlay(); ink = [inkAt(e)]; C.ink.push(ink); cc.setPointerCapture(e.pointerId); }); cc.addEventListener("pointermove", (e) => { if (ink) { ink.push(inkAt(e)); cmpDraw(); } }); ["pointerup", "pointercancel"].forEach((n) => cc.addEventListener(n, () => (ink = null)));
segWire("cmpTabs", (t) => { $("cmpFig").hidden = t !== "fig"; $("cmpReal").hidden = t !== "real"; $("cmpOwn").hidden = t !== "own"; if (t !== "own") $("ownVid").pause(); });
$("cmpVids").addEventListener("click", (e) => { const b = e.target.closest("[data-yt]"); if (!b) return; $("cmpYt").hidden = false; $("cmpYt").innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.yt}?rel=0&playsinline=1" title="실제 시범 영상" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`; });
// 우리 시범 영상: 기술마다 하나, 이 기기에만 저장
const idb = (m, fn) => new Promise((ok, no) => { const o = indexedDB.open("wrcoach", 1); o.onupgradeneeded = () => o.result.createObjectStore("demo"); o.onerror = no; o.onsuccess = () => { const t = o.result.transaction("demo", m), q = fn(t.objectStore("demo")); t.oncomplete = () => { ok(q.result); o.result.close(); }; t.onerror = t.onabort = no; }; }); let ownUrl = null;
function setOwn(f) { if (ownUrl) URL.revokeObjectURL(ownUrl); ownUrl = f ? URL.createObjectURL(f) : null; const v = $("ownVid"); v.hidden = $("ownDel").hidden = !f; if (f) { v.src = ownUrl; v.defaultPlaybackRate = v.playbackRate = C.speed; } else v.removeAttribute("src"); }
async function loadOwn() { const t = state.type; let f = null; try { f = await idb("readonly", (s) => s.get(t)); } catch {} if (t === state.type) setOwn(f); }
$("ownPick").onclick = () => $("ownIn").click(); $("ownIn").onchange = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; setOwn(f); try { await idb("readwrite", (s) => s.put(f, state.type)); $("ownNote").textContent = `${NAMES[state.type]} 시범으로 이 기기에 저장했어요.`; } catch { $("ownNote").textContent = "지금은 볼 수 있지만, 이 브라우저에는 저장하지 못했어요."; } };
$("ownDel").onclick = () => askConfirm("시범 영상 지우기", `${NAMES[state.type]} 시범 영상을 이 기기에서 지울까요?`, async () => { try { await idb("readwrite", (s) => s.delete(state.type)); } catch {} setOwn(null); });

// ───────────────────── 저장 · 기록 ─────────────────────
function saveRecord() { if (!state.cls || !state.no || !state.sessionId || !session.count) return false; const st = judge.stats ? judge.stats() : null; return !!records.add({ id: state.sessionId, cls: state.cls, no: state.no, type: state.type, tech: state.tech ? state.tech[0] : "", style: state.style, reps: isSec(state.type) ? judge.count : session.count, pass: session.passes, n: session.count, mode: state.source, fails: session.fails(), stats: { ...st, rv: session.rv ? 1 : undefined, side: SIDED.includes(state.type) && state.side ? state.side : undefined }, fb: state.fb }); }
let recCls = ""; $("recCls").onchange = (e) => { recCls = e.target.value; renderRecords(); }; $("recAdd").onclick = () => addPlayer(() => { recCls = state.cls; renderRecords(); });
const GOALS = [["stance", "바른 자세", "초"], ["tackle", "태클", "번"], ["lockup", "허리 잡기", "번"], ["sprawl", "스프롤", "번"], ["standup", "일어나기", "번"]], grade = (v) => (v >= CONFIG.assess.high ? "상" : v >= CONFIG.assess.mid ? "중" : "하");
const topFix = (h) => { const f = {}; h.forEach((r) => Object.entries(r.fails).forEach(([k, v]) => (f[k] = (f[k] || 0) + v))); return Object.entries(f).sort((a, b) => b[1] - a[1]); };
function skillRows(ch) { return TYPES.map((t) => { const x = ch.filter((r) => r.type === t); if (!x.length) return SKILLS[state.style].includes(t) ? `<tr><td><b>${NAMES[t]}</b></td><td colspan="6" class="muted">아직 안 했어요</td></tr>` : ""; const a = score(x[0]), z = score(x[x.length - 1]), b = Math.max(...x.map(score)), re = x.map((r) => r.stats.reactBest).filter(Boolean), f = topFix(x)[0]; return `<tr><td><b>${NAMES[t]}</b></td><td>${x.length}판 · ${x.reduce((s, r) => s + r.reps, 0)}${isSec(t) ? "초" : "번"}</td><td>${a}</td><td>${z} ${z > a ? `<b class="up">▲${z - a}</b>` : z < a ? `<b class="down">▼${a - z}</b>` : ""}</td><td><span class="grade g-${grade(b)}">${grade(b)}</span> ${b}</td><td>${re.length ? Math.min(...re) + "초" : "-"}</td><td>${esc(f ? CHECK_NAMES[f[0]] : "-")}</td></tr>`; }).join(""); }
const SKILL_HEAD = "<tr><th>기술</th><th>연습량</th><th>첫 판</th><th>최근 판</th><th>최고</th><th>최고 반응</th><th>고칠 점</th></tr>";
// 다른 기기로 옮길 때: 연습 기록에 훈련 과정(단계 · 시험 · 지도자 확인)과 경기 돌아보기까지 함께
const packAll = () => JSON.stringify({ ...JSON.parse(records.exportJSON()), course: Course.dump(), match: Match.dump() });
function unpackAll(t) { const r = records.importJSON(t); if (r.ok) { const d = JSON.parse(t); if (d.course) Course.take(d.course); if (d.match) Match.take(d.match); if (d.course || d.match) r.msg += ". 훈련 과정과 경기 돌아보기도 옮겼어요"; } return r; }
const growthHtml = (w) => { if (!w) return ""; const h = records.history(w, 1), D = SIDED.map((t) => [t, sides(h, t)]).filter(([, g]) => g[1].n || g[2].n); return Course.growth(w) + (D.length ? `<h3>앞발 방향</h3><ul class="gr-list">${D.map(([t, g]) => `<li><b>${NAMES[t]}</b><span>오른발 ${g[1].n ? g[1].p + "%" : "-"} (${g[1].n}번) · 왼발 ${g[2].n ? g[2].p + "%" : "-"} (${g[2].n}번)</span></li>`).join("")}</ul>` : "") + Match.summary(w); };
function renderRecords() {
  if (!records.classes.includes(recCls)) recCls = state.cls || records.classes[0] || ""; const s = $("recCls"); s.textContent = ""; records.classes.forEach((c) => s.add(new Option(c, c))); s.value = recCls; s.hidden = !records.classes.length;
  { const g = growthHtml(recCls); $("growPanel").hidden = !g; $("growBody").innerHTML = g; }
  const h = recCls ? records.history(recCls, 1) : [], ch = [...h].reverse(); $("recEmpty").hidden = h.length > 0; $("recEmpty").textContent = recCls ? `${recCls} 선수의 기록이 아직 없어요. 연습하면 여기에 쌓여요.` : "선수를 추가하고 연습하면 여기에 쌓여요."; ["stuPanel", "skillPanel", "histPanel", "challengePanel"].forEach((x) => ($(x).hidden = !h.length)); if (!h.length) return;
  $("stuTitle").textContent = `${recCls} 선수`; $("stuSub").textContent = `${ch[0].at.slice(0, 10)}부터 ${h.length}판 · 연습한 날 ${new Set(h.map((r) => r.at.slice(0, 10))).size}일`;
  $("skillTable").querySelector("thead").innerHTML = SKILL_HEAD; $("skillTable").querySelector("tbody").innerHTML = skillRows(ch);
  const G = CONFIG.challenge, d = records.challenge(recCls, G.days); $("challengeSub").textContent = `최근 ${G.days}일`; $("challengeBars").innerHTML = GOALS.filter(([k]) => d[k] || SKILLS[state.style].some((x) => x === k || (k === "sprawl" && x === "react"))).map(([k, n, u]) => { const p = Math.min(100, Math.round((d[k] / G[k]) * 100)); return `<div class="ch-row ${p >= 100 ? "done" : ""}"><span class="ch-name">${n}</span><i><b style="width:${p}%"></b></i><span class="ch-num">${d[k]} / ${G[k]}${u}</span></div>`; }).join("");
  $("stuTable").querySelector("tbody").innerHTML = h.map((r) => `<tr><td>${esc(r.at.slice(5))}</td><td>${esc(r.tech || NAMES[r.type])} <small class="muted">${r.style === "greco" ? "그레코" : "자유형"}</small>${r.mode === "file" ? " · 영상" : ""}</td><td>${repText(r)}${r.stats.reactAvg ? ` · 반응 ${r.stats.reactAvg}초` : ""}</td><td>${r.pass}/${r.n}</td><td>${esc(CHECK_NAMES[topFix([r])[0]?.[0]] || "-")}</td><td class="fb-cell">${r.fb ? [r.fb.teacher && "👩‍🏫 " + r.fb.teacher, r.fb.claude && "클로드: " + r.fb.claude, !r.fb.teacher && !r.fb.claude && r.fb.ai].filter(Boolean).map(esc).join("<br>") || "-" : "-"}</td><td><button class="btn ghost small" data-del="${esc(r.id)}">지우기</button></td></tr>`).join("");
  drawTrend($("stuChart"), TYPES.map((t, c) => ({ name: NAMES[t], c, p: ch.map((r, i) => ({ i, v: score(r), t: r.type })).filter((x) => x.t === t) })).filter((x) => x.p.length), ch.length); $("stuBadges").innerHTML = records.badges(recCls, 1).map((b) => `<span class="badge-item ${b.got ? "got" : ""}"><i>${b.icon}</i><b>${esc(b.name)}</b><small>${b.got ? "획득!" : esc(b.desc + " " + b.prog)}</small></span>`).join("");
}
$("stuTable").addEventListener("click", (e) => { const b = e.target.closest("[data-del]"); if (b) askConfirm("이 기록 지우기", "이 판의 기록을 지울까요? 되돌릴 수 없어요.", () => { records.remove(b.dataset.del); renderRecords(); }); });
$("reportPrint").classList.add("no-frame");
$("stuReport").onclick = () => {
  const h = records.history(recCls, 1), ch = [...h].reverse(), pr = h.filter((r) => r.fb && r.fb.teacher).slice(0, 3);
  $("printReport").innerHTML = `<header class="pr-head"><div><small>AI코치 레슬링 기본기술 연습</small><h1>선수 성장 보고서</h1></div><div class="pr-who"><b>${esc(recCls)} 선수</b><small>${esc(ch[0].at.slice(0, 10))} ~ ${esc(h[0].at.slice(0, 10))} · ${h.length}판</small></div></header><h2>기술별 성장</h2><div class="scroll"><table class="pr-table"><thead>${SKILL_HEAD}</thead><tbody>${skillRows(ch)}</tbody></table></div><p class="pr-note">점수는 자세 통과율(%) · 상 ${CONFIG.assess.high} 이상 · 중 ${CONFIG.assess.mid} 이상</p>${growthHtml(recCls)}<h3>통과율 변화</h3>${$("stuChart").outerHTML.replace(/ id="[^"]*"/g, "")}<div class="pr-cols"><div><h2>더 연습할 점</h2><ul>${topFix(h).slice(0, 3).map(([k, v]) => `<li><b>${esc(CHECK_NAMES[k] || k)}</b> — ${v}번</li>`).join("") || "<li>없어요</li>"}</ul></div><div><h2>받은 배지</h2><p class="pr-badges">${records.badges(recCls, 1).filter((b) => b.got).map((b) => `<span>${b.icon} ${esc(b.name)}</span>`).join("")}</p><h2>지도자 칭찬</h2>${pr.map((r) => `<p>“${esc(r.fb.teacher)}”</p>`).join("") || "<p>-</p>"}</div></div><footer class="pr-foot"><span>지도자 한마디: ______________________________</span></footer>`; $("reportDlg").showModal();
};
$("reportPrint").onclick = () => { let a = $("printArea"); if (!a) { a = document.createElement("div"); a.id = "printArea"; document.body.append(a); } a.innerHTML = $("printReport").innerHTML; $("reportDlg").close(); document.body.classList.add("printing"); setTimeout(() => { window.print(); setTimeout(() => document.body.classList.remove("printing"), 1000); }, 50); };
$("recCopy").onclick = async () => {
  if (!recCls) return;
  const text = records.toTSV(recCls, CHECK_NAMES);
  try { await navigator.clipboard.writeText(text); flashNote($("recCopy"), "복사했어요! 시트에 붙여 넣으세요"); }
  catch { openMove(text, "자동 복사가 막혀 있어요. 아래 글자를 길게 눌러 복사하세요."); }
};
$("recDelCls").onclick = () => {
  if (!recCls) return;
  askConfirm(`${recCls} 선수 지우기`, `${recCls} 선수의 모든 기록을 지울까요? 되돌릴 수 없어요. (먼저 '표 복사'로 옮겨 두기를 권해요)`, () => { records.removeClass(recCls); Course.forget(recCls); Match.forget(recCls); recCls = ""; $("stuPanel").hidden = true; renderRecords(); });
};
$("recMove").onclick = () => openMove("", "");
function openMove(text, msg) { $("moveText").value = text; $("moveMsg").textContent = msg; $("moveDlg").showModal(); }
$("moveCopy").onclick = async () => {
  const t = packAll(); $("moveText").value = t;
  try { await navigator.clipboard.writeText(t); $("moveMsg").textContent = "복사했어요. 다른 기기의 같은 칸에 붙여 넣으세요."; }
  catch { $("moveText").select(); $("moveMsg").textContent = "아래 글자를 길게 눌러 모두 복사하세요."; }
};
$("moveImport").onclick = () => {
  const r = unpackAll($("moveText").value.trim());
  $("moveMsg").textContent = r.msg; if (r.ok) renderRecords();
};
function askConfirm(title, text, ok) {
  $("confirmTitle").textContent = title; $("confirmText").textContent = text;
  const d = $("confirmDlg"); d.onclose = () => { if (d.returnValue === "ok") ok(); }; d.showModal();
}
function flashNote(btn, text) { const o = btn.textContent; btn.textContent = text; setTimeout(() => (btn.textContent = o), 1800); }

// ───────────────────── 카메라 도구 (점퍼스 판정기 참고) ─────────────────────
$("camSwitch").onclick = async () => {
  if (state.source !== "camera") return showAdvice("찍은 영상 분석 중에는 카메라를 바꿀 수 없어요", "neutral");
  state.facing = state.facing === "user" ? "environment" : "user";
  try { await startCamera($("cam"), state.facing, CONFIG); showAdvice(state.facing === "user" ? "앞 카메라로 바꿨어요" : "뒤 카메라로 바꿨어요", "neutral"); }
  catch (err) { showCamError(err); }
};
$("mirrorBtn").onclick = () => { state.mirror = !state.mirror; $("mirrorBtn").classList.toggle("on", state.mirror); showAdvice(state.mirror ? "거울처럼 보여요" : "보이는 그대로 보여요", "neutral"); };
$("bigBtn").onclick = () => { state.big = !state.big; document.body.classList.toggle("big", state.big); $("bigBtn").classList.toggle("on", state.big); };
// 전체 화면 (아이패드 사파리는 webkit 이름)
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
if (!$("practice").requestFullscreen && !$("practice").webkitRequestFullscreen) $("fullBtn").hidden = true; // 아이폰은 전체 화면 단추를 쓸 수 없음
$("fullBtn").onclick = async () => {
  const el = $("practice");
  try {
    if (fsEl()) await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen());
    else if (el.requestFullscreen) await el.requestFullscreen();
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else throw new Error("no");
  } catch { showAdvice("이 기기에서는 전체 화면을 쓸 수 없어요. 홈 화면에 추가해서 열면 크게 보여요", "neutral"); }
};
const onFs = () => $("fullBtn").classList.toggle("on", !!fsEl());
document.addEventListener("fullscreenchange", onFs); document.addEventListener("webkitfullscreenchange", onFs);

// 연습하는 동안 패드 화면이 꺼지지 않게
let wakeLock = null, wantAwake = false;
async function keepAwake(on) {
  wantAwake = on;
  try {
    if (on && "wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => (wakeLock = null)); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* 지원하지 않는 기기 */ }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && wantAwake) keepAwake(true); });

// 아이패드·아이폰은 누르는 순간에만 소리를 켤 수 있어서, 시작 단추를 누를 때 미리 풀어 둠
function unlockAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    if ("speechSynthesis" in window) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); }
  } catch { /* 소리 없는 기기 */ }
}

// 패드를 세로로 세웠으면 가로 안내
function orientationTip() {
  if (window.innerHeight > window.innerWidth && window.innerWidth >= 600) showAdvice("태블릿을 가로로 돌리면 더 넓게 보여요", "neutral");
}
window.addEventListener("orientationchange", () => { if (current === "practice") setTimeout(orientationTip, 400); });

// 이미 홈 화면 앱으로 열었으면 설치 안내 숨김
if (window.matchMedia("(display-mode: standalone)").matches || navigator.standalone) $("installBox").hidden = true;
const LEVELS = ["lenient", "normal", "strict"];
$("levelBtn").onclick = () => { const l = LEVELS[(LEVELS.indexOf(state.level) + 1) % 3]; setLevel(l); showAdvice(`판정 민감도: ${LEVEL_NAMES[l]}`, "neutral"); };

let audioCtx = null;
function beep(freq = 880, dur = 0.1) { if (!voice.on) return; try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = freq; g.gain.value = 0.12; o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur); } catch {} }
// 카메라가 안 켜질 때: 기기별로 무엇을 누르면 되는지
const UA = navigator.userAgent;
const DEV = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(UA) ? "inapp"
  : /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && "ontouchend" in document) ? "ios"
  : /CrOS/.test(UA) ? "chromebook" : /Android/i.test(UA) ? "android" : /Windows/.test(UA) ? "windows" : "other";
// 앱 안 브라우저(카카오톡 등)로 열리면 카메라가 막히므로 바깥 브라우저로 바로 넘김
function openOutside() {
  const url = location.href;
  if (/KAKAOTALK/i.test(UA)) { location.href = "kakaotalk://web/openExternal?url=" + encodeURIComponent(url); return true; }
  if (/Line\//i.test(UA)) { location.href = url + (url.includes("?") ? "&" : "?") + "openExternalBrowser=1"; return true; }
  if (/Android/i.test(UA)) { location.href = `intent://${url.replace(/^https?:\/\//, "")}#Intent;scheme=https;package=com.android.chrome;end`; return true; }
  return false; // 아이폰의 다른 앱은 직접 열 수 없어 안내만
}
if (DEV === "inapp") {
  $("inAppWarn").hidden = false;
  let tried = false; try { tried = sessionStorage.getItem("wrc_out") === "1"; sessionStorage.setItem("wrc_out", "1"); } catch {}
  if (!tried) setTimeout(openOutside, 300); // 한 번만 자동으로 (되돌아왔을 때 계속 튕기지 않게)
  $("inAppOpen").onclick = () => { if (!openOutside()) $("inAppCopy").click(); };
  $("inAppCopy").onclick = async () => {
    try { await navigator.clipboard.writeText(location.href); flashNote($("inAppCopy"), "주소를 복사했어요! 크롬·사파리 주소창에 붙여 넣으세요"); }
    catch { prompt("이 주소를 복사해 크롬이나 사파리에서 여세요", location.href); }
  };
}
function camHelpHtml(err) {
  const name = err && err.name;
  const li = (a) => `<ol class="help">${a.map((x) => `<li>${x}</li>`).join("")}</ol>`;
  if (DEV === "inapp") return { t: "이 앱 안에서는 카메라를 쓸 수 없어요", b: li(["오른쪽 위(또는 아래) <b>⋮ 메뉴</b>를 눌러요", "<b>다른 브라우저로 열기</b>를 눌러 크롬이나 사파리에서 열어요", "열린 화면에서 다시 <b>카메라로 시작</b>을 눌러요"]) };
  if (name === "NotReadableError" || name === "TrackStartError") return { t: "다른 앱이 카메라를 쓰고 있어요", b: li(["카메라 앱·영상 통화·다른 브라우저 창을 모두 닫아요", "<b>다시 시도</b>를 눌러요"]) };
  if (name === "NotFoundError" || name === "OverconstrainedError") return { t: "카메라를 찾지 못했어요", b: li(["카메라가 있는 기기인지 확인해요", "외장 카메라라면 잘 꽂혀 있는지 봐요", "<b>다시 시도</b>를 눌러요"]) };
  if (err && err.message === "NO_CAMERA_API") return { t: "이 주소에서는 카메라를 쓸 수 없어요", b: li(["https로 시작하는 주소(GitHub Pages)로 열었는지 확인해요", "크롬이나 사파리 최신판에서 열어요"]) };
  // 막혀 있음 (NotAllowedError 등): 한 번 차단하면 다시 묻지 않아서 직접 풀어야 함
  const steps = {
    ios: ["아이폰 <b>설정</b> 앱 → 아래로 내려 <b>Safari</b>(또는 크롬) → <b>카메라</b> → <b>허용</b>", "이 화면으로 돌아와 <b>새로 고침</b>하고 다시 시작해요"],
    android: ["주소창 왼쪽 <b>자물쇠(또는 조절 아이콘)</b>를 눌러요", "<b>권한</b> → <b>카메라</b> → <b>허용</b>", "목록에 카메라가 없으면 휴대폰 <b>설정 → 애플리케이션 → 크롬 → 권한 → 카메라 → 허용</b>", "<b>새로 고침</b>하고 다시 시작해요"],
    chromebook: ["주소창 왼쪽 <b>자물쇠</b> → <b>카메라</b> → <b>허용</b>", "학교 크롬북은 관리자가 카메라를 막아 둔 경우도 있어요. 그럴 땐 담당 선생님께 알려 주세요"],
    windows: ["주소창 왼쪽 <b>자물쇠</b> → <b>카메라</b> → <b>허용</b>", "윈도우 <b>설정 → 개인 정보 → 카메라</b>에서 브라우저의 카메라 사용이 켜져 있는지 봐요", "<b>새로 고침</b>하고 다시 시작해요"],
    other: ["주소창 왼쪽 <b>자물쇠(또는 사이트 설정)</b> → <b>카메라</b> → <b>허용</b>", "<b>새로 고침</b>하고 다시 시작해요"],
  };
  let framed = false; try { framed = window.top !== window.self; } catch { framed = true; }
  if (framed) return { t: "여기에서는 실시간 카메라를 켤 수 없어요", b: li(["<b>← 처음으로</b>를 누르고 <b>지금 찍어서 분석</b>을 쓰면 찍은 영상으로 똑같이 판정해요", "실시간 카메라는 크롬·사파리로 claude.ai에서 이 앱을 열거나, 인터넷 주소로 공개한 뒤에 돼요"]) };
  return { t: "카메라가 막혀 있어요", b: `<p class="muted">한 번 '차단'을 누르면 다시 묻지 않아서 직접 풀어 줘야 해요.</p>` + li(steps[DEV]) };
}


// ───────────────────── 홈: 오늘의 과제 · 한마디 · 장면 넘김 ─────────────────────
const TODAY = [["stance", "기본자세 30초 버티기", "허벅지가 뜨거워져도 고개는 들고"], ["step", "신호 스텝, 신호 모두 성공", "발은 모으지 않고 미끄러지듯"], ["drop", "레벨 낮추기 10번, 상체 세우고", "허리가 아니라 무릎으로"], ["tackle", "태클 10번 중 7번 별 3개", "‘하나’에 낮추고 ‘둘’에 깊이"], ["tackle", "태클 10번, 머리 들기 모두 통과", "눈은 앞 벽의 한 점에"], ["lockup", "허리 잡기 10번, 상체 세우고", "가슴이 닿을 만큼 가까이"], ["sprawl", "스프롤 10번, 바로 일어나기", "막고 나서가 진짜 시작"], ["react", "반응 시간 0.1초 줄이기", "지난번 내 기록과 겨루기"], ["standup", "일어나기 8번, 상체 먼저", "가슴 → 발 → 위로"]];
let ti = new Date().getDate() % TODAY.length; const today = () => { if (!SKILLS[state.style].includes(TODAY[ti][0])) { ti = (ti + 1) % TODAY.length; return today(); } const [t, a, b] = TODAY[ti]; $("todayTitle").textContent = a; $("todayHow").textContent = b; $("todayGo").onclick = () => openSetup(t); }; $("todayNext").onclick = () => { ti = (ti + 1) % TODAY.length; today(); };
function renderSide() {
  Course.band(); const c = state.cls || records.classes[0] || "", G = CONFIG.challenge; $("sideCls").textContent = c ? clsName(c) : ""; if (!c) $("sideChallenge").innerHTML = `<p class="side-empty">선수를 고르고 연습하면 쌓여요.</p>`; else { const d = records.challenge(c, G.days); $("sideChallenge").innerHTML = GOALS.filter(([k]) => SKILLS[state.style].includes(k)).map(([k, n]) => `<div class="sc-row"><span>${n}</span><i><b style="width:${Math.min(100, (d[k] / G[k]) * 100)}%"></b></i><em>${d[k]}/${G[k]}</em></div>`).join(""); }
  const L = [...records.db.records].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 4); $("sideRecent").innerHTML = L.map((r) => `<li><b>${esc(r.cls)}</b> ${NAMES[r.type]} ${r.pass}/${r.n}<small>${esc(r.at.slice(5, 16))}</small></li>`).join("") || `<li class="side-empty">아직 기록이 없어요</li>`;
}
const Q = ["매트에서 흘린 땀은 매트가 기억한다.", "넘어지는 법을 아는 사람이 다시 일어난다.", "균형 잡힌 자세가 가장 빠르다.", "한 번 더. 딱 한 번만 더.", "짝을 지켜 주는 사람이 진짜 강한 사람이다."]; let qi = 0, si = 0;
function nextSlide() { const s = all(".cs-slide", $("show")), ok = (x) => { const f = x.querySelector(".fig"); return !f || SKILLS[state.style].includes(f.dataset.demo); }; s[si].classList.remove("on"); do si = (si + 1) % s.length; while (!ok(s[si])); s[si].classList.add("on"); }
setInterval(() => { if (current !== "landing" || document.hidden) return; qi = (qi + 1) % Q.length; $("heroQuoteText").textContent = Q[qi]; nextSlide(); }, 5000);
$("show").onclick = () => { nextSlide(); };

// 인터넷이 없는 체육관: 주소로 연 앱(깃허브 등)에서만. 클로드 안에서는 쓰지 않음
if (!FRAMED && "serviceWorker" in navigator && /github\.io$|^localhost$/.test(location.hostname)) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
// ── 첫 화면: 월계관과 소년체전 금메달. 큰 화면 하나에서 바로 시작 ──
(() => {
  const sp = $("splash"), v = $("cnV"); document.body.classList.add("splash-on");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, cv = $("cnFx"), g = cv.getContext("2d"); let W = 0, H = 0, tall = null, gone = false;
const imgs = all("#cnStill img", sp);
  const pick = () => { const t = innerHeight > innerWidth; if (t === tall) return; tall = t; const n = t ? "media/cine-tall" : "media/cine"; imgs.forEach((m, i) => (m.src = `${n}-${i}.jpg`)); if (!calm) { $("cnFilm").classList.remove("on"); v.src = n + ".mp4"; v.play().catch(() => {}); } };
  const size = () => { const r = Math.min(devicePixelRatio || 1, 1.5); W = cv.width = innerWidth * r; H = cv.height = innerHeight * r; pick(); }; size(); addEventListener("resize", () => { if (!gone) size(); });
  sp.addEventListener("pointerdown", () => { if (!calm && v.paused) v.play().catch(() => {}); });
  // 영상 장면에 맞춰 글자를 바꿈
  const CUT = [0, 3.8, 7.2], words = all(".cn-l", sp); let scene = -1; const setScene = (n) => { if (n === scene) return; scene = n; words.forEach((w, i) => w.classList.toggle("on", i === n)); imgs.forEach((m, i) => m.classList.toggle("on", i === n)); };
  // 영상이 실제로 돌면 영상 시각에, 막혀 있으면 시계에 맞춰 장면을 넘김
  const t0 = performance.now(); let seen = 0, moved = -1e9; const tick = () => { if (gone) return; const now = performance.now(); if (v.currentTime !== seen) { seen = v.currentTime; moved = now; } const film = !calm && now - moved < 700 && v.readyState > 1; $("cnFilm").classList.toggle("on", film); const s = film ? seen : ((now - t0) / 1000) % 11.8; setScene(s < CUT[1] ? 0 : s < CUT[2] ? 1 : 2); setTimeout(tick, 100); };
  tick();
  const end = (then) => { if (gone) return; gone = true; sp.classList.add("out"); document.body.classList.remove("splash-on"); wakeDemos(); v.pause(); setTimeout(() => sp.remove(), 450); if (then) then(); };
  $("splashGo").onclick = () => { unlockAudio(); whistle(); end(openQuick); }; $("splashTv").onclick = () => { unlockAudio(); end(() => show("tv")); }; $("splashRule").onclick = () => { unlockAudio(); end(() => show("rules")); }; $("splashHome").onclick = () => { unlockAudio(); end(); };
})();
function whistle() { try { const t = audioCtx.currentTime, o = audioCtx.createOscillator(), l = audioCtx.createOscillator(), lg = audioCtx.createGain(), g = audioCtx.createGain(); o.type = "triangle"; o.frequency.value = 2350; l.frequency.value = 32; lg.gain.value = 130; l.connect(lg).connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.02); g.gain.setValueAtTime(0.12, t + 0.26); g.gain.linearRampToValueAtTime(0.0001, t + 0.33); o.connect(g).connect(audioCtx.destination); o.start(t); l.start(t); o.stop(t + 0.35); l.stop(t + 0.35); } catch {} }
function thud() { try { const t = audioCtx.currentTime, o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.25); g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + 0.42); } catch {} }

// 시작 설정
let st0 = "free"; try { st0 = localStorage.getItem("wrcoach.style") || "free"; } catch {} state.style = st0; renderClassSel(); setType("tackle"); setStyle(st0); today(); if (st0 === "greco") nextSlide(); all("[data-style-pick]").forEach((b) => b.addEventListener("click", () => { today(); renderSide(); Course.render(); nextSlide(); })); setLevel(state.level); applyTeacher(); updateVoiceBtn(); renderSide(); document.body.dataset.screen = document.documentElement.dataset.screen = "landing";
