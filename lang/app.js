// 极简全文搜索：拉 search.json，前端打分（标题 > 小标题路径 > 正文），输入即出结果
(() => {
  const BASE = window.__BASE || "";
  const input = document.getElementById("q");
  const box = document.getElementById("hits");
  if (!input || !box) return;

  let docs = null;
  let loading = Promise.resolve();

  const load = () => {
    if (!docs) {
      loading = fetch(BASE + "/search.json")
        .then((r) => r.json())
        .then((d) => (docs = d))
        .catch(() => (docs = []));
    }
    return loading;
  };

const FOLD = {"連":"连","読":"读","読":"读","補":"补","動":"动","詞":"词","語":"语","學":"学","漢":"汉","體":"体","讀":"读","單":"单","習":"习","書":"书","點":"点","聲":"声","調":"调","節":"节","說":"说","話":"话","對":"对","現":"现","變":"变","個":"个","這":"这","來":"来","後":"后","時":"时","題":"题","範":"范","圍":"围","場":"场","傳":"传","統":"统","準":"准","備":"备","顔":"颜","歷":"历","遺":"遗","將":"将","們":"们"};
const fold = (s) => String(s).replace(/[連読補動詞語學漢體讀單習書點聲調節說話對現變個這麼來後時題範圍場傳統準備顔歷遺將們]/g, (c) => FOLD[c] || c);
  const norm = (s) => fold(s).toLowerCase();

  // 极短 ASCII 查询（如 "UG"）按词边界匹配，避免 "language" 里的 "ug" 造成噪声
  const shortAscii = (q) => /^[\x20-\x7e]{1,3}$/.test(q);
  const esc = (q) => q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hit = (str, q) => shortAscii(q) ? new RegExp(`(^|[^a-z0-9])${esc(q)}([^a-z0-9]|$)`).test(str) : str.includes(q);
  const count = (str, q) => {
    if (!shortAscii(q)) { let i = str.indexOf(q), n = 0; while (i >= 0 && n < 40) { n++; i = str.indexOf(q, i + q.length); } return n; }
    const re = new RegExp(`(^|[^a-z0-9])${esc(q)}(?=[^a-z0-9]|$)`, "g");
    return (str.match(re) || []).length;
  };

  const score = (doc, q) => {
    const t = norm(doc.t);
    const d = norm(doc.d);
    const x = norm(doc.x || "");
    let s = 0;
    if (t === q) s += 100;
    if (hit(t, q)) s += 40;
    if (hit(d, q)) s += 10;
    const n = Math.min(40, count(x, q));

    // 索引/课表/路线这类导航页不该压过正文页：命中时统一降权
    const META = /^(00|0\.[0-9])|总索引|索引？$|课表地图|学习路线|单元轴|规范与映射|覆盖矩阵|勘误表|核对表|需求原文|散料清单/;
    // 1.0 延伸材料降权：它们是素材，正课（ja-grammar 等）应排在前面
    const trackPenalty = (doc) => (doc.k === "ja-legacy" || /^ja-legacy-|^legacy-/.test(doc.s || "") ? 0.25 : 1);
    const metaPenalty = (doc) => (META.test(norm(doc.t)) ? 0.55 : 1) * trackPenalty(doc);
    if (n) s += 4 + Math.min(12, Math.round(4 * Math.log2(n + 1)));   // 词频对数加权，避免高频页并列
    return Math.round(s * metaPenalty(doc));
  };

  const snippet = (doc, q) => {
    const x = doc.x || "";
    const i = norm(x).indexOf(q);
    if (i < 0) return "";
    const start = Math.max(0, i - 30);
    return (start ? "…" : "") + x.slice(start, i + q.length + 60) + "…";
  };

  // 聚焦就先拉索引：第一次按键不必再等 580KB
  input.addEventListener("focus", () => { load(); }, { once: true });

  let timer = 0;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    const raw = input.value.trim();
    if (!raw) {
      box.innerHTML = "";
      box.classList.remove("open");
      return;
    }
    timer = setTimeout(async () => {
      await load();
      const q = norm(raw);
      const hits = docs
        .map((doc) => ({ doc, s: score(doc, q) }))
        .filter((h) => h.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 12);

      if (!hits.length) {
        box.innerHTML = `<p class="empty">没有匹配「${raw.replace(/[<>&]/g, "")}」的笔记</p>`;
        box.classList.add("open");
        return;
      }
      box.innerHTML = hits
        .map(({ doc }) => {
          const sn = snippet(doc, q);
          return `<a class="hit" href="${BASE}/${doc.s}.html"><span class="ht">${doc.t}</span>
<span class="hd">${doc.d}</span>${sn ? `<span class="hs">${sn}</span>` : ""}</a>`;
        })
        .join("");
      box.classList.add("open");
    }, 120);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      input.value = "";
      box.innerHTML = "";
      box.classList.remove("open");
      input.blur();
      return;
    }
    if (e.key === "Enter") {
      const first = box.querySelector("a.hit");
      if (first) location.href = first.getAttribute("href");
    }
    if (e.key === "ArrowDown") {
      const first = box.querySelector("a.hit");
      if (first) { e.preventDefault(); first.focus(); }
    }
  });

  document.addEventListener("click", (e) => {
    if (!box.contains(e.target) && e.target !== input) {
      box.classList.remove("open");
    }
  });

  // ⌘K / Ctrl+K 聚焦搜索
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      input.focus();
      input.select();
    }
  });
})();

