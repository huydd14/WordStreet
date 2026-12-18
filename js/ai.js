// =========================================================
// WordStreet — TRỢ LÝ AI HỌC TOEIC & TÀI CHÍNH (js/ai.js)
// Hoạt động theo cơ chế kép (Hybrid AI):
//   1. Chế độ Gemini AI trực tuyến: nếu có mã Gemini API miễn phí
//      (điền trong data/config.js hoặc dán trực tiếp trong ngăn AI),
//      trợ lý gọi thẳng mô hình Gemini để giải đáp mọi câu hỏi tự do,
//      chấm câu bạn đặt, phân biệt từ vựng và giải thích bẫy TOEIC.
//   2. Chế độ Phân tích Thông minh tích hợp sẵn (chạy ngay lập tức,
//      không cần khóa API): tự quét kho 1.500+ từ & đề TOEIC của web,
//      nhận diện họ từ (Word Family), mẫu ngữ pháp chỗ trống Part 5,
//      lỗi sai cá nhân và từ điển trực tuyến để giải thích chi tiết.
// =========================================================
(function () {
  "use strict";
  const { $, $$, esc, toast, ICONS } = WS;
  const KEY_STORE = "wordstreet_gemini_key_v1";
  const MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];

  let history = [];      // lịch sử hội thoại gửi kèm cho Gemini [{ role: "user"|"model", text }]
  let messages = [];     // tin nhắn hiển thị trong ngăn [{ who: "user"|"bot", html }]
  let keyBoxOpen = false;
  let showKeyText = false;
  let testingKey = false;
  let busy = false;
  let currentThought = "Marcus đang phân tích…";

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // Gõ từng cụm từ trực tiếp lên cây DOM (giữ nguyên mọi thẻ h4, ul, li, code, b, mark mà không bao giờ vỡ HTML)
  function streamRichHtml(targetEl, fullHtml) {
    return new Promise((resolve) => {
      if (!targetEl || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
        if (targetEl) targetEl.innerHTML = fullHtml;
        return resolve();
      }
      const src = document.createElement("div");
      src.innerHTML = fullHtml;
      const acts = Array.from(src.querySelectorAll(".ai-agent-acts"));
      acts.forEach((a) => a.remove());

      targetEl.innerHTML = "";
      const cursor = document.createElement("span");
      cursor.className = "ai-stream-cursor";
      cursor.setAttribute("aria-hidden", "true");

      const ops = [];
      function walk(node, getParent) {
        if (node.nodeType === 3) {
          const txt = node.nodeValue || "";
          if (!txt) return;
          const tokens = txt.match(/\S+\s*|\s+/g) || [];
          let textNode = null;
          tokens.forEach((tk) => {
            ops.push(() => {
              const p = getParent();
              if (!textNode) {
                textNode = document.createTextNode("");
                p.appendChild(textNode);
              }
              textNode.nodeValue += tk;
              if (p.tagName !== "UL" && p.tagName !== "OL") p.appendChild(cursor);
            });
          });
        } else if (node.nodeType === 1) {
          let clone = null;
          const getClone = () => {
            if (!clone) {
              clone = node.cloneNode(false);
              getParent().appendChild(clone);
            }
            return clone;
          };
          if (!node.childNodes.length) {
            ops.push(() => { getClone(); });
          } else {
            Array.from(node.childNodes).forEach((ch) => walk(ch, getClone));
          }
        }
      }
      Array.from(src.childNodes).forEach((ch) => walk(ch, () => targetEl));

      const total = ops.length;
      const perTick = total > 120 ? 3 : total > 48 ? 2 : 1;
      let idx = 0;
      const listEl = $("#ai-chat-list");

      const tick = () => {
        if (!document.body.contains(targetEl)) return resolve();
        let n = 0;
        while (idx < total && n < perTick) {
          ops[idx++]();
          n++;
        }
        if (listEl) listEl.scrollTop = listEl.scrollHeight;
        if (idx < total) setTimeout(tick, 24);
        else {
          if (cursor.parentNode) cursor.remove();
          acts.forEach((a) => targetEl.appendChild(a));
          if (listEl) listEl.scrollTop = listEl.scrollHeight;
          resolve();
        }
      };
      tick();
    });
  }

  function getApiKey() {
    // Ưu tiên khóa lưu trong tài khoản đồng bộ đám mây (WS.S.gemini) → chỉ nhập 1 lần là mọi máy tự có!
    const sKey = WS.S && WS.S.gemini && typeof WS.S.gemini.key === "string" ? WS.S.gemini.key.trim() : "";
    if (sKey) return sKey;
    const cfgKey = (window.WS_CONFIG && window.WS_CONFIG.geminiKey || "").trim();
    if (cfgKey) return cfgKey;
    try { return (localStorage.getItem(KEY_STORE) || "").trim(); } catch (e) { return ""; }
  }
  function setApiKey(k) {
    const clean = String(k || "").trim();
    if (WS.S) {
      WS.S.gemini = { key: clean, mod: Date.now() };
      WS.save(); // tự động đẩy lên Firebase riêng tư của tài khoản đang đăng nhập
    }
    try {
      if (clean) localStorage.setItem(KEY_STORE, clean);
      else localStorage.removeItem(KEY_STORE);
    } catch (e) { /* bỏ qua */ }
    if (messages.length === 1 && messages[0].welcome) messages = [];
  }
  function maskKey(k) {
    if (!k || k.length < 12) return "";
    return k.slice(0, 6) + "••••••••" + k.slice(-4);
  }

  // ---------- Chuyển Markdown gọn của AI sang HTML an toàn ----------
  function mdToHtml(md) {
    const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    let out = "", inList = false;
    const fmt = (s) => esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*(.+?)\*/g, "<i>$1</i>");

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        if (inList) { out += "</ul>"; inList = false; }
        continue;
      }
      if (/^#{1,4}\s+/.test(line)) {
        if (inList) { out += "</ul>"; inList = false; }
        out += `<h4>${fmt(line.replace(/^#{1,4}\s+/, ""))}</h4>`;
      } else if (/^[-*•]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
        if (!inList) { out += "<ul>"; inList = true; }
        out += `<li>${fmt(line.replace(/^([-*•]|\d+\.)\s+/, ""))}</li>`;
      } else {
        if (inList) { out += "</ul>"; inList = false; }
        out += `<p>${fmt(line)}</p>`;
      }
    }
    if (inList) out += "</ul>";
    return out || "<p>Không có nội dung phản hồi.</p>";
  }

  // ---------- Gọi Google Gemini API (Hỗ trợ SSE Streaming thời gian thực) ----------
  async function callGeminiStream(promptText, onChunk) {
    const key = getApiKey();
    if (!key) return null;
    const S = WS.S;
    const due = WS.dueWords().length;
    const personaName = (S.persona && S.persona.id) || "balanced";
    const sysPrompt =
      "Bạn là Marcus — AI Agent dạy TOEIC 800+ và Tiếng Anh Tài chính của ứng dụng WordStreet. " +
      "Hãy trả lời bằng tiếng Việt ngắn gọn, súc tích, dễ thương, thân thiện và cực kỳ thực chiến cho người luyện thi TOEIC. " +
      "Khi giải thích từ vựng hoặc câu hỏi: nêu rõ từ loại (danh/động/tính/trạng), cụm từ hay đi kèm (collocations), mẹo nhận biết nhanh trong phòng thi Part 5–7 và 1–2 ví dụ ngắn có dịch nghĩa. " +
      `Thông tin người học hiện tại: phong cách học '${personaName}', đã lưu ${S.words.length} từ, đang có ${due} thẻ chờ ôn, ${WS.openMistakes()} câu trong Sổ câu sai.`;

    const contents = history.slice(-6).map((h) => ({
      role: h.role,
      parts: [{ text: h.text }]
    }));
    contents.push({ role: "user", parts: [{ text: promptText }] });

    let lastErr = null;
    for (const model of MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: sysPrompt }] },
              contents,
              generationConfig: { temperature: 0.45, maxOutputTokens: 1000 }
            })
          }
        );
        if (res.status === 400 || res.status === 403) {
          const errData = await res.json().catch(() => ({}));
          const msg = (errData.error && errData.error.message) || "";
          if (/API key not valid|API_KEY_INVALID/i.test(msg)) throw new Error("INVALID_KEY");
        }
        if (!res.ok || !res.body) { lastErr = new Error("HTTP " + res.status); continue; }

        const reader = res.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "", fullText = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const ln of lines) {
            const trimmed = ln.trim();
            if (!trimmed.startsWith("data:")) continue;
            const jsonStr = trimmed.slice(5).trim();
            if (!jsonStr || jsonStr === "[DONE]") continue;
            try {
              const obj = JSON.parse(jsonStr);
              const parts = (((obj.candidates || [])[0] || {}).content || {}).parts;
              if (Array.isArray(parts)) {
                const delta = parts.map((p) => p.text || "").join("");
                if (delta) {
                  fullText += delta;
                  if (onChunk) onChunk(fullText);
                }
              }
            } catch (e) { /* bỏ qua dòng lẻ */ }
          }
        }
        const reply = fullText.trim();
        if (reply) {
          history.push({ role: "user", text: promptText });
          history.push({ role: "model", text: reply });
          return mdToHtml(reply);
        }
      } catch (e) {
        if (e && e.message === "INVALID_KEY") throw e;
        lastErr = e;
      }
    }
    throw lastErr || new Error("NETWORK");
  }

  // =========================================================
  // BỘ PHÂN TÍCH TOEIC THÔNG MINH TÍCH HỢP SẴN (KHÔNG CẦN KEY)
  // =========================================================
  const SUFFIX_RULES = [
    { re: /(tion|sion|ment|ance|ence|ity|ness|ship|hood|ure)$/i, pos: "Danh từ (Noun)", tip: "Đứng sau mạo từ (a/an/the), tính từ sở hữu (his/our/their) hoặc tính từ." },
    { re: /(or|er|ist|ant|ent|ee)$/i, pos: "Danh từ chỉ người / tác nhân", tip: "Chú ý phân biệt danh từ chỉ người (`applicant`, `employee`) và danh từ chỉ vật/việc (`application`, `employment`) trong Part 5!" },
    { re: /(ive|able|ible|ous|ious|al|ful|less|ic|ary)$/i, pos: "Tính từ (Adjective)", tip: "Đứng trước danh từ để bổ nghĩa, hoặc đứng sau `be / become / remain / seem / find + O + adj`." },
    { re: /ly$/i, pos: "Trạng từ (Adverb)", tip: "Bổ nghĩa cho động từ thường, tính từ, hoặc đứng giữa `be + adv + V3/ed` / `have + adv + V3/ed` (câu ăn điểm kinh điển của Part 5!)." },
    { re: /(ize|ise|ify|ate|en)$/i, pos: "Động từ (Verb)", tip: "Đứng sau chủ ngữ hoặc nguyên mẫu sau `will / can / must / should / please / to`." }
  ];

  function detectSuffix(word) {
    const w = String(word || "").trim().toLowerCase();
    if (w.includes(" ") || w.length < 5) return null;
    return SUFFIX_RULES.find((r) => r.re.test(w)) || null;
  }

  function findWordFamily(word) {
    const w = String(word || "").trim().toLowerCase();
    if (!w || w.includes(" ") || w.length < 4) return [];
    const root = w.slice(0, Math.max(4, Math.min(6, w.length - 2)));
    const all = (WS.data && WS.data.ALL_TERMS) || [];
    const seen = new Set([w]);
    const fam = [];
    for (const t of all) {
      const k = t.term.toLowerCase();
      if (seen.has(k) || k.includes(" ")) continue;
      if (k.startsWith(root)) {
        seen.add(k);
        fam.push(t);
        if (fam.length >= 5) break;
      }
    }
    return fam;
  }

  function findCorpusExamples(word) {
    const out = [];
    const rx = WS.termRegex(word);
    const articles = ((WS.data && WS.data.TOEIC_ARTICLES) || []).concat((WS.data && WS.data.ARTICLES) || []);
    for (const a of articles) {
      for (const p of (a.paragraphs || [])) {
        for (const s of WS.splitSentences(p)) {
          if (rx.test(s)) {
            out.push({ text: s, src: a.title });
            if (out.length >= 2) return out;
          }
        }
      }
    }
    const quizzes = ((WS.data && WS.data.QUIZ) || []).concat(WS.TOEIC_QUIZ || []);
    for (const q of quizzes) {
      const full = q.q.replace(/_{3,}/g, q.options[q.answer]);
      if (rx.test(full)) {
        out.push({ text: full, src: "Đề Part 5" });
        if (out.length >= 2) return out;
      }
    }
    return out;
  }

  async function localAnalyzeWord(rawWord, context) {
    const clean = String(rawWord || "").trim();
    const term = WS.findTerm(clean) || WS.findWord(clean);
    const fam = findWordFamily(term ? term.term : clean);
    const suf = detectSuffix(term ? term.term : clean);
    const corpus = findCorpusExamples(term ? term.term : clean);
    let vi = term && term.vi ? term.vi : await WS.translateVi(clean);

    let html = `<h4>✦ Phân tích từ: ${esc(term ? term.term : clean)}</h4>`;
    html += `<p><b>Nghĩa trọng tâm:</b> ${esc(vi || "Chưa tra được nghĩa (kiểm tra mạng)")}` +
      `${term && term.ipa ? ` · <code>${esc(term.ipa)}</code>` : ""}` +
      `${term && term.pos ? ` · <b>(${esc(term.pos)})</b>` : ""}</p>`;

    if (term && term.en) html += `<p><b>Bản chất tiếng Anh:</b> ${esc(term.en)}</p>`;
    if (suf) html += `<p><b>Nhận diện từ loại Part 5:</b> Đuôi từ gợi ý <b>${esc(suf.pos)}</b>. ${mdToHtml(suf.tip).replace(/^<p>|<\/p>$/g, "")}</p>`;

    if (term && (term.collocations || term.synonyms)) {
      html += "<ul>";
      if (term.collocations) html += `<li><b>Cụm đi kèm (Collocations):</b> ${esc(term.collocations)}</li>`;
      if (term.synonyms) html += `<li><b>Từ đồng nghĩa / Paraphrase Part 7:</b> ${esc(term.synonyms)}</li>`;
      if (term.note) html += `<li><b>Lưu ý phòng thi:</b> ${esc(term.note)}</li>`;
      html += "</ul>";
    }

    if (fam.length) {
      html += `<p><b>Họ từ liên quan trong kho TOEIC:</b></p><ul>` +
        fam.map((f) => `<li><code>${esc(f.term)}</code> ${f.pos ? `(${esc(f.pos)})` : ""} — ${esc(f.vi)}</li>`).join("") +
        `</ul>`;
    }

    if (context) {
      const ctxVi = await WS.translateVi(context);
      html += `<p><b>Trong câu bạn đang đọc:</b><br/><i>“${WS.highlight(context, term ? term.term : clean)}”</i>` +
        (ctxVi ? `<br/><span class="muted small">→ ${esc(ctxVi)}</span>` : "") + `</p>`;
    } else if (term && term.example) {
      html += `<p><b>Ví dụ chuẩn TOEIC:</b> <i>“${WS.highlight(term.example, term.term)}”</i></p>`;
    } else if (corpus.length) {
      html += `<p><b>Gặp trong bài của WordStreet:</b></p><ul>` +
        corpus.map((c) => `<li><i>“${WS.highlight(c.text, clean)}”</i> <span class="muted xs">(${esc(c.src)})</span></li>`).join("") +
        `</ul>`;
    }
    return html + wordAgentActions(term ? term.term : clean, vi || "", context || (term && term.example) || "");
  }

  // Nút hành động trực tiếp của AI Agent (Phát âm + Nạp thẳng vào kho Ôn tập SRS)
  function wordAgentActions(word, vi, ctx) {
    const clean = String(word || "").trim();
    if (!clean) return "";
    const saved = !!WS.findWord(clean);
    return `<div class="ai-agent-acts">
      <button type="button" class="ai-qchip" data-agent-say="${esc(clean)}">${ICONS.speak} Nghe phát âm</button>
      <button type="button" class="ai-qchip" data-agent-save="${esc(clean)}" data-agent-vi="${esc(vi || "")}" data-agent-ctx="${esc(ctx || "")}" ${saved ? "disabled" : ""}>
        ${saved ? "✓ Đã có trong lịch Ôn tập" : `+ Nạp “${esc(clean)}” vào Ôn tập`}
      </button>
    </div>`;
  }

  // Chấm nhanh lỗi ngữ pháp TOEIC hay gặp khi người học tự đặt câu tiếng Anh
  async function localCheckSentence(rawSent) {
    const sent = String(rawSent || "").replace(/^(chấm câu|sửa câu|check)\s*[:\-]?\s*/i, "").trim();
    const notes = [];
    if (/\bdiscuss\s+about\b/i.test(sent)) notes.push("<code>discuss</code> là ngoại động từ, đi thẳng với tân ngữ → bỏ <code>about</code> (dùng <code>discuss the plan</code>).");
    if (/\bdespite\s+of\b/i.test(sent)) notes.push("Không dùng <code>despite of</code> → sửa thành <code>despite + N/V-ing</code> hoặc <code>in spite of + N/V-ing</code>.");
    if (/\blook(?:ing)?\s+forward\s+to\s+([a-z]+)\b/i.test(sent)) {
      const m = sent.match(/\blook(?:ing)?\s+forward\s+to\s+([a-z]+)\b/i);
      if (m && !/ing$/i.test(m[1]) && !/^(the|a|an|our|your|his|her|their|this|that)$/i.test(m[1])) {
        notes.push(`Sau cấu trúc <code>look forward to</code> chữ <i>to</i> là giới từ → động từ phải chia <b>V-ing</b> (sửa <code>${esc(m[1])}</code> thành dạng <code>-ing</code>).`);
      }
    }
    if (/\bwant\s+(?!to\b)[a-z]{3,}\b/i.test(sent)) notes.push("Sau <code>want</code> cần <code>to + V nguyên mẫu</code> (vd: <code>want to apply</code>).");
    if (/\bapply\s+(?:the|a|an|this)\s+(?:position|job)\b/i.test(sent)) notes.push("Ứng tuyển vị trí nào cần giới từ <code>for</code>: <code>apply FOR the position</code>.");
    if (/\bexplain\s+(?:me|him|her|us|them)\b/i.test(sent)) notes.push("Không nói <code>explain me</code> → phải có <code>to</code>: <code>explain TO me</code> (hoặc <code>explain the issue to me</code>).");
    if (!/^[A-Z]/.test(sent)) notes.push("Đầu câu tiếng Anh nên viết hoa chữ cái đầu.");
    if (!/[.!?]$/.test(sent)) notes.push("Cuối câu nên có dấu chấm <code>.</code> hoặc dấu hỏi <code>?</code>.");

    const vi = await WS.translateVi(sent);
    let html = `<h4>✦ Chấm câu tiếng Anh của bạn</h4>`;
    html += `<p><b>Câu bạn viết:</b> <i>“${esc(sent)}”</i>` + (vi ? `<br/><span class="muted small">→ Nghĩa hiểu được: ${esc(vi)}</span>` : "") + `</p>`;
    if (notes.length) {
      html += `<p><b>Điểm cần sửa để chuẩn ngữ pháp TOEIC:</b></p><ul>${notes.map((n) => `<li>${n}</li>`).join("")}</ul>`;
    } else {
      html += `<p>✓ Không phát hiện lỗi bẫy giới từ / cấu trúc cơ bản. Nếu muốn mình <b>nâng cấp câu này lên văn phong email thương mại TOEIC 800+</b>, hãy gắn mã Gemini Key miễn phí ở góc trên nhé!</p>`;
    }
    return html + `<div class="ai-agent-acts"><button type="button" class="ai-qchip" data-agent-say="${esc(sent)}">${ICONS.speak} Nghe đọc cả câu</button></div>`;
  }

  function localAnalyzeQuestion(qObj) {
    const { q, options, answer, chosen, explain } = qObj;
    const rightOpt = options[answer];
    const parts = String(q).split(/_{3,}/);
    const before = (parts[0] || "").trim();
    const after = (parts[1] || "").trim();
    const prevWord = (before.split(/\s+/).pop() || "").replace(/[^A-Za-z]/g, "").toLowerCase();
    const nextWord = (after.split(/\s+/)[0] || "").replace(/[^A-Za-z]/g, "").toLowerCase();

    const hints = [];
    if (/^(will|would|can|could|should|must|may|might|please)$/i.test(prevWord)) {
      hints.push(`Ngay trước chỗ trống là trợ động từ khuyết thiếu <code>${esc(prevWord)}</code> → theo sau bắt buộc là <b>động từ nguyên mẫu (V-inf)</b> (hoặc trạng từ bổ nghĩa rồi tới V-inf).`);
    } else if (/^(a|an|the|this|that|these|those|our|their|his|her|its|your|my|each|every)$/i.test(prevWord)) {
      if (/^(of|in|for|on|at|to|with|from|by|that|which|who)$/i.test(nextWord) || !nextWord) {
        hints.push(`Trước chỗ trống là từ hạn định <code>${esc(prevWord)}</code> và phía sau là giới từ/kết cụm (<code>${esc(nextWord || "cuối câu")}</code>) → chỗ trống cần một <b>Danh từ chính (Noun)</b>.`);
      } else {
        hints.push(`Trước chỗ trống là <code>${esc(prevWord)}</code> và sau là <code>${esc(nextWord)}</code> → kiểm tra cụm <b>Tính từ + Danh từ</b> (nếu <code>${esc(nextWord)}</code> đã là danh từ thì chỗ trống cần <b>Tính từ</b>).`);
      }
    } else if (/^(in|on|at|of|for|with|by|without|about|from|into|through|during|despite)$/i.test(prevWord)) {
      hints.push(`Ngay trước chỗ trống là giới từ <code>${esc(prevWord)}</code> → theo sau giới từ phải là <b>Danh từ / Cụm danh từ</b> hoặc <b>V-ing</b>.`);
    } else if (/^(is|are|was|were|be|been)$/i.test(prevWord) && /^by$/i.test(nextWord)) {
      hints.push(`Cấu trúc <code>${esc(prevWord)} + _____ + by</code> là dấu hiệu kinh điển của <b>câu bị động (be + V3/ed)</b>.`);
    }

    let html = `<h4>✦ Mổ xẻ chi tiết câu hỏi</h4>`;
    html += `<p><b>Đáp án chuẩn:</b> <code>${"ABCD"[answer]}. ${esc(rightOpt)}</code></p>`;
    if (chosen != null && chosen !== answer) {
      const chSuf = detectSuffix(options[chosen]);
      html += `<p><b>Vì sao dễ nhầm sang ${"ABCD"[chosen]} (<code>${esc(options[chosen])}</code>):</b> ` +
        (chSuf ? `<code>${esc(options[chosen])}</code> mang đuôi của <b>${esc(chSuf.pos)}</b>, chưa khớp vị trí ngữ pháp hoặc ngữ cảnh của chỗ trống.` : `Phương án này khác nghĩa hoặc sai dạng thức so với yêu cầu của câu.`) + `</p>`;
    }
    if (hints.length) {
      html += `<p><b>Dấu hiệu nhìn nhanh 3 giây:</b></p><ul>${hints.map((h) => `<li>${h}</li>`).join("")}</ul>`;
    }
    if (explain) html += `<p><b>Giải thích cốt lõi:</b> ${esc(explain)}</p>`;

    html += `<p><b>Soi nhanh 4 phương án:</b></p><ul>` +
      options.map((o, idx) => {
        const sf = detectSuffix(o);
        const t = WS.findTerm(o);
        return `<li><b>${"ABCD"[idx]}.</b> <code>${esc(o)}</code>${idx === answer ? " ✓" : ""}` +
          `${t ? ` — ${esc(t.vi)} (${esc(t.pos || "")})` : sf ? ` — dạng ${esc(sf.pos)}` : ""}</li>`;
      }).join("") + `</ul>`;
    return html;
  }

  function localAnalyzeMistakes() {
    const S = WS.S;
    const open = Object.entries(S.mistakes || {}).filter(([, m]) => m && !m.fixed);
    const topicStats = Object.entries(S.quizStats || {})
      .filter(([, v]) => v && v.t >= 2)
      .map(([k, v]) => ({ name: WS.topicOf(k).name, pct: Math.round((v.c / v.t) * 100), c: v.c, t: v.t }))
      .sort((a, b) => a.pct - b.pct);

    if (!open.length && !topicStats.length) {
      return `<h4>✦ Phân tích lỗi sai cá nhân</h4>
        <p>Hiện tại sổ câu sai của bạn đang sạch tinh! Hãy thử làm 10 câu ở mục <b>Luyện đề Part 5</b>, hệ thống sẽ tự ghi nhận những bẫy bạn hay vấp để phân tích chuyên sâu tại đây.</p>`;
    }

    let html = `<h4>✦ Chẩn đoán điểm nghẽn điểm số của bạn</h4>`;
    if (open.length) {
      const byDeck = {};
      open.forEach(([, m]) => { byDeck[m.deck] = (byDeck[m.deck] || 0) + 1; });
      const labels = { toeic: "TOEIC Part 5", fin: "Tài chính nâng cao", p2: "Nghe Part 2", p34: "Nghe Part 3–4", p6: "Đọc điền Part 6" };
      html += `<p>Bạn đang có <b>${open.length} câu chưa gỡ</b> trong Sổ câu sai:</p><ul>` +
        Object.entries(byDeck).map(([d, n]) => `<li><b>${esc(labels[d] || d)}:</b> ${n} câu chờ sửa</li>`).join("") + `</ul>`;

      // Lấy tối đa 3 câu Part 5 sai nhiều lần nhất để nhắc trực tiếp
      const bank = (WS.TOEIC_QUIZ || []).concat((WS.data && WS.data.QUIZ) || []);
      const topWrong = open
        .filter(([, m]) => m.deck === "toeic" || m.deck === "fin")
        .sort((a, b) => b[1].n - a[1].n)
        .slice(0, 3)
        .map(([key, m]) => {
          const snippet = key.split("|").slice(1).join("|");
          const hit = bank.find((q) => String(q.q).slice(0, 120) === snippet);
          return hit ? { q: hit, n: m.n } : null;
        }).filter(Boolean);

      if (topWrong.length) {
        html += `<p><b>Các câu bạn vấp nhiều nhất cần chú ý:</b></p><ul>` +
          topWrong.map((x) => `<li><i>“${esc(x.q.q.replace(/_{3,}/g, "_____"))}”</i><br/>→ Đáp án: <code>${esc(x.q.options[x.q.answer])}</code> <span class="muted xs">(sai ${x.n} lần)</span></li>`).join("") +
          `</ul>`;
      }
    }
    if (topicStats.length) {
      const weakest = topicStats.slice(0, 2);
      html += `<p><b>Tỷ lệ đúng thấp nhất theo chủ đề:</b> ` +
        weakest.map((w) => `<b>${esc(w.name)} (${w.pct}% · ${w.c}/${w.t})</b>`).join(", ") + `.</p>`;
    }
    html += `<p>💡 <b>Chiến thuật tăng điểm nhanh nhất:</b> Vào mục <a href="#mistakes" onclick="document.getElementById('ai-close').click()">Sổ câu sai</a> giải quyết dứt điểm từng nhóm 10 câu trước khi làm đề mới.</p>`;
    return html;
  }

  function localDueHooks() {
    const due = WS.dueWords().sort((a, b) => (a.srs.ease || 2.5) - (b.srs.ease || 2.5)).slice(0, 4);
    const pool = due.length ? due : WS.S.words.slice(0, 4);
    if (!pool.length) {
      return `<h4>✦ Mẹo nhớ nhanh từ vựng</h4><p>Bạn chưa có từ nào trong kho ôn tập. Hãy bấm <b>Học bài tiếp</b> ở trang Hôm nay để nạp 10 từ đầu tiên nhé!</p>`;
    }
    let html = `<h4>✦ Bản tóm tắt & móc nhớ nhanh ${pool.length} từ cần ưu tiên</h4><ul>`;
    for (const w of pool) {
      const suf = detectSuffix(w.term);
      html += `<li><code>${esc(w.term)}</code> ${w.ipa ? `<span class="muted xs">${esc(w.ipa)}</span>` : ""} — <b>${esc(w.vi)}</b>` +
        (w.collocations ? `<br/><span class="small">🔗 Cụm tủ: <i>${esc(w.collocations)}</i></span>` : "") +
        (!w.collocations && suf ? `<br/><span class="small">🧩 Dạng từ: ${esc(suf.pos)}</span>` : "") +
        (w.context ? `<br/><span class="muted xs">Ví dụ: “${WS.highlight(w.context, w.term)}”</span>` : "") +
        `</li>`;
    }
    html += `</ul><p>Nhẩm nhanh qua 1 lượt rồi bấm vào <a href="#review" onclick="document.getElementById('ai-close').click()">Ôn tập</a> lật thẻ 3D là nhớ cực chắc!</p>`;
    return html;
  }

  const CONFUSABLES = [
    {
      title: "reimburse · refund · compensate",
      items: [
        "<code>reimburse</code> (v): <b>hoàn trả lại công tác phí</b> cho nhân viên (sau khi nộp hóa đơn `receipts / travel expenses`).",
        "<code>refund</code> (v/n): <b>hoàn tiền mua hàng/vé</b> cho khách hàng (`full refund within 30 days`).",
        "<code>compensate</code> (v): <b>đền bù thiệt hại / trả thù lao</b> (`compensate for the delay / overtime`)."
      ]
    },
    {
      title: "although / even though · despite / in spite of",
      items: [
        "<code>although / even though</code> + <b>Mệnh đề (S + V)</b>: <i>Although sales rose, costs remained high.</i>",
        "<code>despite / in spite of</code> + <b>Danh từ / Cụm danh từ / V-ing</b>: <i>Despite the heavy rain, the flight departed on time.</i>",
        "Bẫy kinh điển: tuyệt đối không có `despite of` (hoặc dùng `despite`, hoặc `in spite of`)."
      ]
    },
    {
      title: "economic · economical",
      items: [
        "<code>economic</code> (adj): thuộc về <b>nền kinh tế</b> (`economic growth`, `economic policy`).",
        "<code>economical</code> (adj): <b>tiết kiệm</b> tiền bạc, nhiên liệu, thời gian (`an economical hybrid car`)."
      ]
    },
    {
      title: "comply with · abide by · adhere to",
      items: [
        "Cả 3 đều mang nghĩa <b>tuân thủ quy định / hợp đồng</b> và cực hay ra giới từ đi kèm ở Part 5:",
        "<code>comply WITH</code> · <code>abide BY</code> · <code>adhere TO</code> · <code>conform TO/WITH</code> + `regulations / safety standards`."
      ]
    },
    {
      title: "affect · effect",
      items: [
        "<code>affect</code> (thường là Động từ): <b>ảnh hưởng đến</b> (`Rising rates affect housing demand`).",
        "<code>effect</code> (thường là Danh từ): <b>tác động / hiệu lực</b> (`take effect next Monday` = có hiệu lực từ thứ Hai tới)."
      ]
    }
  ];
  let confIdx = 0;

  function localConfusable() {
    const c = CONFUSABLES[confIdx++ % CONFUSABLES.length];
    const fmtCode = (s) => s.replace(/`([^`]+)`/g, "<code>$1</code>");
    return `<h4>✦ Bẫy cặp từ kinh điển TOEIC: ${c.title}</h4><ul>` +
      c.items.map((x) => `<li>${fmtCode(x)}</li>`).join("") +
      `</ul><p class="xs muted">Bấm lại nút “Bẫy từ dễ nhầm” để xem cặp bẫy tiếp theo!</p>`;
  }

  // =========================================================
  // GIAO DIỆN NGĂN TRƯỢT TRỢ LÝ AI
  // =========================================================
  function renderDrawer() {
    const drawer = $("#ai-drawer");
    if (!drawer) return;
    const hasKey = !!getApiKey();

    if (!messages.length) {
      messages.push({
        who: "bot",
        welcome: true,
        html: `<div class="ai-welcome-hero">
            <img src="icons/ai-mascot.png" alt="Marcus AI" />
            <div>
              <h4 style="margin-bottom:3px">Xin chào! Mình là Marcus — Cố vấn AI tiếng Anh của bạn</h4>
              <p class="xs muted">Hỗ trợ từ vựng tài chính, bẫy ngữ pháp TOEIC 800+, sửa câu tiếng Anh &amp; nạp thẳng từ vào lịch Ôn tập.</p>
            </div>
          </div>
          <p>Bạn có thể gõ <b>từ tiếng Anh</b> bất kỳ, dán câu nhờ sửa ngữ pháp, hoặc bấm các nút chẩn đoán nhanh bên dưới nhé!</p>` +
          (hasKey
            ? `<p class="xs muted">🟢 Đã kết nối <b>Google Gemini AI</b> — sẵn sàng hội thoại tiếng Anh, giải đáp tự do và viết lại câu chuẩn thương mại!</p>`
            : `<p class="xs muted">⚡ Đang chạy <b>Engine TOEIC nội bộ</b>. Bấm nút <b>Kết nối Gemini</b> ở góc trên (miễn phí 100%, chỉ làm 1 lần) để mở khóa hội thoại tự do nhé.</p>`)
      });
    }

    drawer.innerHTML = `
      <div class="sheet-head" style="padding:14px 18px">
        <div class="row between" style="gap:8px;flex-wrap:nowrap">
          <div class="row" style="gap:10px;min-width:0;flex:1">
            <span class="ai-head-logo" aria-hidden="true"><img src="icons/ai-avatar.png" alt="" /></span>
            <div style="min-width:0">
              <div style="font-weight:800;font-size:15.5px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Marcus · English AI</div>
              <div class="xs muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Gia sư TOEIC &amp; từ vựng</div>
            </div>
          </div>
          <div class="row" style="gap:6px;flex-shrink:0">
            <button type="button" class="ai-mode-pill ${hasKey ? "is-live" : ""}" id="ai-key-toggle" title="Cài đặt kết nối Google Gemini AI">
              <span class="ai-mode-dot"></span>
              <span>${hasKey ? "Gemini Live" : "Kết nối Gemini"}</span>
            </button>
            <button type="button" class="icon-btn" id="ai-close" title="Đóng">${ICONS.close}</button>
          </div>
        </div>

        <div class="ai-key-box ${keyBoxOpen ? "" : "hidden"}" id="ai-key-box">
          <div class="ai-key-head">
            <b style="font-size:13.5px">Kết nối Google Gemini AI</b>
            <span class="tag green">Miễn phí · Chỉ làm 1 lần</span>
          </div>
          ${hasKey ? `
            <div class="ai-key-connected">
              <span>🟢 Đang kết nối mã <code>${esc(maskKey(getApiKey()))}</code></span>
              <button type="button" class="btn btn-ghost btn-sm" id="ai-key-clear" style="height:26px;padding:0 8px;color:var(--danger)">Ngắt kết nối</button>
            </div>
          ` : ""}
          <div class="ai-key-steps">
            <div class="ai-key-step">
              <span class="ai-step-no">1</span>
              <span>Bấm <b>Create API key</b> bằng Gmail (0đ, không cần thẻ)</span>
              <a class="ai-key-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Lấy mã ↗</a>
            </div>
            <div class="ai-key-step">
              <span class="ai-step-no">2</span>
              <span>Dán mã vào ô dưới — tự đồng bộ theo tài khoản qua mọi máy</span>
            </div>
          </div>
          <div class="ai-key-form">
            <div class="ai-key-inp-wrap">
              <input class="input" id="ai-key-in" type="${showKeyText ? "text" : "password"}" placeholder="Dán mã AIzaSy... vào đây" value="${esc(getApiKey())}" autocomplete="off" spellcheck="false" />
              <button type="button" class="pw-eye" id="ai-key-eye">${showKeyText ? "Ẩn" : "Hiện"}</button>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="ai-key-save" style="height:38px;padding:0 15px" ${testingKey ? "disabled" : ""}>${testingKey ? "Đang thử…" : hasKey ? "Cập nhật" : "Kết nối"}</button>
          </div>
        </div>
      </div>

      <div class="ai-chat-list" id="ai-chat-list">
        ${messages.map((m) => m.who === "bot"
          ? `<div class="ai-msg bot">${m.welcome
              ? `<div class="ai-bubble">${m.html}</div>`
              : `<div class="ai-bot-row"><img src="icons/ai-avatar.png" alt="" class="ai-bot-av" /><div class="ai-bubble">${m.html}</div></div>`}</div>`
          : `<div class="ai-msg user"><div class="ai-bubble">${m.html}</div></div>`).join("")}
        ${busy ? `<div class="ai-msg bot" id="ai-live-msg"><div class="ai-bot-row"><img src="icons/ai-avatar.png" alt="" class="ai-bot-av is-talking" id="ai-live-av" /><div class="ai-bubble is-streaming" id="ai-live-bubble"><div class="ai-thought-pill" id="ai-live-thought"><span class="ai-spark">✦</span><span class="ai-shimmer-text">${esc(currentThought)}</span></div><div id="ai-live-body">${WS.aiThinking ? WS.aiThinking("Đang tổng hợp dữ liệu…", 2) : "Đang phân tích…"}</div></div></div></div>` : ""}
      </div>

      <div class="ai-foot">
        <div class="ai-quick-row">
          <button type="button" class="ai-qchip" data-drawer-act="mistakes">${ICONS.ai} Lỗi sai của tôi</button>
          <button type="button" class="ai-qchip" data-drawer-act="due">${ICONS.ai} Từ chờ ôn</button>
          <button type="button" class="ai-qchip" data-drawer-act="confuse">${ICONS.ai} Bẫy từ dễ nhầm</button>
          <button type="button" class="ai-qchip" data-drawer-act="check">${ICONS.ai} Sửa câu tiếng Anh</button>
          ${messages.length > 1 ? '<button type="button" class="ai-qchip" id="ai-clear-chat">Xoá hội thoại</button>' : ""}
        </div>
        <form class="ai-cmd-form" id="ai-drawer-form" autocomplete="off">
          <input class="ai-cmd-in" id="ai-drawer-in" placeholder="${hasKey ? "Hỏi từ vựng, ngữ pháp hoặc dán câu tiếng Anh cần sửa…" : "Nhập từ hoặc cụm từ tiếng Anh (vd: reimburse, affect vs effect)…"}" ${busy ? "disabled" : ""} />
          <button class="btn btn-primary btn-sm" type="submit" ${busy ? "disabled" : ""}>Gửi</button>
        </form>
      </div>`;

    const list = $("#ai-chat-list");
    if (list) {
      list.scrollTop = list.scrollHeight;
      list.onclick = async (ev) => {
        const sayBtn = ev.target.closest("[data-agent-say]");
        if (sayBtn) { WS.speak(sayBtn.dataset.agentSay); return; }
        const svBtn = ev.target.closest("[data-agent-save]");
        if (svBtn && !svBtn.disabled) {
          const w = svBtn.dataset.agentSave;
          const known = WS.findTerm(w);
          let vi = svBtn.dataset.agentVi || (known && known.vi) || "";
          if (!vi) vi = (await WS.translateVi(w)) || w;
          const base = known ? WS.termToWord(known, svBtn.dataset.agentCtx || known.example, "Marcus AI") : {
            term: w, vi, context: svBtn.dataset.agentCtx || "", source: "Marcus AI"
          };
          WS.addWord(base);
          svBtn.disabled = true;
          svBtn.textContent = "✓ Đã nạp vào lịch Ôn tập";
          toast(`Đã lưu "${w}" vào kho Ôn tập!`);
        }
      };
    }

    $("#ai-close").onclick = closeAI;
    $("#ai-key-toggle").onclick = () => { keyBoxOpen = !keyBoxOpen; renderDrawer(); };
    const eyeBtn = $("#ai-key-eye");
    if (eyeBtn) eyeBtn.onclick = () => {
      const curVal = $("#ai-key-in") ? $("#ai-key-in").value : "";
      showKeyText = !showKeyText;
      renderDrawer();
      const inp = $("#ai-key-in");
      if (inp) { inp.value = curVal; inp.focus(); }
    };
    const saveBtn = $("#ai-key-save");
    if (saveBtn) saveBtn.onclick = async () => {
      const val = ($("#ai-key-in").value || "").trim();
      if (!val) { toast("Dán mã bắt đầu bằng 'AIza...' trước khi bấm Kết nối nhé."); return; }
      if (!/^AIza[0-9A-Za-z_-]{20,}$/.test(val)) {
        toast("Mã Gemini Key chưa đúng định dạng (phải bắt đầu bằng 'AIza...').");
        return;
      }
      testingKey = true; renderDrawer();
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(val)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "hi" }] }], generationConfig: { maxOutputTokens: 8 } })
        });
        if (r.status === 400 || r.status === 403) throw new Error("BAD_KEY");
        setApiKey(val);
        keyBoxOpen = false;
        showKeyText = false;
        toast("🟢 Đã kết nối Gemini AI thành công! Tự đồng bộ theo tài khoản của bạn.");
      } catch (e) {
        if (e && e.message === "BAD_KEY") {
          toast("Mã API Key không hợp lệ hoặc đã bị vô hiệu hóa — bạn tạo mã mới nhé.");
        } else {
          // Lỗi mạng tạm thời thì vẫn lưu cho người dùng
          setApiKey(val);
          keyBoxOpen = false;
          toast("Đã lưu mã Gemini Key.");
        }
      } finally {
        testingKey = false;
        renderDrawer();
      }
    };
    const clearKeyBtn = $("#ai-key-clear");
    if (clearKeyBtn) clearKeyBtn.onclick = () => {
      setApiKey("");
      keyBoxOpen = false;
      showKeyText = false;
      toast("Đã ngắt kết nối Gemini, chuyển về Engine nội bộ.");
      renderDrawer();
    };
    const clearChat = $("#ai-clear-chat");
    if (clearChat) clearChat.onclick = () => { messages = []; history = []; renderDrawer(); };

    $$("[data-drawer-act]", drawer).forEach((b) => (b.onclick = () => runAIAction(b.dataset.drawerAct)));

    $("#ai-drawer-form").onsubmit = (e) => {
      e.preventDefault();
      const val = ($("#ai-drawer-in").value || "").trim();
      if (!val || busy) return;
      askAI(val);
    };
  }

  function openAI() {
    WS.closeSheet();
    const drawer = $("#ai-drawer"), bd = $("#ai-backdrop");
    if (!drawer) return;
    renderDrawer();
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    bd.classList.remove("hidden");
    setTimeout(() => { const inp = $("#ai-drawer-in"); if (inp) inp.focus(); }, 180);
  }

  function closeAI() {
    const drawer = $("#ai-drawer"), bd = $("#ai-backdrop");
    if (!drawer) return;
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    if (bd) bd.classList.add("hidden");
  }

  async function pushReply(userLabel, geminiPrompt, localFallbackFn, extraHtml, thoughtText) {
    openAI();
    if (busy) return;
    const t0 = Date.now();
    messages.push({ who: "user", html: esc(userLabel) });
    busy = true;
    currentThought = thoughtText || (getApiKey() ? "Marcus đang kết nối Gemini & suy luận…" : "Marcus đang đọc dữ liệu học của bạn…");
    renderDrawer();

    let finalHtml = "";
    try {
      if (getApiKey() && geminiPrompt) {
        let firstChunk = true;
        const html = await callGeminiStream(geminiPrompt, (partialMd) => {
          const liveBody = $("#ai-live-body");
          const liveThought = $("#ai-live-thought");
          if (firstChunk) {
            firstChunk = false;
            if (liveThought) liveThought.innerHTML = `<span class="ai-spark">✦</span><span>Marcus đang viết trả lời…</span>`;
          }
          if (liveBody) {
            liveBody.innerHTML = mdToHtml(partialMd) + '<span class="ai-stream-cursor" aria-hidden="true"></span>';
            const listEl = $("#ai-chat-list");
            if (listEl) listEl.scrollTop = listEl.scrollHeight;
          }
        });
        if (html) {
          finalHtml = html + (extraHtml || "");
          messages.push({ who: "bot", html: finalHtml });
          busy = false;
          renderDrawer();
          return;
        }
      }

      // Chế độ Engine nội bộ: dừng 1 nhịp ngắn để hiện quá trình quét dữ liệu, sau đó gõ chữ streaming mượt
      const [localHtml] = await Promise.all([localFallbackFn(), wait(560)]);
      finalHtml = localHtml;
      const liveThought = $("#ai-live-thought");
      if (liveThought) liveThought.innerHTML = `<span class="ai-spark">✦</span><span>Marcus đang viết phân tích…</span>`;
      await streamRichHtml($("#ai-live-body"), finalHtml);
      const sec = ((Date.now() - t0) / 1000).toFixed(1);
      if ($("#ai-live-thought")) {
        $("#ai-live-thought").className = "ai-thought-pill done";
        $("#ai-live-thought").innerHTML = `✓ Đã phân tích xong (${sec}s)`;
      }
      await wait(160);
      messages.push({ who: "bot", html: finalHtml });
    } catch (err) {
      const localHtml = await localFallbackFn();
      if (err && err.message === "INVALID_KEY") {
        finalHtml = `<p style="color:var(--danger)"><b>Mã Gemini API Key chưa hợp lệ hoặc đã hết hạn.</b> Mình tạm trả lời bằng bộ phân tích nội bộ nhé (bấm nút <i>Gemini Live</i> ở góc trên để cập nhật mã mới):</p>` + localHtml;
      } else {
        finalHtml = localHtml;
      }
      await streamRichHtml($("#ai-live-body"), finalHtml);
      messages.push({ who: "bot", html: finalHtml });
    } finally {
      busy = false;
      renderDrawer();
    }
  }

  // ---------- 4 Cổng gọi AI từ mọi nơi trong web ----------
  function askAI(query) {
    const q = String(query || "").trim();
    if (!q) { openAI(); return; }
    const cleaned = q.replace(/^(nghĩa của từ|tra từ|từ|giải thích từ)\s+/i, "").replace(/[?"'“”]/g, "").trim();
    const isShortWord = /^[A-Za-z][A-Za-z\s'-]{0,36}$/.test(cleaned) && cleaned.split(/\s+/).length <= 4;
    const extra = isShortWord ? wordAgentActions(cleaned, "", "") : "";
    pushReply(q, q, async () => {
      if (/^(chấm câu|sửa câu|check)\s*[:\-]/i.test(q) || (/^[A-Za-z]/.test(q) && q.split(/\s+/).length >= 6)) {
        return localCheckSentence(q);
      }
      // Nếu người dùng hỏi phân biệt 2 từ (vd: "affect vs effect" / "phân biệt refund và reimburse")
      const vsMatch = q.match(/(?:phân biệt\s+)?([a-zA-Z-]+)\s+(?:và|vs\.?|với)\s+([a-zA-Z-]+)/i);
      if (vsMatch && !/[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i.test(vsMatch[1] + vsMatch[2])) {
        const [a, b] = [vsMatch[1], vsMatch[2]];
        const [ha, hb] = await Promise.all([localAnalyzeWord(a), localAnalyzeWord(b)]);
        return ha + `<hr style="border:0;border-top:1px dashed var(--line-strong);margin:10px 0"/>` + hb;
      }
      if (isShortWord) {
        return localAnalyzeWord(cleaned);
      }
      // Câu hỏi tự do bằng tiếng Việt khi chưa gắn Gemini Key
      if (/lỗi sai|câu sai|điểm yếu/i.test(q)) return localAnalyzeMistakes();
      if (/ôn|từ mới|mẹo nhớ/i.test(q)) return localDueHooks();
      if (/nhầm|bẫy/i.test(q)) return localConfusable();
      return `<h4>✦ Câu hỏi tự do cần kết nối Gemini AI</h4>
        <p>Bộ phân tích nội bộ hiện hỗ trợ ngay lập tức việc <b>tra sâu từ/cụm từ tiếng Anh</b> (vd: <code>reimbursement</code>, <code>affect vs effect</code>), <b>chấm câu tiếng Anh</b> (vd: <code>Chấm câu: I look forward to hear from you</code>), phân tích <b>câu trắc nghiệm</b> và <b>chẩn đoán lỗi sai</b>.</p>
        <p>Để trò chuyện tự do bằng tiếng Việt hoặc luyện hội thoại tiếng Anh qua lại như gia sư thật, bạn bấm nút <b>Gắn Gemini Key</b> ở góc trên cùng nhé (lấy mã miễn phí 100% từ Google trong 30 giây)!</p>`;
    }, extra);
  }

  function explainWord(word, context) {
    const label = `Phân tích từ “${word}”` + (context ? " trong ngữ cảnh câu" : "");
    const prompt = `Hãy phân tích từ/cụm từ TOEIC "${word}"` +
      (context ? ` trong câu ngữ cảnh: "${context}".` : ".") +
      " Nêu nghĩa sát ngữ cảnh, họ từ (word family), cụm từ đi kèm (collocations), mẹo nhớ nhanh và 1 ví dụ TOEIC ngắn.";
    const t = WS.findTerm(word);
    pushReply(label, prompt, () => localAnalyzeWord(word, context), wordAgentActions(word, t ? t.vi : "", context), `Đang tra kho 1.500+ từ TOEIC & họ từ “${word}”…`);
  }

  function explainQuestion(qObj) {
    const full = `${qObj.q}\n` + qObj.options.map((o, i) => `${"ABCD"[i]}. ${o}`).join(" | ");
    const chosenNote = qObj.chosen != null && qObj.chosen !== qObj.answer
      ? ` Người học vừa chọn nhầm phương án ${"ABCD"[qObj.chosen]} (${qObj.options[qObj.chosen]}).`
      : "";
    const prompt = `Giải thích chi tiết câu TOEIC Part 5/7 sau:\n${full}\nĐáp án đúng là ${"ABCD"[qObj.answer]} (${qObj.options[qObj.answer]}).${chosenNote} Hãy chỉ ra dấu hiệu nhận biết nhanh trong 5 giây, vì sao đáp án đúng và vì sao các phương án bẫy còn lại sai.`;
    const shortQ = qObj.q.length > 62 ? qObj.q.slice(0, 60) + "…" : qObj.q;
    pushReply(`Giải thích câu: “${shortQ}”`, prompt, async () => localAnalyzeQuestion(qObj), "", "Đang phân tích vị trí chỗ trống & 4 phương án…");
  }

  function runAIAction(act) {
    if (act === "mistakes") {
      const S = WS.S;
      const sample = Object.keys(S.mistakes || {}).filter((k) => !S.mistakes[k].fixed).slice(0, 6).join("; ");
      const prompt = `Hãy phân tích các lỗi sai TOEIC gần đây của tôi và đưa ra 3 lời khuyên thực chiến để khắc phục nhanh. Các câu tôi đang làm sai: ${sample || "chưa có nhiều câu sai, hãy gợi ý chiến thuật tránh bẫy Part 5 phổ biến nhất"}.`;
      pushReply("Phân tích lỗi sai của tôi", prompt, async () => localAnalyzeMistakes(), "", `Đang quét ${WS.openMistakes()} câu sai & thống kê tỷ lệ đúng…`);
    } else if (act === "due") {
      const dueList = WS.dueWords().slice(0, 5).map((w) => `${w.term} (${w.vi})`).join(", ");
      const fallbackList = WS.S.words.slice(0, 5).map((w) => `${w.term} (${w.vi})`).join(", ");
      const target = dueList || fallbackList;
      if (!target) {
        pushReply("Mẹo nhớ nhanh từ đang chờ ôn", "", async () => localDueHooks(), "", "Đang kiểm tra kho thẻ SRS…");
        return;
      }
      const prompt = `Hãy tạo mẹo ghi nhớ nhanh (memory hooks), cụm collocations tủ và 1 đoạn văn ngắn khoảng 3 câu kết nối các từ TOEIC sau để tôi nhớ siêu nhanh trước khi ôn thẻ: ${target}.`;
      pushReply("Mẹo nhớ nhanh từ đang chờ ôn", prompt, async () => localDueHooks(), "", "Đang lọc các thẻ khó nhớ nhất trong kho SRS…");
    } else if (act === "confuse") {
      const prompt = "Hãy chia sẻ 2 cặp từ hoặc cấu trúc ngữ pháp cực dễ nhầm trong TOEIC Part 5 (mức 700–850+), kèm công thức nhìn 3 giây là chọn đúng và câu ví dụ ngắn.";
      pushReply("Bẫy từ dễ nhầm Part 5", prompt, async () => localConfusable(), "", "Đang tổng hợp cặp từ bẫy tần suất cao…");
    } else if (act === "check") {
      openAI();
      const inp = $("#ai-drawer-in");
      if (inp) {
        inp.value = "Chấm câu: ";
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
      toast("Gõ câu tiếng Anh bạn tự đặt rồi nhấn Enter nhé!");
    }
  }

  function explainRoadmap(info) {
    const p = info.persona;
    const g = info.goals;
    const label = `Lập lịch 7 ngày theo gu “${p.name}”`;
    const examNote = info.daysLeftExam && info.daysLeftExam > 0
      ? `, hạn dự thi còn ${info.daysLeftExam} ngày (${info.examDate})`
      : " (học tự do không áp lực hạn thi)";
    const prompt =
      `Hãy thiết kế lịch học TOEIC 7 ngày tới thật gọn, ấm áp và thực chiến cho người học có tính cách "${p.name}" (${p.mins})${examNote}. ` +
      `Dữ liệu thật hiện tại: đã học ${info.learned}/${info.total600} từ 600 TOEIC (cột mốc ngắn hạn kế tiếp: ${info.nextMs || 100} từ), đang có ${info.wrongOpen} câu trong Sổ câu sai` +
      (info.weakTopic ? `, chủ đề yếu nhất là ${info.weakTopic}` : "") +
      (info.curScore ? `, điểm thi thử gần nhất ${info.curScore}đ (đích mục tiêu ${info.nextGoalScore}+)` : ` (đích mục tiêu ${info.nextGoalScore}+)`) +
      `. Chỉ tiêu ngày: ${g.newWords} từ mới, ${g.quiz} câu đề, ${g.listen} câu nghe.`;

    pushReply(label, prompt, async () => {
      const focusTip = info.weakTopic
        ? `Dành riêng Thứ 4 & Thứ 7 để gỡ sạch lỗi ở chủ đề <b>${esc(info.weakTopic)}</b> và ${info.wrongOpen} câu đang treo trong Sổ câu sai.`
        : info.wrongOpen
        ? `Mỗi ngày trích 5 phút đầu buổi gỡ 4–5 câu trong <b>${info.wrongOpen} câu sai</b> đang chờ — hết tuần là sạch sổ!`
        : `Giữ đà làm mới ${g.quiz} câu Part 5/ngày để phát hiện sớm các bẫy từ loại.`;
      const msTarget = info.nextMs || 100;
      const deadlineLine = info.daysLeftExam && info.daysLeftExam > 0
        ? `<p><b>Canh tiến độ ngày thi (${esc(info.examDate)} · còn ${info.daysLeftExam} ngày):</b> Đích TOEIC <b>${info.nextGoalScore}+</b> đang được canh khớp với khối lượng mỗi ngày bên dưới.</p>`
        : "";

      return `<h4>✦ Lịch 7 ngày thiết kế riêng cho ${esc(p.name)}</h4>
        ${deadlineLine}
        <p><b>Nhịp sinh học của gu này (${esc(p.mins)}):</b> Chia đều khối lượng vừa khít tâm lý để duy trì chuỗi ngày học bền bỉ:</p>
        <ul>
          <li><b>Thứ 2 → Thứ 6 (Săn cột mốc ${msTarget} từ):</b> Mở web ôn hết thẻ SRS đến hạn trước → nạp <code>${g.newWords} từ mới</code> → làm nhanh <code>${g.listen} câu Nghe</code> + <code>${g.quiz} câu Part 5</code>. Hết tuần bạn bỏ túi thêm <b>+${g.newWords * 5} từ</b>, tiến sát mốc ${msTarget} từ!</li>
          <li><b>Trọng tâm gỡ điểm tuần này:</b> ${focusTip}</li>
          <li><b>Thứ 7 (Đọc & Ngấm ngữ cảnh):</b> Tạm nghỉ nhồi từ mới, đọc thư thả ${g.articles} bài song ngữ và bấm tra các cụm Collocations hay.</li>
          <li><b>Chủ Nhật (Tổng kết nhẹ):</b> Ôn sạch thẻ SRS tồn đọng${info.curScore ? ` để rút ngắn khoảng cách từ <b>${info.curScore}đ → ${info.nextGoalScore}+</b>` : " hoặc làm 1 bài Thi thử 25 phút để lấy điểm mốc đầu tiên"}.</li>
        </ul>
        <p class="xs muted">💡 Lịch này đã tự đồng bộ thẳng vào mục <b>Kế hoạch hôm nay</b> của riêng tài khoản bạn.</p>`;
    }, "", `Đang cá nhân hóa lịch 7 ngày theo gu ${p.short}…`);
  }

  // Nối sự kiện nút "Hỏi AI" trên thanh trên cùng + phím Escape
  const openBtn = $("#ai-open-btn");
  if (openBtn) openBtn.onclick = () => openAI();
  const backdrop = $("#ai-backdrop");
  if (backdrop) backdrop.onclick = closeAI;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("#ai-drawer") && $("#ai-drawer").classList.contains("open")) {
      closeAI();
    }
  });

  // Mở hàm cho app.js và các module khác gọi
  WS.openAI = openAI;
  WS.closeAI = closeAI;
  WS.askAI = askAI;
  WS.explainWord = explainWord;
  WS.explainQuestion = explainQuestion;
  WS.runAIAction = runAIAction;
  WS.explainRoadmap = explainRoadmap;
})();
