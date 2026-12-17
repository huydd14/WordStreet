// ============================================================
// WordStreet - BỘ CÂU HỎI BỔ SUNG CHO "THI THỬ DÀI" (data/toeic-mock.js)
// ------------------------------------------------------------
// Do WordStreet tự soạn theo ĐÚNG DẠNG đề TOEIC (không chép đề ETS).
// File này GỘP thêm câu vào các bộ có sẵn, nên các trang luyện
// Part 2 / Part 3–4 / Part 5 / Part 6 cũng có thêm bài:
//   WS_TOEIC_PART2  (+20 câu)     WS_TOEIC_PART34 (+6 Part 3, +5 Part 4)
//   WS_TOEIC_QUIZ   (+30 câu)     WS_TOEIC_PART6  (+4 đoạn)
//   WS_TOEIC_PART7  (MỚI: 6 bài đọc ngắn kiểu đề thi, chỉ dùng trong Thi thử)
// Định dạng từng loại: xem chú thích đầu các file data/toeic-*.js tương ứng.
// Phải nạp file này SAU các file data/toeic-*.js kia (xem index.html).
// Viết đáp án ở vị trí nào cũng được: hàm wsSpread() bên dưới tự đảo vòng
// các lựa chọn để đáp án đúng rải đều A/B/C/D (tránh đoán mò theo vị trí).
// ============================================================
function wsSpread(list, seed) {
  let k = seed || 0;
  const one = (q) => {
    const n = q.options.length, target = k++ % n, shift = (q.answer - target + n) % n;
    q.options = q.options.slice(shift).concat(q.options.slice(0, shift));
    q.answer = target;
  };
  list.forEach((x) => (x.qs || x.questions ? (x.qs || x.questions).forEach(one) : one(x)));
  return list;
}

// =================== PART 2 · +20 CÂU ===================
window.WS_TOEIC_PART2 = (window.WS_TOEIC_PART2 || []).concat([
  { level: "B1", type: "Where", q: "Where are the extra chairs for the seminar?", opts: ["Yes, we need ten more.", "It starts at nine.", "There are some in the hallway closet."], a: 2, vi: "Ghế thêm cho buổi hội thảo ở đâu?", ex: "Hỏi WHERE → nơi chốn: 'in the hallway closet'. (A) Yes/No cho câu Wh- → sai. (B) trả lời When." },
  { level: "B1", type: "When", q: "When is the report due?", opts: ["About twenty pages.", "By the end of the week.", "I reported it yesterday."], a: 1, vi: "Khi nào phải nộp báo cáo?", ex: "Hỏi WHEN → 'By the end of the week'. (C) bẫy lặp âm 'report'. (A) nói độ dài." },
  { level: "B1", type: "Who", q: "Who's going to pick up the clients at the airport?", opts: ["The flight was delayed.", "At gate twelve.", "Jason volunteered to go."], a: 2, vi: "Ai sẽ đón khách hàng ở sân bay?", ex: "Hỏi WHO → 'Jason volunteered' (Jason xung phong). (B) trả lời Where, (A) lạc đề dù cùng chủ đề sân bay." },
  { level: "B1", type: "Yes/No", q: "Have you met our new accountant?", opts: ["Not yet, but I'm looking forward to it.", "The account is closed.", "We met at noon."], a: 0, vi: "Bạn gặp kế toán mới của mình chưa?", ex: "Câu Yes/No → 'Not yet' (chưa) + ý tiếp theo. (B) bẫy âm 'account/accountant'. (C) lặp 'met' nhưng không trả lời." },
  { level: "B1", type: "Choice", q: "Would you like to sit by the window or near the door?", opts: ["Yes, I would.", "The window seat, please.", "It's open now."], a: 1, vi: "Bạn muốn ngồi cạnh cửa sổ hay gần cửa ra vào?", ex: "Câu lựa chọn (A or B) → chọn 1: 'The window seat'. Trả lời Yes/No cho câu lựa chọn gần như luôn sai." },
  { level: "B1", type: "Suggestion", q: "Why don't we order lunch for the meeting?", opts: ["Because it was too long.", "That's a good idea.", "I had a sandwich."], a: 1, vi: "Sao mình không đặt cơm trưa cho cuộc họp nhỉ?", ex: "'Why don't we…' là LỜI GỢI Ý, không phải hỏi lý do → đáp 'That's a good idea'. (A) bẫy: trả lời 'Because' cho câu gợi ý." },
  { level: "B1", type: "How", q: "How long will the repairs take?", opts: ["About two hours.", "It's a long road.", "The repair shop on Main Street."], a: 0, vi: "Sửa mất bao lâu?", ex: "'How long' hỏi thời lượng → 'About two hours'. (B) lặp 'long', (C) lặp 'repair'." },
  { level: "B1", type: "Statement", q: "The coffee machine in the break room is leaking.", opts: ["I'd like mine with milk.", "I'll call maintenance right away.", "It's a short break."], a: 1, vi: "Máy pha cà phê ở phòng nghỉ bị rò nước.", ex: "Câu TRẦN THUẬT nêu vấn đề → đáp lại bằng cách giải quyết: gọi bộ phận bảo trì. (A) cùng chủ đề cà phê nhưng lạc ý, (C) lặp 'break'." },
  { level: "B1", type: "What", q: "What's the password for the guest Wi-Fi?", opts: ["It's written on the reception desk.", "Yes, it's very fast.", "I passed the test."], a: 0, vi: "Mật khẩu Wi-Fi cho khách là gì?", ex: "Đáp án trả lời VÒNG: không nói mật khẩu mà chỉ chỗ xem ('written on the reception desk'). (C) bẫy âm 'pass/password'." },
  { level: "B1", type: "Tag", q: "You're coming to the training session, aren't you?", opts: ["The train leaves at six.", "Yes, I've already signed up.", "It was a great session."], a: 1, vi: "Bạn sẽ đi buổi đào tạo đúng không?", ex: "Câu hỏi đuôi = Yes/No → 'Yes, I've already signed up'. (A) bẫy 'train/training', (C) dùng thì quá khứ không khớp." },
  { level: "B2", type: "Why", q: "Why was the product launch postponed?", opts: ["Some parts haven't arrived yet.", "Next Tuesday at the earliest.", "Launch the program first."], a: 0, vi: "Vì sao buổi ra mắt sản phẩm bị hoãn?", ex: "Hỏi WHY → lý do: linh kiện chưa về. Không có 'because' vẫn đúng. (B) trả lời When, (C) lặp 'launch'." },
  { level: "B2", type: "Statement", q: "I can't find the contract Ms. Tanaka sent us.", opts: ["She sent it to the legal team instead.", "We contracted a new supplier.", "Find a better price."], a: 0, vi: "Tôi không tìm thấy hợp đồng chị Tanaka gửi.", ex: "Đáp án giải thích vì sao không thấy: chị ấy gửi cho phòng pháp chế. (B) bẫy 'contract' dạng động từ." },
  { level: "B2", type: "Yes/No", q: "Is the budget proposal ready for review?", opts: ["The director wants a few more changes.", "Yes, I'll review the movie.", "It's on a tight budget."], a: 0, vi: "Bản đề xuất ngân sách đã sẵn sàng để duyệt chưa?", ex: "Đáp án ngầm hiểu 'chưa' mà không nói No: giám đốc muốn sửa thêm. Kiểu trả lời gián tiếp rất hay gặp ở mức B2." },
  { level: "B2", type: "Suggestion", q: "Should we hire a caterer for the company picnic?", opts: ["Last year's was in June.", "Let's check how many people are coming first.", "Yes, he was hired in May."], a: 1, vi: "Mình có nên thuê bên nấu ăn cho buổi dã ngoại công ty không?", ex: "Đáp án không nói có/không mà đề nghị bước trước đó: kiểm tra số người đi. (C) lặp 'hire' nhưng sai nghĩa." },
  { level: "B2", type: "Where", q: "Where can I get my parking pass validated?", opts: ["At the security desk on the first floor.", "It's valid for one month.", "I passed it on the way."], a: 0, vi: "Tôi xác nhận vé đỗ xe ở đâu?", ex: "Hỏi WHERE → 'At the security desk'. (B) bẫy 'validate/valid', (C) bẫy 'pass'." },
  { level: "B2", type: "Choice", q: "Do you want the brochures printed this week or next week?", opts: ["Whichever is cheaper.", "Yes, the brochures.", "About five hundred copies."], a: 0, vi: "Anh muốn in tờ rơi tuần này hay tuần sau?", ex: "Câu lựa chọn nhưng đáp án KHÔNG chọn cái nào mà nói 'cái nào rẻ hơn cũng được'. Dạng 'Either is fine / Whichever…' rất hay là đáp án đúng." },
  { level: "B2", type: "How", q: "How did the client presentation go?", opts: ["By subway, I think.", "They asked for a second meeting.", "At two o'clock."], a: 1, vi: "Buổi thuyết trình với khách hàng thế nào?", ex: "'How did… go?' = diễn ra thế nào → đáp gián tiếp là tốt: khách muốn gặp lần 2. (A) hiểu nhầm 'go' là đi bằng gì." },
  { level: "B2", type: "Statement", q: "The conference room projector isn't turning on.", opts: ["The conference was a success.", "Try the one in Room 4B.", "Turn left at the corner."], a: 1, vi: "Máy chiếu phòng họp không bật lên được.", ex: "Nêu vấn đề → đưa giải pháp: dùng máy ở phòng 4B. (A) lặp 'conference', (C) lặp 'turn'." },
  { level: "B2", type: "Who", q: "Who approved this expense report?", opts: ["I think it was Mr. Patel.", "Over three hundred dollars.", "Yes, it's been approved."], a: 0, vi: "Ai đã duyệt báo cáo chi phí này?", ex: "Hỏi WHO → người. 'I think it was Mr. Patel' (không chắc chắn vẫn đúng). (C) Yes cho câu Wh- → sai." },
  { level: "B2", type: "Tag", q: "The shipment should arrive by Friday, shouldn't it?", opts: ["Arrive early, please.", "It ships from Seoul.", "That's what the supplier told us."], a: 2, vi: "Lô hàng sẽ tới trước thứ Sáu nhỉ?", ex: "Đáp án xác nhận gián tiếp: 'nhà cung cấp nói vậy'. (A) lặp 'arrive', (B) bẫy 'shipment/ships'." }
]);