/* 学习闭环：进度、复习调度、侧栏定位。状态只存本机 localStorage，可导出搬运。 */
(() => {
  const S = window.SRS;
  const BASE = window.__BASE || "";
  if (!S) return;
  const KEY = S.KEY;
  const load = () => S.load(localStorage);
  const save = (st) => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const ymd = (ts) => new Date(ts).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
  let state = load();

  // 侧栏：展开当前页所在目录并高亮
  const curPath = decodeURIComponent(location.pathname);
  document.querySelectorAll("nav.side a.navlink, nav.side a.pg").forEach((a) => {
    let ap = "";
    try { ap = decodeURIComponent(new URL(a.href, location.origin).pathname); } catch (e) {}
    if (!ap || ap !== curPath) return;
    a.classList.add("cur");
    a.setAttribute("aria-current", "page");
    for (let p = a.parentElement; p; p = p.parentElement) {
      if (p.tagName === "DETAILS") { p.open = true; p.classList.add("cur-branch"); }
    }
    if (a.scrollIntoView) a.scrollIntoView({ block: "center" });
  });

  // 页内学习条
  const bar = document.querySelector(".study");
  const orderP = fetch(BASE + "/order.json").then((r) => r.json()).catch(() => []);
  if (bar) {
    const slug = bar.dataset.slug;
    const btn = bar.querySelector('[data-act="done"]');
    const rev = bar.querySelector(".rev");
    const meta = bar.querySelector(".meta");
    const cur = () => state.items[slug] || {};
    const paint = () => {
      const i = cur();
      btn.textContent = i.done ? "已读完" : "标记读完";
      btn.classList.toggle("on", !!i.done);
      rev.hidden = !i.done;
      const parts = [];
      if (i.done) parts.push("读完 " + ymd(i.done));
      if (i.next) parts.push((i.next <= Date.now() ? "该复习了（" : "下次 ") + ymd(i.next) + (i.next <= Date.now() ? "）" : ""));
      if (i.box) parts.push("第 " + (i.box + 1) + " 档");
      meta.textContent = parts.join(" · ");
    };
    btn.addEventListener("click", () => { state = S.markDone(state, slug, !cur().done); save(state); paint(); });
    rev.querySelector('[data-act="ok"]').addEventListener("click", () => { state = S.review(state, slug, true); save(state); paint(); });
    rev.querySelector('[data-act="no"]').addEventListener("click", () => { state = S.review(state, slug, false); save(state); paint(); });
    paint();
    orderP.then((order) => { if (!order.some((o) => o.slug === slug)) bar.hidden = true; });
  }

})();


