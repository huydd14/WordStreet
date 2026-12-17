# Hướng dẫn đưa WordStreet lên web (GitHub Pages) cho `huydd14`

> **Lưu ý quan trọng:** Hằng ngày bạn chỉ cần mở link web trên trình duyệt (điện thoại hay máy tính đều được) để học. Còn khi muốn **thêm tính năng, đổi giao diện hay sửa lỗi**, hãy sửa và xem thử trên máy trước (mở file `index.html`), ưng rồi mới `git commit` + `git push` lên GitHub. Đây cũng là cách tự học code dần dần qua chính dự án của mình!

---

## Phần 1: Đưa web lên mạng miễn phí (chỉ làm 1 lần, mất ~5 phút)

Mình thấy tài khoản GitHub của bạn là **`huydd14`**. Sau khi làm xong 4 bước dưới đây, web của bạn sẽ có link riêng:

👉 **`https://huydd14.github.io/WordStreet/`**

### Bước 1: Tạo kho chứa (Repository) mới trên GitHub
1. Đăng nhập GitHub (`huydd14`).
2. Nhìn góc trên bên phải màn hình, bấm dấu **`+`** → chọn **`New repository`**.
3. Điền thông tin:
   - **Repository name**: gõ chính xác `WordStreet`
   - Chọn **`Public`** (bắt buộc để dùng GitHub Pages miễn phí)
   - Các ô khác để mặc định, kéo xuống bấm nút xanh **`Create repository`**.

### Bước 2: Tải toàn bộ file web lên GitHub
1. Ở trang vừa tạo xong, bạn sẽ thấy dòng chữ nhỏ: `...or creating a new file` hoặc **`uploading an existing file`** → bấm vào chữ **`uploading an existing file`**.
2. Giải nén file `WordStreet.zip` trên máy tính của bạn.
3. Mở thư mục `WordStreet` vừa giải nén, chọn **tất cả các file và thư mục bên trong** (`index.html`, `README.md`, `HUONG-DAN.md`, thư mục `css`, `data`, `js`) rồi **kéo thả** vào khung trên GitHub.
   - *(Lưu ý: kéo thả các file/thư mục **bên trong** thư mục `WordStreet`, để file `index.html` nằm ngay ngoài cùng của repo).*
4. Đợi tải lên xong, kéo xuống dưới bấm nút xanh **`Commit changes`**.

### Bước 3: Bật GitHub Pages để có link web
1. Ở trang repo `huydd14/WordStreet`, bấm tab **`Settings`** (thanh menu trên cùng).
2. Nhìn cột bên trái, bấm mục **`Pages`**.
3. Ở phần **Build and deployment** → **Branch**:
   - Đổi `None` thành **`main`**
   - Ô bên cạnh giữ nguyên **`/ (root)`**
   - Bấm **`Save`**.

### Bước 4: Mở web học thôi!
1. Đợi khoảng **1–2 phút** rồi F5 lại trang `Settings → Pages`.
2. Trên đầu trang sẽ hiện dòng: `Your site is live at https://huydd14.github.io/WordStreet/`.
3. Bấm vào link đó — lưu bookmark trên trình duyệt máy tính và **"Thêm vào Màn hình chính"** (Add to Home Screen) trên điện thoại để mở như 1 app riêng!

---

## Phần 2: Khi muốn sửa bài đọc / từ vựng / cấu hình

Bạn **không cần cài bất kỳ phần mềm gì** trên máy:

1. Vào `https://github.com/huydd14/WordStreet`
2. Mở thư mục **`data/`**:
   - `config.js`: Đổi tên web, mục tiêu học mỗi ngày, giọng đọc mặc định (`en-US` / `en-GB`).
   - `terms.js`: Thêm hoặc sửa thuật ngữ tài chính.
   - `articles.js`: Thêm bài đọc mới và 3 câu hỏi đọc hiểu.
   - `quiz.js`: Thêm câu hỏi luyện đề TOEIC / C1.
3. Bấm vào file muốn sửa → bấm biểu tượng **cây bút chì (Edit this file)** ở góc phải.
4. Sửa xong bấm nút xanh **`Commit changes...`** → xác nhận **`Commit changes`**.
5. Đợi ~1 phút rồi F5 web `https://huydd14.github.io/WordStreet/` là thấy nội dung mới.

> **Mẹo cho người chưa biết code:** Nếu muốn thêm nhiều bài báo hoặc muốn đổi tính năng/giao diện, bạn cứ gửi yêu cầu cho Gemini viết sẵn đoạn code/nội dung rồi copy–paste đè vào file trên GitHub là xong!

