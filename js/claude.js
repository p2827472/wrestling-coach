// 클로드 피드백: 단추를 누를 때만, 그 동작의 사진 몇 장(얼굴 모자이크)과 판정 숫자를 보냄
// 클로드 아티팩트로 열면 보는 사람의 클로드를 쓰고, 다른 주소에서는 설정에 넣은 열쇠를 씀
const KEY = "wrcoach.claude.v1";
export const MODELS = [["claude-sonnet-5-6", "보통 (권장)"], ["claude-opus-5-6", "자세히 (느리고 비쌈)"], ["claude-haiku-5-5", "가장 빠르게"]];
export function load() { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {} return { key: d.key || "", model: MODELS.some((m) => m[0] === d.model) ? d.model : MODELS[0][0], blur: d.blur !== false }; }
export function save(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} }
let sampler = null; export const builtin = () => !!sampler;
export async function init(cb) { try { const s = window.claude && window.claude.use ? await window.claude.use("sample") : null; if (s && (await s.limits()).images) sampler = s; } catch {} cb(); }
const SYS = `너는 한국 중학교 레슬링부 코치야. 사진은 한 동작을 시간 순서대로 뽑은 장면이고 숫자는 관절 인식으로 잰 값이야. 사진에서 실제로 보이는 것만 근거로 가장 중요한 기술 피드백을 딱 1~2줄로 써. 1줄: 가장 고칠 점과 고치는 방법. 2줄(필요할 때만): 바로 해 볼 짧은 연습. 다칠 수 있는 자세가 보이면 그것을 먼저 말해. 몸무게나 체형 이야기는 하지 마. 쉬운 우리말 "~해요" 말투, 제목·기호 없이.`;
export async function ask(cfg, name, r, imgs) {
  if (!imgs.length) throw "보낼 장면이 없어요. 동작을 한 번 한 뒤 눌러 주세요.";
  const text = `동작: ${name}\n` + r.checks.map((c) => `- ${c.name}: ${c.pass ? "통과" : "고칠 점"}${Number.isFinite(c.value) ? ` (잰 값 ${c.value.toFixed(2)}, 기준 ${c.target})` : ""}`).join("\n") + (r.deepText ? "\n입체 분석: " + r.deepText : "");
  if (sampler) { try { return (await sampler(SYS + "\n\n" + text, { images: imgs.map((i) => i.blob), cache: false })).text.trim(); } catch (e) { throw e && e.code === "rate_limited" ? "지금 요청이 많아요. 잠시 뒤 다시 눌러 주세요." : "클로드가 답하지 못했어요. 허용을 눌렀는지 확인하고 다시 해 주세요."; } }
  if (!cfg.key) throw "클로드 열쇠가 없어요. ⚙️ 설정 → '클로드 피드백'에 넣어 주세요.";
  let res; try {
    res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": cfg.key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
      body: JSON.stringify({ model: cfg.model, max_tokens: 1500, system: SYS, messages: [{ role: "user", content: [...imgs.map((i) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: i.url.split(",")[1] } })), { type: "text", text }] }] }) });
  } catch { throw "인터넷에 연결하지 못했어요. 학교 인터넷에서 막혔을 수 있어요."; }
  if (!res.ok) throw res.status === 401 ? "열쇠가 맞지 않아요. 설정에서 확인해 주세요." : res.status === 429 ? "지금 요청이 많아요. 잠시 뒤 다시 눌러 주세요." : "클로드가 답하지 못했어요. 잠시 뒤 다시 눌러 주세요.";
  return ((await res.json()).content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
}
// AI 심판: 글과 사진 여러 장을 보내고 답 글을 받음
export async function maxImages() { try { return sampler ? (await sampler.limits()).images.maxCount : 6; } catch { return 4; } }
export async function see(cfg, text, blobs) {
  if (sampler) { try { return (await sampler(text, { images: blobs, cache: false, modelTier: "complex" })).text; } catch (e) { throw e && e.code === "rate_limited" ? "지금 요청이 많아요. 잠시 뒤 다시 눌러 주세요." : e && e.code === "not_granted" ? "클로드 사용을 허용해야 판정할 수 있어요." : "클로드가 답하지 못했어요. 잠시 뒤 다시 눌러 주세요."; } }
  if (!cfg.key) throw "클로드 앱에서 이 화면을 열거나, ⚙️ 설정에 클로드 열쇠를 넣어야 판정할 수 있어요.";
  const b64 = (b) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.onerror = no; r.readAsDataURL(b); }), content = []; for (const b of blobs) content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: await b64(b) } }); content.push({ type: "text", text });
  let res; try { res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": cfg.key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" }, body: JSON.stringify({ model: cfg.model, max_tokens: 4000, messages: [{ role: "user", content }] }) }); } catch { throw "인터넷에 연결하지 못했어요. 학교 인터넷에서 막혔을 수 있어요."; }
  if (!res.ok) throw res.status === 401 ? "열쇠가 맞지 않아요. 설정에서 확인해 주세요." : res.status === 429 ? "지금 요청이 많아요. 잠시 뒤 다시 눌러 주세요." : "클로드가 답하지 못했어요. 잠시 뒤 다시 눌러 주세요."; return ((await res.json()).content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
}