// =================== PART 3 & 4 · +11 BÀI ===================
window.WS_TOEIC_PART34 = (window.WS_TOEIC_PART34 || []).concat(wsSpread([
  {
    id: "p3-catering", part: 3, level: "B1", title: "Đặt tiệc cho hội nghị",
    lines: [
      { s: "M", t: "Hello, this is David from Greenway Consulting. I'd like to order lunch for our staff conference on Thursday." },
      { s: "W", t: "Of course. How many people will be attending?" },
      { s: "M", t: "About forty. And several of them are vegetarian, so we'll need some meat-free options." },
      { s: "W", t: "No problem. Our vegetable pasta is very popular. I'll e-mail you a menu with prices this afternoon." },
      { s: "M", t: "Great. Please send it to me directly so I can get it approved by my manager." }
    ],
    qs: [
      { q: "Why is the man calling?", options: ["To cancel a reservation", "To order food for an event", "To complain about a meal", "To book a conference room"], answer: 1, explain: "Câu đầu: 'I'd like to order lunch for our staff conference'. Lý do gọi điện thường nằm ngay câu đầu." },
      { q: "What does the man say about some of the attendees?", options: ["They will arrive late.", "They do not eat meat.", "They work for another company.", "They prefer coffee."], answer: 1, explain: "'Several of them are vegetarian' được diễn đạt lại thành 'do not eat meat'. Kỹ năng nhận ra paraphrase rất quan trọng ở Part 3." },
      { q: "What will the woman send the man?", options: ["A menu", "A contract", "A receipt", "A map"], answer: 0, explain: "'I'll e-mail you a menu with prices this afternoon.'" }
    ]
  },
  {
    id: "p3-train", part: 3, level: "B1", title: "Tàu bị hủy",
    lines: [
      { s: "W", t: "Excuse me, I was supposed to take the 10:15 train to Boston, but the board says it's been canceled." },
      { s: "M", t: "Yes, I'm sorry. There's a problem with the tracks near Providence. The next train leaves at 11:40." },
      { s: "W", t: "Hmm, I have a meeting in Boston at one o'clock. Will I make it in time?" },
      { s: "M", t: "It arrives at 12:50, so it'll be close. You could also take the express bus. It leaves from right outside in ten minutes." },
      { s: "W", t: "I think I'll take the bus. Thanks for your help." }
    ],
    qs: [
      { q: "Where most likely are the speakers?", options: ["At an airport", "At a train station", "In a hotel lobby", "At a bus factory"], answer: 1, explain: "Nhắc 'train', 'the board says it's been canceled' → nhà ga. Câu hỏi 'where' cần nghe từ khóa bối cảnh." },
      { q: "Why was the train canceled?", options: ["Bad weather", "A staff shortage", "A problem with the tracks", "An electrical failure"], answer: 2, explain: "'There's a problem with the tracks near Providence.'" },
      { q: "What will the woman probably do next?", options: ["Wait for the 11:40 train", "Reschedule her meeting", "Take a bus", "Ask for a refund"], answer: 2, explain: "Câu cuối: 'I think I'll take the bus.' Bẫy: chuyến 11:40 có được nhắc nhưng cô ấy không chọn." }
    ]
  },
  {
    id: "p3-supplier", part: 3, level: "B2", title: "Đổi nhà cung cấp giấy",
    lines: [
      { s: "W", t: "Carlos, have you seen the new price list from Benton Paper? They're raising prices by fifteen percent next month." },
      { s: "M", t: "I saw that. It's a big jump. Maybe it's time we looked at other suppliers." },
      { s: "W", t: "I agree. A sales rep from Ridgeline Supplies contacted me last week. Their prices seemed reasonable, and they offer free delivery." },
      { s: "M", t: "That sounds promising. Before we decide, though, let's ask them for some samples. Quality matters for our client brochures." },
      { s: "W", t: "Good point. I'll call the rep this afternoon and ask her to send some over." }
    ],
    qs: [
      { q: "What are the speakers mainly discussing?", options: ["Hiring a sales representative", "Changing a supplier", "Designing a brochure", "Reducing delivery times"], answer: 1, explain: "Cả đoạn bàn việc giá giấy tăng và tìm nhà cung cấp khác ('looked at other suppliers')." },
      { q: "What advantage of Ridgeline Supplies does the woman mention?", options: ["Faster production", "Free delivery", "A long history", "A nearby location"], answer: 1, explain: "'they offer free delivery'. Câu hỏi chi tiết, cần bắt đúng từ khóa 'Ridgeline'." },
      { q: "Why does the man want samples?", options: ["To check the quality", "To compare colors with a competitor", "To show them to a client", "To test a new printer"], answer: 0, explain: "'Quality matters for our client brochures.' Bẫy: có nhắc 'client' nhưng mục đích là kiểm tra chất lượng." }
    ]
  },
  {
    id: "p3-renovation", part: 3, level: "B2", title: "Sửa văn phòng – 3 người nói",
    lines: [
      { s: "M", t: "Thanks for meeting with us, Ms. Ortiz. As you know, we'd like to renovate the break room on the third floor." },
      { s: "W", t: "Sure. I looked at the space yesterday. The main issue is the old flooring. It'll need to be completely replaced." },
      { s: "M2", t: "How long would that take? We'd prefer not to close the room for more than a week." },
      { s: "W", t: "If we work over the weekend, we can finish in about five days." },
      { s: "M", t: "That works. Could you send us a written estimate by Friday? We need it for our budget meeting." },
      { s: "W", t: "Absolutely. I'll have it ready by Thursday." }
    ],
    qs: [
      { q: "Who most likely is Ms. Ortiz?", options: ["A building contractor", "An office manager", "A furniture salesperson", "A cleaning supervisor"], answer: 0, explain: "Cô ấy xem mặt bằng, nói về thay sàn, ước tính thời gian thi công và gửi báo giá → nhà thầu xây dựng." },
      { q: "What concern does one of the men mention?", options: ["The cost of materials", "How long the room will be closed", "The noise during work hours", "The design of the floor"], answer: 1, explain: "Người nam thứ 2: 'We'd prefer not to close the room for more than a week.' Bài 3 người nói: chú ý ai nói câu nào." },
      { q: "What does the woman agree to do?", options: ["Work only on weekdays", "Lower her price", "Provide an estimate", "Attend a budget meeting"], answer: 2, explain: "'Could you send us a written estimate…?' – 'Absolutely.' 'Estimate' = bảng báo giá ước tính." }
    ]
  },
  {
    id: "p3-schedule", part: 3, level: "B2", title: "Dời lịch họp với khách",
    lines: [
      { s: "W", t: "Hi, Martin. I just got a message from Lakeside Bank. They want to move tomorrow's meeting to Wednesday." },
      { s: "M", t: "Wednesday? I'm flying to Chicago that morning for the trade show." },
      { s: "W", t: "I know. What if I lead the meeting, and you join by video call from the hotel in the evening? They said they're flexible on the time." },
      { s: "M", t: "That could work. I'll be free after six, Chicago time. Can you check if that's okay with them?" },
      { s: "W", t: "Sure, I'll reply to their message right away." }
    ],
    qs: [
      { q: "What does the woman say about Lakeside Bank?", options: ["It has canceled a contract.", "It wants to change a meeting date.", "It has moved to Chicago.", "It will open a new branch."], answer: 1, explain: "'They want to move tomorrow's meeting to Wednesday.' 'Move' = change the date." },
      { q: "Why is the man unavailable on Wednesday morning?", options: ["He has a doctor's appointment.", "He is meeting another client.", "He will be traveling.", "He is giving a presentation."], answer: 2, explain: "'I'm flying to Chicago that morning' → đang di chuyển (traveling)." },
      { q: "What does the woman suggest?", options: ["Postponing the trade show", "Holding the meeting by video call", "Asking a colleague to attend", "Meeting at a hotel in Chicago"], answer: 1, explain: "'you join by video call from the hotel'. Bẫy: có nhắc khách sạn nhưng không phải họp tại khách sạn." }
    ]
  },
  {
    id: "p3-gym-member", part: 3, level: "B1", title: "Gia hạn thẻ phòng tập",
    lines: [
      { s: "M", t: "Hi, my gym membership expires at the end of this month, and I'd like to renew it." },
      { s: "W", t: "Sure. We have a special offer right now. If you sign up for a full year, you get two months free." },
      { s: "M", t: "Oh, that's a good deal. Does it include the swimming pool?" },
      { s: "W", t: "Yes, the pool and all group classes are included. I just need to see your ID card, please." }
    ],
    qs: [
      { q: "What does the man want to do?", options: ["Cancel his membership", "Renew his membership", "Join a swimming class", "Get a refund"], answer: 1, explain: "'I'd like to renew it' = gia hạn." },
      { q: "What special offer does the woman mention?", options: ["A free personal trainer", "Two free months", "Half-price classes", "A free gym bag"], answer: 1, explain: "'If you sign up for a full year, you get two months free.'" },
      { q: "What does the woman ask the man for?", options: ["A credit card", "A phone number", "An ID card", "A photo"], answer: 2, explain: "'I just need to see your ID card.' Câu yêu cầu thường ở cuối đoạn." }
    ]
  },
  {
    id: "p4-store", part: 4, level: "B1", title: "Thông báo trong siêu thị",
    lines: [
      { s: "N", t: "Attention, shoppers. Thank you for shopping at Fresh Market. For the next thirty minutes, all fruits and vegetables are twenty percent off. Don't miss this chance to stock up on fresh produce. Also, please remember that our store will close early today, at six p.m., because of the holiday. We will be open regular hours again tomorrow, starting at eight a.m. Thank you." }
    ],
    qs: [
      { q: "Where is the announcement being made?", options: ["At a restaurant", "At a grocery store", "At a farm", "At a shopping mall office"], answer: 1, explain: "'Fresh Market', 'fruits and vegetables', 'shoppers' → siêu thị/cửa hàng thực phẩm." },
      { q: "How long will the discount last?", options: ["Ten minutes", "Thirty minutes", "One hour", "All day"], answer: 1, explain: "'For the next thirty minutes'." },
      { q: "Why will the store close early?", options: ["Because of a holiday", "Because of repairs", "Because of a staff meeting", "Because of bad weather"], answer: 0, explain: "'will close early today, at six p.m., because of the holiday.'" }
    ]
  },
  {
    id: "p4-orientation", part: 4, level: "B1", title: "Ngày đầu nhân viên mới",
    lines: [
      { s: "N", t: "Good morning, everyone, and welcome to Horizon Software. My name is Linda, and I'm the human resources manager. Today is your orientation day. This morning, you'll get your laptops and ID badges and set up your e-mail accounts. At noon, we'll have lunch together in the cafeteria on the fifth floor so you can meet your team leaders. In the afternoon, you'll take a short safety training. Before we begin, please make sure you've signed the form in your welcome folder and hand it to me." }
    ],
    qs: [
      { q: "Who most likely are the listeners?", options: ["New employees", "Customers", "Team leaders", "Software trainers"], answer: 0, explain: "'welcome to Horizon Software', 'your orientation day' → nhân viên mới." },
      { q: "What will happen at noon?", options: ["A safety training", "A lunch with team leaders", "A tour of the building", "A product demonstration"], answer: 1, explain: "'At noon, we'll have lunch together… so you can meet your team leaders.'" },
      { q: "What are the listeners asked to do first?", options: ["Set up their e-mail accounts", "Go to the fifth floor", "Submit a signed form", "Take an ID photo"], answer: 2, explain: "'Before we begin, please make sure you've signed the form… and hand it to me.' 'Hand it to me' = submit." }
    ]
  },
  {
    id: "p4-weather", part: 4, level: "B2", title: "Bản tin giao thông – thời tiết",
    lines: [
      { s: "N", t: "This is Rachel Kim with your morning traffic and weather update on Radio 98. Heavy rain overnight has caused flooding on parts of Highway 9, and the northbound lanes near Exit 14 are currently closed. Drivers heading downtown should use Coastal Road instead, although you should expect some delays there too. The good news is that the rain is expected to stop by midday, and we'll see sunny skies this afternoon. Stay tuned, because after the break, we'll be talking with the mayor about the new bicycle lanes opening next month." }
    ],
    qs: [
      { q: "What has caused a road closure?", options: ["An accident", "Construction work", "Flooding", "A parade"], answer: 2, explain: "'Heavy rain… has caused flooding on parts of Highway 9… lanes… closed.'" },
      { q: "What does the speaker recommend?", options: ["Taking public transportation", "Using a different road", "Leaving home later", "Driving slowly on Highway 9"], answer: 1, explain: "'Drivers heading downtown should use Coastal Road instead.'" },
      { q: "What will listeners hear after the break?", options: ["A music program", "An interview with the mayor", "A sports report", "Another weather update"], answer: 1, explain: "'after the break, we'll be talking with the mayor' → phỏng vấn thị trưởng. Câu hỏi 'next/after' thường nằm ở câu cuối." }
    ]
  },
  {
    id: "p4-voicemail2", part: 4, level: "B2", title: "Tin nhắn thoại từ đối tác",
    lines: [
      { s: "N", t: "Hi, Ms. Duarte. This is Kevin Lowe from Apex Printing, returning your call about the catalog order. I checked with our production team, and unfortunately, the glossy paper you chose is out of stock until the twentieth. That would delay your order by about a week. We do have a similar paper in stock that's slightly thinner, and we could still deliver by your original date. I'll e-mail you a sample photo now. Please let me know which option you prefer by tomorrow afternoon so we can keep your order on schedule." }
    ],
    qs: [
      { q: "Why is the speaker calling?", options: ["To confirm a delivery address", "To return a call about an order", "To advertise a new service", "To request a payment"], answer: 1, explain: "'returning your call about the catalog order'." },
      { q: "What problem does the speaker mention?", options: ["A price has increased.", "A machine is broken.", "A material is unavailable.", "A design has errors."], answer: 2, explain: "'the glossy paper you chose is out of stock' → vật liệu không có sẵn (unavailable)." },
      { q: "What does the speaker ask Ms. Duarte to do?", options: ["Choose an option by tomorrow", "Visit the printing shop", "Send a new design", "Pay a deposit"], answer: 0, explain: "'Please let me know which option you prefer by tomorrow afternoon.'" }
    ]
  },
  {
    id: "p4-museum", part: 4, level: "B2", title: "Hướng dẫn tham quan bảo tàng",
    lines: [
      { s: "N", t: "Welcome to the Harbor City Museum of Science. I'm Paul, and I'll be your guide today. Our tour will last about ninety minutes. We'll start in the space exploration hall and finish at the new ocean exhibit, which only opened last week. Photography is allowed in most areas, but please don't use a flash, as it can damage some of the older displays. At the end of the tour, you'll receive a coupon for ten percent off at our gift shop. Okay, if everyone is ready, please follow me to the elevator." }
    ],
    qs: [
      { q: "What is mentioned about the ocean exhibit?", options: ["It is closed today.", "It opened recently.", "It is the largest exhibit.", "It requires an extra ticket."], answer: 1, explain: "'the new ocean exhibit, which only opened last week' → mới mở gần đây (recently)." },
      { q: "What are listeners asked not to do?", options: ["Touch the displays", "Eat in the halls", "Use a camera flash", "Leave the group"], answer: 2, explain: "'please don't use a flash'." },
      { q: "What will listeners receive at the end of the tour?", options: ["A free poster", "A discount coupon", "A museum map", "A guidebook"], answer: 1, explain: "'a coupon for ten percent off at our gift shop'." }
    ]
  }
], 0));

