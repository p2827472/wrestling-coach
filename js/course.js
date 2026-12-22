// 훈련 과정: 처음 온 학생이 1단계부터 따라가는 길 · 오늘 훈련 · 따라 하기 진행기 · 선수별 진도
// 순서는 기본기(자세 → 움직임 → 레벨 낮추기 → 들어가기 → 들기 → 돌아 넣기)에 막기와 바닥 기술을 더한 것. 시간과 횟수는 시작값이며 지도자가 정함
import { DEMOS } from "./figure.js";
const $ = (id) => document.getElementById(id), KEY = "wrcoach.course.v1", esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ── 단계. t: 카메라가 판정하는 기술 / 없으면 스스로 점검. who: solo 혼자, pair 짝과, coach 지도자 옆에서만. s: 스타일(없으면 둘 다)
export const STEPS = [
  { id: "warm", n: "매트 약속과 준비운동", e: "다치지 않게 몸을 데워요", who: "solo", play: "warm", why: "몸이 데워진 뒤에 해야 덜 다쳐요. 매일 이걸로 시작해요.",
    how: ["손톱을 짧게 깎고 시계·목걸이·반지를 빼요", "‘그만’ 소리가 나거나 짝이 매트를 두드리면 바로 놓아요", "아래 단추를 눌러 준비운동을 끝까지 따라 해요"], amt: "매일 8분쯤", bad: ["몸이 차가운데 바로 태클부터 하기", "목을 크게 빙빙 돌리기 → 천천히 앞뒤·옆으로만"],
    ok: ["준비운동을 끝까지 했어요", "멈추는 신호 두 가지를 말할 수 있어요", "손톱과 장신구를 확인했어요"] },
  { id: "fall", n: "안전하게 넘어지기", e: "뒤로 넘어져도 머리를 지켜요", who: "coach", film: "fall", why: "레슬링은 넘어지는 운동이에요. 머리와 손목을 지키는 법을 먼저 배워요.",
    how: ["쪼그려 앉아 턱을 가슴 쪽으로 당겨요", "엉덩이 → 허리 → 등 순서로 둥글게 굴러요", "등이 닿을 때 두 팔 전체로 매트를 쳐요. 손바닥은 아래, 몸 옆 45도", "머리는 끝까지 매트에 닿지 않아요"], amt: "쪼그려 앉아서 10번 → 익숙해지면 서서 5번", bad: ["손을 뒤로 짚기 → 손목과 팔꿈치를 다쳐요", "턱이 들려 뒤통수가 닿기"],
    ok: ["10번 모두 머리가 매트에 안 닿았어요", "손을 뒤로 짚지 않았어요", "지도자에게 보여 주고 확인받았어요"] },
  { id: "stance", n: "기본자세", e: "무릎을 굽히고 낮게 서기", who: "solo", t: "stance", why: "모든 공격과 수비가 이 자세에서 나와요." , amt: "30초 × 3번", bad: ["허리만 숙이기 → 무릎을 굽혀요", "팔꿈치가 벌어지기"] },
  { id: "step", n: "스텝", e: "낮은 자세 그대로 움직이기", who: "solo", t: "step", why: "멈춰 있으면 잡혀요. 움직이면서도 자세가 무너지지 않아야 해요.", how: ["앞뒤와 좌우로 짧게, 가는 쪽 발부터 옮겨요", "가운데 점을 두고 원을 그리며 돌아요. 가슴은 늘 가운데를 봐요", "팔을 뻗으면 닿을 거리에서 멈추는 연습도 해요"], amt: "30초 × 3번", bad: ["두 발이 모이거나 엇갈리기", "통통 뛰기 → 매트를 미끄러지듯"] },
  { id: "drop", n: "레벨 낮추기", e: "무릎으로 뚝, 엉덩이를 낮추기", who: "solo", t: "drop", why: "태클도 던지기도 엉덩이가 상대보다 낮아야 시작돼요.", amt: "10번 × 3묶음", bad: ["허리만 숙이기", "낮추면서 손이 바닥으로 내려가기"] },
  { id: "tackle", s: "free", n: "태클 들어갔다 돌아오기", e: "낮게 깊이 들어가고 바로 기본자세로", who: "solo", t: "tackle", why: "자유형에서 가장 많이 쓰는 공격이에요. 상대 없이 발과 머리부터 맞춰요.", how: ["레벨을 먼저 낮추고 앞발을 깊이 넣어요", "머리는 들고 가슴은 세워요", "끝나면 멈추지 말고 바로 물러나 기본자세로 돌아와요. 막혔을 때도 똑같이 해요"], amt: "10번 × 3묶음", bad: ["머리를 숙이고 들어가기 → 목을 다쳐요", "멀리서 뛰어들기 → 한 걸음 안에서"] },
  { id: "lockup", s: "greco", n: "허리 잡기 들어가기", e: "상체를 세우고 가슴을 붙이러 들어가기", who: "solo", t: "lockup", why: "그레코로만형은 허리 위만 공격해요. 가까이 붙는 것이 첫걸음이에요.", amt: "10번 × 3묶음", bad: ["허리를 숙여 팔만 뻗기", "멀리서 껴안기"] },
  { id: "hand", n: "손싸움과 거리 두기", e: "잡고 움직여 틈을 만들기", who: "pair", film: "hand", why: "그냥 들어가면 막혀요. 상대의 몸이 서거나 팔이 열린 순간을 만들어요.",
    how: ["기본자세로 마주 서서 두 손을 앞에 둬요", "한 손목을 두 손으로 잡아 옆으로 치우고 한 걸음 옆으로", "한 손은 목덜미, 한 손은 팔꿈치 안쪽을 잡고 짧게 당겼다 놓아요", "상대가 다시 일어서는 순간 레벨을 낮춰요"], amt: "30초씩 5번, 힘은 절반만", bad: ["목을 조르거나 손가락을 꺾기 → 반칙", "당기기만 하고 발이 멈추기"],
    ok: ["발을 멈추지 않고 30초를 했어요", "당긴 뒤 바로 레벨을 낮췄어요", "짝과 역할을 바꿔서도 했어요"], tech: "손싸움과 틈 만들기" },
  { id: "guard", s: "free", n: "손과 머리로 먼저 막기", e: "다리를 잡히기 전에 막기", who: "pair", why: "모든 태클을 스프롤로만 막으면 늦어요. 거리, 손, 머리로 먼저 막고 안 되면 스프롤해요.",
    how: ["짝이 천천히 들어오면 한 걸음 옆으로 빠져 거리를 벌려요", "다가오면 손으로 짝의 어깨나 팔 윗부분을 막아요", "더 들어오면 이마를 짝의 관자놀이 옆에 대고 버텨요. 부딪치지 않게 천천히", "그래도 들어오면 스프롤해요"], amt: "천천히 5번 → 절반 속도로 5번", bad: ["머리끼리 세게 부딪치기 → 바로 멈춰요", "손만 뻗고 발이 멈추기"],
    ok: ["거리, 손, 머리, 스프롤 순서를 말할 수 있어요", "머리를 부딪치지 않았어요", "지도자에게 보여 주고 확인받았어요"] },
  { id: "finish", s: "free", n: "태클 마무리", e: "다리를 잡고 끝까지 넘기기", who: "pair", film: "tackle", why: "들어가기만 하고 끝내지 못하면 점수가 없어요. 싱글레그부터 배우면 쉬워요.",
    how: ["짝은 가만히 서 있고, 나는 다리 한쪽을 가슴에 붙여 안아요", "머리는 짝의 옆구리에 붙이고 등을 세워요", "발을 돌려 원을 그리며 걸어 짝의 남은 발을 무너뜨려요", "넘어지면 다리를 놓지 말고 바로 위로 올라가 눌러요"], amt: "좌우 5번 × 3묶음", bad: ["머리를 바깥으로 떨어뜨려 목이 눌리기", "넘기고 나서 멈추기"],
    ok: ["머리가 짝 옆구리에 붙어 있었어요", "넘긴 뒤 3초 동안 눌렀어요", "지도자에게 보여 주고 확인받았어요"], tech: "싱글레그 태클" },
  { id: "under", s: "greco", n: "겨드랑이 밑으로 팔 넣기", e: "팔을 먼저 넣어 몸을 붙이기", who: "pair", film: "lockup", why: "팔이 안쪽에 있는 선수가 상대를 움직여요.",
    how: ["손바닥이 위를 보게 짝의 겨드랑이 밑으로 팔을 넣어요", "내 어깨로 짝의 겨드랑이를 들어 올리고 이마는 짝의 어깨 옆에", "다른 손은 짝의 손목이나 팔꿈치를 잡아요", "좌우를 번갈아 바꾸며 계속 움직여요"], amt: "30초씩 5번, 힘은 절반만", bad: ["팔꿈치가 벌어지기", "허리 아래를 잡기 → 반칙"],
    ok: ["좌우 모두 팔을 넣었어요", "상체를 세운 채 움직였어요", "지도자에게 보여 주고 확인받았어요"], tech: "허리 잡아 넘기기" },
  { id: "sprawl", s: "free", n: "스프롤하고 돌아오기", e: "다리를 뒤로 빼서 막고 바로 기본자세로", who: "solo", t: "sprawl", why: "태클을 막지 못하면 바로 2점을 잃어요.", amt: "10번 × 3묶음", bad: ["엉덩이를 들고 있기", "막고 나서 엎드려 쉬기"] },
  { id: "react", s: "free", n: "반응 스프롤", e: "신호를 보자마자 막기", who: "solo", t: "react", why: "경기에서는 언제 들어올지 몰라요. 눈으로 보고 바로 움직여요.", amt: "10번 × 2묶음", bad: ["신호 전에 미리 움직이기"] },
  { id: "spin", n: "막고 뒤로 돌기", e: "뒤로 돌아 허리를 감아 2점 따기", who: "pair", film: "spin", why: "가장 자주 나오는 득점이에요. 막는 데서 끝내지 않아요.",
    how: ["엎드린 짝의 어깨를 가슴으로 누르고 시작해요", "무릎을 띄운 채 발끝으로 옆으로 돌아요", "짝의 뒤에서 허리를 감고 가슴을 등에 붙여요", "3초 동안 눌러 제압을 마쳐요"], amt: "좌우 5번 × 3묶음", bad: ["무릎을 끌며 돌기", "가슴이 떨어져 틈이 생기기"],
    ok: ["발끝으로 돌았어요", "좌우 모두 했어요", "뒤에서 3초 눌렀어요"], tech: "빽잡기 (뒤로 돌기)" },
  { id: "standup", n: "엎드린 자세에서 일어나기", e: "밑에 깔려도 다시 일어서기", who: "solo", t: "standup", why: "밑에 오래 있으면 굴려져서 계속 점수를 잃어요.", amt: "8번 × 3묶음", bad: ["엉덩이부터 들기", "일어나서 꼿꼿이 서 있기"] },
  { id: "par", n: "엎드려서 버티기", e: "굴려지지 않고 막기", who: "pair", why: "바닥에서는 한 번 굴려질 때마다 2점을 잃어요. 일어나는 것만큼 버티는 법도 중요해요.",
    how: ["배와 엉덩이를 매트에 붙이고 팔과 다리를 넓게 벌려요", "짝이 허리를 감으면 감긴 쪽으로 엉덩이를 눌러 붙여요", "팔꿈치는 몸에 붙여 팔을 내주지 않아요", "짝의 힘이 풀리면 손으로 밀며 다시 일어날 준비를 해요"], amt: "10초 버티기 × 6번, 짝은 절반 힘", bad: ["팔을 뻗어 짚기 → 팔꿈치를 다쳐요", "목으로 버티기"],
    ok: ["10초를 세 번 버텼어요", "팔을 뻗어 짚지 않았어요", "지도자에게 보여 주고 확인받았어요"] },
  { id: "roll", n: "옆굴리기", e: "허리를 감아 옆으로 굴려 2점 따기", who: "coach", film: "roll", why: "한 번 넘긴 뒤 점수를 이어 가는 기술이에요. 막는 법도 함께 배워요.",
    how: ["짝의 갈비뼈 아래를 두 팔로 감고 가슴을 붙여요", "엉덩이를 짝 옆으로 붙여 넣어요", "팔이 아니라 다리로 매트를 밀며 옆으로 굴러요", "막는 사람은 배를 매트에 붙이고 팔다리를 넓게 벌려요"], amt: "좌우 5번 × 2묶음, 천천히", bad: ["머리로 매트를 짚기 → 목을 다쳐요", "갈비뼈를 세게 조이기만 하기"],
    ok: ["머리로 버티지 않았어요", "막는 자세도 해 봤어요", "지도자에게 보여 주고 확인받았어요"], tech: "옆굴리기 (거트 렌치)" },
  { id: "lift", n: "고급: 들기와 돌아 넣기", e: "다른 단계를 모두 마친 뒤에", who: "coach", why: "큰 기술의 바탕이에요. 이 단계에서는 던지지 않고 자세만 익혀요.",
    how: ["들기: 가슴을 붙이고 엉덩이를 짝보다 낮춘 뒤, 등을 세우고 무릎을 펴 발만 살짝 띄워요. 바로 내려놓아요", "돌아 넣기: 한 발을 짝 앞에 놓고, 다른 발을 뒤로 돌려 등을 돌려요", "엉덩이를 짝의 배 밑에 넣고 멈춰요. 넘기지 않아요"], amt: "각각 5번 × 2묶음, 몸무게가 비슷한 짝과", bad: ["허리를 굽힌 채 들기", "혼자 또는 친구끼리 던져 보기"],
    ok: ["등을 세우고 들었어요", "끝까지 내려 주었어요", "지도자가 옆에서 봐 주었어요"], tech: "업어치기 · 엉치걸기" },
  { id: "chain", n: "이어 하기", e: "소리를 듣고 배운 동작을 이어서", who: "solo", play: "chain", why: "경기는 기술 하나로 끝나지 않아요. 막히면 바로 다음 동작이 나와야 해요.",
    how: ["화면을 보지 말고 소리만 들어요", "말이 나오면 바로 움직이고 기본자세로 돌아와요", "짧은 말이 익숙해지면 ‘낮추고, 태클!’처럼 이어진 말에 맞춰요"], amt: "2분 × 2번", bad: ["빨리만 하려다 자세가 무너지기", "지친 채로 계속하기"],
    ok: ["이어 하기 2분을 마쳤어요", "매번 기본자세로 돌아왔어요", "고칠 점 하나를 정했어요"] },
  { id: "spar", n: "조건 스파링", e: "공격만, 막기만 정해 놓고 겨루기", who: "pair", why: "소리에 반응하는 것과 진짜 상대는 달라요. 조건을 정해 안전하게 시작해요.",
    how: ["한 사람은 공격만, 한 사람은 막기만 30초", "엎드린 자세에서 시작해 20초 버티거나 일어나기", "손싸움만으로 30초, 상대를 움직이게 하기", "끝나면 잘된 것 하나, 고칠 것 하나를 서로 말해요"], amt: "30초 × 6번, 사이에 1분 쉬기", bad: ["처음부터 힘으로 이기려 하기", "몸무게 차이가 큰 짝과 하기"],
    ok: ["조건 두 가지를 했어요", "‘그만’에 바로 멈췄어요", "지도자가 옆에서 봐 주었어요"], tech: "스파링 · 경기 장면" },
];
export const EASY = Object.fromEntries(STEPS.filter((s) => s.t).map((s) => [s.t, s.e]));

