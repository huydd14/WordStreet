// =========================================================
// WordStreet — ĐỒNG BỘ GIỮA CÁC MÁY (js/sync.js)
// Web không có máy chủ, nên mỗi trình duyệt giữ 1 kho riêng (localStorage).
// File này lưu 1 bản sao dữ liệu học lên 1 trong 2 "kho" trên mạng:
//   - Kho đám mây (Firebase): đăng nhập bằng TÊN + MẬT KHẨU do chủ web tạo sẵn. Cần cài WS_FIREBASE trong data/config.js.
//   - Kho GitHub: 1 GIST RIÊNG TƯ trên tài khoản GitHub (cách cũ, phải tự tạo mã truy cập).
// Rồi mỗi máy tự: kéo bản trên mạng về → GỘP với dữ liệu trong máy → đẩy bản đã gộp lên lại.
//
// Cách gộp (merge) từng từ vựng, gọi là "gộp 3 chiều":
//   so sánh bản trong máy (L), bản trên GitHub (R) và bản lần đồng bộ trước (B):
//   - chỉ 1 bên thay đổi so với B → lấy bên đã thay đổi (kể cả khi bên đó đã xóa từ)
//   - cả 2 bên cùng đổi → lấy bản được ôn/sửa gần đây hơn
// Mã truy cập (token) lưu riêng trên máy, KHÔNG nằm trong file sao lưu hay trên gist.
// =========================================================
(function () {
  "use strict";
  const { $, esc, toast } = WS;
  const FILE = "wordstreet-sync.json";
  // Cấu hình trên máy. mode "gist": { token, gistId, login } · mode "cloud": { uid, name } · cả 2 có lastSync
  const CONF_KEY = "wordstreet_sync_v1";
  const BASE_KEY = "wordstreet_sync_base_v1";  // bản đã đồng bộ lần trước (để gộp 3 chiều)
  const OWNER_KEY = "wordstreet_owner_v1";     // tài khoản mà dữ liệu học trong máy này đang thuộc về
  const API = "https://api.github.com";
  const PUSH_DELAY = 15000;                    // học xong 15 giây mới đẩy lên (đỡ gọi API liên tục)
  const TOKEN_URL = "https://github.com/settings/tokens/new?scopes=gist&description=WordStreet%20sync";
  const FB = window.WS_FIREBASE && window.WS_FIREBASE.apiKey ? window.WS_FIREBASE : null; // null = chưa cài đăng nhập
  // Firebase cần dạng email → tên "huy" được đổi ngầm thành "huy@wordstreet.local" (đuôi .local không ai sở hữu được, không gửi thư tới đâu cả)
  const LOGIN_DOMAIN = "wordstreet.local";
  const FB_VER = "10.14.1";
  const CHUNK = 250000;                        // Firestore giới hạn ~1MB/tài liệu → dữ liệu dài thì cắt thành nhiều phần

  // ---------- Lưu cấu hình trên máy ----------
  function conf() {
    try { const c = JSON.parse(localStorage.getItem(CONF_KEY)); if (c && !c.mode) c.mode = "gist"; return c || null; }
    catch (e) { return null; }
  }
  function setConf(c) { try { c ? localStorage.setItem(CONF_KEY, JSON.stringify(c)) : localStorage.removeItem(CONF_KEY); } catch (e) { /* bỏ qua */ } }
  function loadBase() { try { return JSON.parse(localStorage.getItem(BASE_KEY)) || null; } catch (e) { return null; } }
  function saveBase(s) { try { localStorage.setItem(BASE_KEY, JSON.stringify(s)); } catch (e) { /* bộ nhớ đầy: lần sau gộp 2 chiều */ } }

  // ---------- Gọi GitHub API ----------
  async function gh(path, token, opts) {
    const res = await fetch(API + path, Object.assign({
      cache: "no-store",
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "Content-Type": "application/json" }
    }, opts || {}));
    if (res.status === 401) throw new Error("Mã truy cập sai hoặc đã hết hạn.");
    if (res.status === 404) throw new Error("Không tìm thấy gist (có thể đã bị xóa) hoặc mã không có quyền gist.");
    if (!res.ok) throw new Error("GitHub báo lỗi " + res.status + ".");
    return res.json();
  }
  const parseData = (text) => { try { const d = JSON.parse(text); return d && d.version ? d : null; } catch (e) { return null; } };

  // ---------- Kho 1: GitHub Gist ----------
  const gist = {
    async pull(c) {
      const g = await gh("/gists/" + c.gistId, c.token);
      const f = g.files && g.files[FILE];
      if (!f) return null;
      // File lớn (>1MB) GitHub không trả hết nội dung → tải bản đầy đủ qua raw_url
      const text = f.truncated ? await (await fetch(f.raw_url, { cache: "no-store" })).text() : f.content;
      return parseData(text);
    },
    push(c, data) {
      return gh("/gists/" + c.gistId, c.token, { method: "PATCH", body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(data) } } }) });
    },
    error: (e) => e.message || "Không kết nối được GitHub."
  };

  // ---------- Kho 2: Đám mây (Firebase) ----------
  // Mỗi tài khoản 1 tài liệu users/{uid}. Rules trong Firestore chỉ cho chính chủ đọc/ghi (xem HUONG-DAN.md).
  // Thư viện Firebase chỉ được tải khi cần (người không đăng nhập không phải tải gì thêm).
  let fbReady = null, auth = null, db = null, remoteParts = 0;
  function loadScript(src) {
    return new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = src; s.onload = ok;
      s.onerror = () => fail(new Error("Không tải được phần đăng nhập (kiểm tra mạng)."));
      document.head.appendChild(s);
    });
  }
  function loadFirebase() {
    if (!FB) return Promise.reject(new Error("Chưa cài đăng nhập (WS_FIREBASE trong data/config.js)."));
    if (!fbReady) {
      const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
      fbReady = loadScript(base + "firebase-app-compat.js")
        .then(() => Promise.all([loadScript(base + "firebase-auth-compat.js"), loadScript(base + "firebase-firestore-compat.js")]))
        .then(() => {
          const app = firebase.initializeApp(FB);
          auth = app.auth(); db = app.firestore();
          // Đợi Firebase đọc xong phiên đăng nhập đã lưu trong máy rồi mới báo "sẵn sàng"
          return new Promise((ok) => { const off = auth.onAuthStateChanged(() => { off(); ok(); }); });
        });
      fbReady.catch(() => { fbReady = null; }); // lỗi mạng → lần sau tải lại
    }
    return fbReady;
  }
  function fbError(e) {
    const code = (e && e.code) || "";
    if (code === "permission-denied") return "Firestore chưa cài Rules đúng (xem HUONG-DAN.md, Phần 4).";
    if (code === "unavailable" || code === "auth/network-request-failed" || /offline/i.test((e && e.message) || "")) return "Không có mạng.";
    if (["auth/invalid-credential", "auth/invalid-login-credentials", "auth/wrong-password", "auth/user-not-found"].includes(code)) return "Sai tên đăng nhập hoặc mật khẩu.";
    if (code === "auth/invalid-email") return "Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm hoặc gạch.";
    if (code === "auth/too-many-requests") return "Nhập sai nhiều lần quá, đợi vài phút rồi thử lại nhé.";
    if (code === "auth/user-disabled") return "Tài khoản này đã bị khóa.";
    if (code === "auth/weak-password") return "Mật khẩu mới phải có ít nhất 6 ký tự.";
    if (code === "auth/operation-not-allowed") return "Chưa bật Email/Password trong Firebase (Authentication → Sign-in method).";
    return (e && e.message) || "Lỗi không rõ.";
  }
  // Cắt chuỗi dài thành nhiều phần, không cắt đôi ký tự đặc biệt (emoji gồm 2 nửa)
  function chunks(text) {
    const out = [];
    for (let i = 0; i < text.length;) {
      let j = Math.min(i + CHUNK, text.length);
      const ch = text.charCodeAt(j - 1);
      if (j < text.length && ch >= 0xd800 && ch <= 0xdbff) j--;
      out.push(text.slice(i, j)); i = j;
    }
    return out;
  }
  const userDoc = (c) => db.collection("users").doc(c.uid);
  const cloud = {
    async pull(c) {
      await loadFirebase();
      if (!auth.currentUser || auth.currentUser.uid !== c.uid) throw new Error("Phiên đăng nhập đã hết, hãy đăng nhập lại.");
      const snap = await userDoc(c).get();
      if (!snap.exists) { remoteParts = 0; return null; }
      const d = snap.data();
      remoteParts = d.n || 0;
      let text = d.s || "";
      if (d.n) {
        const parts = await Promise.all(Array.from({ length: d.n }, (_, i) => userDoc(c).collection("parts").doc(String(i)).get()));
        text = parts.map((p) => (p.exists ? p.data().s : "")).join("");
      }
      return parseData(text);
    },
    async push(c, data) {
      await loadFirebase();
      const ref = userDoc(c), batch = db.batch();
      const text = JSON.stringify(data);
      const t = firebase.firestore.FieldValue.serverTimestamp();
      const list = text.length > CHUNK ? chunks(text) : [];
      if (!list.length) batch.set(ref, { s: text, n: 0, t });
      else {
        batch.set(ref, { n: list.length, t });
        list.forEach((s, i) => batch.set(ref.collection("parts").doc(String(i)), { s }));
      }
      for (let i = list.length; i < remoteParts; i++) batch.delete(ref.collection("parts").doc(String(i))); // phần thừa của bản cũ
      await batch.commit();
      remoteParts = list.length;
    },
    error: fbError
  };

  const store = (c) => (c.mode === "cloud" ? cloud : gist);

  // ---------- Gộp dữ liệu ----------
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const keyOf = (w) => String(w.term || "").toLowerCase().trim();
  const touched = (w) => Math.max((w.srs && w.srs.last) || 0, w.mod || 0, w.created || 0);
  const toMap = (arr) => { const m = {}; (arr || []).forEach((w) => { if (w && w.term) m[keyOf(w)] = w; }); return m; };

  function mergeWords(local, remote, base) {
    const L = toMap(local), R = toMap(remote), B = toMap(base);
    const out = [];
    new Set(Object.keys(L).concat(Object.keys(R))).forEach((k) => {
      const l = L[k], r = R[k], b = B[k];
      let pick;
      if (same(l, r)) pick = l;
      else if (same(l, b)) pick = r;          // chỉ máy kia đổi (hoặc đã xóa)
      else if (same(r, b)) pick = l;          // chỉ máy này đổi (hoặc đã xóa)
      else if (!l) pick = r;                  // 1 bên xóa, 1 bên vẫn học tiếp → giữ lại
      else if (!r) pick = l;
      else pick = touched(l) >= touched(r) ? l : r;
      if (pick) out.push(pick);
    });
    return out.sort((a, b) => (b.created || 0) - (a.created || 0));
  }

  // Chuỗi ngày học: nhà học tới hôm qua (3 ngày) + công ty học hôm nay (1 ngày) → nối lại thành 4 ngày
  const dayNum = (s) => { const [y, mo, d] = s.split("-").map(Number); return Math.round(Date.UTC(y, mo - 1, d) / 86400000); };
  function mergeStreak(a, b) {
    if (!a.last) return clone(b); if (!b.last) return clone(a);
    const [newer, older] = a.last >= b.last ? [a, b] : [b, a];
    const startN = dayNum(newer.last) - ((newer.count || 1) - 1);
    const startO = dayNum(older.last) - ((older.count || 1) - 1);
    if (dayNum(older.last) < startN - 1) return clone(newer);       // có ngày nghỉ ở giữa → không nối
    return { count: dayNum(newer.last) - Math.min(startN, startO) + 1, last: newer.last };
  }

  function merge(local, remote, base) {
    base = base || {};
    const m = Object.assign({}, clone(remote), clone(local));
    m.words = clone(mergeWords(local.words, remote.words, base.words));
    m.articlesDone = Object.assign({}, remote.articlesDone, local.articlesDone);
    const arts = {}; (remote.customArticles || []).concat(local.customArticles || []).forEach((a) => (arts[a.id] = a));
    m.customArticles = Object.values(arts);
    m.quizStats = {};
    new Set(Object.keys(local.quizStats || {}).concat(Object.keys(remote.quizStats || {}))).forEach((k) => {
      const a = (local.quizStats || {})[k], b = (remote.quizStats || {})[k];
      m.quizStats[k] = !a ? b : !b ? a : (a.t >= b.t ? a : b); // lấy bản đã làm nhiều câu hơn
    });
    // Sổ câu sai: mỗi câu lấy bản cập nhật sau cùng (sai thêm / đã sửa)
    m.mistakes = {};
    new Set(Object.keys(local.mistakes || {}).concat(Object.keys(remote.mistakes || {}))).forEach((k) => {
      const a = (local.mistakes || {})[k], b = (remote.mistakes || {})[k];
      m.mistakes[k] = !a ? b : !b ? a : ((a.t || 0) >= (b.t || 0) ? a : b);
    });
    // Các lần thi thử: gộp 2 bên theo thời điểm thi (không trùng lặp)
    if (local.tests || remote.tests) {
      const byT = {}; (remote.tests || []).concat(local.tests || []).forEach((x) => (byT[x.t] = x));
      m.tests = Object.values(byT).sort((a, b) => a.t - b.t).slice(-30);
    }
    // Bài Part 3–4 / Part 6 đã làm: lấy điểm cao hơn
    ["p34", "p6"].forEach((k) => {
      if (!local[k] && !remote[k]) return;
      const a = (local[k] || {}).done || {}, b = (remote[k] || {}).done || {}, done = {};
      new Set(Object.keys(a).concat(Object.keys(b))).forEach((id) => (done[id] = Math.max(a[id] || 0, b[id] || 0)));
      m[k] = Object.assign({}, clone(remote[k] || {}), clone(local[k] || {}), { done });
    });
    // Mục tiêu hôm nay: cùng ngày thì lấy số lớn hơn, khác ngày thì lấy ngày mới hơn
    const dl = local.daily || {}, dr = remote.daily || {};
    if (dl.date === dr.date) { m.daily = Object.assign({}, dr, dl); Object.keys(dr).forEach((k) => { if (typeof dr[k] === "number") m.daily[k] = Math.max(dr[k], dl[k] || 0); }); }
    else m.daily = clone((dl.date || "") > (dr.date || "") ? dl : dr);
    m.streak = mergeStreak(local.streak || {}, remote.streak || {});
    if (local.listen || remote.listen) {
      const hl = (local.listen && local.listen.history) || [], hr = (remote.listen && remote.listen.history) || [];
      const h = {}; hr.concat(hl).forEach((x) => (h[[x.date, x.source, x.avg, x.n].join("|")] = x));
      m.listen = Object.assign({}, clone(remote.listen || {}), clone(local.listen || {}), { history: Object.values(h).slice(-60) });
    }
    // Đề ETS: gộp các lần làm bài của 2 bên theo thời điểm nộp (mỗi đề giữ 5 lần gần nhất)
    if (local.ets || remote.ets) {
      m.ets = {};
      new Set(Object.keys(local.ets || {}).concat(Object.keys(remote.ets || {}))).forEach((k) => {
        const byT = {}; ((remote.ets || {})[k] || []).concat((local.ets || {})[k] || []).forEach((x) => (byT[x.t] = x));
        m.ets[k] = Object.values(byT).sort((a, b) => a.t - b.t).slice(-5);
      });
    }
    // Khóa Gemini AI cá nhân: lấy bản được cập nhật mới hơn (đồng bộ an toàn trong kho riêng của tài khoản)
    if (local.gemini || remote.gemini) {
      const gl = local.gemini || { mod: 0 }, gr = remote.gemini || { mod: 0 };
      m.gemini = (gl.mod || 0) >= (gr.mod || 0) ? clone(gl) : clone(gr);
    }
    // Tính cách / phong cách học & đích điểm dự thi cá nhân (mỗi tài khoản 1 lộ trình riêng)
    if (local.persona || remote.persona) {
      const pl = local.persona || { mod: 0 }, pr = remote.persona || { mod: 0 };
      m.persona = (pl.mod || 0) >= (pr.mod || 0) ? clone(pl) : clone(pr);
    }
    if (local.goalPlan || remote.goalPlan) {
      const gl = local.goalPlan || { mod: 0 }, gr = remote.goalPlan || { mod: 0 };
      m.goalPlan = (gl.mod || 0) >= (gr.mod || 0) ? clone(gl) : clone(gr);
    }
    m.lastBackup = Math.max(local.lastBackup || 0, remote.lastBackup || 0);
    return m;
  }

  // ---------- Đồng bộ ----------
  let busy = false, timer = null, applying = false, status = "off", lastError = "";

  function setStatus(s, err) {
    status = s; lastError = err || "";
    const b = $("#sync-btn");
    if (b) {
      b.dataset.state = s;
      b.title = s === "off" ? "Chưa bật đồng bộ giữa các máy" : statusText();
    }
    renderUser();   // avatar + tên ở góc trên (khi có cài đăng nhập)
    if ((location.hash || "").startsWith("#sync")) drawPage();
  }

  function statusText() {
    const c = conf();
    if (status === "busy") return "Đang đồng bộ…";
    if (status === "error") return "Lỗi đồng bộ: " + lastError;
    return c && c.lastSync ? "Đã đồng bộ lúc " + new Date(c.lastSync).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : "Chưa đồng bộ";
  }

  async function syncNow(opts) {
    opts = opts || {};
    const c = conf();
    if (!c) return setStatus("off");
    if (busy) return;
    busy = true; clearTimeout(timer); timer = null;
    setStatus("busy");
    try {
      const S = WS.S;
      const before = JSON.stringify(S);
      const remote = await store(c).pull(c);
      const merged = remote ? merge(S, remote, loadBase()) : clone(S);
      const changedHere = JSON.stringify(merged) !== before;
      if (changedHere) {
        applying = true;                                   // tránh tự hẹn đồng bộ lại vòng lặp
        Object.keys(merged).forEach((k) => (S[k] = merged[k]));
        WS.ensureDay(); WS.save();
        applying = false;
      }
      if (!remote || !same(remote, merged)) await store(c).push(c, merged);
      if (!conf()) return; // vừa đăng xuất trong lúc đang đồng bộ
      saveBase(merged);
      if (c.mode === "cloud") localStorage.setItem(OWNER_KEY, c.uid);
      c.lastSync = Date.now(); setConf(c);
      setStatus("ok");
      if (changedHere && opts.render) WS.refresh();
      if (opts.toast) toast(changedHere ? "Đã đồng bộ, dữ liệu từ máy khác đã được gộp vào." : "Đã đồng bộ. Dữ liệu đã giống nhau.");
    } catch (e) {
      applying = false;
      const msg = store(c).error(e);
      setStatus("error", msg);
      if (opts.toast) toast("Đồng bộ lỗi: " + msg);
    } finally {
      busy = false;
    }
  }

  // Mỗi lần app lưu dữ liệu → hẹn 15 giây sau đẩy lên
  WS.onSave = () => {
    if (applying || !conf()) return;
    clearTimeout(timer);
    timer = setTimeout(() => syncNow(), PUSH_DELAY);
  };

  // Trang nào an toàn để vẽ lại khi có dữ liệu mới (không cắt ngang bài đang học/làm)
  const safeToRender = () => ["", "today", "glossary", "words", "sync"].includes((location.hash || "").slice(1).split("/")[0]);

  document.addEventListener("visibilitychange", () => {
    if (!conf()) return;
    if (document.visibilityState === "hidden") { if (timer) syncNow(); }   // rời tab → đẩy ngay
    else syncNow({ render: safeToRender() });                            // quay lại tab → kéo bản mới
  });

  // ---------- Kết nối lần đầu ----------
  async function connect(token) {
    token = token.trim();
    if (!token) return;
    setStatus("busy");
    try {
      const user = await gh("/user", token);
      const gists = await gh("/gists?per_page=100", token);
      let g = gists.find((x) => x.files && x.files[FILE]);
      if (!g) {
        g = await gh("/gists", token, { method: "POST", body: JSON.stringify({
          description: "WordStreet: dữ liệu học đồng bộ giữa các máy (đừng xóa)", public: false,
          files: { [FILE]: { content: JSON.stringify(WS.S) } }
        }) });
      }
      setConf({ mode: "gist", token, gistId: g.id, login: user.login, lastSync: 0 });
      await syncNow({ render: false, toast: true });
    } catch (e) {
      setConf(null);
      setStatus("off");
      toast("Kết nối thất bại: " + (e.message || "kiểm tra lại mã"));
      drawPage();
    }
  }

  // ---------- Popup (hộp thoại giữa màn hình) ----------
  let modalEl = null, modalOnDismiss = null, modalLocked = false;
  // locked = không cho đóng bằng phím Esc / bấm ra ngoài (dùng cho câu hỏi quan trọng, tránh lỡ tay)
  function openModal(html, opts) {
    opts = opts || {};
    closeModal();
    modalEl = document.createElement("div");
    modalEl.className = "modal-backdrop";
    modalEl.innerHTML = `<div class="modal ${opts.cls || ""}" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(modalEl);
    modalOnDismiss = opts.onDismiss || null;
    modalLocked = !!opts.locked;
    modalEl.addEventListener("mousedown", (e) => { if (e.target === modalEl) dismissModal(); });
    return modalEl.querySelector(".modal");
  }
  function closeModal() { if (modalEl) { modalEl.remove(); modalEl = null; modalOnDismiss = null; } }
  function dismissModal() {           // người dùng tự đóng (Esc / bấm ra ngoài)
    if (!modalEl || modalLocked) return;
    const cb = modalOnDismiss;
    closeModal();
    if (cb) cb();
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalEl) { e.stopPropagation(); dismissModal(); }
  }, true);

  // Hỏi Có/Không bằng popup. Trả về: phần tử popup (nếu chọn Có, để đọc ô tick bên trong) hoặc false.
  function ask(o) {
    return new Promise((resolve) => {
      const m = openModal(`
        <h2 class="modal-title">${esc(o.title)}</h2>
        <div class="modal-body">${o.body}</div>
        <div class="modal-actions">
          <button class="btn btn-ghost" type="button" data-no>${esc(o.cancel || "Hủy")}</button>
          <button class="btn ${o.danger ? "btn-danger" : "btn-primary"}" type="button" data-yes>${esc(o.ok || "OK")}</button>
        </div>`, { locked: o.locked, onDismiss: () => resolve(false) });
      m.querySelector("[data-yes]").onclick = () => { closeModal(); resolve(m); };
      m.querySelector("[data-no]").onclick = () => { closeModal(); resolve(false); };
      m.querySelector("[data-yes]").focus();
    });
  }

  // ---------- Đăng nhập bằng tên + mật khẩu ----------
  // Tài khoản do chủ web tạo sẵn trong Firebase (Authentication → Users). Web KHÔNG cho tự đăng ký.
  const SKIP_KEY = "wordstreet_login_skip";   // đã bấm "Để sau" → không tự bật popup đăng nhập nữa
  let signingIn = false;
  const toEmail = (u) => (u.includes("@") ? u : u + "@" + LOGIN_DOMAIN);
  const nameOf = (email) => String(email || "").replace("@" + LOGIN_DOMAIN, "");

  function openLogin() {
    if (!FB) return;
    closeMenu();
    const logo = ($(".brand-mark") || {}).innerHTML || "";
    const m = openModal(`
      <div class="login-head">
        <span class="brand-mark login-logo" aria-hidden="true">${logo}</span>
        <h2 class="modal-title">Đăng nhập WordStreet</h2>
        <p class="small muted">Học trên điện thoại hay laptop đều giữ đúng tiến độ.</p>
      </div>
      <form class="login-form" id="lg-form" autocomplete="on" novalidate>
        <label><span>Tên đăng nhập</span>
          <input class="input" id="lg-user" name="username" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="vd: huy.dd" /></label>
        <label><span>Mật khẩu</span>
          <span class="pw-wrap"><input class="input" id="lg-pass" name="password" type="password" autocomplete="current-password" />
          <button type="button" class="pw-eye" id="lg-eye">Hiện</button></span></label>
        <p class="form-err hidden" id="lg-err" role="alert"></p>
        <button class="btn btn-primary btn-block" id="lg-go" type="submit">Đăng nhập</button>
      </form>
      <button class="btn btn-ghost btn-block" id="lg-skip" type="button">Để sau, học không cần đăng nhập</button>
      <p class="xs muted center login-foot">Chưa có tài khoản hoặc quên mật khẩu? Nhờ chủ web tạo / đặt lại giúp.<br>
        <a href="#sync" id="lg-alt">Đồng bộ qua GitHub (cách cũ)</a></p>`, { cls: "modal-login", onDismiss: skipLogin });
    loadFirebase().catch(() => {}); // tải sẵn thư viện trong lúc người dùng gõ
    const user = m.querySelector("#lg-user"), pass = m.querySelector("#lg-pass");
    const err = m.querySelector("#lg-err"), go = m.querySelector("#lg-go");
    user.focus();
    m.querySelector("#lg-eye").onclick = (e) => {
      const show = pass.type === "password";
      pass.type = show ? "text" : "password"; e.target.textContent = show ? "Ẩn" : "Hiện";
    };
    m.querySelector("#lg-skip").onclick = () => { closeModal(); skipLogin(); };
    m.querySelector("#lg-alt").onclick = () => closeModal();
    m.querySelector("#lg-form").onsubmit = async (e) => {
      e.preventDefault();
      err.classList.add("hidden");
      go.disabled = true; go.textContent = "Đang đăng nhập…";
      const msg = await signIn(user.value, pass.value);
      if (msg && go.isConnected) {
        err.textContent = msg; err.classList.remove("hidden");
        go.disabled = false; go.textContent = "Đăng nhập";
        pass.focus(); pass.select();
      }
    };
  }
  function skipLogin() {
    try { localStorage.setItem(SKIP_KEY, "1"); } catch (e) { /* bỏ qua */ }
    toast("Muốn đăng nhập lúc nào thì bấm nút “Đăng nhập” ở góc trên nhé.");
  }

  // Trả về câu báo lỗi (để hiện trong popup), hoặc null nếu đăng nhập được
  async function signIn(username, password) {
    username = String(username || "").trim().toLowerCase();
    if (!username || !password) return "Nhập tên đăng nhập và mật khẩu nhé.";
    if (signingIn) return null;
    signingIn = true;
    let user;
    try {
      await loadFirebase();
      user = (await auth.signInWithEmailAndPassword(toEmail(username), password)).user;
    } catch (e) {
      signingIn = false;
      return fbError(e);
    }
    closeModal();
    try { await useAccount(user); }
    catch (e) { toast("Đăng nhập lỗi: " + fbError(e)); }
    finally { signingIn = false; renderUser(); }
    return null;
  }

  // ---------- Mỗi tài khoản 1 "ngăn" riêng trong máy ----------
  // Đổi tài khoản trên cùng 1 máy: cất dữ liệu người cũ vào ngăn của họ, mở ngăn của người mới ra.
  // Nhờ vậy không phải hỏi gì, mà dữ liệu chưa kịp đồng bộ (vd lúc mất mạng) cũng không mất.
  const STASH_PREFIX = "wordstreet_stash_";
  function stash(uid) {
    try { localStorage.setItem(STASH_PREFIX + uid, JSON.stringify({ s: WS.S, base: loadBase() })); return true; }
    catch (e) { return false; } // bộ nhớ đầy
  }
  function unstash(uid) {
    try { const x = JSON.parse(localStorage.getItem(STASH_PREFIX + uid)); localStorage.removeItem(STASH_PREFIX + uid); return x && x.s ? x : null; }
    catch (e) { return null; }
  }
  function clearStashes() {
    try { Object.keys(localStorage).filter((k) => k.startsWith(STASH_PREFIX)).forEach((k) => localStorage.removeItem(k)); }
    catch (e) { /* bỏ qua */ }
  }

  // Vừa đăng nhập: quyết định dữ liệu đang có trong máy có được gộp vào tài khoản này không
  async function useAccount(user) {
    const S = WS.S;
    const owner = localStorage.getItem(OWNER_KEY);
    const nWords = (S.words || []).length;
    const hasData = nWords > 0 || ((S.streak && S.streak.count) || 0) > 0;
    const who = nameOf(user.email) || "tài khoản này";
    let keepLocal = true, saved = null;
    if (owner && owner !== user.uid && stash(owner)) {
      // Máy dùng chung: dữ liệu trong máy là của người khác → cất vào ngăn của họ, lấy ngăn của mình ra (nếu có)
      keepLocal = false;
      saved = unstash(user.uid);
    } else if (owner && owner !== user.uid) {
      // Không cất được (bộ nhớ máy đầy) → hỏi trước khi thay dữ liệu
      const yes = await ask({
        title: "Máy này đang có dữ liệu của người khác",
        body: `<p>Dữ liệu học trong máy này thuộc về một tài khoản khác. Chuyển sang dữ liệu của <b>${esc(who)}</b>?</p>
               <p class="small muted">Dữ liệu cũ trong máy sẽ được thay thế. Nó vẫn còn nguyên trên tài khoản kia.</p>`,
        ok: "Chuyển sang tài khoản này", cancel: "Thôi, không đăng nhập", locked: true
      });
      if (!yes) { await auth.signOut(); toast("Đã hủy đăng nhập."); return; }
      keepLocal = false;
    } else if (!owner && hasData) {
      // Lần đầu đăng nhập trên máy đã học sẵn (vd máy của chủ web) → hỏi có đưa lên tài khoản không
      keepLocal = !!(await ask({
        title: "Đưa dữ liệu đang có lên tài khoản?",
        body: `<p>Máy này đang có sẵn <b>${nWords} từ</b> đã học. Gộp vào tài khoản <b>${esc(who)}</b>?</p>
               <p class="small muted">Chọn <b>Gộp vào</b> nếu đây là dữ liệu của bạn. Chọn <b>Không</b> nếu là của người khác: máy sẽ chỉ dùng dữ liệu của tài khoản.</p>`,
        ok: "Gộp vào tài khoản", cancel: "Không", locked: true
      }));
    } else if (owner === user.uid) {
      try { localStorage.removeItem(STASH_PREFIX + user.uid); } catch (e) { /* ngăn cũ (nếu sót) không cần nữa */ }
    }
    const c = { mode: "cloud", uid: user.uid, name: who, lastSync: 0 };
    clearTimeout(timer); timer = null;              // bỏ lượt đồng bộ GitHub đang hẹn (nếu có)
    try { localStorage.removeItem(BASE_KEY); } catch (e) { /* bỏ qua */ }
    if (!keepLocal && saved) {
      // Đã từng học trên máy này → mở lại ngăn cũ, rồi đồng bộ bên dưới sẽ gộp với bản trên mạng
      applying = true; WS.replaceState(saved.s); applying = false;
      if (saved.base) saveBase(saved.base);
    } else if (!keepLocal) {
      setStatus("busy");
      let remote;
      try { remote = await cloud.pull(c); }
      catch (e) { await auth.signOut(); setStatus(conf() ? "ok" : "off"); toast("Đăng nhập lỗi: " + fbError(e)); return; }
      applying = true; WS.replaceState(remote); applying = false;
      if (remote) saveBase(remote);
    }
    setConf(c);
    localStorage.setItem(OWNER_KEY, c.uid);
    try { localStorage.removeItem(SKIP_KEY); } catch (e) { /* bỏ qua */ }
    await syncNow({ render: false });
    WS.refresh();
    toast(status === "error" ? "Đã đăng nhập, nhưng đồng bộ lỗi: " + lastError : `Chào ${who}! Đã đăng nhập.`);
  }

  function openChangePassword() {
    closeMenu();
    const m = openModal(`
      <h2 class="modal-title">Đổi mật khẩu</h2>
      <form class="login-form" id="pw-form" novalidate>
        <label><span>Mật khẩu hiện tại</span><input class="input" id="pw-old" type="password" autocomplete="current-password" /></label>
        <label><span>Mật khẩu mới <span class="muted">(ít nhất 6 ký tự)</span></span><input class="input" id="pw-new" type="password" autocomplete="new-password" /></label>
        <label><span>Nhập lại mật khẩu mới</span><input class="input" id="pw-new2" type="password" autocomplete="new-password" /></label>
        <p class="form-err hidden" id="pw-err" role="alert"></p>
        <div class="modal-actions">
          <button class="btn btn-ghost" type="button" id="pw-cancel">Hủy</button>
          <button class="btn btn-primary" type="submit" id="pw-go">Đổi mật khẩu</button>
        </div>
      </form>`);
    const $m = (s) => m.querySelector(s), err = $m("#pw-err"), go = $m("#pw-go");
    const fail = (msg) => { err.textContent = msg; err.classList.remove("hidden"); go.disabled = false; go.textContent = "Đổi mật khẩu"; };
    $m("#pw-old").focus();
    $m("#pw-cancel").onclick = closeModal;
    $m("#pw-form").onsubmit = async (e) => {
      e.preventDefault();
      const oldPw = $m("#pw-old").value, newPw = $m("#pw-new").value;
      if (!oldPw || !newPw) return fail("Điền đủ các ô nhé.");
      if (newPw.length < 6) return fail("Mật khẩu mới phải có ít nhất 6 ký tự.");
      if (newPw !== $m("#pw-new2").value) return fail("Hai lần nhập mật khẩu mới không giống nhau.");
      err.classList.add("hidden"); go.disabled = true; go.textContent = "Đang đổi…";
      try {
        await loadFirebase();
        const u = auth.currentUser;
        if (!u) return fail("Phiên đăng nhập đã hết, hãy đăng nhập lại.");
        await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, oldPw));
        await u.updatePassword(newPw);
        closeModal();
        toast("Đã đổi mật khẩu. Lần sau đăng nhập bằng mật khẩu mới nhé.");
      } catch (e2) {
        fail(["auth/invalid-credential", "auth/wrong-password", "auth/invalid-login-credentials"].includes(e2.code) ? "Mật khẩu hiện tại chưa đúng." : fbError(e2));
      }
    };
  }

  async function signOut() {
    closeMenu();
    const c = conf();
    const m = await ask({
      title: "Đăng xuất?",
      body: `<p>Đăng xuất tài khoản <b>${esc((c && c.name) || "")}</b> khỏi máy này.</p>
             <label class="check-row"><input type="checkbox" id="so-wipe" />
               <span>Xóa luôn dữ liệu học khỏi máy này<br><span class="xs muted">Nên chọn nếu là máy dùng chung. Dữ liệu vẫn còn trên tài khoản, đăng nhập lại là có.</span></span></label>`,
      ok: "Đăng xuất"
    });
    if (!m) return;
    const wipe = m.querySelector("#so-wipe").checked;
    // Đẩy nốt phần vừa học lên tài khoản trước khi thoát
    for (let i = 0; busy && i < 50; i++) await new Promise((r) => setTimeout(r, 200));
    if (timer) await syncNow();
    setConf(null);
    try { localStorage.removeItem(BASE_KEY); } catch (e) { /* bỏ qua */ }
    if (auth) await auth.signOut().catch(() => {});
    if (wipe) { applying = true; WS.replaceState(null); applying = false; localStorage.removeItem(OWNER_KEY); clearStashes(); }
    setStatus("off"); WS.refresh();
    toast(wipe ? "Đã đăng xuất và xóa dữ liệu học khỏi máy này." : "Đã đăng xuất.");
  }

  // ---------- Góc trên: nút Đăng nhập / avatar + tên + menu ----------
  let menuOpen = false;
  const AV_COLORS = [
    "linear-gradient(135deg, #E58564, #C96442)",
    "linear-gradient(135deg, #E8879B, #C75670)",
    "linear-gradient(135deg, #E6A15C, #BA6D25)",
    "linear-gradient(135deg, #D97757, #9E472A)",
    "linear-gradient(135deg, #9B7EDE, #6D52B8)",
    "linear-gradient(135deg, #64A1E8, #3D73B8)"
  ];
  const colorOf = (s) => AV_COLORS[[...String(s)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AV_COLORS.length];
  const initials = (s) => String(s).split(/[._\-\s]+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";
  const avatar = (name, cls) => `<span class="avatar ${cls || ""}" style="background:${colorOf(name)}" aria-hidden="true">${esc(initials(name))}</span>`;

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    const menu = $("#ub-menu"), chip = $("#ub-chip");
    if (menu) menu.classList.add("hidden");
    if (chip) chip.setAttribute("aria-expanded", "false");
  }
  function renderUser() {
    const box = $("#user-box"), btn = $("#sync-btn");
    if (!box) return;
    if (!FB) { box.classList.add("hidden"); if (btn) btn.classList.remove("hidden"); return; }
    if (btn) btn.classList.add("hidden");   // có đăng nhập rồi thì nút đồng bộ GitHub cũ ẩn đi cho gọn
    box.classList.remove("hidden");
    const c = conf();
    if (!c || c.mode !== "cloud") {
      menuOpen = false;
      box.innerHTML = `<button class="btn btn-primary btn-sm" id="ub-login" type="button">Đăng nhập</button>`;
      $("#ub-login").onclick = openLogin;
      return;
    }
    const name = c.name || "?";
    box.innerHTML = `
      <button class="user-chip" id="ub-chip" type="button" aria-haspopup="menu" aria-expanded="${menuOpen}" title="${esc(name)} · ${esc(statusText())}">
        <span class="av-wrap">${avatar(name)}<span class="av-dot" data-state="${status}"></span></span>
        <span class="user-name">${esc(name)}</span>
        <svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <div class="user-menu ${menuOpen ? "" : "hidden"}" id="ub-menu" role="menu">
        <div class="um-head">${avatar(name, "lg")}<div style="min-width:0"><b>${esc(name)}</b>
          <div class="xs um-status" data-state="${status}">${esc(statusText())}</div></div></div>
        <button class="um-item" type="button" role="menuitem" data-act="sync" ${status === "busy" ? "disabled" : ""}>Đồng bộ ngay</button>
        <button class="um-item" type="button" role="menuitem" data-act="page">Thông tin tài khoản</button>
        <button class="um-item" type="button" role="menuitem" data-act="pw">Đổi mật khẩu</button>
        <button class="um-item danger" type="button" role="menuitem" data-act="out">Đăng xuất</button>
      </div>`;
    $("#ub-chip").onclick = (e) => {
      e.stopPropagation();
      menuOpen = !menuOpen;
      $("#ub-menu").classList.toggle("hidden", !menuOpen);
      $("#ub-chip").setAttribute("aria-expanded", String(menuOpen));
    };
    $("#ub-menu").onclick = (e) => {
      const act = e.target.closest("[data-act]");
      if (!act) return;
      const a = act.dataset.act;
      closeMenu();
      if (a === "sync") syncNow({ render: safeToRender(), toast: true });
      else if (a === "page") location.hash = "#sync";
      else if (a === "pw") openChangePassword();
      else if (a === "out") signOut();
    };
  }
  document.addEventListener("click", (e) => { const box = $("#user-box"); if (menuOpen && box && !box.contains(e.target)) closeMenu(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menuOpen) closeMenu(); });

  // ---------- Trang #sync ----------
  // Phần cài đồng bộ GitHub (cách cũ)
  function gistSetupHtml() {
    return `
        <div class="grid grid-2 sync-grid">
          <div class="card stack">
            <h3>Bước 1 · Tạo mã truy cập GitHub</h3>
            <ol class="sync-steps">
              <li>Bấm nút dưới (đăng nhập GitHub nếu được hỏi).</li>
              <li><b>Expiration</b>: chọn <b>No expiration</b> (hoặc 1 năm).</li>
              <li>Ô <b>gist</b> đã được tick sẵn. <b>Không tick thêm ô nào khác.</b></li>
              <li>Kéo xuống cuối, bấm <b>Generate token</b>, rồi copy mã bắt đầu bằng <code>ghp_</code>.</li>
            </ol>
            <a class="btn" href="${TOKEN_URL}" target="_blank" rel="noopener">Mở trang tạo mã trên GitHub ↗</a>
          </div>
          <div class="card stack">
            <h3>Bước 2 · Dán mã vào đây</h3>
            <input class="input mono" id="sy-token" type="password" placeholder="ghp_xxxxxxxxxxxxxxxxxxxx" autocomplete="off" spellcheck="false" />
            <button class="btn btn-primary" id="sy-connect">${status === "busy" ? "Đang kết nối…" : "Kết nối & đồng bộ"}</button>
            <p class="xs muted">Làm 2 bước này <b>trên từng máy</b> (nhà, công ty, điện thoại). Máy nào kết nối sau sẽ tự gộp dữ liệu với máy trước, không mất từ nào.</p>
          </div>
        </div>
        <div class="card flat sync-note small">
          🔒 <b>An toàn:</b> mã chỉ có quyền đọc/ghi <i>gist</i>, không đụng được vào code hay repo của bạn. Mã chỉ lưu trong trình duyệt của máy này, không nằm trong file sao lưu.
          Máy dùng chung thì bấm "Ngắt kết nối" khi xong. Lộ mã thì vào <a href="https://github.com/settings/tokens" target="_blank" rel="noopener">github.com/settings/tokens</a> bấm Delete là mã hết tác dụng ngay.
        </div>`;
  }
  function bindGist() {
    const btn = $("#sy-connect"), inp = $("#sy-token");
    if (!btn) return;
    btn.disabled = status === "busy";
    btn.onclick = () => connect(inp.value);
    inp.onkeydown = (e) => { if (e.key === "Enter") connect(inp.value); };
  }

  function drawPage() {
    const c = conf();
    const view = $("#view");
    if (!c && FB) {
      view.innerHTML = `
        <div class="page-head"><div><h1>Tài khoản</h1>
          <p>Bạn chưa đăng nhập. Không đăng nhập vẫn học bình thường, chỉ là dữ liệu nằm riêng trong máy này.</p></div></div>
        <div class="card stack login-card">
          <p>Đăng nhập để học trên nhiều máy (điện thoại, laptop…) mà vẫn giữ đúng tiến độ.</p>
          <div><button class="btn btn-primary" id="sy-login" type="button">Đăng nhập</button></div>
        </div>
        <details class="sync-alt"><summary>Cách khác: đồng bộ qua GitHub (dành cho dân kỹ thuật)</summary>${gistSetupHtml()}</details>`;
      $("#sy-login").onclick = openLogin;
      bindGist();
      return;
    }
    if (!c) {
      view.innerHTML = `
        <div class="page-head"><div><h1>Đồng bộ giữa các máy</h1>
          <p>Học ở nhà, mở máy công ty vẫn thấy đúng tiến độ. Dữ liệu học được lưu vào 1 <b>gist riêng tư</b> (file bí mật) trong tài khoản GitHub của bạn, mỗi máy tự kéo về và gộp lại.</p></div></div>
        ${gistSetupHtml()}`;
      bindGist();
      return;
    }
    const S = WS.S;
    const isCloud = c.mode === "cloud";
    const label = status === "busy" ? "Đang đồng bộ…" : status === "error" ? "Lỗi: " + esc(lastError)
      : c.lastSync ? "Đồng bộ lần cuối lúc " + new Date(c.lastSync).toLocaleString("vi-VN") : "Chưa đồng bộ";
    const account = isCloud
      ? `<span class="row" style="gap:8px">${avatar(c.name || "?")}<span>Tài khoản: <b>${esc(c.name || "")}</b></span></span>`
      : `Tài khoản GitHub: <b>${esc(c.login || "")}</b> · <a href="https://gist.github.com/${esc(c.gistId)}" target="_blank" rel="noopener">xem gist dữ liệu ↗</a>`;
    view.innerHTML = `
      <div class="page-head"><div><h1>${isCloud ? "Tài khoản" : "Đồng bộ giữa các máy"}</h1>
        <p>${isCloud ? "Đã đăng nhập." : "Đã bật."} App tự đồng bộ khi bạn mở web, khi quay lại tab, và khoảng 15 giây sau mỗi lần học.</p></div></div>
      <div class="card sync-status" data-state="${status}">
        <div class="row" style="gap:12px;align-items:flex-start">
          <span class="sync-big-dot"></span>
          <div style="flex:1;min-width:0">
            <b>${label}</b>
            <div class="small muted" style="margin-top:8px">${account}</div>
            <p class="small muted" style="margin-top:6px">Trong máy này: ${S.words.length} từ · ${Object.keys(S.articlesDone || {}).length} bài đã đọc · chuỗi ${(S.streak && S.streak.count) || 0} ngày</p>
          </div>
        </div>
        <div class="row" style="margin-top:16px;flex-wrap:wrap">
          <button class="btn btn-primary" id="sy-now" ${status === "busy" ? "disabled" : ""}>Đồng bộ ngay</button>
          ${isCloud ? `<button class="btn" id="sy-pw">Đổi mật khẩu</button>` : ""}
          <button class="btn btn-ghost" id="sy-off">${isCloud ? "Đăng xuất" : "Ngắt kết nối trên máy này"}</button>
          ${!isCloud && FB ? `<button class="btn" id="sy-login">Chuyển sang đăng nhập tài khoản</button>` : ""}
        </div>
      </div>
      <div class="card flat sync-note small">
        ${isCloud
          ? "🔒 Dữ liệu học được lưu trên tài khoản của bạn, chỉ bạn xem được. Học trên máy dùng chung (máy công ty, máy bạn bè) thì nhớ bấm <b>Đăng xuất</b> khi xong."
          : "💡 Mỗi lần đồng bộ, GitHub giữ lại 1 phiên bản cũ của gist (tab <i>Revisions</i>), lỡ có gì vẫn xem lại được. Ngắt kết nối chỉ xóa mã trên máy này, dữ liệu học trong máy và trên GitHub vẫn còn nguyên."}
      </div>`;
    $("#sy-now").onclick = () => syncNow({ render: false, toast: true });
    if (isCloud) $("#sy-pw").onclick = openChangePassword;
    if ($("#sy-login")) $("#sy-login").onclick = openLogin;
    $("#sy-off").onclick = isCloud ? signOut : async () => {
      if (!(await ask({ title: "Ngắt đồng bộ GitHub?", body: "<p>Chỉ ngắt trên máy này. Dữ liệu học trong máy và trên GitHub vẫn còn nguyên.</p>", ok: "Ngắt kết nối" }))) return;
      setConf(null); try { localStorage.removeItem(BASE_KEY); } catch (e) { /* bỏ qua */ }
      setStatus("off"); drawPage();
    };
  }

  // Cho phép kiểm thử hàm gộp từ bên ngoài (không dùng trong app)
  WS.sync = { merge, syncNow };
  WS.registerPage("sync", drawPage);

  // ---------- Mở web ----------
  const c0 = conf();
  setStatus(c0 ? "ok" : "off");
  // Có cài đăng nhập mà chưa đăng nhập (và chưa từng bấm "Để sau") → tự bật popup đăng nhập
  const maybeAskLogin = () => {
    let skipped = false; try { skipped = !!localStorage.getItem(SKIP_KEY); } catch (e) { /* bỏ qua */ }
    const c = conf();
    if (FB && !skipped && (!c || c.mode !== "cloud") && !modalEl) setTimeout(openLogin, 500);
  };
  if (c0 && c0.mode === "cloud") {
    if (!FB) { setConf(null); setStatus("off"); }            // đã gỡ cấu hình Firebase
    else loadFirebase().then(() => {
      if (auth.currentUser && auth.currentUser.uid === c0.uid) syncNow({ render: safeToRender() });
      else { setConf(null); setStatus("off"); toast("Phiên đăng nhập đã hết, đăng nhập lại nhé."); setTimeout(openLogin, 500); }
    }, (e) => setStatus("error", fbError(e)));
  } else {
    if (c0) setTimeout(() => syncNow({ render: safeToRender() }), 300);
    maybeAskLogin();
  }
})();
