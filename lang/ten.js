// 十分钟单元：速查 → 自测 → 下一个，带 10 分钟倒计时
(() => {
    // 速查片段是 Markdown：表格渲染成真表格，行内 **粗体**/`代码` 还原，其余保留换行
  function fmtQuick(md) {
    const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const inline = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>");
    const lines = String(md || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const isRow = (l) => l.startsWith("|") && l.endsWith("|");
    const cells = (l) => l.slice(1, -1).split("|").map((c) => c.trim());
    let out = [], i = 0;
    while (i < lines.length) {
      if (isRow(lines[i]) && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1])) {
        const head = cells(lines[i]);
        i += 2;
        const body = [];
        while (i < lines.length && isRow(lines[i])) { body.push(cells(lines[i])); i += 1; }
        out.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
        continue;
      }
      out.push(`<p>${inline(lines[i])}</p>`);
      i += 1;
    }
    return out.join("");
  }

const S = window.SRS;
  const BASE = window.__BASE || "";
  const host = document.getElementById("ten");
  if (!S || !host) return;
  const save = (st) => S.save(localStorage, st);
  let state = S.load(localStorage);   // 统一走 SRS.load：做 id 迁移与结构规范化
  const LIMIT = 600;

  fetch(BASE + "/units.json")
    .then((r) => r.json())
    .catch(() => [])
    .then((units) => {
      if (!units || !units.length) { host.innerHTML = '<div class="rv-empty"><p>还没有可组成单元的篇目：需要同时有「一页速查」和「自测」小节。</p></div>'; return; }
      let i = 0, done = 0, left = LIMIT, timer = null, phase = "read";

      /* 兴趣标签：按标签过滤队列，对应「不感兴趣就分心」 */
      const all = units;
      const tagList = ["全部", ...new Set(all.flatMap((u) => u.tags || []))];
      let activeTag = "全部";
      if (tagList.length > 2) {
        const bar = document.createElement("div");
        bar.className = "tagbar";
        bar.innerHTML = tagList.map((t) => `<button type="button" class="tagchip${t === "全部" ? " on" : ""}" data-tag="${t}">${t}</button>`).join("");
        host.parentNode.insertBefore(bar, host);
        bar.addEventListener("click", (e) => {
          const b = e.target.closest("[data-tag]");
          if (!b) return;
          activeTag = b.dataset.tag;
          bar.querySelectorAll(".tagchip").forEach((x) => x.classList.toggle("on", x.dataset.tag === activeTag));
          units = activeTag === "全部" ? all : all.filter((u) => (u.tags || []).includes(activeTag));
          i = 0; done = 0; phase = "read"; stop(); render();
        });
      }

      const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
      const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

      const tick = () => {
        left -= 1;
        const el = host.querySelector(".ten-clock");
        if (el) el.textContent = mmss(Math.max(0, left));
        if (left <= 0) { stop(); if (host.querySelector(".ten-clock")) host.querySelector(".ten-clock").textContent = "00:00"; }
      };

      const finish = () => {
        stop();
        host.innerHTML = `<div class="rv-empty"><p>时间到，这一轮走了 ${done} 个单元。没走完的下次接着来。</p>
<p class="hint"><a href="${BASE}/review.html">去复习到期课</a> · <a href="${BASE}/">回首页</a></p></div>`;
      };

      const render = () => {
        if (left <= 0) return finish();
        if (i >= units.length) {
          stop();
          host.innerHTML = `<div class="rv-empty"><p>这一轮走了 ${done} 个单元，队列到底了。</p>
<p class="hint"><a href="${BASE}/review.html">去复习到期课</a> · <a href="${BASE}/">回首页</a></p></div>`;
          return;
        }
        const u = units[i];
        const shown = phase === "answer";
        host.innerHTML = `<div class="rv-card">
<p class="rv-k">单元 ${done + 1} / ${units.length} · 剩余 <span class="ten-clock">${mmss(Math.max(0, left))}</span>${shown ? "" : " · 先读速查"}</p>
<h2 class="rv-t"><a href="${u.url || BASE + "/l/" + u.id + "/"}">${u.title}</a></h2>
<div class="ten-quick">${(window.MD ? MD.quick : fmtQuick)(u.quick)}</div>
<div class="ten-q"><strong>自测</strong>　${u.q}</div>
${shown ? `<div class="pt-a"><p>${u.a}</p><div class="rv-btns"><button class="btn" data-act="ok">记得</button><button class="btn ghost" data-act="no">不记得</button></div></div>`
        : `<div class="rv-btns"><button class="btn" data-act="show">开始答题</button><button class="btn ghost" data-act="skip">跳过</button></div>`}
</div>`;
        if (!timer) timer = setInterval(tick, 1000);
        const q = (sel) => host.querySelector(sel);
        if (q('[data-act="show"]')) q('[data-act="show"]').addEventListener("click", () => { phase = "answer"; render(); });
        if (q('[data-act="skip"]')) q('[data-act="skip"]').addEventListener("click", () => { i += 1; phase = "read"; render(); });
        if (q('[data-act="ok"]')) q('[data-act="ok"]').addEventListener("click", () => { state = S.review(state, u.id || u.slug, true); save(state); done += 1; i += 1; phase = "read"; render(); });
        if (q('[data-act="no"]')) q('[data-act="no"]').addEventListener("click", () => { state = S.review(state, u.id || u.slug, false); save(state); done += 1; i += 1; phase = "read"; render(); });
      };
      render();
    });
})();