// ── 따라 하기 묶음: [이름, 하는 법, 초]
const R = {
  warm: { n: "준비운동", list: [["매트 돌며 가볍게 뛰기", "숨이 조금 찰 만큼만. 방향을 한 번 바꿔요", 90], ["무릎 높이 · 뒤꿈치 차기", "20초씩 번갈아요", 40], ["옆으로 뛰기", "낮은 자세로 좌우 왕복", 30], ["어깨 돌리기", "앞으로 크게, 뒤로 크게", 30], ["엉덩이 관절 풀기", "한 발씩 앞으로 크게 디디고 몸통 돌리기", 40], ["곰 걸음", "손과 발로 걷기. 무릎은 매트에서 살짝 띄워요", 30], ["새우 빼기", "등을 대고 누워 발로 밀며 엉덩이 빼기", 40], ["앞구르기 · 옆구르기", "턱을 당기고 어깨로 둥글게", 40], ["목 버티기", "손바닥으로 이마·뒤통수·옆머리를 밀고 목은 버텨요. 방향마다 8초, 아프면 멈춰요", 40], ["엉덩이 들기", "누워서 엉덩이를 천천히 올렸다 내리기", 30], ["기본자세 스텝", "마지막은 레슬링 자세로 앞뒤·좌우", 40]] },
  cool: { n: "정리운동", list: [["천천히 걷기", "숨이 가라앉을 때까지", 60], ["엉덩이 앞쪽 늘리기", "한쪽 무릎을 꿇고 앞으로. 좌우 20초씩", 40], ["허벅지 뒤쪽 늘리기", "앉아서 발끝 쪽으로, 등은 곧게. 좌우 20초씩", 40], ["가슴과 어깨 늘리기", "벽에 팔을 대고 몸을 돌리기. 좌우 20초씩", 40], ["등 둥글게 · 펴기", "네발 자세에서 천천히", 30], ["누워서 숨 고르기", "4초 들이쉬고 6초 내쉬기", 40]] },
};
const CALLS = { free: ["스텝!", "낮추고!", "태클!", "스프롤!", "낮추고, 태클!", "태클, 다시 기본자세!", "스프롤, 뒤로 돌기!", "왼쪽!", "오른쪽!"], greco: ["스텝!", "낮추고!", "가슴 붙이기!", "팔 넣기!", "낮추고, 허리 잡기!", "왼쪽!", "오른쪽!", "다시 기본자세!"] };
const WEEK = [["월", "배우기", "새 단계 하나 + 지난 단계 복습"], ["화", "힘", "당기는 힘 또는 다리 힘 + 스텝·레벨 낮추기"], ["수", "짝 연습", "손싸움 · 마무리 · 뒤로 돌기"], ["목", "바닥", "일어나기 · 옆굴리기 + 미는 힘"], ["금", "경기처럼", "경기 체력 + 조건 스파링 + 내 영상 보기"], ["토", "쉬거나 가볍게", "걷기 · 늘리기"], ["일", "쉬는 날", "몸이 강해지는 시간이에요"]];
const MATCH = [["일주일 전", ["새 기술은 그만, 가장 자신 있는 공격 하나와 막기 하나만 다듬어요", "체급과 몸무게는 지도자·보호자와 함께 확인해요. 굶거나 물을 끊지 않아요"]], ["하루 전", ["경기복 · 신발 · 수건 · 물 · 여벌 옷을 챙겨요", "훈련은 가볍게, 평소 시각에 자요"]], ["경기 날", ["먹어 본 음식만, 물은 조금씩 자주", "경기 20분쯤 전에 준비운동을 다시 해서 땀이 살짝 나게", "첫 30초에 할 것 하나만 정해요. 예: ‘낮게, 손목 먼저’"]], ["경기 뒤", ["악수하고 상대 지도자에게도 인사해요", "잃은 점수를 ‘스파링 점수판’에 적고 ‘내 약점’에서 다음 연습을 골라요"]]];
const WHO = { solo: ["혼자", "solo"], pair: ["짝과 · 지도자와", "pair"], coach: ["지도자 옆에서만", "coach"] };

