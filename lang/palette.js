// 命令面板：⌘K / Ctrl+K 唤起，输入即搜（复用 search.json），↑↓ 选择，回车跳转。
(() => {
  const BASE = window.__BASE || "";
  const FIXED = [
    { t: "日语", u: `${BASE}/ja/`, k: "route", r: "ja" },
    { t: "英语", u: `${BASE}/en/`, k: "route", r: "en" },
    { t: "通识", u: `${BASE}/ling/`, k: "route", r: "ling" },
    { t: "资料", u: `${BASE}/lib/`, k: "route", r: "lib" },
    { t: "2.0 与 1.0 对照表", u: `${BASE}/l/gm-00-04/`, k: "map" },
    { t: "首页", u: `${BASE}/`, k: "home" },
    { t: "今日复习 · 工具", u: `${BASE}/review.html`, k: "review" },
    { t: "随机练习 · 工具", u: `${BASE}/practice.html`, k: "practice" },
    { t: "学习统计 · 工具", u: `${BASE}/stats.html`, k: "stats" },
  ];
  const wrap = document.createElement("div");
  wrap.className = "cmdk";
  wrap.hidden = true;
  wrap.innerHTML = `<div class="cmdk-box" role="dialog" aria-modal="true" aria-label="命令面板">
    <input id="cmdk-q" type="text" placeholder="搜课名、小节、正文关键词…（Esc 关闭）" autocomplete="off">
    <ul id="cmdk-list" role="listbox"></ul>
    <p class="cmdk-hint">↑↓ 选择 · Enter 打开 · Esc 关闭</p></div>`;
  document.body.appendChild(wrap);

  const input = wrap.querySelector("#cmdk-q");
  const list = wrap.querySelector("#cmdk-list");
  let docs = null;
  let hits = [];
  let cur = 0;
  let lastFocus = null;

  const norm = (s) => (s || "").toLowerCase();
  const score = (d, q) => {
    const t = norm(d.t), x = norm(d.x);
    let s = 0;
    if (t === q) s += 100;
    if (t.includes(q)) s += 40;
    if (norm(d.d).includes(q)) s += 8;
    if (x.includes(q)) s += 6;
    return s;
  };

  let loading = null;
  const load = () => {
    if (!loading) {
      loading = fetch(`${BASE}/search.json`)
        .then((r) => r.json())
        .catch(() => [])
        .then((list) => { docs = Array.isArray(list) ? list : []; return docs; });
    }
    return loading;
  };


  // 路线页数从 courses.json 现算，避免写死后与实际课数脱节
  const ROUTE_TRACKS = { ja: ["ja-grammar", "ja-classical", "ja-other"], en: ["en", "en-toeic", "ielts"], ling: ["ling"] };
  const NAMES = { ja: "日语", en: "英语", ling: "通识" };
  let counted = false;
  const applyCounts = () => {
    if (counted) return Promise.resolve();
    counted = true;
    return fetch(`${BASE}/courses.json`).then((r) => r.json()).then((c) => {
      const per = {};
      for (const t of c.tracks) per[t.id] = t.units.reduce((n, u) => n + u.lessons.length, 0);
      for (const f of FIXED) {
        if (!f.r) continue;
        const n = (ROUTE_TRACKS[f.r] || []).reduce((k, id) => k + (per[id] || 0), 0);
        if (n) f.t = `${NAMES[f.r]}（${n} 页）`;
      }
    }).catch(() => {});
  };

  const paint = (q) => {
    hits = q ? [] : FIXED.slice();
    if (q) {
      const ql = norm(q);
      hits = (Array.isArray(docs) ? docs : []).map((d) => ({ d, s: score(d, ql) }))
        .filter((r) => r.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 20)
        .map((r) => ({ t: r.d.t, u: r.d.u || `${BASE}/${r.d.s}.html`, k: "lesson" }));
    }
    cur = 0;
    list.innerHTML = hits.length
      ? hits.map((h, i) => `<li role="option" id="cmdk-i${i}" aria-selected="${i === cur}" class="${i === cur ? "on" : ""}" data-i="${i}"><span class="cmdk-k">${h.k}</span>${h.t}</li>`).join("")
      : `<li class="cmdk-none">没有匹配结果</li>`;
  };

  const open = () => {
    lastFocus = document.activeElement;
    wrap.hidden = false;
    document.body.style.overflow = "hidden";
    input.value = "";
    paint("");
    input.focus();
    load().then(() => applyCounts()).then(() => paint(input.value));
  };
  const close = () => {
    wrap.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch {} }
    lastFocus = null;
  };

  const move = (d) => {
    if (!hits.length) return;
    cur = (cur + d + hits.length) % hits.length;
    [...list.children].forEach((li, i) => { li.classList.toggle("on", i === cur); li.setAttribute("aria-selected", String(i === cur)); });
    const on = list.children[cur];
    if (on && on.id) input.setAttribute("aria-activedescendant", on.id);
    const el = list.children[cur];
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
  };
  const go = (i) => {
    const h = hits[i];
    if (h) { location.href = h.u; }
  };

  let timer = 0;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    const q = input.value.trim();
    timer = setTimeout(() => {
      load().then(() => paint(q));
    }, 90);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter") { e.preventDefault(); go(cur); }
    else if (e.key === "Escape") { e.preventDefault(); close(); }
  });
  list.addEventListener("click", (e) => {
    const li = e.target.closest("li[data-i]");
    if (li) go(+li.dataset.i);
  });
  wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); wrap.hidden ? open() : close(); }
    else if (e.key === "Escape" && !wrap.hidden) close();
  });
  const btn = document.getElementById("cmdkopen");
  if (btn) btn.addEventListener("click", open);
  window.__cmdk = { open, close };
})();
