// 造句输出：每课三张卡，草稿存本机，可整包导出
(() => {
  const BASE = window.__BASE || "";
  const root = document.getElementById("op");
  if (!root) return;

  const KEY = (slug, i) => "dsh-out:" + slug + ":" + i;
  let data = [];

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const read = (slug, i) => {
    try { return localStorage.getItem(KEY(slug, i)) || ""; } catch (e) { return ""; }
  };
  const write = (slug, i, v) => {
    try { if (v) localStorage.setItem(KEY(slug, i), v); else localStorage.removeItem(KEY(slug, i)); } catch (e) {}
  };

  const exportAll = () => {
    const out = {};
    for (let k = 0; k < localStorage.length; k++) {
      const key = localStorage.key(k);
      if (key && key.indexOf("dsh-out:") === 0) out[key.slice(8)] = localStorage.getItem(key);
    }
    const blob = new Blob([JSON.stringify({ kind: "output", at: new Date().toISOString(), drafts: out }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "output-drafts.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };

  const render = (slug) => {
    const doc = data.find((d) => d.slug === slug) || data[0];
    if (!doc) { root.innerHTML = "<p>没有可用的输出任务。</p>"; return; }
    const cards = doc.tasks.map((t, i) => {
      const v = read(doc.slug, i);
      const ans = t.answer
        ? `<details class="op-ans"><summary>看参考</summary><p>${esc(t.answer)}</p></details>`
        : `<p class="op-ans hint">开放题，无参考译文；写完回看本课一页速查即可。</p>`;
      return `<section class="op-card">
<div class="op-kind">${esc(t.kind)}</div>
<p class="op-prompt">${esc(t.prompt)}</p>
<textarea class="op-ta" data-slug="${esc(doc.slug)}" data-i="${i}" rows="4" placeholder="用日语写下来…">${esc(v)}</textarea>
${ans}
</section>`;
    }).join("");

    root.innerHTML = `<div class="op-bar">
<select id="op-pick">${data.map((d) => `<option value="${esc(d.slug)}"${d.slug === doc.slug ? " selected" : ""}>${esc(d.title)}</option>`).join("")}</select>
<button id="op-export" type="button">导出全部草稿</button>
<span id="op-count" class="hint"></span>
</div>${cards}`;

    document.getElementById("op-pick").addEventListener("change", (e) => {
      location.hash = e.target.value;
      render(e.target.value);
    });
    document.getElementById("op-export").addEventListener("click", exportAll);

    const count = () => {
      const n = doc.tasks.filter((_, i) => read(doc.slug, i).trim()).length;
      document.getElementById("op-count").textContent = `本课已写 ${n}/${doc.tasks.length}`;
    };
    let timer = 0;
    root.querySelectorAll(".op-ta").forEach((ta) => {
      ta.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(() => { write(ta.dataset.slug, Number(ta.dataset.i), ta.value); count(); }, 250);
      });
    });
    count();
  };

  fetch(BASE + "/output.json").then((r) => r.json()).then((d) => {
    data = d || [];
    render((location.hash || "").replace(/^#/, "") || (data[0] && data[0].slug));
  }).catch(() => { root.innerHTML = "<p>输出任务加载失败。</p>"; });
})();
