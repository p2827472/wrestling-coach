// 훈련 도구: 늦게 보기 거울 · 스파링 점수판
import { CONFIG } from "../config.js";
import { startCamera, stopCamera } from "./pose.js";
const $ = (id) => document.getElementById(id), seg = (id, fn) => $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; $(id).querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); fn(b.dataset.v); });

// ── 늦게 보기 거울: 장면을 잠깐 들고 있다가 정해진 초만큼 늦게 그림 (녹화·저장 안 함) ──
const v = document.createElement("video"); v.muted = v.playsInline = true;
let on = false, sec = 5, hold = false, face = "environment", q = [], pool = [], last = 0, t0 = 0;
const FPS = 15, W = 640;
function tick() {
  if (!on) return; requestAnimationFrame(tick); const t = performance.now() / 1000, cv = $("dlyCv"); if (!v.videoWidth) return;
  if (t - last >= 1 / FPS) { last = t; const H = Math.round((v.videoHeight / v.videoWidth) * W), c = pool.pop() || document.createElement("canvas"); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } c.getContext("2d").drawImage(v, 0, 0, W, H); q.push({ t, c }); }
  let f = null; while (q.length && q[0].t <= t - sec) { if (f) pool.push(f.c); f = q.shift(); }
  if (f) { $("dlyMsg").textContent = ""; if (!hold) { if (cv.width !== f.c.width || cv.height !== f.c.height) { cv.width = f.c.width; cv.height = f.c.height; } const g = cv.getContext("2d"); g.save(); if (face === "user") { g.translate(cv.width, 0); g.scale(-1, 1); } g.drawImage(f.c, 0, 0); g.restore(); } pool.push(f.c); }
  else if (t - t0 < sec) $("dlyMsg").textContent = `${Math.ceil(sec - (t - t0))}초 뒤부터 보여요. 지금 동작을 해 보세요!`;
}
async function start() { try { await startCamera(v, face, CONFIG); on = true; hold = false; q = []; t0 = performance.now() / 1000; $("dlyGo").textContent = "끄기"; $("dlyHold").disabled = false; $("dlyHold").textContent = "화면 멈춤"; tick(); } catch { stopMirror(); $("dlyMsg").textContent = "카메라를 켜지 못했어요. 카메라를 허용했는지 확인해요. 클로드 앱 안에서는 안 될 수 있으니 크롬·사파리로 열어 주세요."; } }
export function stopMirror() { if (on) stopCamera(v); on = false; q = []; pool = []; $("dlyGo").textContent = "시작"; $("dlyHold").disabled = true; }
$("dlyGo").onclick = () => { if (on) { stopMirror(); $("dlyMsg").textContent = "몇 초 늦게 볼지 고르고 시작을 눌러요"; } else start(); };
$("dlyCam").onclick = () => { face = face === "user" ? "environment" : "user"; if (on) { on = false; start(); } };
$("dlyHold").onclick = () => { hold = !hold; $("dlyHold").textContent = hold ? "이어서 보기" : "화면 멈춤"; };
$("dlyFull").onclick = () => { const el = document.querySelector(".dly"); try { const p = document.fullscreenElement ? document.exitFullscreen() : (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (p) p.catch(() => {}); } catch {} };
seg("dlySec", (x) => { sec = +x; if (on) { q = []; t0 = performance.now() / 1000; } });

// ── 스파링 점수판 ──
const KEY = "wrcoach.board.v1", TECH = { free: ["태클", "뒤로 돌기", "옆굴리기", "넘기기", "역전", "밖으로 밀기", "상대 벌점"], greco: ["넘기기", "뒤로 돌기", "옆굴리기", "들어 던지기", "역전", "밖으로 밀기", "상대 벌점"] };
let style = "free", B; const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`, SIDE = { r: "빨강", b: "파랑" };
let hist = []; try { hist = JSON.parse(localStorage.getItem(KEY) || "[]"); if (!Array.isArray(hist)) hist = []; } catch {}
const fresh = () => (B = { per: 1, left: +$("bdMin").value * 60, run: false, rest: false, log: [], fall: null, saved: false }), sum = (s) => B.log.reduce((a, e) => a + (e.s === s ? e.p : 0), 0);
function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 660; g.gain.value = 0.15; o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.7); setTimeout(() => a.close(), 1000); } catch {} }
let prev = 0; setInterval(() => { const n = performance.now(), d = (n - prev) / 1000; prev = n; if (!B || !B.run) return; B.left = Math.max(0, B.left - d); if (B.left === 0) { beep(); if (B.rest) { B.rest = false; B.per++; B.left = +$("bdMin").value * 60; B.run = false; } else if (B.per < CONFIG.board.periods) { B.rest = true; B.left = CONFIG.board.restSeconds; } else B.run = false; draw(); } else $("bdClock").textContent = fmt(B.left); }, 100);
function winner() { const r = sum("r"), b = sum("b"), L = CONFIG.board.lead[style]; if (B.fall) return `${SIDE[B.fall]} 폴승!`; if (Math.abs(r - b) >= L) return `${r > b ? "빨강" : "파랑"} 기술 우세 (${L}점 차)`; if (B.per >= CONFIG.board.periods && B.left === 0 && !B.rest) { if (r !== b) return `${r > b ? "빨강" : "파랑"} 판정승`; return "동점이에요. 큰 점수 기술 → 경고 수 → 마지막 득점 순서로 심판이 정해요"; } return ""; }
function draw() {
  $("bdR").textContent = sum("r"); $("bdB").textContent = sum("b"); $("bdClock").textContent = fmt(B.left); $("bdPer").textContent = B.rest ? "휴식" : `${B.per}회전`; $("bdGo").textContent = B.run ? "멈춤" : "시작"; $("bdMsg").textContent = winner() || (B.rest ? "30초 쉬어요" : "");
  $("bdLog").textContent = ""; if (B.log.length) { const o = document.createElement("ol"); B.log.forEach((e) => { const l = document.createElement("li"); l.textContent = `${e.per}회전 ${e.at} · ${SIDE[e.s]} ${e.p}점${e.k ? " · " + e.k : ""}`; o.append(l); }); $("bdLog").append(o); } $("bdTech").hidden = true;
  const S = {}; for (const m of hist) for (const e of m.log) for (const [who, k] of [[m[e.s], "딴 점수"], [m[e.s === "r" ? "b" : "r"], "잃은 점수"]]) if (who) { const x = ((S[who] = S[who] || {})[k] = (S[who][k] || {})); x[e.k || "기타"] = (x[e.k || "기타"] || 0) + e.p; }
  const box = $("bdSum"); box.textContent = ""; if (!Object.keys(S).length) return; const h = document.createElement("h2"); h.textContent = `선수별 점수 (저장한 경기 ${hist.length}개)`; const w = document.createElement("div"); w.className = "scroll"; const t = document.createElement("table"); t.className = "rec-table"; t.insertRow().innerHTML = "<th>선수</th><th>딴 점수</th><th>잃은 점수</th>";
  const str = (o) => o ? Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, p]) => `${k} ${p}`).join(", ") : "-"; Object.keys(S).sort().forEach((n) => { const r = t.insertRow(); [n, str(S[n]["딴 점수"]), str(S[n]["잃은 점수"])].forEach((x) => (r.insertCell().textContent = x)); }); w.append(t); box.append(h, w);
}
document.querySelectorAll(".bd-pts").forEach((d) => { for (const p of [1, 2, 4, 5]) { const b = document.createElement("button"); b.textContent = "+" + p; b.setAttribute("aria-label", `${SIDE[d.dataset.s]} ${p}점`); b.onclick = () => { const e = { s: d.dataset.s, p, k: "", per: B.per, at: fmt(B.left) }; B.log.push(e); draw(); const T = $("bdTech"); T.textContent = ""; T.hidden = false; const l = document.createElement("b"); l.textContent = `${SIDE[e.s]} ${p}점, 어떤 기술? `; T.append(l); TECH[style].forEach((k) => { const x = document.createElement("button"); x.textContent = k; x.onclick = () => { e.k = k; draw(); }; T.append(x); }); }; d.append(b); }
  const f = document.createElement("button"); f.className = "fall"; f.textContent = "폴"; f.onclick = () => { B.fall = d.dataset.s; B.run = false; draw(); }; d.append(f); });
$("bdGo").onclick = () => { if (B.left > 0) B.run = !B.run; draw(); }; $("bdNext").onclick = () => { if (B.per < CONFIG.board.periods) { B.per++; B.rest = false; B.left = +$("bdMin").value * 60; B.run = false; draw(); } };
$("bdUndo").onclick = () => { if (B.fall) B.fall = null; else B.log.pop(); draw(); }; $("bdNew").onclick = () => { fresh(); draw(); }; $("bdMin").onchange = () => { if (!B.run && !B.log.length) { fresh(); draw(); } }; seg("bdStyle", (x) => { style = x; draw(); });
$("bdEnd").onclick = () => { if (B.saved) return ($("bdMsg").textContent = "이미 저장했어요. ‘새 경기’를 눌러요"); if (!B.log.length && !B.fall) return ($("bdMsg").textContent = "아직 점수가 없어요"); const d = new Date(); hist.push({ at: `${d.getMonth() + 1}/${d.getDate()}`, style, r: $("bdRn").value.trim(), b: $("bdBn").value.trim(), log: B.log.map((e) => ({ ...e })), res: winner() || "중간 저장" }); B.saved = true; B.run = false; try { localStorage.setItem(KEY, JSON.stringify(hist)); } catch {} draw(); $("bdMsg").textContent = "저장했어요" + ($("bdRn").value && $("bdBn").value ? "" : " (이름을 넣으면 선수별로 모아 줘요)"); };
$("bdCopy").onclick = async () => { const t = [["날짜", "형", "빨강", "파랑", "결과", "회전", "남은 시간", "득점", "점수", "기술"], ...hist.flatMap((m) => m.log.map((e) => [m.at, m.style === "free" ? "자유형" : "그레코로만형", m.r || "", m.b || "", m.res, e.per, e.at, SIDE[e.s], e.p, e.k]))].map((r) => r.join("\t")).join("\n"); try { await navigator.clipboard.writeText(t); $("bdMsg").textContent = "저장한 경기 기록을 복사했어요. 시트에 붙여 넣으세요"; } catch { $("bdMsg").textContent = "이 화면에서는 복사가 막혀 있어요"; } };
fresh(); draw();
// 다른 화면에서 쓰는 것: AI 심판이 점수 넣기, 선수 수첩이 경기 기록 읽기
export const addScore = (s, p, k) => { B.log.push({ s, p, k, per: B.per, at: fmt(B.left) }); B.saved = false; draw(); };
export const boardHist = () => hist;