let O = null, db = {}, open = null, P = null, plans = {}, ED = null; const PKEY = "wrcoach.plan.v1"; try { plans = JSON.parse(localStorage.getItem(PKEY) || "{}") || {}; } catch {}
try { db = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
const mine = () => (db[O.who() || "_"] = db[O.who() || "_"] || { done: {}, chk: {}, best: {} });
const ORDER = ["warm", "stance", "step", "drop", "tackle", "lockup", "sprawl", "react", "standup", "chain", "fall", "hand", "guard", "under", "finish", "spin", "par", "roll", "spar", "lift"];
export const list = () => STEPS.filter((s) => !s.s || s.s === O.style()).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
const isMat = (s) => s.who !== "solo", solo = () => list().filter((s) => !isMat(s)), mat = () => list().filter(isMat);
// 판정 단계는 ‘한 판의 70% 이상을 별 3개’로 통과. 예전 기록도 인정
const NEED = 0.7, MIN = { stance: 5, step: 5 };
const ahead = (d, n) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return x; };
// ── 다시 해 보기 시험: 배운 다음 날부터, 시범과 조언 없이 다섯 번. 잘 기억하면 일주일 뒤에 한 번 더
export const RV = 5;
function due() { const m = mine(), L = m.last || {}, V = m.rv || {}, now = day(); return solo().filter((s) => s.t && L[s.t] && L[s.t].d < now && (!V[s.t] || V[s.t].d < L[s.t].d || (V[s.t].ok && ahead(V[s.t].d, 7) <= new Date()))).filter((s) => !V[s.t] || V[s.t].d < now).sort((a, b) => (L[a.t].d < L[b.t].d ? 1 : -1))[0] || null; }
export function review(t, pass, n) {
  const m = mine(), was = m.last && m.last[t] ? m.last[t].r : null, now = n ? Math.round((pass / n) * 100) : 0, ok = n >= RV && now >= NEED * 100; if (n < 3) return { ok: false, text: "세 번 이상 해야 시험 결과를 남겨요" };
  m.rv = m.rv || {}; m.rv[t] = { d: day(), ok, now, was }; m.rvs = [...(m.rvs || []), { t, d: day(), was, now, ok }].slice(-60); keep();
  return { ok, now: ok, text: `다시 해 보기: ${was != null ? `지난번 ${was}% → ` : ""}오늘 ${now}%. ${ok ? "몸이 기억하고 있어요! 일주일 뒤에 한 번 더 확인해요" : "괜찮아요, 아직 익히는 중이에요. 시범을 보고 다시 연습해요"}` };
}
// ── 지도자 확인: 카메라가 볼 수 없는 것은 지도자의 눈으로
const LV = [, ["배우는 중", "배"], ["더 반복", "반"], ["실전에서 써요", "실"]];
const lvOf = (id) => ((mine().lv || {})[id] || {}).v || 0;
export const dump = () => db;
export function take(x) { // 받은 것에서 아직 없는 것만 더함
  if (!x || typeof x !== "object") return; const D = (v) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v), N = (v) => clampN(v, 0, 100), J = (t) => Object.hasOwn(O.names, t);
  for (const [w, m] of Object.entries(x).slice(0, 200)) { if (w === "__proto__" || !m || typeof m !== "object") continue; const q = (db[w.slice(0, 20)] = db[w.slice(0, 20)] || { done: {}, chk: {}, best: {} }); for (const s of STEPS) { const i = s.id; if (D(m.done?.[i]) && !q.done[i]) q.done[i] = m.done[i]; if (Array.isArray(m.chk?.[i]) && !q.chk[i]) q.chk[i] = m.chk[i].slice(0, 6).map(Boolean); if (m.best?.[i] > (q.best[i] || 0)) q.best[i] = N(m.best[i]); const l = m.lv?.[i]; if (l && [1, 2, 3].includes(l.v) && D(l.d) && !(q.lv?.[i]?.d >= l.d)) (q.lv = q.lv || {})[i] = { v: l.v, d: l.d }; }
    for (const [t, l] of Object.entries(m.last || {})) if (J(t) && l && D(l.d) && !(q.last?.[t]?.d >= l.d)) (q.last = q.last || {})[t] = { d: l.d, r: N(l.r) };
    for (const l of Array.isArray(m.rvs) ? m.rvs.slice(-60) : []) if (l && J(l.t) && D(l.d) && !(q.rvs || []).some((z) => z.t === l.t && z.d === l.d)) { const r = { t: l.t, d: l.d, was: l.was == null ? null : N(l.was), now: N(l.now), ok: !!l.ok }; (q.rvs = q.rvs || []).push(r); if (!(q.rv?.[l.t]?.d >= l.d)) (q.rv = q.rv || {})[l.t] = r; } if (q.rvs) q.rvs.sort((a, b) => (a.d < b.d ? -1 : 1)); }
  keep();
}
export const forget = (n) => { delete db[n]; keep(); delete plans[n]; savePlans(); };
export const openStep = (id) => { open = id; render(); const c = $("st-" + id); if (c) c.scrollIntoView({ block: "start" }); };
// 기록 화면과 보고서: 시험과 지도자 확인
export function growth(w) {
  const m = db[w || "_"] || {}, V = (m.rvs || []).slice(-6).reverse(), L = STEPS.filter((s) => m.lv && m.lv[s.id]);
  return (V.length ? `<h3>다시 해 보기 시험</h3><ul class="gr-list">${V.map((x) => `<li><b>${esc(O.names[x.t])}</b><span>${x.was != null ? x.was + "% → " : ""}${x.now}%</span><em class="${x.ok ? "ok" : ""}">${x.ok ? "기억해요" : "익히는 중"}</em><small>${esc(x.d.slice(5))}</small></li>`).join("")}</ul>` : "") + (L.length ? `<h3>지도자 확인</h3><ul class="gr-list">${L.map((s) => `<li><b>${esc(s.n)}</b><em class="lv${m.lv[s.id].v}">${LV[m.lv[s.id].v][0]}</em><small>${esc(m.lv[s.id].d.slice(5))}</small></li>`).join("")}</ul>` : "");
}
const passed = (s) => { const m = mine(); if (m.done[s.id]) return true; if (!s.t || !O.who()) return false; const r = O.history(O.who()).find((x) => x.type === s.t && x.n >= (MIN[s.t] || 5) && x.pass / x.n >= NEED); if (r) { m.done[s.id] = r.at.slice(0, 10); keep(); } return !!r; };
const next = () => solo().find((s) => !passed(s)) || null, nextMat = () => mat().find((s) => !passed(s)) || null; // 혼자 할 때는 혼자 할 수 있는 것만 권함
const day = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export function init(o) { O = o; }
// 연습 한 판이 끝났을 때: 이 단계를 통과했는지
export function result(t, pass, n) {
  tick1("go", t); const s = list().find((x) => x.t === t); if (!s) return null; const m = mine(), was = passed(s), rate = n ? pass / n : 0, i = solo().indexOf(s) + 1; m.best[s.id] = Math.max(m.best[s.id] || 0, Math.round(rate * 100));
  if (n >= 3) (m.last = m.last || {})[t] = { d: day(), r: Math.round(rate * 100) }; const ok = n >= (MIN[t] || 5) && rate >= NEED; if (ok && !was) m.done[s.id] = day(); keep(); const nx = next();
  return { now: ok && !was, ok: ok || was, text: ok && !was ? `혼자 훈련 ${i}단계 통과!${nx ? ` 다음은 ‘${nx.n}’` : " 혼자 하는 단계를 모두 마쳤어요"}` : was ? `혼자 훈련 ${i}단계는 이미 통과했어요` : `혼자 훈련 ${i}단계: 별 3개가 70% 이상이면 통과 (지금 ${Math.round(rate * 100)}%)` };
}
// 홈의 띠
export function band() {
  const L = solo(), M = mat(), d = L.filter(passed).length, nx = next(); $("cbTitle").textContent = nx ? `${L.indexOf(nx) + 1}단계 · ${nx.n}` : "혼자 하는 단계를 모두 마쳤어요!"; $("cbSub").textContent = nx ? nx.e : "이제 매트에서 지도자와 이어 가요"; $("cbBar").innerHTML = bar(L, nx); $("cbCount").textContent = `혼자 ${d}/${L.length} · 매트 ${M.filter(passed).length}/${M.length}`; if (plan()) { const p = plan(), n = planLeft(); $("cbTitle").textContent = n ? `선생님이 정한 훈련 ${n}가지 남음` : "오늘 훈련을 모두 마쳤어요!"; $("cbSub").textContent = p.memo || "눌러서 차례대로 해요"; } $("cbGo").textContent = d ? "오늘 훈련 이어서 하기" : "오늘 훈련 시작";
}
const bar = (L, nx) => L.map((s) => `<i class="${passed(s) ? "on" : s === nx ? "now" : ""}"></i>`).join("");
// 시작 창의 큰 칸
export function quick() { const L = solo(), nx = next(), d = L.filter(passed).length; $("qfSmall").textContent = d ? `혼자 하는 훈련 ${d}/${L.length}` : "처음이라면"; $("qfTitle").textContent = !nx ? "오늘 훈련 하기" : d ? `${L.indexOf(nx) + 1}단계 · ${nx.n}` : "1단계부터 차근차근"; $("qfGo").textContent = d ? "이어서 하기" : "시작하기"; if (plan()) { $("qfSmall").textContent = "선생님이 정한"; $("qfTitle").textContent = "오늘 훈련"; } }
export function render() {
  if (!O || !$("crList")) return; const L = solo(), M = mat(), nx = next(), nm = nextMat(), d = L.filter(passed).length, m = mine(), who = O.who();
  const sel = $("crWho"); sel.replaceChildren(new Option("이름 없이 하기", ""), ...O.players().map((n) => new Option(n, n))); sel.value = who;
  $("crHead").innerHTML = `<div class="cr-prog"><b>${d}<small> / ${L.length}단계 · 매트에서 ${M.filter(passed).length} / ${M.length}</small></b><div class="cb-bar">${bar(L, nx)}</div></div>`;
  if (open === null) open = nx ? nx.id : "";
  $("crList").innerHTML = `<h2 class="cr-group">혼자 하는 훈련<small>카메라와 소리로 연습해요</small></h2>` + L.map((s, i) => card(s, i, nx, m)).join("") + `<h2 class="cr-group mat">매트에서 지도자와<small>짝과 몸이 닿는 기술이에요. 지도자가 있을 때만 해요</small></h2>` + M.map((s, i) => card(s, i, nm, m)).join(""); $("crList").querySelectorAll("[data-fig]").forEach((b) => O.demo(b, b.dataset.fig, { label: b.dataset.label + " 시범 그림" }));
  const rv = due(); $("crRv").hidden = !rv; if (rv) $("crRv").innerHTML = `<small>다시 해 보기 시험</small><b>‘${esc(rv.n)}’, 몸이 기억할까요?</b><p>시범과 조언 없이 ${rv.t === "stance" || rv.t === "step" ? "15초" : RV + "번"}만 해 봐요. 지난번 ${m.last[rv.t].r}%</p><button class="btn primary" data-rv="${rv.t}">시험 보기</button>`;
  const pl = plan(); $("crTodayT").textContent = pl ? "선생님이 정한 오늘 훈련" : "오늘 훈련"; $("plOpen").textContent = pl ? "훈련 고치기" : "선생님이 정하기"; $("crMemo").hidden = !(pl && pl.memo); $("crMemo").textContent = pl ? pl.memo : ""; $("crToday").innerHTML = pl ? planHtml(pl) : today(nx).map(([a, b, c, act], i) => `<li><i>${i + 1}</i><span><b>${esc(a)}</b><small>${esc(b)}</small></span><em>${c}</em>${act ? `<button class="btn small${i ? "" : " primary"}" ${act}>${i ? "열기" : "시작"}</button>` : ""}</li>`).join("");
}
function card(s, i, nx, m) {
  const on = open === s.id, ok = passed(s), [wn, wc] = WHO[s.who], best = m.best[s.id], ck = m.chk[s.id] || [];
  return `<article class="cr-step${ok ? " ok" : ""}${s === nx ? " now" : ""}${on ? " open" : ""}" id="st-${s.id}"><button class="cr-top" data-open="${s.id}" aria-expanded="${on}"><i>${ok ? "✓" : i + 1}</i><span><b>${esc(s.n)}</b><small>${esc(s.e)}</small>${lvOf(s.id) ? `<q class="lv${lvOf(s.id)}">지도자: ${LV[lvOf(s.id)][0]}</q>` : ""}</span><em class="w-${wc}">${wn}</em></button>` + (on ? `<div class="cr-body">
    ${DEMOS[s.t || s.film] ? `<div class="fig big" data-fig="${s.t || s.film}" data-label="${esc(s.n)}"></div>` : ""}<p class="cr-why">${esc(s.why)}</p>
    ${s.who === "coach" ? `<p class="safe-note">⚠️ 지도자가 바로 옆에 있을 때만 해요. 혼자 또는 친구끼리 하지 않아요.</p>` : s.who === "pair" ? `<p class="safe-note">⚠️ 지도자에게 먼저 배운 뒤, 지도자가 보는 데서 짝과 해요.</p>` : ""}
    ${s.how ? `<h3>이렇게 해요</h3><ol class="cr-how">${s.how.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}
    <div class="cr-two"><div><h3>얼마나</h3><p>${esc(s.amt)}</p></div><div><h3>자주 하는 실수</h3><ul>${s.bad.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div></div>
    ${s.t ? `<h3>통과하려면</h3><p>한 판에서 <b>열 번 중 일곱 번</b> 별 3개${best ? ` <span class="muted">(지금까지 최고 ${best}%)</span>` : ""}</p><div class="row"><button class="btn primary big" data-go="${s.t}">📷 연습하고 자세 확인하기</button></div>`
      : `<h3>통과하려면</h3><div class="cr-chk">${s.ok.map((x, k) => `<label><input type="checkbox" data-chk="${s.id}" data-k="${k}"${ck[k] ? " checked" : ""}> <span>${esc(x)}</span></label>`).join("")}</div><div class="row">${s.play ? `<button class="btn primary big" data-play="${s.play}">▶ 따라 하기 시작</button>` : ""}${s.tech ? `<button class="btn${s.play ? "" : " primary"}" data-ask="${esc(s.tech)}">🎬 내 영상으로 확인</button>` : ""}</div>`}
    ${s.play ? "" : `<div class="cr-lv"><h3>지도자 확인</h3><div class="seg" role="group" aria-label="지도자 확인">${[1, 2, 3].map((k) => `<button type="button" data-lv="${k}" data-id="${s.id}" class="${lvOf(s.id) === k ? "on" : ""}" aria-pressed="${lvOf(s.id) === k}">${LV[k][0]}</button>`).join("")}</div><p class="muted">선수가 하는 것을 직접 보고 지도자가 눌러요. 다시 누르면 지워져요.</p></div>`}
    ${ok ? `<p class="saved-note">${esc(m.done[s.id])}에 통과했어요</p>` : ""}</div>` : "") + `</article>`;
}
// 오늘 훈련: 준비운동 → 복습 → 오늘 배울 것 → 이어 하기 → 정리
function today(nx) {
  const L = solo(), nm = nextMat(), old = L.filter((s) => passed(s) && s.t), m = mine(), rev = old.sort((a, b) => (m.done[a.id] < m.done[b.id] ? -1 : 1))[new Date().getDate() % Math.max(1, old.length)], out = [["준비운동", "몸을 데우고 목과 어깨까지", "8분", 'data-play="warm"']];
  const fm = O.fromMatch(); if (fm) out.push([`경기에서 찾은 것: ${fm.n}`, "경기 돌아보기에서 정했어요", "10분", `data-${fm.k}="${fm.v}"`]);
  const ag = list().find((s) => lvOf(s.id) === 2); if (ag) out.push([`더 반복: ${ag.n}`, "지도자가 더 해 보라고 했어요", "10분", ag.t ? `data-go="${ag.t}"` : `data-open="${ag.id}"`]);
  if (rev && rev !== nx && rev !== ag && rev !== due()) out.push([`복습: ${rev.n}`, "지난번보다 하나라도 더", "5분", `data-go="${rev.t}"`]);
  if (nx && nx.id !== "warm") out.push([`오늘 배울 것: ${nx.n}`, nx.amt, "15분", nx.t ? `data-go="${nx.t}"` : `data-open="${nx.id}"`]); else if (nx) { const s = L.find((x) => x.t === "stance"); out.push([`오늘 배울 것: ${s.n}`, s.amt, "15분", 'data-go="stance"']); }
  if (nm && nm !== ag) out.push([`지도자가 있다면: ${nm.n}`, "매트에서 짝과 함께", "10분", `data-open="${nm.id}"`]); out.push(["이어 하기", "소리에 맞춰 혼자서", "2분", 'data-play="chain"'], [`체력: ${O.fitName(O.fitNext())}`, "소리로 이끌어 줘요", `${O.fitMin(O.fitNext())}분`, `data-fit="${O.fitNext()}"`], ["정리운동", "숨을 고르고 천천히 늘리기", "4분", 'data-play="cool"']); return out;
}
// ── 선생님이 정하는 훈련 ── 선수마다 하나, 없으면 모두에게 정한 것. k: play 따라 하기 / fit 체력 / go 판정 기술 / mat 매트 기술 / coach 내 영상 / own 직접 쓴 것
const JUDGED = () => list().filter((s) => s.t), MAXI = 10;
export const plan = () => plans[O.who() || "_"] || plans["*"] || null;
const doneOf = () => { const m = mine(), p = plan(); if (!p) return {}; if (!m.pd || m.pd.d !== day() || m.pd.p !== p.at) m.pd = { d: day(), p: p.at, c: {} }; return m.pd.c; };
const planTitle = (x) => (x.k === "play" ? { warm: "준비운동", cool: "정리운동", chain: "이어 하기" }[x.v] : x.k === "fit" ? "체력: " + O.fitName(x.v) : x.k === "go" ? O.names[x.v] : x.k === "mat" ? (STEPS.find((s) => s.id === x.v) || {}).n : x.k === "coach" ? "내 영상 찍고 고치기" : x.v) || "";
const amount = (x) => (x.k === "go" ? `${x.c}${x.v === "stance" || x.v === "step" ? "초" : "번"} × ${x.s}` : x.s > 1 ? `${x.s}번 하기` : "1번 하기");
const fits = (x) => x.k !== "go" || JUDGED().some((s) => s.t === x.v);
export function tick1(k, v) { const p = plan(); if (!p) return; const c = doneOf(), i = p.items.findIndex((x, j) => x.k === k && (x.v === v || k === "coach") && (c[j] || 0) < x.s); if (i >= 0) { c[i] = (c[i] || 0) + 1; keep(); } }
const planLeft = () => { const p = plan(), c = doneOf(); return p ? p.items.filter((x, i) => fits(x) && (c[i] || 0) < x.s).length : 0; };
function planHtml(p) {
  const c = doneOf(), n = p.items.filter(fits).length, act = (x) => ({ play: `data-play="${x.v}"`, fit: `data-fit="${x.v}"`, go: `data-go="${x.v}" data-c="${x.c}"`, mat: `data-open="${x.v}"`, coach: `data-ask=""` }[x.k]); let first = true;
  return p.items.map((x, i) => { if (!fits(x)) return ""; const k = Math.min(x.s, c[i] || 0), ok = k >= x.s, f = !ok && first; if (f) first = false; return `<li class="${ok ? "ok" : ""}"><i>${ok ? "✓" : i + 1}</i><span><b>${esc(planTitle(x))}</b><small>${amount(x)}${x.s > 1 ? ` · ${k}번 했어요` : ""}</small></span><em></em>${x.k === "mat" || x.k === "own" ? `<button class="btn small" data-tick="${i}">${ok ? "취소" : "했어요"}</button>` : `<button class="btn small${f ? " primary" : ""}" ${act(x)}>${ok ? "다시" : "시작"}</button>`}</li>`; }).join("") + (n && !planLeft() ? `<li class="all"><i>🏅</i><span><b>오늘 훈련을 모두 마쳤어요!</b><small>물을 마시고 푹 쉬어요</small></span></li>` : "");
}
// 만들기 창
const OPT = () => [["", "더할 훈련 고르기"], ["play:warm", "준비운동"], ...JUDGED().map((s) => ["go:" + s.t, O.names[s.t]]), ["play:chain", "이어 하기"], ...O.fits().map(([i, n]) => ["fit:" + i, "체력: " + n]), ...mat().map((s) => ["mat:" + s.id, "매트: " + s.n]), ["coach:", "내 영상 찍고 고치기"], ["play:cool", "정리운동"], ["own:", "직접 쓰기"]];
const load0 = (w) => { const p = plans[w]; ED = { w, memo: p ? p.memo : "", items: p ? p.items.map((x) => ({ ...x })) : [{ k: "play", v: "warm", s: 1 }, { k: "play", v: "cool", s: 1 }] }; };
function edit() {
  const s = $("plWho"); s.replaceChildren(new Option("모든 선수", "*"), ...O.players().map((n) => new Option(n, n))); s.value = ED.w; $("plMemo").value = ED.memo; $("plAdd").replaceChildren(...OPT().map(([v, n]) => new Option(n, v))); $("plDel").hidden = !plans[ED.w];
  $("plList").innerHTML = ED.items.map((x, i) => `<li><span>${x.k === "own" ? `<input type="text" maxlength="40" value="${esc(x.v)}" data-own="${i}" aria-label="훈련 이름" placeholder="예: 로프 3번">` : `<b>${esc(planTitle(x))}</b>`}${x.k === "go" ? `<label>${x.v === "stance" || x.v === "step" ? "초" : "번"} <input type="number" min="3" max="${x.v === "stance" || x.v === "step" ? 120 : 30}" value="${x.c}" data-c="${i}"></label>` : ""}<label>묶음 <input type="number" min="1" max="10" value="${x.s}" data-s="${i}"></label></span><button type="button" data-up="${i}" aria-label="위로"${i ? "" : " disabled"}>↑</button><button type="button" data-rm="${i}" aria-label="빼기">✕</button></li>`).join("");
}
const clampN = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v) || a));
function okItem(x) { // 받은 글이나 저장할 값 확인
  if (!x || typeof x !== "object") return null; const s = clampN(x.s, 1, 10), v = String(x.v ?? "").slice(0, 40); if (x.k === "play" && ["warm", "cool", "chain"].includes(v)) return { k: "play", v, s }; if (x.k === "fit" && O.fits().some((f) => f[0] === v)) return { k: "fit", v, s }; if (x.k === "go" && O.names[v]) return { k: "go", v, s, c: clampN(x.c, 3, v === "stance" || v === "step" ? 120 : 30) };
  if (x.k === "mat" && STEPS.some((q) => q.id === v && q.who !== "solo")) return { k: "mat", v, s }; if (x.k === "coach") return { k: "coach", v: "", s }; if (x.k === "own" && v.trim()) return { k: "own", v: v.trim(), s }; return null;
}
const savePlans = () => { try { localStorage.setItem(PKEY, JSON.stringify(plans)); return true; } catch { return false; } }, plSay = (t) => ($("plMsg").textContent = t);
const pack = (p) => "레슬링훈련:" + btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, memo: p.memo, items: p.items })))); export const unpack = (t) => { const m = /레슬링훈련:\s*([A-Za-z0-9+/=]+)/.exec(t || ""); if (!m) return null; try { const d = JSON.parse(decodeURIComponent(escape(atob(m[1])))), items = (Array.isArray(d.items) ? d.items : []).slice(0, MAXI).map(okItem).filter(Boolean); return items.length ? { memo: String(d.memo || "").slice(0, 80), items } : null; } catch { return null; } };
export function planUI() {
  $("plOpen").onclick = () => { load0(plans[O.who()] ? O.who() : "*"); edit(); plSay(""); $("plText").hidden = true; $("plText").value = ""; $("plDlg").showModal(); }; $("plClose").onclick = () => $("plDlg").close(); $("plWho").onchange = (e) => { load0(e.target.value); edit(); plSay(""); };
  $("plAdd").onchange = (e) => { const [k, v] = e.target.value.split(":"); if (!k) return; if (ED.items.length >= MAXI) { e.target.value = ""; return plSay("하루에 열 가지까지 넣을 수 있어요."); } const x = { k, v: v || "", s: k === "go" ? 3 : 1 }; if (k === "go") x.c = v === "stance" || v === "step" ? 30 : 10; const last = ED.items[ED.items.length - 1]; if (last && last.k === "play" && last.v === "cool" && v !== "cool") ED.items.splice(-1, 0, x); else ED.items.push(x); ED.memo = $("plMemo").value; edit(); };
  $("plList").addEventListener("click", (e) => { const u = e.target.closest("[data-up]"), r = e.target.closest("[data-rm]"); if (!u && !r) return; ED.memo = $("plMemo").value; if (u) { const i = +u.dataset.up; [ED.items[i - 1], ED.items[i]] = [ED.items[i], ED.items[i - 1]]; } else ED.items.splice(+r.dataset.rm, 1); edit(); });
  $("plList").addEventListener("input", (e) => { const d = e.target.dataset; if (d.own) ED.items[d.own].v = e.target.value; if (d.c) ED.items[d.c].c = +e.target.value; if (d.s) ED.items[d.s].s = +e.target.value; });
  $("plSave").onclick = () => { const items = ED.items.map(okItem).filter(Boolean); if (!items.length) return plSay("훈련을 하나 이상 넣어 주세요."); plans[ED.w] = { at: Date.now(), memo: $("plMemo").value.trim().slice(0, 80), items }; if (!savePlans()) return plSay("이 브라우저에는 저장하지 못했어요."); $("plDlg").close(); render(); };
  $("plDel").onclick = () => { delete plans[ED.w]; savePlans(); $("plDlg").close(); render(); };
  $("plCopy").onclick = async () => { const items = ED.items.map(okItem).filter(Boolean); if (!items.length) return plSay("훈련을 하나 이상 넣어 주세요."); const t = pack({ memo: $("plMemo").value.trim().slice(0, 80), items }); $("plText").hidden = false; $("plText").value = t; try { await navigator.clipboard.writeText(t); plSay("복사했어요. 카톡에 붙여 넣으면 학생이 자기 기기에서 불러올 수 있어요."); } catch { $("plText").select(); plSay("아래 글을 길게 눌러 복사하세요."); } };
  $("plPaste").onclick = () => { const b = $("plText"); if (b.hidden || !b.value.trim()) { b.hidden = false; b.value = ""; b.focus(); return plSay("받은 글을 붙여 넣고 ‘받은 훈련 불러오기’를 다시 눌러요."); } const p = unpack(b.value); if (!p) return plSay("이 앱에서 만든 훈련 글이 아니에요."); ED.items = p.items; ED.memo = p.memo; b.value = ""; b.hidden = true; edit(); plSay("불러왔어요. ‘저장’을 누르면 오늘 훈련이 돼요."); };
}
// 다른 화면(체력)에서도 쓰는 따라 하기
export function run(name, L, onfin) { quiet(); P = { id: "", name, L, i: 0, left: L[0][2], on: true, call: 3, onfin }; $("gdDlg").showModal(); O.awake(true); say(); draw(); P.tm = setInterval(tick, 1000); }
// ── 따라 하기 진행기 ──
function play(id) {
  quiet(); const ch = id === "chain"; let L; if (ch) L = [["준비", "기본자세로 서요. 소리가 나오면 바로 움직여요", 5], ["이어 하기", "", 50], ["쉬기", "걸으며 숨 고르기", 20], ["이어 하기", "", 50]]; else { const r = R[id]; L = []; for (let k = 0; k < (r.round || 1); k++) L.push(...r.list); if (L[L.length - 1][0] === "쉬기") L.pop(); }
  P = { id, name: ch ? "이어 하기" : R[id].n, L, i: 0, left: L[0][2], on: true, call: 3 }; $("gdDlg").showModal(); O.awake(true); say(); draw(); P.tm = setInterval(tick, 1000);
}
const say = () => { const x = P.L[P.i], n = P.L[P.i + 1]; if (x[0] === "쉬기") return O.say(n ? `쉬기. 다음은 ${n[0]}` : "쉬기"); O.say(x[0] + (x[1] && x[0] !== "쉬기" ? ". " + x[1] : "")); };
function tick() {
  if (!P || !P.on) return; P.left--; if (P.left <= 3 && P.left > 0) O.beep(660, 0.08);
  if (P.id === "chain" && P.L[P.i][0] === "이어 하기" && P.left > 2 && --P.call <= 0) { const C = CALLS[O.style()]; let c; do c = C[(Math.random() * C.length) | 0]; while (c === P.word); P.word = c; O.say(c); P.call = 3 + ((Math.random() * 2) | 0); }
  if (P.left <= 0) return move(1); draw();
}
function move(d) { const n = P.i + d; if (n < 0) return; if (n >= P.L.length) return finish(); P.i = n; P.left = P.L[n][2]; P.word = ""; P.call = 2; O.beep(988, 0.15); say(); draw(); }
function draw() {
  const x = P.L[P.i], ch = P.id === "chain" && x[0] === "이어 하기", nx = P.L[P.i + 1]; $("gdName").textContent = `${P.name} ${P.i + 1}/${P.L.length}`; $("gdNow").textContent = ch ? P.word || "준비…" : x[0]; $("gdHow").textContent = ch ? "소리에 맞춰 바로 움직이고 기본자세로 돌아와요" : x[1]; $("gdSec").textContent = P.left; $("gdRing").style.setProperty("--p", P.left / x[2]); $("gdDlg").classList.toggle("rest", x[0] === "쉬기"); $("gdNext").textContent = nx ? `다음: ${nx[0]}` : "마지막이에요"; $("gdGo").textContent = P.on ? "⏸ 멈춤" : "▶ 계속";
}
function finish() { const id = P.id, n = P.name, m = mine(), s = STEPS.find((x) => x.play === id); clearInterval(P.tm); P.fin = true; P.on = false; O.beep(1100, 0.25); O.say(`${n} 끝! 수고했어요`); $("gdNow").textContent = `${n} 끝!`; $("gdHow").textContent = "물을 조금 마시고 숨을 골라요. 아픈 곳이 있으면 지도자에게 말해요."; $("gdSec").textContent = "✓"; $("gdNext").textContent = ""; $("gdGo").textContent = "닫기"; if (P.onfin) P.onfin(); else tick1("play", id); if (s) { (m.chk[s.id] = m.chk[s.id] || [])[0] = true; check(s, m); } }
function check(s, m) { const ok = s.ok.every((_, k) => (m.chk[s.id] || [])[k]) || (isMat(s) && lvOf(s.id) === 3); if (ok && !m.done[s.id]) { m.done[s.id] = day(); O.say(`${s.n} 통과!`); } else if (!ok) delete m.done[s.id]; keep(); return ok; }
export function quiet() { if (!P) return; clearInterval(P.tm); P = null; O.awake(false); const d = $("gdDlg"); if (d.open) d.close(); }

document.addEventListener("click", (e) => {
  const q = (a) => e.target.closest(`#courseScr [${a}], #crBand [${a}]`); let b;
  if ((b = q("data-open"))) { const id = b.dataset.open, same = open === id && b.classList.contains("cr-top"); open = same ? "" : id; render(); const c = $("st-" + id); if (c && !same) c.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
  if ((b = q("data-rv"))) return O.review(b.dataset.rv, b.dataset.rv === "stance" || b.dataset.rv === "step" ? 15 : RV);
  if ((b = q("data-lv"))) { const m = mine(), id = b.dataset.id, v = +b.dataset.lv, s = STEPS.find((x) => x.id === id); m.lv = m.lv || {}; if (lvOf(id) === v) delete m.lv[id]; else m.lv[id] = { v, d: day() }; if (s.ok) check(s, m); keep(); render(); return; }
  if ((b = q("data-tick"))) { const p = plan(), c = doneOf(), i = +b.dataset.tick, x = p.items[i]; c[i] = (c[i] || 0) >= x.s ? 0 : (c[i] || 0) + 1; keep(); render(); return; } if ((b = q("data-fit"))) return O.fit(b.dataset.fit); if ((b = q("data-go"))) return O.go(b.dataset.go, +b.dataset.c || 0); if ((b = q("data-play"))) return play(b.dataset.play); if ((b = q("data-ask"))) return O.coach(b.dataset.ask);
});
$("crList").addEventListener("change", (e) => { const b = e.target.closest("[data-chk]"); if (!b) return; const m = mine(), id = b.dataset.chk, s = STEPS.find((x) => x.id === id); (m.chk[id] = m.chk[id] || [])[+b.dataset.k] = b.checked; const ok = check(s, m); if (ok) { const nx = next(); open = nx ? nx.id : ""; render(); if (nx) $("st-" + nx.id).scrollIntoView({ block: "center", behavior: "smooth" }); } else if (s === undefined || $("st-" + id).classList.contains("ok")) render(); });
$("crWho").onchange = (e) => { O.setWho(e.target.value); open = null; render(); }; $("crAdd").onclick = () => O.addPlayer(() => { open = null; render(); });
$("gdGo").onclick = () => { if (!P || P.fin) { quiet(); render(); return; } P.on = !P.on; draw(); }; $("gdPrev").onclick = () => P && !P.fin && move(-1); $("gdSkip").onclick = () => P && !P.fin && move(1); $("gdClose").onclick = () => { quiet(); render(); }; $("gdDlg").addEventListener("close", () => { if (P) { quiet(); render(); } });
$("crWeek").innerHTML = WEEK.map(([a, b, c]) => `<li><b>${a}</b><span><strong>${b}</strong>${c}</span></li>`).join(""); $("crMatch").innerHTML = MATCH.map(([a, L]) => `<div><h3>${a}</h3><ul>${L.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("");