---

## Phần 3: Lưu ý để không bị mất kho từ đã học

- Toàn bộ từ bạn lưu và tiến độ ôn SRS nằm trong trình duyệt của thiết bị bạn đang dùng.
- Mỗi tuần 1 lần (hoặc trước khi đổi máy / xóa lịch sử trình duyệt), vào mục **Từ của tôi** → bấm **`Tải backup`** để lưu 1 file `.json` về máy/Google Drive.
- Khi cần khôi phục hoặc chép sang máy khác: vào **Từ của tôi** → bấm **`Nhập backup`** → chọn file `.json` đó.

---

## Phần 4: Bật đăng nhập bằng tên + mật khẩu (làm 1 lần, ~15 phút)

Sau khi làm xong, web có nút **Đăng nhập** ở góc trên. Gõ tên + mật khẩu là học được trên mọi máy (điện thoại, laptop) mà vẫn liền tiến độ. Dữ liệu học của mọi người nằm chung **một chỗ** trên Firebase (máy chủ miễn phí của Google), nhưng mỗi tài khoản một ngăn riêng, không ai xem được của ai.

- Chỉ **bạn** cần Gmail để tạo Firebase. Người dùng khác **không cần** Gmail, chỉ cần tên + mật khẩu do bạn tạo.
- Web **không có nút đăng ký**: chỉ những tài khoản bạn tạo mới vào được.
- Miễn phí, không cần thẻ ngân hàng.

### Bước 1: Tạo dự án Firebase
1. Vào **https://console.firebase.google.com** và đăng nhập bằng Gmail của bạn.
2. Bấm **Create a project** (hoặc **Add project**) → đặt tên `wordstreet` → **Continue**.
3. Màn hình hỏi **Google Analytics**: tắt đi (không cần) → **Create project** → đợi xong bấm **Continue**.

### Bước 2: Bật đăng nhập bằng mật khẩu
1. Cột bên trái: **Build** (hoặc **Security**) → **Authentication** → bấm **Get started**.
2. Tab **Sign-in method** → chọn **Email/Password** → gạt nút **Enable** ở dòng đầu (dòng *Email link* để tắt) → **Save**.
3. Tab **Settings** → **User actions** → **bỏ tick** ô **Enable create (sign-up)** → **Save**. Bước này để người lạ không tự tạo tài khoản được.
4. Vẫn tab **Settings** → **Authorized domains**: kiểm tra đã có `huydd14.github.io`, chưa có thì bấm **Add domain** để thêm.

### Bước 3: Tạo tài khoản cho 2 người
1. Tab **Users** → **Add user**.
2. Ô **Email**: gõ **tên đăng nhập + `@wordstreet.local`**. Ví dụ muốn đăng nhập bằng tên `huy` thì gõ `huy@wordstreet.local`.
   - Tên chỉ dùng chữ **không dấu**, số, dấu chấm hoặc gạch (vd `huy`, `bo.iu`, `thu_th`).
   - Trên web chỉ cần gõ `huy`, phần `@wordstreet.local` web tự thêm.
3. Ô **Password**: đặt mật khẩu, ít nhất 6 ký tự → **Add user**.
4. Làm lại lần nữa để tạo tài khoản cho bồ.

> 📝 **Ghi mật khẩu lại cẩn thận.** Vì dùng đuôi `@wordstreet.local` (không phải email thật) nên nút *Reset password* của Firebase không gửi thư được. Sau khi đăng nhập, mỗi người tự **Đổi mật khẩu** được trong trang Tài khoản. Lỡ quên thì báo Claude: tạo lại tài khoản rồi chuyển dữ liệu học sang, không mất gì.

