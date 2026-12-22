// 레슬링 체력: 여섯 가지 묶음을 소리로 이끌어 줌 · 준비물에 맞춰 종목을 바꿈 · 끝난 뒤 느낌으로 다음 단계를 권함 · 체력 재기
// 종목은 레슬링 지도자들이 쓰는 맨몸·당기기·로프·모래주머니 훈련에서 골랐고, 시간과 횟수는 처음 값이라 지도자가 정함
import { run as playList } from "./course.js";
const $ = (id) => document.getElementById(id), KEY = "wrcoach.fit.v1", esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let O = null, db = { log: {}, test: {}, gear: [], lv: {} }, open = "", ask = null;
try { db = { ...db, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
const GEAR = [["bar", "철봉"], ["rope", "로프"], ["bag", "모래주머니"], ["pair", "짝"]];
// [이름, 하는 법, 준비물]. 준비물이 있으면 앞에 오고, 여섯 가지를 골라 함
export const KINDS = [
  { id: "pull", n: "당기는 힘 · 악력", e: "잡으면 놓치지 않게", why: "손목을 잡고, 다리를 끌어안고, 허리를 감는 힘이에요.", st: true, L: [
    ["로프 오르기", "발로 로프를 감고 천천히. 내려올 때 미끄러지지 않아요. 매트를 깔고 지도자가 밑에서 봐요", "rope"], ["턱걸이", "못 하면 매달려 버티기나 천천히 내려오기", "bar"], ["수건 매달리기", "철봉에 수건을 걸고 두 손으로 잡아 버티기", "bar"], ["모래주머니 끌어안고 버티기", "가슴에 붙여 안고 등을 세워 서 있기", "bag"], ["수건 당기기", "짝과 수건을 잡고 낮은 자세로 밀고 당기기", "pair"],
    ["엎드려 팔 당기기", "엎드려 가슴을 살짝 들고, 팔을 뻗었다 옆구리로 당기기"], ["수건 비틀어 짜기", "두 손으로 수건을 세게 비틀고 방향 바꾸기"], ["손가락 쥐었다 펴기", "팔을 앞으로 뻗고 세게 쥐었다 활짝 펴기"], ["엎드려 만세 버티기", "팔과 다리를 살짝 들고 버티기"], ["수건 잡고 등 조이기", "수건을 양끝으로 팽팽하게 당긴 채 머리 위에서 가슴으로"], ["네발로 뒤로 기기", "손으로 매트를 밀며 뒤로 천천히"]] },
  { id: "push", n: "미는 힘 · 버티는 힘", e: "밀려도 무너지지 않게", why: "손싸움에서 버티고 상대를 밀어내는 힘이에요.", st: true, L: [
    ["손수레 걷기", "짝이 허벅지를 잡아 주고 손으로 걷기. 허리가 처지면 멈춰요", "pair"], ["모래주머니 머리 위로 밀기", "가벼운 것으로, 허리를 젖히지 않고", "bag"],
    ["팔굽혀펴기", "힘들면 무릎을 대요. 몸은 한 줄로"], ["곰 걸음", "무릎을 매트에서 살짝 띄우고 앞뒤로"], ["엎드려 어깨 짚기", "엎드려 버티며 손을 번갈아 반대쪽 어깨에"], ["게걸음", "앉아 손을 뒤로 짚고 엉덩이를 들어 옆으로"], ["파도 팔굽혀펴기", "엉덩이를 높이 든 자세에서 가슴을 낮게 지나 앞으로"], ["낮은 자세로 벽 밀기", "기본자세로 벽을 힘껏 밀며 버티기"]] },
  { id: "leg", n: "다리 힘 · 폭발력", e: "낮게, 한 번에 터지게", why: "태클에 들어가고 스프롤로 막는 힘은 다리에서 나와요.", st: true, L: [
    ["모래주머니 안고 앉았다 일어나기", "가슴에 안고 등을 세워요", "bag"], ["짝 업고 앉았다 일어나기", "몸무게가 비슷한 짝과 천천히. 허리가 굽으면 멈춰요", "pair"],
    ["앉았다 일어나기", "발꿈치를 붙이고 가슴은 세워요"], ["한 발씩 앞으로 앉기", "무릎이 안으로 모이지 않게"], ["낮췄다가 뛰어오르기", "레벨을 낮췄다 뛰고, 부드럽게 앉으며 내려와요"], ["엉덩이 들기", "누워서 발꿈치로 밀어 올려 2초 멈춰요"], ["옆으로 뛰어 한 발로 멈추기", "멈출 때 무릎을 굽혀 1초 버티기"], ["기본자세로 버티기", "허벅지가 뜨거워져도 고개는 들고"]] },
  { id: "core", n: "몸통 · 목", e: "흔들리지 않는 기둥", why: "들리거나 굴려질 때 버티고, 목을 지켜 줘요.", L: [
    ["엎드려 버티기", "팔꿈치로. 엉덩이가 처지지 않게"], ["옆으로 버티기 왼쪽", "팔꿈치 위에 어깨, 몸은 한 줄로"], ["옆으로 버티기 오른쪽", "숨을 참지 않아요"], ["누워서 팔다리 번갈아 뻗기", "허리를 바닥에 붙인 채 반대쪽 팔과 다리를"], ["새우 빼기", "발로 밀며 엉덩이를 옆으로"], ["목 버티기 앞", "손바닥으로 이마를 밀고 목은 움직이지 않게. 힘은 절반, 아프면 멈춰요"], ["목 버티기 뒤", "두 손을 뒤통수에 대고 밀기"], ["목 버티기 옆", "절반은 왼쪽, 절반은 오른쪽"]], all: true },
  { id: "match", n: "경기 체력", e: "마지막 30초에도 살아 있게", why: "짧게 온 힘을 내고 조금 쉬기를 되풀이하는 경기와 닮은 훈련이에요.", st: true, hiit: true, L: [
    ["스프롤하고 일어나기", "정확하게. 막고 바로 기본자세"], ["제자리 빨리 뛰기", "앞꿈치로, 무릎을 높이"], ["태클 들어갔다 돌아오기", "고개를 들고 짧게"], ["엎드려 무릎 당기기", "두 발을 번갈아 빠르게"], ["옆으로 스텝", "낮은 자세로 좌우 세 걸음씩"], ["엎드렸다 뛰어오르기", "힘들면 뛰지 않고 일어서기만"], ["엎드려서 일어나기", "가슴 → 발 → 기본자세"], ["기본자세로 손싸움 흉내", "발을 멈추지 않고"]], all: true },
  { id: "sprint", n: "전력 달리기", e: "짧게, 있는 힘껏", why: "운동장이나 체육관에서 해요. 다리의 폭발력과 숨을 함께 키워요.", st: true, run: true, L: [] },
];
const LV = [["처음", 20, 40, 2], ["보통", 30, 30, 2], ["선수", 40, 20, 3]], HI = [["처음", 20, 20, 1], ["보통", 20, 10, 2], ["선수", 20, 10, 3]], RUN = [["처음", 20, 30, 4], ["보통", 30, 20, 5], ["선수", 35, 10, 6]];
const kind = (id) => KINDS.find((k) => k.id === id), lvOf = (id) => Math.min(2, (db.lv[O.who() || "_"] || {})[id] || 0);
export const names = () => KINDS.map((k) => [k.id, k.n]);
const p2 = (n) => String(n).padStart(2, "0"), dayOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return dayOf(d); };
const mine = () => (db.log[O.who() || "_"] = db.log[O.who() || "_"] || []);
export function init(o) { O = o; }
function pickList(k) { const G = db.gear, a = k.L.filter((x) => !x[2] || G.includes(x[2])); return k.all ? a : a.slice(0, 6); }
export function build(id, lv) {
  const k = kind(id), out = [["준비", "물을 옆에 두고 매트 위에 서요", 8]];
  if (k.run) { const [, m, r, n] = RUN[lv]; for (let i = 0; i < n; i++) out.push([`${m}미터 전력 달리기`, `${i + 1}번째. 끝까지 달리고 천천히 멈춰요`, m <= 20 ? 8 : 10], ["쉬기", "", r]); out.pop(); out.push(["천천히 걷기", "숨이 가라앉을 때까지", 90]); return out; }
  const [, w, r, n] = (k.hiit ? HI : LV)[lv], L = pickList(k); for (let i = 0; i < n; i++) { L.forEach((x) => out.push([x[0], x[1], w], ["쉬기", "", r])); if (i < n - 1) out[out.length - 1] = ["쉬기", "", k.hiit ? 90 : 60]; } out.pop(); return out;
}
const mins = (id, lv) => Math.max(1, Math.round(build(id, lv).reduce((a, x) => a + x[2], 0) / 60));
// 오늘 권할 묶음: 가장 오래 안 한 것. 힘 훈련은 이틀 잇달아 권하지 않음
export function suggest() { const g = mine(), last = (id) => { const x = [...g].reverse().find((r) => r.id === id); return x ? x.d : "0"; }, hard = g.some((r) => r.d === ago(1) && kind(r.id) && kind(r.id).st); const C = KINDS.filter((k) => !k.run && (!hard || !k.st)); return C.sort((a, b) => (last(a.id) < last(b.id) ? -1 : last(a.id) > last(b.id) ? 1 : 0))[0]; }
export const label = (id) => (kind(id) || {}).n || "";
export const minutes = (id) => mins(id, lvOf(id));
export function start(id, done) { const k = kind(id); if (!k) return; const lv = lvOf(id); playList(k.n, build(id, lv), () => { mine().push({ d: dayOf(new Date()), id, lv }); if (mine().length > 300) mine().splice(0, 50); keep(); ask = { id, lv }; if (done) done(); render(); }); }

const TEST = [["push", "팔굽혀펴기 30초", "번", 1], ["hang", "매달려 버티기", "초", 1], ["jump", "제자리 멀리뛰기", "cm", 1], ["plank", "엎드려 버티기", "초", 1], ["burpee", "엎드렸다 뛰어오르기 1분", "번", 1]];
export function openKind(id) { open = id || ""; render(); }
export function render() {
  if (!O || !$("ftList")) return; const who = O.who(), g = mine(), week = g.filter((r) => r.d > ago(7)), sel = $("ftWho"), sug = suggest(), st = new Set(week.filter((r) => kind(r.id) && kind(r.id).st).map((r) => r.d)).size, yest = g.some((r) => r.d === ago(1) && kind(r.id) && kind(r.id).st);
  sel.replaceChildren(new Option("이름 없이 하기", ""), ...O.players().map((n) => new Option(n, n))); sel.value = who;
  $("ftWeek").innerHTML = `<b>이번 주 체력 훈련 ${week.length}번</b>` + (st >= 3 ? `<span>힘 훈련을 사흘 했어요. 이번 주는 ‘몸통 · 목’이나 쉬기를 권해요.</span>` : yest ? `<span>어제 힘 훈련을 했어요. 오늘은 ‘몸통 · 목’처럼 가벼운 것이 좋아요.</span>` : `<span>힘 훈련은 일주일에 2~3일, 하루 걸러 해요.</span>`);
  $("ftGear").innerHTML = GEAR.map(([k, n]) => `<button data-gear="${k}" aria-pressed="${db.gear.includes(k)}" class="${db.gear.includes(k) ? "on" : ""}">${n}</button>`).join("");
  $("ftAsk").hidden = !ask; if (ask) $("ftAsk").innerHTML = `<b>${esc(label(ask.id))}, 어땠나요?</b><div class="row"><button class="btn" data-feel="1">쉬웠어요</button><button class="btn" data-feel="0">알맞았어요</button><button class="btn" data-feel="-1">자세가 무너졌어요</button></div>`;
  $("ftList").innerHTML = KINDS.map((k) => { const lv = lvOf(k.id), on = open === k.id, S = k.run ? RUN : k.hiit ? HI : LV, x = S[lv]; return `<article class="cr-step${k === sug ? " now" : ""}${on ? " open" : ""}" id="ft-${k.id}"><button class="cr-top ft-top" data-kind="${k.id}" aria-expanded="${on}"><span><b>${esc(k.n)}</b><small>${esc(k.e)}</small></span><em class="w-solo">${mins(k.id, lv)}분</em></button>${on ? `<div class="cr-body"><p class="cr-why">${esc(k.why)}</p>${k.run ? `<p>${x[1]}미터 전력 달리기 ${x[3]}번, 사이에 ${x[2]}초 쉬어요.</p>` : `<ol class="cr-how">${pickList(k).map((e) => `<li><b>${esc(e[0])}</b> ${esc(e[1])}</li>`).join("")}</ol><p>${x[1]}초 하고 ${x[2]}초 쉬기 · ${x[3]}바퀴</p>`}
    <div class="seg small" role="group" aria-label="단계">${S.map((s, i) => `<button data-lv="${i}" data-of="${k.id}" class="${i === lv ? "on" : ""}">${s[0]}</button>`).join("")}</div>${k.hiit || k.run || lv === 2 ? `<p class="safe-note">⚠️ 준비운동을 마친 뒤, 지도자가 있을 때 해요. 어지럽거나 가슴이 아프면 바로 멈추고 말해요.</p>` : ""}<div class="row"><button class="btn primary big" data-start="${k.id}">▶ 소리 들으며 시작</button></div></div>` : ""}</article>`; }).join("");
  const T = db.test[who || "_"] || {}; $("ftTest").innerHTML = TEST.map(([k, n, u]) => { const h = T[k] || [], a = h[h.length - 1], b = h[h.length - 2]; return `<li><label for="t-${k}"><b>${n}</b><small>${a ? `지난 기록 ${a[1]}${u}${b ? ` (그전보다 ${a[1] - b[1] >= 0 ? "+" : ""}${+(a[1] - b[1]).toFixed(1)})` : ""}` : "아직 없어요"}</small></label><input type="number" id="t-${k}" data-test="${k}" min="0" max="999" inputmode="numeric"><span>${u}</span></li>`; }).join("");
}
document.addEventListener("click", (e) => {
  const q = (a) => e.target.closest(`#fitScr [${a}]`); let b;
  if ((b = q("data-kind"))) { open = open === b.dataset.kind ? "" : b.dataset.kind; render(); return; }
  if ((b = q("data-start"))) return start(b.dataset.start, () => O.done("fit", b.dataset.start));
  if ((b = q("data-lv"))) { const w = O.who() || "_"; (db.lv[w] = db.lv[w] || {})[b.dataset.of] = +b.dataset.lv; keep(); render(); return; }
  if ((b = q("data-gear"))) { const g = b.dataset.gear; db.gear = db.gear.includes(g) ? db.gear.filter((x) => x !== g) : [...db.gear, g]; keep(); render(); return; }
  if ((b = q("data-feel"))) { const f = +b.dataset.feel, w = O.who() || "_", { id, lv } = ask; const n = Math.max(0, Math.min(2, lv + f)); (db.lv[w] = db.lv[w] || {})[id] = n; ask = null; keep(); render(); $("ftAsk").hidden = false; $("ftAsk").innerHTML = `<p>${f > 0 && n > lv ? "다음에는 한 단계 올려서 해 봐요. 힘들면 지도자와 다시 낮춰요." : f < 0 && n < lv ? "다음에는 한 단계 낮춰서 바른 자세로 해요." : f < 0 ? "쉬는 시간을 늘리고, 자세가 무너지기 전에 멈춰요." : "다음에도 같은 단계로 해요."}</p>`; }
});
$("ftWho").onchange = (e) => { O.setWho(e.target.value); ask = null; render(); };
$("ftSave").onclick = () => { const w = O.who() || "_", T = (db.test[w] = db.test[w] || {}); let n = 0; document.querySelectorAll("#ftTest [data-test]").forEach((i) => { const v = +i.value; if (i.value === "" || !(v >= 0)) return; (T[i.dataset.test] = T[i.dataset.test] || []).push([dayOf(new Date()), v]); n++; }); keep(); render(); $("ftMsg").textContent = n ? "이 기기에 저장했어요. 4주 뒤에 같은 방법으로 다시 재요." : "잰 값을 먼저 적어 주세요."; };
