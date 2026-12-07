// 进度导出／导入：把本机的 lpn.v1 变成可携带的 JSON，换设备时合并不覆盖
(() => {
  const box = document.getElementById("tx");
  if (!box || !window.SRS) return;
  const btnExp = document.getElementById("tx-exp");
  const file = document.getElementById("tx-file");
  const btnImp = document.getElementById("tx-imp");
  const tip = document.getElementById("tx-tip");
  const say = (t) => { if (tip) tip.textContent = t; };

  const stamp = () => new Date().toISOString().slice(0, 10);
  const store = window.localStorage;

  btnExp?.addEventListener("click", () => {
    const st = SRS.load(store);
    const data = JSON.stringify(st, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `语言笔记进度-${stamp()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    say(`已导出 ${Object.keys(st.items || {}).length} 课的进度。`);
  });

  btnImp?.addEventListener("click", () => file?.click());

  file?.addEventListener("change", async () => {
    const f = file.files && file.files[0];
    if (!f) return;
    try {
      const incoming = JSON.parse(await f.text());
      if (!incoming || typeof incoming !== "object" || typeof incoming.items !== "object") {
        say("这个文件不像进度备份（缺少 items 字段），没有改动本机数据。");
        return;
      }
      const local = SRS.load(store);
      const merged = SRS.merge(local, incoming);
      SRS.save(store, merged);
      const n = Object.keys(merged.items || {}).length;
      say(`已合并：本机现有 ${n} 课的进度，页面即将刷新。`);
      setTimeout(() => location.reload(), 900);
    } catch (e) {
      say("读取失败：文件不是合法 JSON。");
    } finally {
      file.value = "";
    }
  });
})();
