// 한 번 열어 본 뒤에는 인터넷이 없어도 열리게 함. 화면과 코드는 새것을 먼저, 그림과 인식 파일은 저장해 둔 것을 먼저 씀
const V = "wrcoach-0.10.0", CORE = ["./", "index.html", "config.js", "css/style.css", "css/wrestling.css", "css/federation.css", "css/device.css", "css/rules.css", "js/app.js", "manifest.webmanifest"], OUT = ["cdn.jsdelivr.net", "storage.googleapis.com"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(V).then((c) => Promise.allSettled(CORE.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("wrcoach-") && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
const put = (r, x) => { if (x.ok && x.status === 200) { const y = x.clone(); caches.open(V).then((c) => c.put(r, y)).catch(() => {}); } return x; };
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url), mine = u.origin === location.origin; if (r.method !== "GET" || r.headers.has("range") || !(mine || OUT.includes(u.hostname)) || /\.mp4$/.test(u.pathname)) return;
  const big = !mine || /\/(media|icons|lib|models)\//.test(u.pathname);
  e.respondWith(big ? caches.match(r).then((h) => h || fetch(r).then((x) => put(r, x))) : fetch(r).then((x) => put(r, x)).catch(() => caches.match(r, { ignoreSearch: true }).then((h) => h || (r.mode === "navigate" ? caches.match("index.html") : Response.error()))));
});
