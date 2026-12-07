// 离线壳：静态资源 cache-first，页面与 JSON 下次打开先用缓存、后台更新
const V = "lang-v9";
const CORE = ["./", "./index.html", "./style.css", "./app.js", "./srs.js", "./palette.js", "./stats.js", "./review.js", "./practice.js", "./search.json", "./units.json", "./practice.json", "./output.json", "./courses.json", "./t/", "./t/ja-grammar/", "./t/ja-classical/", "./t/ja-other/", "./t/en-toeic/", "./t/ielts/", "./t/ling/", "./t/meta/", "./path/ja-grammar/", "./path/en-toeic/", "./path/ielts/", "./ja/", "./en/", "./ling/", "./lib/", "./stats.html", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()).catch(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    if (req.mode === "navigate") {
      e.respondWith(fetch(req).catch(() => caches.match(req).then((h) => h || caches.match(new URL("./index.html", self.registration.scope).href).then((x) => x || caches.match(new URL("./404.html", self.registration.scope).href)))));
      return;
    }
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(V).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