// =================== PART 5 · +30 CÂU ===================
window.WS_TOEIC_QUIZ = (window.WS_TOEIC_QUIZ || []).concat(wsSpread([
  { level: "B1", topic: "t-office", type: "Word form", q: "The new copy machine is much more _____ than the old one.", options: ["rely", "reliable", "reliably", "reliability"], answer: 1, explain: "Sau 'more … than' (so sánh) và động từ 'is' cần TÍNH TỪ: reliable (đáng tin cậy)." },
  { level: "B1", topic: "t-hr", type: "Grammar", q: "Applicants must submit their résumés _____ March 15.", options: ["until", "by", "since", "during"], answer: 1, explain: "'By + mốc thời gian' = hạn chót, trước hoặc đúng ngày đó. 'Until' dùng cho hành động kéo dài liên tục." },
  { level: "B1", topic: "t-travel", type: "Vocabulary", q: "Passengers are asked to _____ their seat belts during the flight.", options: ["fasten", "close", "hold", "tie"], answer: 0, explain: "Cụm cố định: fasten your seat belt (thắt dây an toàn)." },
  { level: "B1", topic: "t-sales", type: "Grammar", q: "Sales at the downtown store were _____ than expected last quarter.", options: ["high", "higher", "highest", "highly"], answer: 1, explain: "Có 'than' → so sánh hơn: higher." },
  { level: "B1", topic: "t-meet", type: "Grammar", q: "Mr. Lee asked _____ assistant to reserve a meeting room.", options: ["he", "him", "his", "himself"], answer: 2, explain: "Trước danh từ 'assistant' cần TÍNH TỪ SỞ HỮU: his." },
  { level: "B1", topic: "t-order", type: "Vocabulary", q: "Your order will be _____ within three business days.", options: ["shipped", "spent", "paid", "chosen"], answer: 0, explain: "Đơn hàng sẽ được GỬI đi (shipped) trong 3 ngày làm việc." },
  { level: "B1", topic: "t-dining", type: "Grammar", q: "The restaurant is popular _____ its friendly service and low prices.", options: ["because", "because of", "although", "so"], answer: 1, explain: "Sau chỗ trống là cụm danh từ → 'because of'. 'Because' phải đi với mệnh đề (có động từ)." },
  { level: "B1", topic: "t-money", type: "Word form", q: "Please check the invoice _____ before you send it to the client.", options: ["careful", "care", "carefully", "carefulness"], answer: 2, explain: "Bổ nghĩa cho động từ 'check' → trạng từ 'carefully'." },
  { level: "B1", topic: "t-health", type: "Grammar", q: "Visitors _____ wear a mask in the hospital's surgery area.", options: ["must", "can't", "would", "might"], answer: 0, explain: "Quy định bắt buộc → 'must'." },
  { level: "B1", topic: "t-property", type: "Vocabulary", q: "The apartment is fully _____, so tenants do not need to buy beds or sofas.", options: ["furnished", "finished", "furnace", "funded"], answer: 0, explain: "Fully furnished = có sẵn đầy đủ nội thất. 'Finished' là bẫy hình thức." },
  { level: "B1", topic: "t-factory", type: "Grammar", q: "The machines _____ every month by a trained technician.", options: ["inspect", "are inspected", "inspecting", "have inspect"], answer: 1, explain: "Máy móc ĐƯỢC kiểm tra → bị động hiện tại 'are inspected' (có 'by a technician')." },
  { level: "B1", topic: "t-hr", type: "Vocabulary", q: "All employees are _____ to attend the annual safety workshop.", options: ["required", "require", "requiring", "requirement"], answer: 0, explain: "Be required to + V = bắt buộc phải (bị động: nhân viên BỊ yêu cầu). Sau 'are' không dùng V nguyên mẫu; 'requiring' là chủ động, sai nghĩa; 'requirement' là danh từ." },
  { level: "B1", topic: "t-contract", type: "Grammar", q: "Neither the manager _____ the assistant was able to find the file.", options: ["or", "nor", "and", "but"], answer: 1, explain: "Cặp cố định: neither … nor." },
  { level: "B1", topic: "t-office", type: "Grammar", q: "The office will be closed from Friday _____ Monday for the holiday.", options: ["to", "at", "on", "in"], answer: 0, explain: "Cấu trúc from … to … (từ … đến …)." },
  { level: "B1", topic: "t-travel", type: "Word form", q: "The hotel offers free _____ to the airport every hour.", options: ["transport", "transported", "transportable", "transports"], answer: 0, explain: "Sau tính từ 'free' cần danh từ; 'transport' (dịch vụ đưa đón) là danh từ không đếm được, không thêm s." },
  { level: "B2", topic: "t-money", type: "Vocabulary", q: "The company's profits rose _____ after the new product line was launched.", options: ["significantly", "significant", "signify", "significance"], answer: 0, explain: "Bổ nghĩa cho động từ 'rose' → trạng từ 'significantly' (đáng kể)." },
  { level: "B2", topic: "t-contract", type: "Vocabulary", q: "Both parties must sign the agreement before it becomes legally _____.", options: ["binding", "bound", "bind", "bonded"], answer: 0, explain: "Legally binding = có giá trị ràng buộc pháp lý. Cụm cố định hay gặp trong chủ đề hợp đồng." },
  { level: "B2", topic: "t-meet", type: "Grammar", q: "_____ the CEO arrives, the board meeting will begin.", options: ["As soon as", "As long", "So that", "Even"], answer: 0, explain: "'As soon as' = ngay khi. Mệnh đề thời gian dùng hiện tại đơn (arrives) dù nói về tương lai." },
  { level: "B2", topic: "t-sales", type: "Vocabulary", q: "The marketing team is _____ a survey to learn more about customer preferences.", options: ["conducting", "attending", "occurring", "applying"], answer: 0, explain: "Conduct a survey = tiến hành khảo sát. 'Occur' là nội động từ, không có tân ngữ." },
  { level: "B2", topic: "t-hr", type: "Grammar", q: "The position will remain open until a _____ candidate is found.", options: ["qualify", "qualified", "qualifying", "qualification"], answer: 1, explain: "Trước danh từ 'candidate' cần tính từ; 'qualified' = đủ năng lực, đủ tiêu chuẩn." },
  { level: "B2", topic: "t-order", type: "Grammar", q: "Had we known about the delay, we _____ the customers earlier.", options: ["will inform", "would inform", "would have informed", "had informed"], answer: 2, explain: "Đảo ngữ câu điều kiện loại 3: 'Had we known…' = If we had known… → would have + V3." },
  { level: "B2", topic: "t-factory", type: "Vocabulary", q: "To reduce costs, the factory has _____ a new energy-saving system.", options: ["implemented", "complimented", "complemented", "impressed"], answer: 0, explain: "Implement a system = triển khai hệ thống. 'complimented', 'complemented' là bẫy hình thức (compliment = khen; complement = bổ sung)." },
  { level: "B2", topic: "t-property", type: "Grammar", q: "The building, _____ was completed in 1998, is being renovated.", options: ["that", "which", "who", "what"], answer: 1, explain: "Mệnh đề quan hệ KHÔNG xác định (có dấu phẩy) chỉ vật → 'which'. Không dùng 'that' sau dấu phẩy." },
  { level: "B2", topic: "t-dining", type: "Vocabulary", q: "Reservations are _____ recommended on weekends because the restaurant is often full.", options: ["strongly", "strong", "strength", "strengthen"], answer: 0, explain: "Strongly recommended = rất nên. Bổ nghĩa cho phân từ 'recommended' → trạng từ." },
  { level: "B2", topic: "t-money", type: "Grammar", q: "The report shows that expenses have increased _____ revenue has stayed the same.", options: ["whereas", "despite", "due to", "in spite of"], answer: 0, explain: "Hai mệnh đề tương phản → liên từ 'whereas'. 'Despite/in spite of/due to' đi với danh từ." },
  { level: "B2", topic: "t-office", type: "Vocabulary", q: "Please _____ from using personal phones during the training session.", options: ["refrain", "avoid", "prevent", "stop"], answer: 0, explain: "Refrain FROM + V-ing = kiềm chế, không làm. 'Avoid' không đi với 'from' (avoid using)." },
  { level: "B2", topic: "t-health", type: "Word form", q: "The clinic has extended its hours to make its services more _____ to working people.", options: ["access", "accessible", "accessibly", "accessing"], answer: 1, explain: "Make + O + TÍNH TỪ; 'more accessible to' = dễ tiếp cận hơn với." },
  { level: "B2", topic: "t-travel", type: "Grammar", q: "By the time the conference starts, most guests _____ at the hotel.", options: ["arrive", "will arrive", "will have arrived", "have arrived"], answer: 2, explain: "'By the time + hiện tại đơn' → mệnh đề chính dùng tương lai hoàn thành: will have arrived." },
  { level: "B2", topic: "t-contract", type: "Vocabulary", q: "The supplier failed to meet the delivery deadline, which was a _____ of the contract.", options: ["breach", "break", "brake", "bridge"], answer: 0, explain: "A breach of contract = vi phạm hợp đồng. 'Brake' (phanh) là bẫy âm." },
  { level: "B2", topic: "t-sales", type: "Grammar", q: "Only after the survey results were analyzed _____ the new price.", options: ["the company announced", "did the company announce", "the company did announce", "announced the company"], answer: 1, explain: "Đảo ngữ với 'Only after…' đầu câu: trợ động từ + chủ ngữ + V → 'did the company announce'." }
], 1));

