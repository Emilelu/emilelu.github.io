/* 间隔复习调度（Leitner 五档）＋ 学习进度状态，纯函数，便于单测与跨端复用。
   状态存在 localStorage 的一个 JSON 里，导出/导入即跨设备同步。 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.SRS = api;
})(typeof self !== "undefined" ? self : this, function () {
  const DAY = 86400000;
  // 档位 0..4 → 间隔天数；答对升档，答错回 0
  const LADDER = [1, 3, 7, 16, 35];
  const KEY = "lpn.v1";

  const empty = () => ({ v: 1, items: {}, streak: 0, lastDay: "", days: {}, pt: { n: 0 } });

  const dayOf = (ts) => new Date(ts).toISOString().slice(0, 10);

  /** 记录一次复习：ok 表示这次真的想起来了 */
  function review(state, slug, ok, now = Date.now()) {
    const s = clone(state);
    const it = s.items[slug] || { box: 0, reps: 0, lapses: 0, last: 0, next: 0 };
    if (ok) {
      it.box = Math.min(it.box + 1, LADDER.length - 1);
      it.reps += 1;
    } else {
      it.box = 0;
      it.lapses += 1;
      it.reps += 1;
    }
    it.last = now;
    it.next = now + LADDER[it.box] * DAY;
    if (!it.done) it.done = now;   // 在十分钟/练习里答过题，就算「学过」，要排进复习队列
    s.items[slug] = it;
    return touch(s, now);
  }

  /** 标记完成/取消完成（读完一课的“做过”状态，与复习分开） */
  function markDone(state, slug, done = true, now = Date.now()) {
    if (typeof done === "number") { now = done; done = true; }   // 容错：markDone(st, slug, 时间戳)
    const s = clone(state);
    const it = s.items[slug] || { box: 0, reps: 0, lapses: 0, last: 0, next: 0 };
    it.done = done ? now : 0;
    if (done && !it.next) it.next = now + LADDER[0] * DAY; // 读完当天就进复习队列
    s.items[slug] = it;
    return touch(s, now);
  }

  /** 今天到期的课（含从没排过的已完成课） */
  function due(state, now = Date.now()) {
    return Object.entries(state.items)
      .filter(([, it]) => it.done && it.next && it.next <= now)
      .sort((a, b) => a[1].next - b[1].next)
      .map(([slug, it]) => ({ slug, overdueDays: Math.floor((now - it.next) / DAY), box: it.box }));
  }

  /** 今天该学的下一课：取“已排定课程顺序”里第一个未完成的 */
  function nextLesson(state, order, now = Date.now()) {
    for (const slug of order) {
      const it = state.items[slug];
      if (!it || !it.done) return slug;
    }
    return "";
  }

  function stats(state, order, now = Date.now()) {
    const done = order.filter((s) => state.items[s] && state.items[s].done).length;
    const weak = Object.values(state.items).filter((it) => it.done && it.lapses > 0).length;
    return {
      done,
      total: order.length,
      pct: order.length ? Math.round((done / order.length) * 100) : 0,
      dueToday: due(state, now).length,
      streak: state.streak || 0,
      weak,
    };
  }

  /** 连续天数：同一天多次活动只算一天 */
  function touch(state, now) {
    const d = dayOf(now);
    if (state.lastDay === d) return state;
    const y = dayOf(now - DAY);
    state.streak = state.lastDay === y ? (state.streak || 0) + 1 : 1;
    state.lastDay = d;
    state.days[d] = (state.days[d] || 0) + 1;
    const keys = Object.keys(state.days).sort();
    while (keys.length > 120) delete state.days[keys.shift()];
    return state;
  }


  /** 读取并迁移：旧 id 的进度按 id-migrate 映射改名（只做一次，写回本地） */
  // store 省略时退回 localStorage：少传一个参数就静默丢进度的坑，已经在真机上踩过一次
  function load(store = (typeof localStorage !== "undefined" ? localStorage : null)) {
    const KEY_ = "lpn.v1";
    let st;
    try { st = JSON.parse(store.getItem(KEY_)) || empty(); } catch (e) { st = empty(); }
    const map = (typeof self !== "undefined" && self.__IDMIG) || {};
    let changed = false;
    // 形状规范化：更早的版本可能没有 items（只有 done 映射），或字段残缺
    if (!st || typeof st !== "object") st = empty();
    if (!st.items || typeof st.items !== "object") { st.items = {}; changed = true; }
    if (st.done && typeof st.done === "object") {
      for (const k of Object.keys(st.done)) {
        const it = st.items[k] || {};
        if (!(typeof it.done === "number" && it.done > 0)) it.done = st.done[k];
        st.items[k] = it; changed = true;
      }
      delete st.done;
    }
    for (const k of Object.keys(st.items)) {
      const it = (st.items[k] && typeof st.items[k] === "object") ? st.items[k] : {};
      for (const f of ["box", "reps", "lapses", "last", "next"]) {
        if (typeof it[f] !== "number" || Number.isNaN(it[f])) { it[f] = 0; changed = true; }
      }
      st.items[k] = it;
    }
    if (!st.migrated) {
      for (const o of Object.keys(map)) {
        const n = map[o];
        if (st.items && st.items[o]) { st.items[n] = st.items[o]; delete st.items[o]; changed = true; }
      }
      st.migrated = 1;
      changed = true;
    }
    if (!st.days || typeof st.days !== "object") { st.days = {}; changed = true; }
    if (typeof st.streak !== "number") { st.streak = 0; changed = true; }
    if (typeof st.lastDay !== "string") { st.lastDay = ""; changed = true; }
    if (!st.pt || typeof st.pt !== "object") { st.pt = { n: 0 }; changed = true; }
    if (typeof st.pt.n !== "number" || Number.isNaN(st.pt.n)) { st.pt.n = 0; changed = true; }
    if (st.v !== 1) { st.v = 1; changed = true; }
    if (changed) { try { store.setItem(KEY_, JSON.stringify(st)); } catch (e) {} }
    return st;
  }


  /** 写回本地 */
  function save(store, st) {
    try { store.setItem(KEY, JSON.stringify(st)); } catch (e) {}
    return st;
  }

  /** 合并两份进度（跨设备导入用）：同一课取“活动更晚”的那份，天数取较大值 */
  function merge(a, b) {
    const out = empty();
    const A = (a && a.items) || {};
    const B = (b && b.items) || {};
    const slugs = new Set([...Object.keys(A), ...Object.keys(B)]);
    for (const k of slugs) {
      const x = A[k], y = B[k];
      if (!y) { out.items[k] = { ...x }; continue; }
      if (!x) { out.items[k] = { ...y }; continue; }
      const newer = (y.last || 0) >= (x.last || 0) ? y : x;
      const older = newer === y ? x : y;
      out.items[k] = {
        box: Math.max(x.box || 0, y.box || 0),
        reps: (x.reps || 0) + (y.reps || 0),
        lapses: Math.max(x.lapses || 0, y.lapses || 0),
        last: Math.max(x.last || 0, y.last || 0),
        next: newer.next || older.next || 0,
        done: Math.max(x.done || 0, y.done || 0),
      };
    }
    const da = (a && a.days) || {}, db = (b && b.days) || {};
    for (const k of new Set([...Object.keys(da), ...Object.keys(db)])) out.days[k] = Math.max(da[k] || 0, db[k] || 0);
    out.streak = Math.max((a && a.streak) || 0, (b && b.streak) || 0);
    out.lastDay = ((a && a.lastDay) || "") > ((b && b.lastDay) || "") ? a.lastDay : (b && b.lastDay) || "";
    out.pt = { n: ((a && a.pt && a.pt.n) || 0) + ((b && b.pt && b.pt.n) || 0) };
    out.v = 1; out.migrated = 1;
    return out;
  }

  const clone = (s) => JSON.parse(JSON.stringify(s));

  return { KEY, LADDER, DAY, empty, load, save, merge, review, markDone, due, nextLesson, stats, dayOf };
});
