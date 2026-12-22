// 경기 돌아보기: 내 경기 영상에서 장면을 세 개까지 고르고, 이유를 스스로 정해 다음 훈련으로 잇기. 앱이 승패나 점수를 판정하지 않음
import { STEPS } from "./course.js";
const $ = (id) => document.getElementById(id), KEY = "wrcoach.match.v1", esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const KIND = { lost: "잃은 점수", miss: "놓친 기회", won: "딴 점수" };
// 이유: [글, 이어질 훈련의 종류, 훈련, 스타일(없으면 둘 다)]. go 카메라 연습 / open 매트 기술 / fit 체력
const WHY = {
  lost: [["자세가 높았다", "go", "stance"], ["태클이 오는 걸 늦게 봤다", "go", "react", "free"], ["다리를 잡혔는데 못 막았다", "go", "sprawl", "free"], ["허리나 팔을 잡혀 넘어갔다", "open", "under", "greco"], ["손싸움에서 밀렸다", "open", "hand"], ["뒤를 내주고 못 일어났다", "go", "standup"], ["엎드려서 굴려졌다", "open", "par"], ["뒤로 갈수록 힘이 빠졌다", "fit", "match"]],
  miss: [["틈을 못 만들고 기다렸다", "open", "hand"], ["레벨을 안 낮추고 들어갔다", "go", "drop"], ["태클이 얕았다", "go", "tackle", "free"], ["들어갔는데 가슴이 안 붙었다", "go", "lockup", "greco"], ["잡고도 못 넘겼다", "open", "finish", "free"], ["팔을 안쪽에 못 넣었다", "open", "under", "greco"], ["막고 나서 뒤로 못 돌았다", "open", "spin"], ["굴리기로 못 이었다", "open", "roll"]],
  won: [["태클이 통했다", "go", "tackle", "free"], ["허리를 잡아 넘겼다", "go", "lockup", "greco"], ["막고 뒤로 돌았다", "open", "spin"], ["옆굴리기로 이었다", "open", "roll"], ["손싸움으로 틈을 만들었다", "open", "hand"]],
};
let O = null, db = [], url = null, L = []; try { const x = JSON.parse(localStorage.getItem(KEY) || "[]"); if (Array.isArray(x)) db = x; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify((db = db.slice(-100)))); } catch {} }, v = $("mtVid"), say = (t) => ($("mtMsg").textContent = t);
const day = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }, clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const why = (k, s = O.style()) => WHY[k].filter((w) => !w[3] || w[3] === s), nameOf = (k, id) => (k === "fit" ? "경기 체력" : k === "go" ? O.names[id] : (STEPS.find((s) => s.id === id) || {}).n || id);
export function init(o) { O = o; }
export const stop = () => v.pause();
export function open() { hist(); draw(); }
export const forget = (n) => { db = db.filter((x) => x.who !== n); keep(); };
export const dump = () => db;
export function take(x) { const S = (v, n) => String(v ?? "").slice(0, n); for (const m of Array.isArray(x) ? x.slice(-100) : []) { if (!m || !(m.at > 0) || db.some((q) => q.at === m.at) || !Array.isArray(m.items)) continue; const style = m.style === "greco" ? "greco" : "free", items = m.items.slice(0, 3).filter((i) => i && Object.hasOwn(KIND, i.k)).map((i) => ({ t: S(i.t, 8), k: i.k, w: S(i.w, 40) })), next = choose(items, style); if (next) db.push({ at: +m.at, d: S(m.d, 10), who: S(m.who, 20), style, memo: S(m.memo, 60), items, next }); } db.sort((a, b) => a.at - b.at); keep(); }
const mine = (w) => db.filter((x) => x.who === (w ?? O.who() ?? ""));
// 오늘 훈련에 넣을 것: 일주일 안에 돌아본 경기에서 고른 것
export function todo() { const x = mine().slice(-1)[0]; if (!x || !x.next || x.style !== O.style() || Date.now() - x.at > 7 * 864e5) return null; return { k: x.next[0], v: x.next[1], n: nameOf(...x.next) }; }
export function summary(w) { const X = mine(w).slice(-3).reverse(); return X.length ? `<h3>경기 돌아보기</h3><ul class="gr-list">${X.map((x) => `<li><b>${esc(x.memo || x.items.map((i) => i.w).join(", "))}</b><span>다음 훈련: ${esc(nameOf(...x.next))}</span><small>${esc(x.d.slice(5))}</small></li>`).join("")}</ul>` : ""; }
function hist() { const X = mine().slice(-10).reverse(); $("mtHistP").hidden = !X.length; $("mtHist").innerHTML = X.map((x) => `<li><b>${esc(x.d)}</b> ${x.items.map((i) => `${esc(i.t)} ${KIND[i.k]}: ${esc(i.w)}`).join(" / ")}${x.memo ? `<br>“${esc(x.memo)}”` : ""}<br>→ ${esc(nameOf(...x.next))} <button class="btn ghost small" data-mdel="${x.at}">지우기</button></li>`).join(""); }
function draw() {
  $("mtEnd").hidden = !L.length; $("mtMark").disabled = L.length >= 3;
  $("mtList").innerHTML = L.map((x, i) => `<div class="mt-item"><div class="row between"><button class="btn small" data-mgo="${i}">▶ ${clock(x.s)} 장면 보기</button><button class="btn ghost small" data-mrm="${i}">빼기</button></div><div class="seg" role="group" aria-label="어떤 장면인가요">${Object.entries(KIND).map(([k, n]) => `<button type="button" data-mk="${k}" data-i="${i}" class="${x.k === k ? "on" : ""}" aria-pressed="${x.k === k}">${n}</button>`).join("")}</div><select data-mw="${i}" aria-label="이유"><option value="">왜 그랬을까요?</option>${why(x.k).map((w) => `<option${w[0] === x.w ? " selected" : ""}>${w[0]}</option>`).join("")}</select></div>`).join("");
}
$("mtPick").onclick = () => $("mtIn").click();
$("mtIn").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); v.src = url; v.load(); L = []; $("mtOut").textContent = ""; $("mtMemo").value = ""; $("mtWork").hidden = false; draw(); say("영상을 보다가 중요한 순간에 멈추고 눌러요."); };
v.addEventListener("error", () => { if (v.getAttribute("src")) say("이 영상은 열 수 없어요. 휴대폰 기본 카메라로 찍은 영상을 골라 주세요."); });
document.querySelectorAll("[data-mt]").forEach((b) => (b.onclick = () => { v.pause(); v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + +b.dataset.mt)); }));
$("mtMark").onclick = () => { if (L.length >= 3) return; v.pause(); L.push({ s: v.currentTime || 0, k: "lost", w: "" }); L.sort((a, b) => a.s - b.s); draw(); say(L.length >= 3 ? "세 장면을 모두 골랐어요. 이유를 정해요." : "이 장면이 무엇이었는지 골라요."); };
$("mtList").onclick = (e) => { const g = e.target.closest("[data-mgo]"), r = e.target.closest("[data-mrm]"), k = e.target.closest("[data-mk]"); if (g) { v.currentTime = Math.max(0, L[g.dataset.mgo].s - 2); v.play().catch(() => {}); v.scrollIntoView({ block: "center", behavior: "smooth" }); } else if (r) { L.splice(+r.dataset.mrm, 1); draw(); } else if (k) { const x = L[k.dataset.i]; x.k = k.dataset.mk; x.w = ""; draw(); } };
$("mtList").onchange = (e) => { const i = e.target.dataset.mw; if (i != null) L[i].w = e.target.value; };
// 다음 훈련 하나: 여러 번 나온 것 먼저, 같으면 잃은 점수 → 놓친 기회 → 딴 점수
export function choose(items, style) { const R = ["lost", "miss", "won"], n = {}; items.forEach((x) => { const w = WHY[x.k].find((q) => q[0] === x.w && (!q[3] || q[3] === style)); if (!w) return; const id = w[1] + ":" + w[2], a = (n[id] = n[id] || { n: 0, r: 9, t: [w[1], w[2]] }); a.n += x.k === "won" ? 0.5 : 1; a.r = Math.min(a.r, R.indexOf(x.k)); }); const b = Object.values(n).sort((a, c) => c.n - a.n || a.r - c.r)[0]; return b ? b.t : null; }
$("mtDone").onclick = () => {
  if (L.some((x) => !x.w)) return say("장면마다 이유를 하나씩 골라 주세요."), $("mtList").scrollIntoView({ block: "center", behavior: "smooth" }); const next = choose(L, O.style()), won = L.find((x) => x.k === "won"); v.pause(); if (!next) return say("이유를 다시 골라 주세요."), draw();
  db.push({ at: Date.now(), d: day(), who: O.who() || "", style: O.style(), memo: $("mtMemo").value.trim().slice(0, 60), items: L.map((x) => ({ t: clock(x.s), k: x.k, w: x.w })), next }); keep();
  $("mtOut").innerHTML = `<div class="panel vc-card"><small>다음에는 이것 하나만</small><h2>${esc(nameOf(...next))}</h2><p>${won ? `‘${esc(won.w)}’는 잘된 장면이에요. 그대로 살려요. ` : ""}일주일 동안 ‘오늘 훈련’에 함께 나와요. 지도자와 같이 보고 정하면 더 좋아요.</p><button class="btn primary big" data-mnext>연습하러 가기 →</button></div>`; $("mtOut").querySelector("[data-mnext]").onclick = () => O.go(...next); L = []; draw(); hist(); say("저장했어요."); $("mtOut").scrollIntoView({ block: "center", behavior: "smooth" });
};
$("mtHist").onclick = (e) => { const b = e.target.closest("[data-mdel]"); if (b) { db = db.filter((x) => x.at !== +b.dataset.mdel); keep(); hist(); } };