// =================== PART 6 · +4 ĐOẠN ===================
window.WS_TOEIC_PART6 = (window.WS_TOEIC_PART6 || []).concat(wsSpread([
  {
    id: "p6-library", level: "B1", style: "Notice", title: "Thư viện đổi giờ mở cửa",
    paragraphs: [
      "Notice to all library users:",
      "Beginning July 1, the Westfield Public Library will {1} its opening hours. The library will open at 9:00 a.m. instead of 10:00 a.m. on weekdays.",
      "This change is the result of a survey we conducted last spring. Many users said they wanted to visit the library {2} work. {3}",
      "Weekend hours will remain the same. For more {4}, please visit our Web site or ask at the front desk."
    ],
    qs: [
      { type: "Vocabulary", options: ["extend", "expand", "expire", "explain"], answer: 0, explain: "Mở cửa sớm hơn = kéo dài giờ mở cửa → 'extend its opening hours'. 'Expand' dùng cho kích thước/quy mô." },
      { type: "Grammar", options: ["before", "while", "since", "unless"], answer: 0, explain: "Sau chỗ trống là danh từ 'work' → giới từ 'before' (trước giờ làm). 'While/unless' cần mệnh đề." },
      { type: "Sentence", options: ["We hope the earlier time will be more convenient for them.", "The library was built in 1965.", "Our book sale was very successful.", "Please return all books on time."], answer: 0, explain: "Câu trước: người dùng muốn đến trước giờ làm → câu nối hợp lý: hy vọng giờ mở sớm tiện hơn cho họ." },
      { type: "Word form", options: ["inform", "informative", "information", "informed"], answer: 2, explain: "Sau 'more' và giới từ 'for' cần danh từ: 'for more information'." }
    ]
  },
  {
    id: "p6-email-meeting", level: "B1", style: "E-mail", title: "Email dời lịch họp",
    paragraphs: [
      "To: Sales Team\nFrom: Angela Ruiz\nSubject: Monday meeting",
      "Hi everyone,",
      "Our weekly sales meeting on Monday has been {1} to Tuesday at 10:00 a.m. Several team members will be at the trade fair in Denver on Monday. {2}",
      "Please bring your monthly sales figures. We will review {3} together and set goals for next month. If you cannot attend, let me know {4} Monday afternoon.",
      "Thanks,\nAngela"
    ],
    qs: [
      { type: "Vocabulary", options: ["moved", "removed", "delayed", "canceled"], answer: 0, explain: "'has been moved to Tuesday' = dời sang thứ Ba. 'Canceled' mâu thuẫn vì vẫn họp; 'delayed to' không tự nhiên." },
      { type: "Sentence", options: ["They will return on Monday night.", "Denver is a large city.", "The fair sells many products.", "Sales were low last year."], answer: 0, explain: "Giải thích vì sao họp thứ Ba được: họ về tối thứ Hai. Các câu khác không liên kết." },
      { type: "Grammar", options: ["it", "them", "they", "their"], answer: 1, explain: "Thay cho 'figures' (số nhiều), làm tân ngữ → 'them'." },
      { type: "Grammar", options: ["in", "at", "by", "on"], answer: 2, explain: "Hạn chót → 'by Monday afternoon' (trước chiều thứ Hai)." }
    ]
  },
  {
    id: "p6-article-cafe", level: "B2", style: "Article", title: "Tin doanh nghiệp: chuỗi cà phê mở rộng",
    paragraphs: [
      "BRIGHTON — Bean & Leaf, the local coffee chain, announced yesterday that it will open five new locations across the region by the end of the year. The company's founder, Maria Santos, said the {1} is a response to strong customer demand.",
      "{2} Since then, it has grown to twelve stores, each known for its locally roasted beans and relaxed atmosphere.",
      "The new stores will create approximately 80 jobs. Ms. Santos added that the company is committed to {3} staff from the local community. Hiring events {4} next month at the Brighton Community Center."
    ],
    qs: [
      { type: "Word form", options: ["expand", "expansive", "expansion", "expanded"], answer: 2, explain: "Sau 'the' cần danh từ: 'the expansion' (việc mở rộng)." },
      { type: "Sentence", options: ["Bean & Leaf opened its first shop in 2012.", "Coffee prices have risen worldwide.", "Ms. Santos also enjoys tea.", "The stores close at 9 p.m."], answer: 0, explain: "Câu sau có 'Since then' (kể từ đó) → câu trước phải nêu một mốc thời gian: mở quán đầu tiên năm 2012." },
      { type: "Grammar", options: ["hire", "hiring", "hired", "to hire"], answer: 1, explain: "'Committed to' – 'to' ở đây là GIỚI TỪ → theo sau là V-ing: committed to hiring. Bẫy kinh điển." },
      { type: "Grammar", options: ["held", "were held", "will be held", "have held"], answer: 2, explain: "'next month' → tương lai; sự kiện ĐƯỢC tổ chức → bị động: will be held." }
    ]
  },
  {
    id: "p6-letter-warranty", level: "B2", style: "Letter", title: "Thư phản hồi bảo hành",
    paragraphs: [
      "Dear Mr. Haddad,",
      "Thank you for contacting Clearview Electronics about your television. We are sorry to hear that the screen stopped working after only three months. {1} your product is still under warranty, we will repair or replace it at no cost.",
      "To begin the process, please complete the enclosed form and return it with a copy of your receipt. {2} we receive your form, our technician will contact you within two business days. {3}",
      "We appreciate your patience and apologize for the {4}."
    ],
    qs: [
      { type: "Grammar", options: ["Because", "Although", "Unless", "Despite"], answer: 0, explain: "Vì còn bảo hành NÊN sửa miễn phí → quan hệ nguyên nhân: 'Because'. 'Despite' không đi với mệnh đề." },
      { type: "Grammar", options: ["Once", "Until", "Unless", "Whether"], answer: 0, explain: "'Once' = ngay khi: NGAY KHI nhận được phiếu, kỹ thuật viên sẽ liên lạc. 'Until' (cho đến khi), 'Unless' (trừ khi), 'Whether' (liệu) đều sai nghĩa." },
      { type: "Sentence", options: ["He or she will arrange a convenient time to visit your home.", "Our televisions are made in Korea.", "We also sell air conditioners.", "Your receipt shows the store address."], answer: 0, explain: "Câu trước: kỹ thuật viên sẽ liên lạc → câu tiếp: sẽ hẹn giờ đến nhà. Nối ý tự nhiên nhất." },
      { type: "Vocabulary", options: ["inconvenience", "invention", "investment", "instruction"], answer: 0, explain: "Cụm kết thư kinh điển: apologize for the inconvenience (xin lỗi vì sự bất tiện)." }
    ]
  }
], 2));

