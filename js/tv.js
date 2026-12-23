// 대회 중계(대한레슬링협회 유튜브)와 규정 화면의 탭 · 기술 점수표
import { TECHS } from "./techs.js";
const $ = (id) => document.getElementById(id), all = (s, r = document) => [...r.querySelectorAll(s)];
let framed = false; try { framed = window.top !== window.self; } catch { framed = true; }
// UULV + 채널 번호 = 그 채널의 생중계 목록(최근 것부터). 화면을 새로 만들어 넣어야 뒤로 가기가 꼬이지 않음
function play(b) {
  all("#tvMats button").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
  $("tvOut").href = `https://www.youtube.com/@${b.dataset.h}/streams`; $("tvOut").textContent = `유튜브에서 ${b.textContent} 보기`;
  $("tvBox").hidden = framed; if (framed) return;
  $("tvBox").innerHTML = `<iframe src="https://www.youtube.com/embed/videoseries?list=UULV${b.dataset.ch.slice(2)}&playsinline=1&rel=0" title="${b.textContent} 중계" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
}
$("tvMats").onclick = (e) => { const b = e.target.closest("button"); if (b) play(b); };
export const openTv = () => play($("tvMats").querySelector(".on"));
export const stopTv = () => { $("tvBox").textContent = ""; };

const ruTab = (v) => { all("#ruTabs button").forEach((x) => { x.classList.toggle("on", x.dataset.v === v); x.setAttribute("aria-pressed", x.dataset.v === v); }); all("[data-ru]").forEach((x) => (x.hidden = x.dataset.ru !== v)); };
$("ruTabs").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; ruTab(b.dataset.v); b.scrollIntoView({ inline: "center", block: "nearest" }); const y = $("ruTabs").parentElement.offsetTop; if (scrollY > y) scrollTo(0, y); };
const K = { tk: "넘기기", gr: "굴리기", th: "던지기", df: "막기 · 뒤집기" };
$("ruTech").innerHTML = Object.entries(K).map(([k, n]) => `<h3>${n}</h3><ul class="ru-tech">${TECHS.filter((t) => t.k === k).map((t) => `<li><span><b>${t.n}</b><small>${t.s === "자유형" ? "자유형만" : "자유형 · 그레코"}</small></span><em class="${t.p === "0" ? "z" : ""}">${t.p === "0" ? "0점" : t.p.includes("폴") ? "2점 · 폴" : t.p + "점"}</em></li>`).join("")}</ul>`).join("");
