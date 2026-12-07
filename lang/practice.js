// 随机练习：题来自各篇「自测」小节，答错把该课打回第一档（box=0）
(() => {
  const S = window.SRS;
  const BASE = window.__BASE || "";
  const host = document.getElementById("pt");
  if (!S || !host) return;
  const load = () => { try { return JSON.parse(localStorage.getItem(S.KEY)) || S.empty(); } catch (e) { return S.empty(); } };
  const save = (st) => { try { localStorage.setItem(S.KEY, JSON.stringify(st)); } catch (e) {} };
  let state = load();
  const today = () => new Date().toISOString().slice(0, 10);

  const buzz = () => {
    state.pt = state.pt && state.pt.day === today() ? state.pt : { day: today(), n: 0 };
    return state.pt.n;
  };

  fetch(BASE + "/practice.json")
    .then((r) => r.json())
    .catch(() => [])
    .then((pool) => {
      const flat = [];
      for (const doc of pool) for (const it of doc.items) flat.push({ slug: doc.id || doc.slug, title: doc.title, url: doc.url, q: it.q, a: it.a });
      if (!flat.length) { host.innerHTML = '<div class="rv-empty"><p>题库还空着：目前只有带「自测」小节的篇目会进池。</p></div>'; return; }

      let queue = [];
      const nextIndex = () => {
        if (!queue.length) queue = flat.map((_, i) => i).sort(() => Math.random() - 0.5);
        return queue.pop();
      };

      const render = () => {
        const item = flat[nextIndex()];
        const n = buzz();
        host.innerHTML = `<div class="rv-card">
<p class="rv-k">今日已练 ${n} 题 · 题库 ${flat.length} 题</p>
<p class="pt-q">${item.q}</p>
<p class="rv-m">来自 <a href="${item.url || BASE + "/" + item.slug + ".html"}">${item.title}</a></p>
<div class="rv-btns"><button class="btn" data-act="show">显示答案</button><button class="btn ghost" data-act="skip">换一题</button></div>
<div class="pt-a" hidden><p>${item.a}</p>
<div class="rv-btns"><button class="btn" data-act="ok">记得</button><button class="btn ghost" data-act="no">不记得</button></div></div>
</div>`;
        host.querySelector('[data-act="skip"]').addEventListener("click", render);
        host.querySelector('[data-act="show"]').addEventListener("click", () => {
          host.querySelector(".pt-a").hidden = false;
          host.querySelector('[data-act="show"]').hidden = true;
        });
        host.querySelector('[data-act="ok"]').addEventListener("click", () => {
          state = S.review(state, item.slug, true); buzz(); state.pt.n++; save(state); render();
        });
        host.querySelector('[data-act="no"]').addEventListener("click", () => {
          state = S.review(state, item.slug, false); buzz(); state.pt.n++; save(state); render();
        });
      };
      render();
    });
})();
