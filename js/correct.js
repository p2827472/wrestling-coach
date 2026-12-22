// 고치기 그림: 내 뼈대(흰색) + 고칠 곳(주황) + 바른 위치(초록 점선) + 방향 화살표(노랑)
export const COL = { body: "rgba(255,255,255,.6)", fix: "#f97316", target: "#22c55e", arrow: "#facc15" };
// P: 판정 좌표 → 화면 좌표 함수, k: 몸통 길이 1당 화면 크기
export function drawPicture(ctx, pic, P, lw, k, { body = true } = {}) {
  const line = (a, c, dash = []) => { ctx.setLineDash(dash); ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); a.forEach((p, i) => { const q = P(p); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }); ctx.stroke(); ctx.setLineDash([]); };
  if (body) { pic.lines.forEach((l) => line(l, COL.body)); const h = P(pic.nose); ctx.strokeStyle = COL.body; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(h.x, h.y, k * 0.2, 0, 7); ctx.stroke(); }
  (pic.fix || []).forEach((l) => line(l, COL.fix)); (pic.target || []).forEach((l) => line(l, COL.target, [lw * 1.6, lw * 1.4]));
  for (const [a0, b0] of pic.arrows || []) {
    const a = P(a0), b = P(b0), n = Math.hypot(b.x - a.x, b.y - a.y); if (n < lw * 2) continue;
    const g = Math.atan2(b.y - a.y, b.x - a.x), h = lw * 3.2; ctx.strokeStyle = ctx.fillStyle = COL.arrow; ctx.lineWidth = lw * 0.9;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x - Math.cos(g) * h * 0.6, b.y - Math.sin(g) * h * 0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.x, b.y); for (const s of [-0.45, 0.45]) ctx.lineTo(b.x - h * Math.cos(g + s), b.y - h * Math.sin(g + s)); ctx.closePath(); ctx.fill();
  }
}
export function drawFixCard(canvas, pic, mirror, label) {
  const ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height; ctx.fillStyle = "#0b1222"; ctx.fillRect(0, 0, W, H); if (!pic) return;
  const pts = [pic.nose, { x: pic.nose.x, y: pic.nose.y - 0.3 * pic.torso }, ...pic.lines.flat(), ...(pic.target || []).flat(), ...(pic.arrows || []).flat()], xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0 || 0.1, bh = Math.max(...ys) - y0 || 0.1, s = Math.min((W * 0.8) / bw, (H * 0.74) / bh), ox = (W - bw * s) / 2, oy = (H * 0.92 - bh * s) / 2;
  drawPicture(ctx, pic, (p) => { const x = ox + (p.x - x0) * s; return { x: mirror ? W - x : x, y: oy + (p.y - y0) * s }; }, Math.max(3, W / 62), pic.torso * s);
  if (label) { ctx.font = `bold ${Math.round(W / 14)}px sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = COL.arrow; ctx.fillText(label, W / 2, H - 12); }
}
