// 离线壳：导航请求网络优先（失败回缓存页，再失败回首页/404），其余请求缓存优先、后台更新。
const V = "lang-v14";
const CORE = [
  "./", "./index.html", "./style.css",
  "./app.js", "./srs.js",
  "./md.js", "./transfer.js", "./palette.js", "./stats.js", "./review.js", "./practice.js",
  "./search.json", "./units.json", "./practice.json", "./output.json", "./courses.json",
  "./t/", "./t/ja-grammar/", "./t/ja-classical/", "./t/ja-other/",
  "./t/en/", "./t/en-toeic/", "./t/ielts/", "./t/ling/", "./t/meta/",
  "./path/ja-grammar/", "./path/en-toeic/", "./path/ielts/",
  "./ja/", "./en/", "./ling/", "./lib/",
  "./stats.html", "./manifest.webmanifest", "./icon.svg",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(V)
      .then((c) => c.addAll(CORE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // 页面导航：先网络，断网时回缓存页，再退到首页/404
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).catch(async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        const scope = self.registration.scope;
        return (
          (await caches.match(new URL("./index.html", scope).href)) ||
          (await caches.match(new URL("./404.html", scope).href))
        );
      })
    );
    return;
  }

  // 其余静态资源：缓存优先，命中后后台刷新
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(V).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