// =================== PART 7 · BÀI ĐỌC KIỂU ĐỀ THI (MỚI) ===================
// Cùng định dạng bài đọc ở data/toeic-reading.js (title, paragraphs, questions).
window.WS_TOEIC_PART7 = (window.WS_TOEIC_PART7 || []).concat(wsSpread([
  {
    id: "p7-text-chat", level: "B1", style: "Text message chain", title: "Text messages: Lena Park / Omar Haddad",
    paragraphs: [
      "Lena Park (9:12 A.M.): Omar, are you at the office yet? The client from Norwood Foods is coming at ten, and the meeting room is still set up from yesterday's training.",
      "Omar Haddad (9:14 A.M.): I'm on the bus. I'll be there in about fifteen minutes.",
      "Lena Park (9:15 A.M.): OK. Could you also pick up some pastries from the bakery downstairs? I forgot to order snacks.",
      "Omar Haddad (9:16 A.M.): No problem. I'll rearrange the chairs as soon as I get in.",
      "Lena Park (9:17 A.M.): You're a lifesaver."
    ],
    questions: [
      { q: "Why does Ms. Park contact Mr. Haddad?", options: ["To cancel a meeting", "To ask for help preparing for a meeting", "To report a problem with the bus", "To order lunch for the training"], answer: 1, explain: "Cô ấy nhờ dọn phòng họp và mua bánh trước khi khách đến." },
      { q: "What does Mr. Haddad say he will do when he gets to the office?", options: ["Call the client", "Go to the training room", "Rearrange the chairs", "Order snacks online"], answer: 2, explain: "'I'll rearrange the chairs as soon as I get in.' 'Get in' = vào tới văn phòng." },
      { q: "At 9:17 A.M., what does Ms. Park mean when she writes, \"You're a lifesaver\"?", options: ["She is worried about his health.", "She is grateful for his help.", "She thinks he should hurry.", "She wants him to call her."], answer: 1, explain: "'You're a lifesaver' = bạn cứu tôi một bàn thua → cảm ơn. Dạng câu hỏi ý định người viết (intent) luôn có ở Part 7." }
    ]
  },
  {
    id: "p7-job-ad", level: "B1", style: "Job advertisement", title: "Now Hiring: Front Desk Associate",
    paragraphs: [
      "Seaside Grand Hotel is looking for a friendly and organized Front Desk Associate to join our team.",
      "Responsibilities include checking guests in and out, answering phone calls, and handling reservations. The successful candidate will also help guests with restaurant recommendations and local tour bookings.",
      "Requirements: at least one year of customer service experience; good computer skills; ability to work weekends. Knowledge of a second language is a plus but not required.",
      "To apply, send your résumé to jobs@seasidegrand.com by April 30. Only candidates selected for an interview will be contacted."
    ],
    questions: [
      { q: "What is NOT mentioned as a responsibility of the job?", options: ["Answering the phone", "Making reservations", "Cleaning guest rooms", "Recommending restaurants"], answer: 2, explain: "Dạng NOT: dò từng ý. Nghe điện thoại, đặt phòng, gợi ý nhà hàng đều có; dọn phòng không có." },
      { q: "What is a requirement for the position?", options: ["Speaking two languages", "Being available on weekends", "Having a university degree", "Living near the hotel"], answer: 1, explain: "'ability to work weekends'. Ngôn ngữ thứ 2 chỉ là điểm cộng ('a plus but not required')." },
      { q: "What will happen after April 30?", options: ["All applicants will receive an e-mail.", "Some applicants will be contacted.", "The hotel will close for renovation.", "The job will be advertised again."], answer: 1, explain: "'Only candidates selected for an interview will be contacted' → chỉ một số người được liên hệ." }
    ]
  },
  {
    id: "p7-memo-parking", level: "B2", style: "Memo", title: "MEMO: Changes to Employee Parking",
    paragraphs: [
      "To: All Staff\nFrom: Facilities Department\nDate: September 2\nSubject: Parking garage repairs",
      "Starting Monday, September 9, the east section of the employee parking garage will be closed for approximately three weeks while the concrete floors are repaired. During this period, about 60 parking spaces will be unavailable.",
      "Employees who normally park in the east section may use the public lot on Fulton Street. The company will cover the cost; simply bring your parking receipts to the front desk at the end of each week to be reimbursed.",
      "We also encourage staff to consider carpooling or taking public transportation during the repairs. Employees who register for the city's carpool program will receive a $50 transportation voucher.",
      "We apologize for the inconvenience and appreciate your cooperation."
    ],
    questions: [
      { q: "What is the purpose of the memo?", options: ["To announce a new parking fee", "To explain a temporary parking change", "To introduce a carpool company", "To report a traffic accident"], answer: 1, explain: "Khu đông bãi xe đóng ~3 tuần để sửa → thay đổi TẠM THỜI." },
      { q: "How can employees get their money back for parking on Fulton Street?", options: ["By filling out an online form", "By e-mailing the Facilities Department", "By submitting receipts at the front desk", "By showing their employee ID at the lot"], answer: 2, explain: "'bring your parking receipts to the front desk… to be reimbursed'. 'Reimburse' = hoàn tiền." },
      { q: "The word \"cover\" in paragraph 3, line 2, is closest in meaning to", options: ["hide", "pay for", "report on", "protect"], answer: 1, explain: "'The company will cover the cost' = công ty chi trả. Dạng từ đồng nghĩa: phải xét ngữ cảnh, không chọn nghĩa phổ biến 'che phủ'." },
      { q: "What is offered to employees who join the carpool program?", options: ["A reserved parking space", "A transportation voucher", "An extra day off", "A free bus pass for a year"], answer: 1, explain: "'will receive a $50 transportation voucher'." }
    ]
  },
  {
    id: "p7-review-hotel", level: "B2", style: "Online review", title: "Review: Maple Inn, Riverside ★★★★☆",
    paragraphs: [
      "I stayed at the Maple Inn for three nights last month while attending a conference downtown. The location is excellent — the convention center is just a five-minute walk away, and there are plenty of restaurants nearby.",
      "My room was clean and quiet, although it was smaller than it looked in the photos on the hotel's Web site. The breakfast buffet had a good variety of fresh fruit and hot dishes, and the staff were always helpful.",
      "My only real complaint is the Wi-Fi. The connection in my room was so slow that I had to work in the lobby most evenings. When I mentioned this at checkout, the manager apologized and offered me a 15% discount on my next stay.",
      "Overall, I would recommend the Maple Inn to business travelers, especially if the Internet problem is fixed. — Daniel Okafor"
    ],
    questions: [
      { q: "Why did Mr. Okafor stay at the Maple Inn?", options: ["He was on vacation.", "He was attending a conference.", "He was visiting family.", "He was moving to Riverside."], answer: 1, explain: "'while attending a conference downtown'." },
      { q: "What does Mr. Okafor say about his room?", options: ["It was noisy.", "It was smaller than expected.", "It had a nice view.", "It was not clean."], answer: 1, explain: "'it was smaller than it looked in the photos' → nhỏ hơn mong đợi (paraphrase)." },
      { q: "What did the manager offer Mr. Okafor?", options: ["A free breakfast", "A room upgrade", "A discount on a future stay", "A refund for one night"], answer: 2, explain: "'offered me a 15% discount on my next stay'." }
    ]
  },
  {
    id: "p7-double-workshop", level: "B2", style: "Web page + E-mail (2 bài)", title: "Riverton Business Center – Spring Workshops / E-mail",
    paragraphs: [
      "[WEB PAGE] Riverton Business Center — Spring Workshops. All workshops take place in Room 210 from 6:00 to 8:00 P.M. Fee: $40 per workshop ($30 for members).",
      "• March 4 — Writing Effective Business E-mails (Instructor: Grace Liu)\n• March 11 — Social Media Marketing for Small Businesses (Instructor: Tom Reyes)\n• March 18 — Basic Bookkeeping (Instructor: Anita Shah)\n• March 25 — Public Speaking with Confidence (Instructor: Grace Liu)",
      "Register online at least three days before each workshop. Workshops with fewer than eight participants may be canceled.",
      "[E-MAIL] To: Riverton Business Center\nFrom: Sophie Martin\nSubject: Registration question\nHello, I signed up for the social media workshop last week and paid the non-member fee. I have since become a member of the center. Is it possible to receive the member price for this workshop? I would also like to register for Ms. Liu's second workshop. Thank you, Sophie Martin"
    ],
    questions: [
      { q: "What is indicated about the workshops?", options: ["They are held in the morning.", "They may be canceled if too few people register.", "They are free for members.", "They take place in different rooms."], answer: 1, explain: "'Workshops with fewer than eight participants may be canceled.' Members được giảm còn $30, không miễn phí." },
      { q: "How much did Ms. Martin originally pay?", options: ["$30", "$40", "$60", "$80"], answer: 1, explain: "Cô ấy trả phí 'non-member' = $40. Câu hỏi bài kép: thông tin phí ở trang web, thông tin 'non-member' ở email." },
      { q: "On what date was Ms. Martin's first workshop scheduled?", options: ["March 4", "March 11", "March 18", "March 25"], answer: 1, explain: "Cô ấy đăng ký 'social media workshop' → trang web: March 11. Phải nối 2 bài." },
      { q: "Which workshop does Ms. Martin also want to attend?", options: ["Writing Effective Business E-mails", "Basic Bookkeeping", "Public Speaking with Confidence", "Social Media Marketing"], answer: 2, explain: "'Ms. Liu's second workshop' → Grace Liu dạy ngày 4/3 và 25/3, buổi thứ hai là Public Speaking (25/3)." }
    ]
  },
  {
    id: "p7-article-recycle", level: "B2", style: "Article", title: "City Launches New Recycling Program",
    paragraphs: [
      "MILLBROOK — Starting next month, residents of Millbrook will be able to recycle food waste through a new city program. Each household will receive a green bin for food scraps, which will be collected every Tuesday along with regular recycling.",
      "The collected waste will be turned into compost at a facility outside the city and later used in public parks. City officials estimate that the program will reduce the amount of garbage sent to landfills by nearly 30 percent.",
      "\"We tested the program in two neighborhoods last year, and the response was very positive,\" said Mayor Ellen Brooks. \"Residents found it easy to use, and many said they now produce far less trash.\"",
      "Residents who have not received their green bin by the end of the month should call the city's public works office at 555-0147. Information sessions will also be held at the public library on the first two Saturdays of the month."
    ],
    questions: [
      { q: "What is the article mainly about?", options: ["A new park opening", "A food waste recycling program", "An election for mayor", "A change in garbage fees"], answer: 1, explain: "Ý chính ở câu đầu: chương trình tái chế rác thực phẩm mới." },
      { q: "What will happen to the collected food waste?", options: ["It will be sold to farmers.", "It will be turned into compost.", "It will be sent to landfills.", "It will be burned for energy."], answer: 1, explain: "'will be turned into compost… used in public parks'." },
      { q: "What is suggested about the program?", options: ["It was tried before in some areas.", "It will cost residents money.", "It is only for businesses.", "It replaces regular recycling."], answer: 0, explain: "'We tested the program in two neighborhoods last year' → đã thử ở vài khu. Dạng 'suggested' = suy ra từ bài." }
    ]
  }
], 3));
