// 十分钟单元：速查 → 自测 → 下一个，带 10 分钟倒计时
(() => {
  const S = window.SRS;
  const BASE = window.__BASE || "";
  const host = document.getElementById("ten");
  if (!S || !host) return;
  const load = () => { try { return JSON.parse(localStorage.getItem(S.KEY)) || S.empty(); } catch (e) { return S.empty(); } };
  const save = (st) => { try { localStorage.setItem(S.KEY, JSON.stringify(st)); } catch (e) {} };
  let state = load();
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
<h2 class="rv-t"><a href="${BASE}/${u.slug}.html">${u.title}</a></h2>
<pre class="ten-quick">${u.quick.replace(/</g, "&lt;")}</pre>
<div class="ten-q"><strong>自测</strong>　${u.q}</div>
${shown ? `<div class="pt-a"><p>${u.a}</p><div class="rv-btns"><button class="btn" data-act="ok">记得</button><button class="btn ghost" data-act="no">不记得</button></div></div>`
        : `<div class="rv-btns"><button class="btn" data-act="show">开始答题</button><button class="btn ghost" data-act="skip">跳过</button></div>`}
</div>`;
        if (!timer) timer = setInterval(tick, 1000);
        const q = (sel) => host.querySelector(sel);
        if (q('[data-act="show"]')) q('[data-act="show"]').addEventListener("click", () => { phase = "answer"; render(); });
        if (q('[data-act="skip"]')) q('[data-act="skip"]').addEventListener("click", () => { i += 1; phase = "read"; render(); });
        if (q('[data-act="ok"]')) q('[data-act="ok"]').addEventListener("click", () => { state = S.review(state, u.slug, true); save(state); done += 1; i += 1; phase = "read"; render(); });
        if (q('[data-act="no"]')) q('[data-act="no"]').addEventListener("click", () => { state = S.review(state, u.slug, false); save(state); done += 1; i += 1; phase = "read"; render(); });
      };
      render();
    });
})();
