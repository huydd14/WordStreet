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
      const c = conf();
      // Có cài đăng nhập mà chưa đăng nhập → nút hiện chữ "Đăng nhập" cho dễ thấy
      b.classList.toggle("login", !!FB && s === "off");
      b.title = s === "off" ? (FB ? "Đăng nhập để học trên nhiều máy" : "Chưa bật đồng bộ giữa các máy")
        : s === "busy" ? "Đang đồng bộ…"
        : s === "error" ? "Lỗi đồng bộ: " + lastError
        : (c && c.mode === "cloud" ? "Đã đăng nhập: " + (c.name || "") + " · đồng bộ" : "Đã đồng bộ")
          + (c && c.lastSync ? " lúc " + new Date(c.lastSync).toLocaleTimeString("vi-VN") : "");
    }
    if ((location.hash || "").startsWith("#sync")) drawPage();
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

  // ---------- Đăng nhập bằng tên + mật khẩu ----------
  // Tài khoản do chủ web tạo sẵn trong Firebase (Authentication → Users). Web KHÔNG cho tự đăng ký.
  let signingIn = false;
  const drawIfOpen = () => { if ((location.hash || "").startsWith("#sync")) drawPage(); };
  const toEmail = (u) => (u.includes("@") ? u : u + "@" + LOGIN_DOMAIN);
  const nameOf = (email) => String(email || "").replace("@" + LOGIN_DOMAIN, "");

  async function signIn(username, password) {
    username = String(username || "").trim().toLowerCase();
    if (!username || !password) { toast("Nhập tên đăng nhập và mật khẩu nhé."); return; }
    if (signingIn) return;
    signingIn = true; drawIfOpen();
    try {
      await loadFirebase();
      const res = await auth.signInWithEmailAndPassword(toEmail(username), password);
      await useAccount(res.user);
    } catch (e) {
      toast("Đăng nhập lỗi: " + fbError(e));
    } finally { signingIn = false; drawIfOpen(); }
  }

  // Vừa đăng nhập: quyết định dữ liệu đang có trong máy có được gộp vào tài khoản này không
  async function useAccount(user) {
    const S = WS.S;
    const owner = localStorage.getItem(OWNER_KEY);
    const hasData = (S.words || []).length > 0 || ((S.streak && S.streak.count) || 0) > 0;
    const who = nameOf(user.email) || "tài khoản này";
    let keepLocal = true;
    if (owner && owner !== user.uid) {
      // Máy dùng chung: dữ liệu trong máy là của người khác → KHÔNG trộn vào
      if (!confirm(`Dữ liệu học trong máy này đang thuộc về MỘT TÀI KHOẢN KHÁC.\n\nOK: chuyển sang dữ liệu của "${who}" (dữ liệu cũ trong máy được thay thế, nó vẫn còn nguyên trên tài khoản kia).\nHủy: không đăng nhập.`)) {
        await auth.signOut(); return;
      }
      keepLocal = false;
    } else if (!owner && hasData) {
      // Lần đầu đăng nhập trên máy đã học sẵn (vd máy của chủ web) → hỏi có đưa lên tài khoản không
      keepLocal = confirm(`Máy này đang có sẵn dữ liệu học (${(S.words || []).length} từ). Đưa vào tài khoản "${who}"?\n\nOK: gộp vào tài khoản (chọn cái này nếu đây là dữ liệu CỦA BẠN).\nHủy: không gộp, chỉ dùng dữ liệu của tài khoản.`);
    }
    const c = { mode: "cloud", uid: user.uid, name: who, lastSync: 0 };
    try { localStorage.removeItem(BASE_KEY); } catch (e) { /* bỏ qua */ }
    if (!keepLocal) {
      setStatus("busy");
      let remote;
      try { remote = await cloud.pull(c); }
      catch (e) { await auth.signOut(); setStatus("off"); toast("Đăng nhập lỗi: " + fbError(e)); return; }
      applying = true; WS.replaceState(remote); applying = false;
      if (remote) saveBase(remote);
    }
    setConf(c);
    localStorage.setItem(OWNER_KEY, c.uid);
    await syncNow({ render: false });
    WS.refresh();
    toast(status === "error" ? "Đã đăng nhập, nhưng đồng bộ lỗi: " + lastError : `Chào ${who}! Đã đăng nhập.`);
  }

  async function changePassword() {
    const oldPw = prompt("Nhập mật khẩu HIỆN TẠI:");
    if (!oldPw) return;
    const newPw = prompt("Nhập mật khẩu MỚI (ít nhất 6 ký tự):");
    if (!newPw) return;
    if (prompt("Nhập lại mật khẩu mới:") !== newPw) { toast("Hai lần nhập mật khẩu mới không giống nhau."); return; }
    try {
      await loadFirebase();
      const u = auth.currentUser;
      await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, oldPw));
      await u.updatePassword(newPw);
      toast("Đã đổi mật khẩu. Lần sau đăng nhập bằng mật khẩu mới nhé.");
    } catch (e) { toast("Đổi mật khẩu lỗi: " + fbError(e)); }
  }

  async function signOut() {
    if (!confirm("Đăng xuất khỏi máy này?")) return;
    const wipe = confirm("Xóa luôn dữ liệu học khỏi máy này?\n\nOK: xóa (nên chọn nếu đây là máy dùng chung). Dữ liệu vẫn còn trên tài khoản, đăng nhập lại là có.\nHủy: giữ lại trong máy.");
    // Đẩy nốt phần vừa học lên tài khoản trước khi thoát
    for (let i = 0; busy && i < 50; i++) await new Promise((r) => setTimeout(r, 200));
    if (timer) await syncNow();
    setConf(null);
    try { localStorage.removeItem(BASE_KEY); } catch (e) { /* bỏ qua */ }
    if (auth) await auth.signOut().catch(() => {});
    if (wipe) { applying = true; WS.replaceState(null); applying = false; localStorage.removeItem(OWNER_KEY); }
    setStatus("off"); WS.refresh();
    toast(wipe ? "Đã đăng xuất và xóa dữ liệu học khỏi máy này." : "Đã đăng xuất.");
  }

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
    btn.disabled = status === "busy";
    btn.onclick = () => connect(inp.value);
    inp.onkeydown = (e) => { if (e.key === "Enter") connect(inp.value); };
  }

  function drawPage() {
    const c = conf();
    const view = $("#view");
    if (!c && FB) {
      const wait = status === "busy" || signingIn;
      // Giữ lại tên đã gõ khi trang vẽ lại (vd lúc đang đăng nhập)
      const oldUser = $("#sy-user") ? $("#sy-user").value : "";
      view.innerHTML = `
        <div class="page-head"><div><h1>Đăng nhập</h1>
          <p>Đăng nhập để học trên nhiều máy (điện thoại, laptop…) mà vẫn đúng tiến độ. Không đăng nhập vẫn học bình thường, chỉ là dữ liệu nằm riêng trong máy này.</p></div></div>
        <form class="card stack login-card" id="sy-login" autocomplete="on">
          <label class="small"><b>Tên đăng nhập</b>
            <input class="input" id="sy-user" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="vd: huy" value="${esc(oldUser)}" ${wait ? "disabled" : ""} /></label>
          <label class="small"><b>Mật khẩu</b>
            <input class="input" id="sy-pass" name="password" type="password" autocomplete="current-password" ${wait ? "disabled" : ""} /></label>
          <button class="btn btn-primary btn-login" type="submit" ${wait ? "disabled" : ""}>${wait ? "Đang đăng nhập…" : "Đăng nhập"}</button>
          <p class="xs muted">Chưa có tài khoản hoặc quên mật khẩu? Nhờ chủ web tạo / đặt lại giúp. Mỗi tài khoản có kho học riêng, người khác không xem được.</p>
        </form>
        <details class="sync-alt"><summary>Cách khác: đồng bộ qua GitHub (dành cho dân kỹ thuật)</summary>${gistSetupHtml()}</details>`;
      $("#sy-login").onsubmit = (e) => { e.preventDefault(); signIn($("#sy-user").value, $("#sy-pass").value); };
      bindGist();
      if (!wait) (oldUser ? $("#sy-pass") : $("#sy-user")).focus();
      loadFirebase().catch(() => {}); // tải sẵn thư viện cho lúc bấm Đăng nhập được nhanh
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
      ? `Tài khoản: <b>${esc(c.name || "")}</b>`
      : `Tài khoản GitHub: <b>${esc(c.login || "")}</b> · <a href="https://gist.github.com/${esc(c.gistId)}" target="_blank" rel="noopener">xem gist dữ liệu ↗</a>`;
    view.innerHTML = `
      <div class="page-head"><div><h1>${isCloud ? "Tài khoản" : "Đồng bộ giữa các máy"}</h1>
        <p>${isCloud ? "Đã đăng nhập." : "Đã bật."} App tự đồng bộ khi bạn mở web, khi quay lại tab, và khoảng 15 giây sau mỗi lần học.</p></div></div>
      <div class="card sync-status" data-state="${status}">
        <div class="row" style="gap:12px;align-items:flex-start">
          <span class="sync-big-dot"></span>
          <div style="flex:1;min-width:0">
            <b>${label}</b>
            <p class="small muted" style="margin-top:4px">${account}</p>
            <p class="small muted">Trong máy này: ${S.words.length} từ · ${Object.keys(S.articlesDone || {}).length} bài đã đọc · chuỗi ${(S.streak && S.streak.count) || 0} ngày</p>
          </div>
        </div>
        <div class="row" style="margin-top:16px;flex-wrap:wrap">
          <button class="btn btn-primary" id="sy-now" ${status === "busy" ? "disabled" : ""}>Đồng bộ ngay</button>
          ${isCloud ? `<button class="btn" id="sy-pw">Đổi mật khẩu</button>` : ""}
          <button class="btn btn-ghost" id="sy-off">${isCloud ? "Đăng xuất" : "Ngắt kết nối trên máy này"}</button>
        </div>
      </div>
      <div class="card flat sync-note small">
        ${isCloud
          ? "🔒 Dữ liệu học được lưu trên tài khoản của bạn, chỉ bạn xem được. Học trên máy dùng chung (máy công ty, máy bạn bè) thì nhớ bấm <b>Đăng xuất</b> khi xong."
          : "💡 Mỗi lần đồng bộ, GitHub giữ lại 1 phiên bản cũ của gist (tab <i>Revisions</i>), lỡ có gì vẫn xem lại được. Ngắt kết nối chỉ xóa mã trên máy này, dữ liệu học trong máy và trên GitHub vẫn còn nguyên."}
      </div>`;
    $("#sy-now").onclick = () => syncNow({ render: false, toast: true });
    if (isCloud) $("#sy-pw").onclick = changePassword;
    $("#sy-off").onclick = isCloud ? signOut : () => {
      if (!confirm("Ngắt đồng bộ trên máy này? (Dữ liệu không bị xóa.)")) return;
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
  if (c0 && c0.mode === "cloud") {
    if (!FB) { setConf(null); setStatus("off"); }            // đã gỡ cấu hình Firebase
    else loadFirebase().then(() => {
      if (auth.currentUser && auth.currentUser.uid === c0.uid) syncNow({ render: safeToRender() });
      else { setConf(null); setStatus("off"); toast("Phiên đăng nhập đã hết, bấm “Đăng nhập” để vào lại nhé."); }
    }, (e) => setStatus("error", fbError(e)));
  } else if (c0) setTimeout(() => syncNow({ render: safeToRender() }), 300);
})();