// 注册离线壳（PWA）：只在安全上下文且支持时注册，失败静默
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const base = window.__BASE || "";
    navigator.serviceWorker.register(base + "/sw.js", { scope: base + "/" }).catch(() => {});
  });
}

/* 右侧悬浮目录：滚动高亮当前小节 */
(() => {
  const rail = document.querySelector('.tocrail');
  if (!rail) return;
  const links = [...rail.querySelectorAll('a[data-toc]')];
  if (!links.length) return;
  const heads = links.map((a) => {
    let id = a.getAttribute('href').slice(1);
    try { id = decodeURIComponent(id); } catch {}
    return document.getElementById(id);
  });
  let cur = -1;
  const paint = (i) => {
    if (i === cur) return;
    cur = i;
    links.forEach((a, j) => a.classList.toggle('on', j === i));
    const on = links[i];
    if (on && rail.scrollHeight > rail.clientHeight) {
      const r = on.getBoundingClientRect(), b = rail.getBoundingClientRect();
      if (r.top < b.top + 8 || r.bottom > b.bottom - 8) on.scrollIntoView({ block: 'nearest' });
    }
  };
  const tick = () => {
    const y = window.scrollY + 132;
    let i = 0;
    for (let k = 0; k < heads.length; k++) {
      const h = heads[k];
      if (!h) continue;
      if (h.getBoundingClientRect().top + window.scrollY <= y) i = k;
    }
    paint(i);
  };
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', tick);
  tick();
})();

/* 深浅色切换：默认跟随系统，点一下切成显式主题并记住 */
(() => {
  const btn = document.getElementById("themetoggle");
  const meta = document.getElementById("themecolor");
  const apply = (t) => {
    document.documentElement.dataset.theme = t;
    if (meta) meta.setAttribute("content", t === "dark" ? "#16150f" : "#f6f1e7");
    if (btn) btn.setAttribute("aria-pressed", String(t === "dark"));
  };
  const current = () =>
    document.documentElement.dataset.theme ||
    (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const stored = (() => {
    try { return localStorage.getItem("theme"); } catch { return null; }
  })();
  if (stored === "dark" || stored === "light") apply(stored);
  else if (btn) btn.setAttribute("aria-pressed", String(current() === "dark"));
  btn?.addEventListener("click", () => {
    const next = current() === "dark" ? "light" : "dark";
    apply(next);
    try { localStorage.setItem("theme", next); } catch {}
  });
})();

// 手机端：侧栏默认收起，点页头「目录」展开（≤640px 生效）
(() => {
  const head = document.querySelector("header.top");
  const side = document.querySelector(".shell > .side, .side");
  // 首页/资料/课程线这类页面侧栏是空的，不该给一个点了没反应的「目录」
  if (!head || !side || !side.children.length) return;
  const btn = document.createElement("button");
  btn.className = "sidebtn";
  btn.type = "button";
  btn.textContent = "目录";
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "side");
  side.id = side.id || "side";
  btn.addEventListener("click", () => {
    const open = document.body.classList.toggle("side-open");
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? "收起" : "目录";
  });
  head.insertBefore(btn, head.querySelector(".topnav") || null);
})();

// 路线页（/t/xxx/）把已读的课标出来：读路线图就知道学到哪了
(() => {
  if (!/\/t\/[^/]+\/?$/.test(location.pathname)) return;
  if (!window.SRS || typeof SRS.load !== "function") return;
  const state = SRS.load(localStorage);
  let marked = 0;
  document.querySelectorAll("main a[href*='/l/']").forEach((a) => {
    const m = a.getAttribute("href").match(/\/l\/([^/?#]+)\//);
    if (!m) return;
    const it = state.items && state.items[m[1]];
    if (!it || !it.done) return;
    a.classList.add("lesson-done");
    a.setAttribute("aria-label", `${(a.textContent || "").trim()}（已读）`);
    marked += 1;
  });
  if (marked) document.body.dataset.doneShown = String(marked);
})();
