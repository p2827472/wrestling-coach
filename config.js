// =====================================================================
//  판정 기준값 · 설정 (숫자는 모두 여기에서만 고칩니다)
//  - 각도: 도(°) / 길이: 몸통(어깨~엉덩이) 길이를 1로 본 비율 / 시간: 초
//  - 모든 숫자는 "시작값"입니다. 실제 학생을 찍어 본 뒤 지도자가 고쳐 쓰세요.
// =====================================================================
export const VERSION = "0.10.5";

export const CONFIG = {
  defaultLevel: "normal",
  camera: { width: 1280, height: 720, defaultFacing: "user", slowFps: 12 },
  pose: { model: "lite", numPoses: 2, minDetection: 0.5, minPresence: 0.5, minTracking: 0.5, minVisibility: 0.5, smoothFrames: 2 },

  // 기본자세 · 스텝 (정면, 3초마다 한 묶음, 30초 한 판)
  stance: {
    name: "기본자세", badge: "기본자세 완성", cameraDistance: "3~4m", view: "정면", unit: "초", target: 30, blockSeconds: 3,
    stars: { three: 5, two: 3 },
    levels: {
      strict:  { kneeMax: 135, widthMin: 1.3,  crossMin: 0.6, headUpMin: 0.28, armOut: 0.45, passPct: 0.85, levelMax: 0.06 },
      normal:  { kneeMax: 145, widthMin: 1.1,  crossMin: 0.45, headUpMin: 0.20, armOut: 0.6, passPct: 0.75, levelMax: 0.09 },
      lenient: { kneeMax: 155, widthMin: 0.95, crossMin: 0.3, headUpMin: 0.14, armOut: 0.8, passPct: 0.65, levelMax: 0.13 },
    },
  },
  step: {
    name: "신호 스텝", badge: "신호 스텝 완성", cameraDistance: "3~4m", view: "정면", unit: "초", target: 30,
    cueSeconds: 2.6,        // 신호가 바뀌는 간격
    moveMin: 0.3,           // 옆으로 몸통 길이 × 이 값 이상 가면 성공
    dropMin: 0.18,          // '낮춰!'에서 엉덩이가 이만큼 내려가면 성공
  },

  // 레벨 낮추기 (옆에서 촬영, 혼자)
  drop: {
    name: "레벨 낮추기", badge: "레벨 낮추기 완성", cameraDistance: "3~4m", view: "옆", unit: "번", target: 10,
    readySeconds: 0.3, startDrop: 0.14, timeout: 2.5,
    stars: { three: 4, two: 3, must: "depth" },
    levels: {
      strict:  { dropMin: 0.45, leanMax: 42, headMin: 0.22, reachMin: 0.25, downSec: 0.45 },
      normal:  { dropMin: 0.32, leanMax: 52, headMin: 0.14, reachMin: 0.15, downSec: 0.65 },
      lenient: { dropMin: 0.22, leanMax: 62, headMin: 0.06, reachMin: 0.05, downSec: 0.95 },
    },
  },

  // 태클 들어가기 (옆에서 촬영, 상대 없이)
  tackle: {
    name: "태클 들어가기", badge: "태클 진입 완성", cameraDistance: "4~5m", view: "옆", unit: "번", target: 10,
    readySeconds: 0.3, startDrop: 0.2, startMove: 0.35, endSeconds: 0.75,
    stars: { three: 5, two: 3, must: "deep" },
    levels: {
      strict:  { orderSlack: 0.0,  dropMin: 0.45, travelMin: 1.1, headMin: 0.18, leanMax: 48, reachMin: 0.45 },
      normal:  { orderSlack: 0.08, dropMin: 0.32, travelMin: 0.8, headMin: 0.10, leanMax: 58, reachMin: 0.30 },
      lenient: { orderSlack: 0.18, dropMin: 0.22, travelMin: 0.55, headMin: 0.04, leanMax: 68, reachMin: 0.18 },
    },
  },

  // 허리 잡기 들어가기 (그레코로만형, 옆에서 촬영, 상대 없이): 상체를 세운 채 가슴을 붙이러 들어감
  lockup: {
    name: "허리 잡기", badge: "허리 잡기 완성", cameraDistance: "4~5m", view: "옆", unit: "번", target: 10,
    readySeconds: 0.3, startDrop: 0.05, startMove: 0.35, endSeconds: 0.75,
    stars: { three: 4, two: 3, must: "back" },
    levels: {
      strict:  { orderSlack: 9, dropMin: 0.08, travelMin: 0.9, headMin: 0.22, leanMax: 26, reachMin: 0.45 },
      normal:  { orderSlack: 9, dropMin: 0.03, travelMin: 0.65, headMin: 0.15, leanMax: 34, reachMin: 0.32 },
      lenient: { orderSlack: 9, dropMin: -0.05, travelMin: 0.45, headMin: 0.08, leanMax: 42, reachMin: 0.2 },
    },
  },

  // 스프롤 (옆에서 촬영)
  sprawl: {
    name: "스프롤", badge: "스프롤 완성", cameraDistance: "4~5m", view: "옆", unit: "번", target: 10,
    readySeconds: 0.3, startDrop: 0.12, downDrop: 0.45, bottomWindow: 0.9, recoverTimeout: 3,
    stars: { three: 4, two: 3, must: "hips" },
    levels: {
      strict:  { hipMax: 0.42, bodyMin: 150, headMin: 0.14, downSec: 0.6, upSec: 1.2 },
      normal:  { hipMax: 0.58, bodyMin: 138, headMin: 0.06, downSec: 0.8, upSec: 1.7 },
      lenient: { hipMax: 0.75, bodyMin: 125, headMin: 0.0,  downSec: 1.1, upSec: 2.4 },
    },
  },
  // 반응 스프롤: 신호를 보고 스프롤 (판정은 스프롤과 같고 반응 시간을 더 잼)
  react: {
    name: "반응 스프롤", badge: "번개 스프롤", cameraDistance: "4~5m", view: "옆", unit: "번", target: 10,
    waitMin: 1.4, waitMax: 3.8, missSeconds: 2.5,
    reactMax: { strict: 0.5, normal: 0.65, lenient: 0.85 },
    stars: { three: 5, two: 3, must: "hips" },
  },

  // 파테르에서 일어나기 (옆에서 촬영)
  standup: {
    name: "파테르 일어나기", badge: "스탠드업 완성", cameraDistance: "3~4m", view: "옆", unit: "번", target: 8,
    readySeconds: 0.4, readyLean: 50, readyHip: 1.15, upHip: 1.2, afterSeconds: 0.45, timeout: 4,
    stars: { three: 4, two: 3, must: "torso" },
    levels: {
      strict:  { leanMax: 38, stepMin: 0.45, upSec: 1.2, kneeMax: 155, widthMin: 0.35 },
      normal:  { leanMax: 48, stepMin: 0.32, upSec: 1.7, kneeMax: 165, widthMin: 0.22 },
      lenient: { leanMax: 58, stepMin: 0.22, upSec: 2.4, kneeMax: 172, widthMin: 0.12 },
    },
  },

  greco: { kneeAdd: 14 },   // 그레코로만형 기본자세는 조금 더 높아도 됨 (무릎 기준에 더하는 각도)
  introSeconds: 3.4,        // 시작 전에 기술 이름과 점수를 보여 주는 시간
  session: { passStars: 3, passRate: 0.7 },   // 별 3개를 받아야 통과, 한 판의 70% 통과하면 배지
  assess: { high: 80, mid: 50 },               // 수행평가: 가장 좋았던 판의 자세 통과율로 상·중·하
  challenge: { days: 7, stance: 180, tackle: 60, lockup: 60, sprawl: 60, standup: 30 },
  feedback: { showSeconds: 2, repeatForFocus: 3, focusReps: 5, voiceDefault: true },
  colors: { good: "#22c55e", fix: "#f97316", base: "rgba(255,255,255,0.85)" },

  // 스파링 점수판
  board: {
    periods: 2, minutes: 2, restSeconds: 30,   // 15세부·17세부 국제 규칙: 2분 2회전, 휴식 30초
    lead: { free: 10, greco: 8 },              // 기술 우세 점수 차
  },
};
