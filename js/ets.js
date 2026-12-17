/* ============================================================
   WordStreet — ĐỀ ETS TRÊN MÁY (js/ets.js)
   ------------------------------------------------------------
   Làm đề ETS gốc (PDF + mp3 của bạn) ngay trong web: xem đề bên trái,
   tô đáp án bên phải, bấm giờ, nộp bài → tự chấm theo đáp án, quy ra điểm.

   File này CHỈ là code, không chứa đề. Đề + đáp án nằm trong thư mục
   private/ets/ (danh sách ở private/ets/ets-data.js) — thư mục này
   KHÔNG đưa lên GitHub, nên trang chỉ chạy trên máy có thư mục đó
   (mở web bằng file "Chay WordStreet tren may.cmd").

   Kết quả lưu vào dữ liệu học của tài khoản đang đăng nhập (WS.S.ets),
   nên 2 người dùng 2 tài khoản không lẫn điểm của nhau.
   ============================================================ */
(function () {
  "use strict";
  if (!window.WS) return;
  const { $, $$, esc, toast } = WS;
  const BASE = "private/ets/";
  const DRAFT_KEY = "wordstreet_ets_draft";

  // Cấu trúc đề TOEIC: phần → khoảng câu, số lựa chọn (Part 2 chỉ có A–C)
  const PARTS = [
    { p: 1, from: 1, to: 6, sec: "lc" }, { p: 2, from: 7, to: 31, sec: "lc", opts: 3 },
    { p: 3, from: 32, to: 70, sec: "lc" }, { p: 4, from: 71, to: 100, sec: "lc" },
    { p: 5, from: 101, to: 130, sec: "rc" }, { p: 6, from: 131, to: 146, sec: "rc" }, { p: 7, from: 147, to: 200, sec: "rc" }
  ];
  const MINUTES = { lc: 45, rc: 75, full: 120 };
  const MODE_NAME = { lc: "Nghe (LC)", rc: "Đọc (RC)", full: "Cả đề (LC + RC)" };

  // Quy số câu đúng (0–100) ra điểm thang 5–495. Bảng ước lượng phổ biến, sai số khoảng ±20.
  const LC_TABLE = [[0, 5], [10, 35], [20, 90], [30, 145], [40, 200], [50, 255], [60, 310], [70, 365], [80, 420], [90, 475], [95, 495], [100, 495]];
  const RC_TABLE = [[0, 5], [10, 25], [20, 75], [30, 125], [40, 175], [50, 225], [60, 280], [70, 335], [80, 390], [90, 445], [96, 495], [100, 495]];
  function scaled(raw, table) {
    for (let i = 1; i < table.length; i++) {
      const [x1, y1] = table[i - 1], [x2, y2] = table[i];
      if (raw <= x2) return Math.max(5, Math.min(495, Math.round((y1 + (y2 - y1) * (raw - x1) / (x2 - x1)) / 5) * 5));
    }
    return 495;
  }

  const sets = () => window.WS_ETS || [];
  const findTest = (setId, n) => { const s = sets().find((x) => x.id === setId); return s ? { set: s, test: s.tests.find((t) => t.n === +n) } : {}; };
  const fileUrl = (f) => BASE + f.split("/").map(encodeURIComponent).join("/");
  const testKey = (setId, n) => setId + "-" + n;
  function store() { const S = WS.S; if (!S.ets) S.ets = {}; return S.ets; }
  const history = (setId, n) => store()[testKey(setId, n)] || [];

  // Tải danh sách đề (file riêng trên máy). Không có = đang mở bản trên mạng.
  let loadState = "idle", waiters = [];
  function loadData(cb) {
    if (window.WS_ETS || loadState === "missing") return cb();
    waiters.push(cb);
    if (loadState === "loading") return;
    loadState = "loading";
    const s = document.createElement("script");
    s.src = BASE + "ets-data.js?v=" + Date.now();
    s.onload = () => { loadState = "ok"; waiters.splice(0).forEach((f) => f()); };
    s.onerror = () => { loadState = "missing"; waiters.splice(0).forEach((f) => f()); };
    document.head.appendChild(s);
  }

  // ---------- Bài đang làm dở (lưu trong máy, F5 không mất) ----------
  function loadDraft() { try { return JSON.parse(localStorage.getItem(DRAFT_KEY)) || null; } catch (e) { return null; } }
  function saveDraft(d) { try { d ? localStorage.setItem(DRAFT_KEY, JSON.stringify(d)) : localStorage.removeItem(DRAFT_KEY); } catch (e) { /* bỏ qua */ } }

  // ---------- Trang danh sách ----------
  function drawList() {
    const view = $("#view");
    if (!sets().length) {
      view.innerHTML = `
        <div class="page-head"><div><h1>Đề ETS</h1>
          <p>Làm đề ETS gốc (PDF + file nghe) ngay trong web, web tự chấm và quy ra điểm.</p></div></div>
        <div class="card stack" style="max-width:640px">
          <h3>Trang này chỉ chạy trên laptop có thư mục đề</h3>
          <p class="small">Đề ETS có bản quyền nên không nằm trên web công khai. Trên laptop đã có thư mục <code>private/ets</code>:</p>
          <ol class="sync-steps">
            <li>Mở thư mục WordStreet, bấm đúp file <b>Chay WordStreet tren may.cmd</b>.</li>
            <li>Web mở ở địa chỉ <code>localhost</code> → đăng nhập tài khoản như bình thường → vào <b>Luyện đề → Đề ETS</b>.</li>
          </ol>
          <p class="xs muted">Điện thoại không dùng được trang này. Trên điện thoại hãy luyện các phần Part 2, 3–4, 5, 6 và Thi thử.</p>
        </div>`;
      return;
    }
    const draft = loadDraft();
    const d = draft && findTest(draft.setId, draft.n).test ? draft : null;
    view.innerHTML = `
      <div class="page-head"><div><h1>Đề ETS</h1>
        <p>Chọn đề, làm như thi thật: xem đề bên trái, tô đáp án bên phải. Nộp bài xong web chấm và quy ra điểm (ước lượng). Kết quả lưu theo tài khoản đang đăng nhập.</p></div></div>
      ${d ? `<div class="card ets-resume row wrap"><div style="flex:1;min-width:200px"><b>Đang làm dở:</b> ${esc(findTest(d.setId, d.n).set.name)} · Test ${d.n} · ${MODE_NAME[d.mode]}
          <div class="xs muted">Đã tô ${Object.keys(d.ans || {}).length} câu</div></div>
          <a class="btn btn-primary btn-sm" href="#ets/${d.setId}.${d.n}.${d.mode}">Làm tiếp</a>
          <button class="btn btn-ghost btn-sm" id="ets-drop">Bỏ bài này</button></div>` : ""}
      ${sets().map(setHtml).join("")}`;
    const drop = $("#ets-drop");
    if (drop) drop.onclick = () => { if (confirm("Bỏ bài đang làm dở? Các câu đã tô sẽ mất.")) { saveDraft(null); drawList(); } };
  }

  function lastScore(setId, n) {
    const h = history(setId, n);
    if (!h.length) return "";
    const r = h[h.length - 1];
    const bits = [];
    if (r.lc && r.lc.score != null) bits.push(`Nghe ${r.lc.score}`);
    if (r.rc && r.rc.score != null) bits.push(`Đọc ${r.rc.score}`);
    return bits.length ? `<span class="ets-last" title="Lần làm gần nhất · ${new Date(r.t).toLocaleDateString("vi-VN")}">${bits.join(" · ")}</span>` : "";
  }

  function setHtml(set) {
    return `
      <section class="ets-set">
        <div class="row between wrap"><h2 class="ets-set-title">${esc(set.name)}</h2>
          ${(set.extras || []).length ? `<div class="row wrap" style="gap:6px">${set.extras.map((x) => `<a class="btn btn-ghost btn-sm" href="${fileUrl(x.file)}" target="_blank" rel="noopener">${esc(x.name)} ↗</a>`).join("")}</div>` : ""}</div>
        ${set.note ? `<p class="xs muted" style="margin:-2px 0 10px">${esc(set.note)}</p>` : ""}
        <div class="ets-tests">
          ${set.tests.map((t) => `
            <div class="card ets-test">
              <div class="row between"><b>Test ${t.n}</b>${lastScore(set.id, t.n)}</div>
              <div class="ets-flags xs muted">${t.audio ? "🎧 Có file nghe" : "⚠️ Chưa có file nghe"} · ${t.lcKey && t.rcKey ? "✓ Đủ đáp án" : t.rcKey ? "Chỉ chấm được phần Đọc" : "Chưa có đáp án"}</div>
              <div class="row wrap" style="gap:6px;margin-top:10px">
                <a class="btn btn-sm" href="#ets/${set.id}.${t.n}.lc">Nghe</a>
                <a class="btn btn-sm" href="#ets/${set.id}.${t.n}.rc">Đọc</a>
                <a class="btn btn-sm btn-primary" href="#ets/${set.id}.${t.n}.full">Cả đề</a>
                ${history(set.id, t.n).length ? `<a class="btn btn-ghost btn-sm" href="#ets/${set.id}.${t.n}.result">Xem kết quả</a>` : ""}
              </div>
            </div>`).join("")}
        </div>
      </section>`;
  }

  // ---------- Làm bài ----------
  let timerId = null;
  function stopTimer() { clearInterval(timerId); timerId = null; }
  const partsOf = (mode) => PARTS.filter((p) => mode === "full" || p.sec === mode);
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  function drawExam(setId, n, mode) {
    const { set, test } = findTest(setId, n);
    if (!test) { location.hash = "#ets"; return; }
    let d = loadDraft();
    if (!d || d.setId !== setId || d.n !== +n || d.mode !== mode) {
      if (d && Object.keys(d.ans || {}).length && !confirm(`Bạn đang làm dở ${d.setId} Test ${d.n}. Bỏ bài đó để làm bài này?`)) { location.hash = "#ets"; return; }
      d = { setId, n: +n, mode, ans: {}, start: Date.now(), sec: mode === "rc" ? "rc" : "lc" };
      saveDraft(d);
    }
    const total = MINUTES[mode] * 60;
    const sheet = partsOf(mode).map((p) => `
      <div class="ets-part" data-sec="${p.sec}"><div class="ets-part-h">Part ${p.p} <span class="muted">· câu ${p.from}–${p.to}</span></div>
        ${Array.from({ length: p.to - p.from + 1 }, (_, i) => {
          const q = p.from + i;
          return `<div class="ets-q" data-q="${q}"><span class="ets-qn">${q}</span>${"ABCD".slice(0, p.opts || 4).split("").map((o) =>
            `<button type="button" class="ets-b${d.ans[q] === o ? " on" : ""}" data-o="${o}">${o}</button>`).join("")}</div>`;
        }).join("")}
      </div>`).join("");

    $("#view").innerHTML = `
      <div class="ets-exam">
        <div class="ets-paper">
          ${mode === "full" ? `<div class="ets-tabs"><button type="button" data-sec="lc">Đề Nghe (câu 1–100)</button><button type="button" data-sec="rc">Đề Đọc (câu 101–200)</button></div>` : ""}
          <iframe id="ets-pdf" title="Đề thi" src="${fileUrl(d.sec === "rc" ? test.rc : test.lc)}"></iframe>
        </div>
        <aside class="ets-side">
          <div class="ets-head">
            <div class="row between"><b>${esc(set.name)} · Test ${test.n}</b><a class="btn btn-ghost btn-sm" href="#ets" title="Thoát (bài làm được giữ lại)">✕</a></div>
            <div class="row between" style="margin-top:6px"><span class="small muted">${MODE_NAME[mode]}</span><span class="ets-timer" id="ets-timer"></span></div>
            ${mode !== "rc" ? (test.audio
              ? `<audio id="ets-audio" controls preload="metadata" src="${fileUrl(test.audio)}"></audio>`
              : `<p class="xs ets-warn">Đề này chưa có file nghe. Mở mp3 bằng app khác rồi tô đáp án ở đây.</p>`) : ""}
            <div class="row between" style="margin-top:8px"><span class="xs muted" id="ets-count"></span>
              <button class="btn btn-primary btn-sm" id="ets-submit">Nộp bài</button></div>
          </div>
          <div class="ets-sheet" id="ets-sheet">${sheet}</div>
        </aside>
      </div>`;

    const countEl = $("#ets-count"), timerEl = $("#ets-timer");
    const nQ = partsOf(mode).reduce((a, p) => a + p.to - p.from + 1, 0);
    const updCount = () => { countEl.textContent = `Đã tô ${Object.keys(d.ans).length}/${nQ} câu`; };
    updCount();

    // Tô đáp án (bấm lại lần nữa = bỏ tô)
    $("#ets-sheet").onclick = (e) => {
      const b = e.target.closest(".ets-b");
      if (!b) return;
      const row = b.closest(".ets-q"), q = +row.dataset.q, o = b.dataset.o;
      if (d.ans[q] === o) delete d.ans[q]; else d.ans[q] = o;
      $$(".ets-b", row).forEach((x) => x.classList.toggle("on", d.ans[q] === x.dataset.o));
      saveDraft(d); updCount();
    };

    // Đổi giữa đề Nghe / Đọc (chế độ cả đề)
    const showSec = (sec) => {
      d.sec = sec; saveDraft(d);
      $("#ets-pdf").src = fileUrl(sec === "rc" ? test.rc : test.lc);
      $$(".ets-tabs button").forEach((x) => x.classList.toggle("on", x.dataset.sec === sec));
      const first = $(`.ets-part[data-sec="${sec}"]`);
      if (first) $("#ets-sheet").scrollTop = first.offsetTop - $("#ets-sheet").offsetTop;
    };
    $$(".ets-tabs button").forEach((x) => { x.classList.toggle("on", x.dataset.sec === d.sec); x.onclick = () => showSec(x.dataset.sec); });

    const submit = (force) => {
      const left = nQ - Object.keys(d.ans).length;
      if (!force && !confirm(left ? `Còn ${left} câu chưa tô. Vẫn nộp bài?` : "Nộp bài và chấm điểm?")) return;
      stopTimer();
      const audio = $("#ets-audio"); if (audio) audio.pause();
      grade(set, test, d);
    };
    $("#ets-submit").onclick = () => submit(false);

    // Đồng hồ đếm ngược (tính từ lúc bắt đầu, F5 vẫn chạy đúng)
    stopTimer();
    const tick = () => {
      if (!document.body.contains(timerEl)) return stopTimer();
      const left = Math.max(0, total - Math.floor((Date.now() - d.start) / 1000));
      timerEl.textContent = "⏱ " + fmtTime(left);
      timerEl.classList.toggle("low", left <= 300);
      if (left === 0) { stopTimer(); toast("Hết giờ! Web tự nộp bài."); submit(true); }
    };
    tick(); timerId = setInterval(tick, 1000);
  }

  // ---------- Chấm điểm ----------
  function gradeSec(sec, test, ans) {
    const key = sec === "lc" ? test.lcKey : test.rcKey;
    const off = sec === "lc" ? 1 : 101;
    const answered = Object.keys(ans).filter((q) => (sec === "lc" ? q <= 100 : q > 100)).length;
    if (!key) return { c: null, n: 100, score: null, answered, parts: {}, wrong: [] };
    let c = 0; const parts = {}, wrong = [];
    PARTS.filter((p) => p.sec === sec).forEach((p) => {
      let pc = 0;
      for (let q = p.from; q <= p.to; q++) {
        const k = key[q - off];
        if (ans[q] === k) { c++; pc++; } else wrong.push(q);
      }
      parts[p.p] = [pc, p.to - p.from + 1];
    });
    return { c, n: 100, score: scaled(c, sec === "lc" ? LC_TABLE : RC_TABLE), answered, parts, wrong };
  }

  function grade(set, test, d) {
    const r = { t: Date.now(), mode: d.mode, mins: Math.round((Date.now() - d.start) / 60000), ans: d.ans };
    if (d.mode !== "rc") r.lc = gradeSec("lc", test, d.ans);
    if (d.mode !== "lc") r.rc = gradeSec("rc", test, d.ans);
    const k = testKey(set.id, test.n), all = store();
    all[k] = (all[k] || []).concat([r]).slice(-5); // giữ 5 lần làm gần nhất
    saveDraft(null);
    WS.bump("quiz", Object.keys(d.ans).length);   // tính vào mục tiêu "Luyện đề" hôm nay
    location.hash = `#ets/${set.id}.${test.n}.result`;
  }

  // ---------- Kết quả ----------
  function drawResult(setId, n) {
    const { set, test } = findTest(setId, n);
    const h = history(setId, n);
    if (!test || !h.length) { location.hash = "#ets"; return; }
    const r = h[h.length - 1];
    const secBox = (sec, g) => {
      if (!g) return "";
      const name = sec === "lc" ? "Nghe" : "Đọc";
      if (g.c == null) return `<div class="card ets-score"><div class="k">${name}</div><div class="v">—</div><div class="xs muted">Chưa có đáp án để chấm (đã tô ${g.answered} câu)</div></div>`;
      return `<div class="card ets-score"><div class="k">${name}</div><div class="v">${g.score}</div>
        <div class="xs muted">${g.c}/100 câu đúng</div>
        <div class="ets-parts">${Object.entries(g.parts).map(([p, [c, t]]) => `<span title="Part ${p}"><b>P${p}</b> ${c}/${t}</span>`).join("")}</div></div>`;
    };
    const total = r.lc && r.rc && r.lc.score != null && r.rc.score != null ? r.lc.score + r.rc.score : null;
    // Bảng từng câu: đáp án bạn chọn vs đáp án đúng
    const rows = PARTS.filter((p) => (p.sec === "lc" && r.lc && r.lc.c != null) || (p.sec === "rc" && r.rc && r.rc.c != null)).map((p) => {
      const key = p.sec === "lc" ? test.lcKey : test.rcKey, off = p.sec === "lc" ? 1 : 101;
      return `<div class="ets-part"><div class="ets-part-h">Part ${p.p}</div>${Array.from({ length: p.to - p.from + 1 }, (_, i) => {
        const q = p.from + i, mine = r.ans[q], k = key[q - off], ok = mine === k;
        return `<div class="ets-r ${ok ? "ok" : "no"}" data-ok="${ok}"><span class="ets-qn">${q}</span><span>${mine || "–"}</span>${ok ? "" : `<span class="ets-k">→ ${k}</span>`}</div>`;
      }).join("")}</div>`;
    }).join("");
    const prev = h.length > 1 ? h.slice(0, -1).reverse().map((x) => `<li>${new Date(x.t).toLocaleString("vi-VN")} · ${MODE_NAME[x.mode]}${x.lc && x.lc.score != null ? " · Nghe " + x.lc.score : ""}${x.rc && x.rc.score != null ? " · Đọc " + x.rc.score : ""}</li>`).join("") : "";

    $("#view").innerHTML = `
      <div class="page-head"><div><h1>${esc(set.name)} · Test ${test.n}</h1>
        <p>${MODE_NAME[r.mode]} · làm trong ${r.mins} phút · ${new Date(r.t).toLocaleString("vi-VN")}</p></div></div>
      <div class="grid ets-scores">
        ${secBox("lc", r.lc)}${secBox("rc", r.rc)}
        ${total != null ? `<div class="card ets-score total"><div class="k">Tổng (ước lượng)</div><div class="v">${total}</div><div class="xs muted">Thang 10–990, sai số khoảng ±40</div></div>` : ""}
      </div>
      <div class="row wrap" style="margin:16px 0">
        <a class="btn btn-primary" href="#ets/${set.id}.${test.n}.${r.mode}">Làm lại đề này</a>
        <a class="btn" href="#ets">Chọn đề khác</a>
        ${(set.extras || []).filter((x) => /transcript/i.test(x.name)).map((x) => `<a class="btn btn-ghost" href="${fileUrl(x.file)}" target="_blank" rel="noopener">Mở transcript ↗</a>`).join("")}
        <span class="spacer"></span>
        ${rows ? `<label class="small row" style="gap:6px"><input type="checkbox" id="ets-only-wrong" /> Chỉ hiện câu sai</label>` : ""}
      </div>
      ${rows ? `<div class="card ets-review" id="ets-review">${rows}</div>` : ""}
      ${prev ? `<div class="card flat small" style="margin-top:14px"><b>Các lần làm trước</b><ul style="margin:6px 0 0;padding-left:18px">${prev}</ul></div>` : ""}`;
    const cb = $("#ets-only-wrong");
    if (cb) cb.onchange = () => $("#ets-review").classList.toggle("only-wrong", cb.checked);
  }

  // ---------- Đăng ký trang ----------
  // #ets → danh sách · #ets/ets2018.1.lc → làm bài · #ets/ets2018.1.result → kết quả
  WS.registerPage("ets", (arg) => {
    stopTimer();
    $("#view").innerHTML = `<p class="muted" style="padding:20px">Đang tải danh sách đề…</p>`;
    loadData(() => {
      const [setId, n, mode] = String(arg || "").split(".");
      if (!setId || !sets().length) return drawList();
      if (mode === "result") return drawResult(setId, n);
      if (MINUTES[mode]) return drawExam(setId, n, mode);
      drawList();
    });
  });
})();
