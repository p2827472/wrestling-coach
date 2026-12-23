// 카메라 · 관절 인식 (판정기)
// 다른 파일은 아래 함수(createPose, startCamera, stopCamera, runLoop)만 씁니다.
// runLoop가 매 장면 onFrame(사람별 관절 33개 목록, 시각(초))을 불러 줍니다.
//
// 관절 인식 프로그램(MediaPipe Pose Landmarker, Apache 2.0)은
//  1) 이 묶음 안의 lib/mediapipe 폴더에 있으면 그것을 쓰고, 없으면 인터넷(jsDelivr)에서 받습니다.
//  2) 모델 파일은 models/pose_landmarker_lite.task가 있으면 그것을, 없으면 구글 서버에서 받습니다.
// 학교 인터넷에서 외부 주소가 막힐 때를 대비한 순서입니다.

const TASKS_VERSION = "1.3.0";
const LOCAL_LIB = new URL("../lib/mediapipe", import.meta.url).href;
const CDN_LIB = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}`;
// quality: "lite"(빠르게) | "full"(정확하게: 멀리 있는 학생도 잘 잡음, 조금 느림)
const LOCAL_MODEL = (q) => new URL(`../models/pose_landmarker_${q}.task`, import.meta.url).href;
const B64_MODEL = (q) => new URL(`../models/pose_model_${q}.js`, import.meta.url).href;
const CDN_MODEL = (q) => `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${q}/float16/1/pose_landmarker_${q}.task`;

async function loadLib() {
  try {
    const mod = await import(`${LOCAL_LIB}/vision_bundle.mjs`);
    return { mod, base: LOCAL_LIB };
  } catch (e) {
    console.warn("묶음 안 관절 인식 프로그램이 없어 인터넷에서 받습니다", e);
    return { mod: await import(`${CDN_LIB}/vision_bundle.mjs`), base: CDN_LIB };
  }
}

// 모델 고르기: ① 묶음 안 .task 파일 ② 글자로 바꾼 모델(models/pose_model_*.js, 미리보기 주소용) ③ 구글 서버
async function pickModel(q) {
  try {
    const r = await fetch(LOCAL_MODEL(q), { method: "HEAD", cache: "no-store" });
    if (r.ok) return { modelAssetPath: LOCAL_MODEL(q) };
  } catch { /* 없음 */ }
  try {
    const m = await import(B64_MODEL(q));
    const bin = atob(m.default), buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return { modelAssetBuffer: buf };
  } catch { /* 없음 */ }
  return { modelAssetPath: CDN_MODEL(q) };
}

export async function createPose(cfg, quality = cfg.pose.model) {
  const { mod, base } = await loadLib();
  const { PoseLandmarker, FilesetResolver } = mod;
  const fileset = await FilesetResolver.forVisionTasks(`${base}/wasm`);
  const model = await pickModel(quality === "full" ? "full" : "lite");
  const opts = (delegate) => ({
    // 버퍼는 시도마다 새로 복사 (GPU 실패 뒤 CPU로 다시 만들 때 대비)
    baseOptions: { ...model, ...(model.modelAssetBuffer ? { modelAssetBuffer: model.modelAssetBuffer.slice() } : {}), delegate },
    runningMode: "VIDEO",
    numPoses: cfg.pose.numPoses,
    minPoseDetectionConfidence: cfg.pose.minDetection,
    minPosePresenceConfidence: cfg.pose.minPresence,
    minTrackingConfidence: cfg.pose.minTracking,
  });
  try {
    return await PoseLandmarker.createFromOptions(fileset, opts("GPU"));
  } catch (e) {
    console.warn("GPU로 시작하지 못해 CPU로 바꿉니다", e);
    return await PoseLandmarker.createFromOptions(fileset, opts("CPU"));
  }
}

let currentStream = null;

export async function startCamera(video, facing, cfg) {
  stopCamera(video);
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("NO_CAMERA_API");
  }
  currentStream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: facing, width: { ideal: cfg.camera.width }, height: { ideal: cfg.camera.height }, frameRate: { ideal: 30, max: 30 } },
    audio: false,
  });
  video.srcObject = currentStream;
  video.muted = true;
  video.playsInline = true;
  await video.play();
  return currentStream;
}

export function stopCamera(video) {
  if (currentStream) currentStream.getTracks().forEach((t) => t.stop());
  currentStream = null;
  if (video) video.srcObject = null;
}

// 새 장면이 올 때마다 관절 인식 → onFrame(people, tSeconds)
// timeFn: 판정에 쓸 시각(초). 카메라는 실제 시각, 찍은 영상은 영상 속 시각(느리게 틀어도 동작 시간이 맞게)
export function runLoop(video, landmarker, onFrame, timeFn = null) {
  let running = true;
  let lastVideoTime = -1;
  let lastTs = 0;
  const tick = () => {
    if (!running) return;
    if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      let ts = performance.now();
      if (ts <= lastTs) ts = lastTs + 1; // 시각은 반드시 늘어나야 함
      lastTs = ts;
      let people = [];
      try {
        const res = landmarker.detectForVideo(video, ts);
        people = res && res.landmarks ? res.landmarks : [];
        // 실제 거리 좌표(3차원)도 같이 붙여 둠: 정면 촬영 판정(드리블)에 씀
        if (res && res.worldLandmarks) people.forEach((p, i) => { p.world = res.worldLandmarks[i] || null; });
      } catch (e) {
        console.warn("관절 인식 오류", e);
      }
      try { onFrame(people, timeFn ? timeFn() : ts / 1000); } catch (e) { console.warn("한 장면을 건너뜀", e); } // 한 장면의 오류로 연습이 멈추지 않게
    }
    schedule();
  };
  // 카메라를 바꿔 끼워도 멈추지 않도록 화면 갱신 주기에 맞춰 계속 확인
  const schedule = () => requestAnimationFrame(tick);
  schedule();
  return () => { running = false; };
}
