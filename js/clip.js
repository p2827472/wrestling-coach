// 방금 한 동작을 짧은 장면 묶음으로 기억 (이 화면의 메모리에만 있고 저장하거나 보내지 않음)
export class ClipBuffer {
  constructor(sec = 8, fps = 14, w = 480) { this.sec = sec; this.gap = 1 / fps; this.w = w; this.c = document.createElement("canvas"); this.reset(); }
  reset() { this.list = []; this.last = -9; }
  push(video, lms, t, world) {
    if (t - this.last < this.gap * 0.9 || !video.videoWidth) return; this.last = t;
    const W = this.w, H = Math.round((video.videoHeight / video.videoWidth) * W), c = this.c; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    c.getContext("2d").drawImage(video, 0, 0, W, H);
    this.list.push({ t, blob: new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.72)), lms: lms ? lms.map((p) => ({ x: p.x, y: p.y, visibility: p.visibility ?? 1 })) : null, world: world ? world.map((p) => ({ x: p.x, y: p.y, z: p.z })) : null });
    while (this.list.length && this.list[0].t < t - this.sec) this.list.shift();
  }
  take(a, b) { return this.list.filter((f) => f.t >= a && f.t <= b); }
}
// 클로드에게 보낼 사진: 얼굴 모자이크 후 JPEG
export async function shots(frames, times, blur) {
  const out = [], used = new Set();
  for (const w of times) {
    if (!frames.length) break; const f = frames.reduce((a, b) => (Math.abs(b.t - w) < Math.abs(a.t - w) ? b : a)); if (used.has(f)) continue; used.add(f);
    const im = await createImageBitmap(await f.blob), c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
    if (blur) { if (!f.lms) continue; face(g, f.lms, c.width, c.height); } // 얼굴 위치를 모르는 장면은 보내지 않음
    out.push({ t: f.t, url: c.toDataURL("image/jpeg", 0.75), blob: await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.75)) });
  }
  return out;
}
function face(g, l, W, H) {
  const T = Math.hypot(((l[11].x + l[12].x - l[23].x - l[24].x) / 2) * W, ((l[11].y + l[12].y - l[23].y - l[24].y) / 2) * H), r = Math.max(18, T * 0.36);
  const pts = [0, 7, 8].map((i) => l[i]), cx = (pts.reduce((a, p) => a + p.x, 0) / 3) * W, cy = (pts.reduce((a, p) => a + p.y, 0) / 3) * H;
  const x = Math.max(0, cx - r), y = Math.max(0, cy - r), w = Math.min(W - x, r * 2), h = Math.min(H - y, r * 2); if (w <= 0 || h <= 0) return;
  const t = document.createElement("canvas"); t.width = t.height = 5; t.getContext("2d").drawImage(g.canvas, x, y, w, h, 0, 0, 5, 5); g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, 5, 5, x, y, w, h); g.imageSmoothingEnabled = true;
}
