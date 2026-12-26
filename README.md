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
Thêm vào thuộc tính tập lệnh: `NUDGE_TIME` (mặc định `20:30`), `DIGEST_TIME` (`22:00`), `NUDGE_ON` (`false` để tắt lời nhắc). Nếu đổi `DIGEST_TIME`, dời tác vụ của Claude sớm hơn khoảng 30 phút. Chạy `stop` để tắt toàn bộ, `setup` để bật lại.

## Kiểm thử
```sh
node --test tests/
```

Tài liệu thiết kế: `specs/002-telegram-speaking-coach/`.

Nhắn `/homnay` hoặc `/tuannay` cho bot để xem tổng kết và lời khuyên bất cứ lúc nào (trả lời trong khoảng 1 phút).

Gõ `/tuan` trong project Claude để có nhận xét cả tuần theo tiêu chí IELTS Speaking; bot gửi sang Telegram sau khoảng 2 phút.
