// 统计页：从本机 SRS 状态 + courses.json 算完成度、连续天数、逾期与档位分布
(() => {
  const S = window.SRS;
  const BASE = window.__BASE || "";
  if (!S) return;
  const load = () => { try { return JSON.parse(localStorage.getItem(S.KEY)) || S.empty(); } catch (e) { return S.empty(); } };
  const st = load();
  const items = st.items || {};
  const DAY = 86400000;
  const LABELS = { "ja-grammar": "日语 2.0 语法", "ja-classical": "古日语（延伸）", "ja-other": "日语其他",
    "en-toeic": "英语·托业", ielts: "英语·雅思", ling: "语言学通识" };

  const el = (id) => document.getElementById(id);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  const now = Date.now();
  const doneCount = Object.values(items).filter((i) => i.done).length;
  const dueCount = S.due(st).length;

  fetch(BASE + "/courses.json").then((r) => r.json()).then((c) => {
    const rows = [];
    let totalAll = 0, doneAll = 0;
    for (const t of c.tracks) {
      if (t.id === "meta" || t.id === "ja-legacy") continue;
      const ids = t.units.flatMap((u) => u.lessons.map((l) => l.id));
      const d = ids.filter((id) => items[id] && items[id].done).length;
      totalAll += ids.length; doneAll += d;
      rows.push({ id: t.id, n: ids.length, d, p: pct(d, ids.length) });
    }
    const max = Math.max(1, ...rows.map((r) => r.n));
    el("tracks").innerHTML = rows.map((r) => `
      <div class="st-row"><a class="st-name" href="${BASE}/path/${r.id}/">${LABELS[r.id] || r.id}</a>
      <div class="st-bar"><i style="width:${r.p}%"></i></div>
      <span class="st-num">${r.d}/${r.n}</span></div>`).join("");

    el("kpi").innerHTML = `
      <div class="kpi"><b>${doneAll}</b><span>已读课</span></div>
      <div class="kpi"><b>${totalAll}</b><span>总课数</span></div>
      <div class="kpi"><b>${st.streak || 0}</b><span>连续天数</span></div>
      <div class="kpi"><b>${dueCount}</b><span>今日到期</span></div>`;

    // 档位分布
    const boxes = [0, 0, 0, 0, 0];
    for (const i of Object.values(items)) boxes[Math.min(i.box || 0, 4)]++;
    const bmax = Math.max(1, ...boxes);
    el("boxes").innerHTML = boxes.map((n, i) => `
      <div class="st-row"><span class="st-name">第 ${i + 1} 档 · ${S.LADDER ? S.LADDER[i] : [1, 3, 7, 16, 35][i]} 天</span>
      <div class="st-bar"><i style="width:${pct(n, bmax)}%"></i></div><span class="st-num">${n}</span></div>`).join("");

    // 逾期
    const od = [0, 0, 0, 0];
    for (const d of S.due(st)) {
      od[d.overdueDays <= 0 ? 0 : d.overdueDays <= 3 ? 1 : d.overdueDays <= 7 ? 2 : 3]++;
    }
    el("overdue").innerHTML = ["今天", "逾期 1–3 天", "逾期 4–7 天", "逾期 8 天+"].map((label, i) => `
      <div class="st-row"><span class="st-name">${label}</span>
      <div class="st-bar"><i style="width:${pct(od[i], Math.max(1, ...od))}%"></i></div><span class="st-num">${od[i]}</span></div>`).join("");

    // 最近 14 天
    const days = st.days || {};
    const cells = [];
    for (let k = 13; k >= 0; k--) {
      const d = new Date(now - k * DAY).toISOString().slice(0, 10);
      const n = days[d] || 0;
      cells.push(`<span class="cell${n ? " on" : ""}" title="${d}：${n} 次">${n || ""}</span>`);
    }
    el("heat").innerHTML = cells.join("");


    // 今天该做什么：有到期先复习，否则接着上一课的下一课
    fetch(BASE + "/order.json").then((r) => r.json()).catch(() => []).then((order) => {
      const nextOne = order.find((o) => !(items[o.slug] && items[o.slug].done));
      const cont = nextOne
        ? `<a class="cta" href="${nextOne.href || BASE + "/l/" + nextOne.slug + "/"}">继续：${nextOne.title}</a>`
        : `<span class="cta done">全部读完了 🎉</span>`;
      el("today").innerHTML = dueCount
        ? `<b>今天先复习 ${dueCount} 课</b><a class="cta" href="${BASE}/review.html">开始复习（${dueCount}）</a><span class="today-alt">${cont}</span>`
        : `<b>今天没有到期的复习</b>${cont}`;
    });

    if (doneAll === 0) {
      const hint = document.createElement("p");
      hint.id = "emptyHint";
      hint.className = "empty";
      hint.innerHTML = '还没有任何进度。去 <a href="' + BASE + '/t/">课程线</a> 挑一条，或从 <a href="' + BASE + '/path/ja-grammar/">日语语法路径</a> 的第一课开始——读完点「完成」，这里就会长出数据。';
      el("kpi").after(hint);
    }
  }).catch((e) => { el("tracks").textContent = "统计加载失败：" + e; });
})();
