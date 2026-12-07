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

  const norm = (s) => s.toLowerCase();

  const score = (doc, q) => {
    const t = norm(doc.t);
    const d = norm(doc.d);
    const x = norm(doc.x || "");
    let s = 0;
    if (t === q) s += 100;
    if (t.includes(q)) s += 40;
    if (d.includes(q)) s += 10;
    let idx = x.indexOf(q);
    if (idx >= 0) {
      s += 5;
      // 出现次数加成（最多 5 次）
      let n = 1;
      while (n < 5 && (idx = x.indexOf(q, idx + q.length)) >= 0) n++;
      s += n;
    }
    return s;
  };

  const snippet = (doc, q) => {
    const x = doc.x || "";
    const i = norm(x).indexOf(q);
    if (i < 0) return "";
    const start = Math.max(0, i - 30);
    return (start ? "…" : "") + x.slice(start, i + q.length + 60) + "…";
  };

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
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || S.empty(); } catch (e) { return S.empty(); } };
  const save = (st) => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const ymd = (ts) => new Date(ts).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
  let state = load();

  // 侧栏：展开当前页所在目录并高亮
  const curPath = decodeURIComponent(location.pathname);
  document.querySelectorAll("nav.side a.pg").forEach((a) => {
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

  // 首页看板
  const board = document.getElementById("board");
  if (board) {
    orderP.then((order) => {
      if (!order.length) return;
      const slugs = order.map((o) => o.slug);
      const st = S.stats(state, slugs);
      const due = S.due(state);
      const nx = S.nextLesson(state, slugs);
      const nxo = order.find((o) => o.slug === nx);
      const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
      set("b-prog", st.done + " / " + st.total);
      set("b-progsub", st.pct + "%" + (st.weak ? " · 薄弱 " + st.weak : ""));
      set("b-due", due.length ? due.length + " 课" : "无");
      set("b-duesub", due.length ? "最早逾期 " + due[0].overdueDays + " 天" : "今天可以按路线学新课");
      set("b-streak", st.streak + " 天");
      if (nxo) {
        set("b-next", nxo.title);
        set("b-nextsub", "第 " + (order.indexOf(nxo) + 1) + " 课 · 第 " + (Math.floor(order.indexOf(nxo) / 3) + 1) + " 周");
        const b = document.getElementById("b-next");
        b.style.cursor = "pointer";
        b.addEventListener("click", () => { location.href = BASE + "/" + nxo.slug + ".html"; });
      } else set("b-next", "全部读完");
      const ex = document.getElementById("b-export");
      if (ex) ex.addEventListener("click", (e) => {
        e.preventDefault();
        const blob = new Blob([JSON.stringify(state, null, 1)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "lpn-progress.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
      const imp = document.getElementById("b-import");
      if (imp) imp.addEventListener("change", async () => {
        const f = imp.files && imp.files[0];
        if (!f) return;
        try {
          const next = JSON.parse(await f.text());
          if (next && next.items) { state = next; save(state); location.reload(); }
        } catch (e) {}
      });
    });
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
  if (!head || !side) return;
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
