// 复习页：只列到今天为止该复习的课，一屏一课，答完自动下一课。每日上限由 CAP 控制。
(() => {
  const S = window.SRS;
  const BASE = window.__BASE || "";
  const CAP = 12;
  const host = document.getElementById("rv");
  if (!S || !host) return;
  const load = () => { try { return JSON.parse(localStorage.getItem(S.KEY)) || S.empty(); } catch (e) { return S.empty(); } };
  const save = (st) => { try { localStorage.setItem(S.KEY, JSON.stringify(st)); } catch (e) {} };
  let state = load();

  const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const reviewedToday = () => Object.values(state.items || {}).filter((i) => (i.last || 0) >= midnight()).length;

  fetch(BASE + "/units.json")
    .then((r) => r.json())
    .catch(() => [])
    .then((units) => {
      const meta = new Map(units.map((u) => [u.id, { title: u.title, url: u.url }]));
      const titles = new Map([...meta].map(([k, v]) => [k, v.title]));
      const queue = S.due(state)
        .filter((d) => meta.has(d.slug))
        .sort((a, b) => b.overdueDays - a.overdueDays);
      const left = Math.max(0, CAP - reviewedToday());
      const batch = queue.slice(0, left);
      let pos = 0;

      const done = (msg) => {
        host.innerHTML = `<div class="rv-empty"><p>${msg}</p><p class="hint"><a href="${BASE}/">回首页</a></p></div>`;
      };

      const render = () => {
        if (left <= 0 && queue.length) return done(`今天已经复习 ${CAP} 课，够了。剩 ${queue.length} 课明天再来。`);
        if (pos >= batch.length) return done(queue.length ? "这一批复习完了。" : "今天没有到期的课，可以按路线学新课。");
        const cur = batch[pos];
        const it = state.items[cur.slug] || {};
        host.innerHTML = `<div class="rv-card">
<p class="rv-k">${pos + 1} / ${batch.length}${queue.length > batch.length ? `　（今天还剩 ${queue.length - batch.length} 课明天看）` : ""}</p>
<h2 class="rv-t"><a href="${meta.get(cur.slug).url}">${titles.get(cur.slug)}</a></h2>
<p class="rv-m">逾期 ${cur.overdueDays} 天 · 第 ${(it.box || 0) + 1} 档${it.done ? " · 上次 " + new Date(it.last || it.done).toLocaleDateString("zh-CN") : ""}</p>
<ol class="rv-q">
<li>这一课的核心判断，你能用一句话说出来吗？</li>
<li>如果不记得，点开原文，只读「一页速查」和「易错」，别重读全文。</li>
</ol>
<div class="rv-btns"><button class="btn" data-act="ok">记住了</button><button class="btn ghost" data-act="no">忘了</button></div>
</div>`;
        host.querySelector('[data-act="ok"]').addEventListener("click", () => { state = S.review(state, cur.slug, true); save(state); pos++; render(); });
        host.querySelector('[data-act="no"]').addEventListener("click", () => { state = S.review(state, cur.slug, false); save(state); pos++; render(); });
      };
      render();
    });
})();