### Bước 4: Tạo kho dữ liệu (Firestore)
1. Cột bên trái: **Build** (hoặc **Databases & Storage**) → **Firestore Database** → **Create database**.
2. **Location**: chọn `asia-southeast1 (Singapore)` (gần Việt Nam nhất) → **Next**.
3. Chọn **Start in production mode** → **Create**.
4. Khi tạo xong, bấm tab **Rules**, **xóa hết** nội dung trong khung rồi dán đoạn dưới vào, sau đó bấm **Publish**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Mỗi người chỉ đọc/ghi được dữ liệu học của CHÍNH MÌNH
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
      match /parts/{part} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
    }
  }
}
```

### Bước 5: Lấy đoạn cấu hình, dán vào web
1. Bấm biểu tượng **bánh răng ⚙️** cạnh chữ *Project Overview* → **Project settings**.
2. Kéo xuống phần **Your apps** → bấm biểu tượng **`</>`** (Web).
3. **App nickname**: gõ `WordStreet`. **Không** tick ô *Firebase Hosting* → bấm **Register app**.
4. Màn hình hiện một đoạn code có `const firebaseConfig = { ... }`. Copy phần **trong dấu ngoặc nhọn** `{ ... }`.
5. Mở file `data/config.js`, tìm dòng `window.WS_FIREBASE = null;` rồi thay `null` bằng đoạn vừa copy, ví dụ:

```js
window.WS_FIREBASE = {
  apiKey: "AIza...",
  authDomain: "wordstreet-xxxx.firebaseapp.com",
  projectId: "wordstreet-xxxx",
  storageBucket: "wordstreet-xxxx.firebasestorage.app",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
```

6. Lưu file rồi `git commit` + `git push` (hoặc nhờ Claude đẩy lên giúp). Đợi 1–2 phút là web có nút **Đăng nhập**.

> 🔒 **apiKey không phải mật khẩu**, để công khai trên GitHub được. Thứ bảo vệ dữ liệu là đoạn **Rules** ở Bước 4 và việc **tắt sign-up** ở Bước 2, nên nhớ làm đủ nhé.

### Lần đầu bạn (chủ web) đăng nhập
Máy bạn đang có sẵn kho từ đã học. Khi đăng nhập, web sẽ hỏi *"Máy này đang có sẵn dữ liệu học… Đưa vào tài khoản?"* → bấm **OK** để chuyển hết lên tài khoản, không mất từ nào. Sang máy khác thì cứ đăng nhập cùng tên.

### Gửi cho người dùng mới (không cần biết gì về code)
> Mở link **https://huydd14.github.io/WordStreet/** → bấm nút **Đăng nhập** ở góc trên → gõ tên và mật khẩu (mình gửi riêng) → **Đăng nhập**. Xong! Điện thoại hay laptop cứ đăng nhập cùng tên là thấy đúng tiến độ. Vào trang Tài khoản để tự đổi mật khẩu. Trên điện thoại, chọn "Thêm vào Màn hình chính" để mở như một app.

---

## Phần 5: Làm đề ETS trên máy (chỉ chạy trên laptop, không đưa lên mạng)

Đề ETS (PDF + mp3 + đáp án) có bản quyền, nên **chỉ để trong thư mục `private/` trên máy**, không bao giờ đẩy lên GitHub (file `.gitignore` đã chặn sẵn thư mục này).

### Cách mở
1. Bấm đúp file **`Chay WordStreet tren may.cmd`** trong thư mục WordStreet.
2. Một cửa sổ đen hiện ra, trình duyệt tự mở `http://localhost:8765/#ets`. **Đừng tắt cửa sổ đen** trong lúc học.
3. Đăng nhập tài khoản của mình như trên web. Điểm thi ETS lưu theo tài khoản và tự đồng bộ, nên 2 người không bị lẫn kết quả của nhau.
4. Học xong thì đóng cửa sổ đen.

> Nếu Windows hỏi "Windows protected your PC" thì bấm *More info → Run anyway*.

### Làm đề
- Chọn **Nghe** (45 phút), **Đọc** (75 phút) hoặc **Cả đề** (120 phút).
- Đề hiện bên trái, phiếu tô đáp án ở bên phải. Hết giờ thì web tự nộp bài.
- Đang làm dở mà lỡ tắt máy thì lần sau mở lại vẫn còn bài làm.
- Nộp xong sẽ thấy điểm quy đổi (ước lượng), số câu đúng từng Part và đáp án từng câu.

### Đưa cho người thứ 2 dùng trên laptop riêng
Chép **nguyên thư mục WordStreet** (gồm cả `private/`) sang laptop kia bằng USB hoặc Google Drive, rồi bấm đúp file `.cmd` như trên. Mỗi người đăng nhập tài khoản của mình.

### Thêm bộ đề mới (vd ETS 2024)
1. Giải nén vào `private/ets/ETS 2024/`.
2. Mở `private/ets/ets-data.js`, chép một khối bộ đề có sẵn (vd khối `ets2023`), đổi `id`, `name`, đường dẫn file PDF/mp3 và chuỗi đáp án 100 ký tự cho mỗi phần.
   Hoặc nhờ Claude làm giúp: "thêm bộ ETS 2024 vào trang Đề ETS".
