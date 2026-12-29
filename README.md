# Học ngôn ngữ

Luyện speaking với Claude như bình thường, nói "Save my session" để lưu, rồi nhận kết quả và lời khuyên qua Telegram.

```text
Claude → Google Sheet → đoạn mã chạy mỗi phút → Telegram
```

## Cài đặt

Làm **bước 1–2 trước**. Nếu Claude chưa ghi được vào Sheet thì dừng lại ở đó.

### 1. Tạo Sheet
1. Tạo Google Sheet tên **IELTS Log**.
2. Trên Mac, chạy `cat apps-script/Core.gs apps-script/Main.gs | pbcopy` trong thư mục này để chép toàn bộ mã.
3. Trong Sheet, mở **Tiện ích mở rộng → Apps Script**, xóa mã mẫu, dán và lưu.
4. Chọn hàm `setupSheet`, bấm **Chạy** và cấp quyền. Sheet sẽ có trang `Log` và `Advice`.

### 2. Nối Claude và thử
1. Kết nối Google Sheets trong phần Connectors của Claude. Quyền này cho Claude đọc, sửa và xóa các bảng tính mà tài khoản Google đó mở được; nếu ngại, hãy dùng một tài khoản Google riêng.
2. Dán đoạn trong `claude/project-instructions.md` vào project "Ielts Speaking".
3. Luyện 5 phút bằng giọng nói, nói **"Save my session, 5 minutes"**, rồi xem trang `Log` có dòng mới không.

### 3. Telegram
1. Nhắn `/newbot` cho **@BotFather**, làm theo để lấy token. Không gửi token cho ai.
2. Trong Apps Script → **Cài đặt dự án → Thuộc tính tập lệnh**, thêm `TELEGRAM_TOKEN`.
3. Nhắn một tin cho bot vừa tạo, chạy `findChatId`, chép số hiện ra vào thuộc tính `TELEGRAM_CHAT_ID`.
4. Chạy `sendTest`. Nhận được tin thì chạy `setup` để bật tự động.

### 4. Lời khuyên
Tạo hai tác vụ hẹn giờ theo `claude/scheduled-tasks.md`. Thay `<ID_SHEET>` bằng mã trong link Sheet của bạn.

## Tùy chỉnh
Nhắn `/gio` cho bot để xem giờ; đổi bằng `/gio ngay 21:00`, `/gio tuan 20:30`, `/gio nhac 19:30` hoặc `/gio nhac tat`. Tổng kết sớm hơn 21:30 thì lời khuyên của Claude đến riêng sau đó. Chạy `stop` để tắt toàn bộ, `setup` để bật lại.

## Kiểm thử
```sh
node --test tests/
```

Tài liệu thiết kế: `specs/002-telegram-speaking-coach/`.

Nhắn `/homnay` hoặc `/tuannay` cho bot để xem tổng kết và lời khuyên bất cứ lúc nào (trả lời trong khoảng 1 phút, hoặc vài giây nếu bật trả lời ngay). Thêm tên phiên để xem riêng, ví dụ `/homnay youtube`.

Mỗi trưa 12:00 bot gửi một câu bạn từng nói sai để sửa lại; đúng thì lâu hơn mới hỏi lại, sai thì mai hỏi. `/on` lấy thêm câu, `/dapan` xem đáp án, `/dung` khi câu của bạn cũng đúng, `/bo` bỏ hẳn câu đó, `/gio on 12:30` đổi giờ.

`/gio sang 06:00` để bot gọi dậy, 5 phút một lần, tối đa 12 lần, tới khi bạn nhắn `/day` hoặc nhắn gì đó; `/gio sang tat` để tắt.

`/luyen` hiện nút mở thẳng từng phiên trên Claude; điền link vào trang `Links` của Sheet (cột `Phiên`, `Link`), hoặc đổi bằng `/link part2 https://claude.ai/chat/...`.

`/cautruc` cho một cấu trúc nói để tập; nói "Structure 7" với Claude để luyện, dùng đúng 2 lần rồi lưu buổi thì sang cái sau. `/cautruc tiep` bỏ qua, `/cautruc part2` chọn Part, `/cautruc list` xem tiến độ.

`/thi thang 4 7.0` hoặc `/thi 15/04` để tin gọi dậy đếm ngược tới ngày thi; `/thi tat` để tắt.

`/chuoi` xem chuỗi ngày học và phiên lâu chưa luyện; `/band` xem band và lỗi tháng này, bot tự gửi báo cáo tháng trước lúc 9:00 ngày 1.

Gõ `/tuan` trong project Claude để có nhận xét cả tuần theo tiêu chí IELTS Speaking; bot gửi sang Telegram sau khoảng 2 phút.

## Trả lời ngay (không bắt buộc)

Mặc định bot xem tin mỗi phút một lần. Để bot trả lời sau vài giây:

1. Apps Script: **Triển khai → Tùy chọn triển khai mới → Ứng dụng web**, chạy bằng tên **Tôi**, quyền truy cập **Bất kỳ ai**.
2. Chép URL kết thúc bằng `/exec` vào thuộc tính tập lệnh `WEBAPP_URL`. Đừng đăng URL này lên GitHub.
3. Chạy `startWebhook`. Hàm này tạo mã bí mật; yêu cầu sai mã hoặc không phải từ chat của bạn đều bị bỏ qua.

- Sửa mã xong phải vào **Quản lý tùy chọn triển khai → Chỉnh sửa → Phiên bản mới**, nếu không phần trả lời lệnh vẫn chạy mã cũ.
- `checkWebhook` xem tình trạng, `startWebhook` chạy lại để đổi mã, `stopWebhook` quay về kiểu mỗi phút.
