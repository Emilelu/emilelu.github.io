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
