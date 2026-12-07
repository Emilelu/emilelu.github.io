// 题库与速查的轻量渲染：把 Markdown 残留（**粗体**、`代码`、管道表格）还原成 HTML。
// 所有内容先转义再加标记，避免半角尖括号破坏页面。
(() => {
  const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (t) =>
    esc(t)
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");

  // 块级：表格 → <table>，其余行 → <p>
  const quick = (md) => {
    const lines = String(md ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const isRow = (l) => l.startsWith("|") && l.endsWith("|");
    const cells = (l) => l.slice(1, -1).split("|").map((c) => c.trim());
    const out = [];
    let i = 0;
    while (i < lines.length) {
      if (isRow(lines[i]) && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1])) {
        const head = cells(lines[i]);
        i += 2;
        const body = [];
        while (i < lines.length && isRow(lines[i])) { body.push(cells(lines[i])); i += 1; }
        out.push(
          `<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead>` +
            `<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
        );
        continue;
      }
      out.push(`<p>${inline(lines[i])}</p>`);
      i += 1;
    }
    return out.join("");
  };

  window.MD = { esc, inline, quick };
})();
