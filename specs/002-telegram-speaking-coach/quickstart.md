# Quickstart: kiểm chứng

## A. Cổng kiểm chứng, làm đầu tiên
1. Tạo Sheet "IELTS Log", dán mã trong `apps-script/` và chạy `setupSheet` để có đúng cột theo [contracts/sheet.md](./contracts/sheet.md).
2. Kết nối Google Sheets trong phần Connectors của Claude và dán `claude/project-instructions.md` vào project.
3. Luyện 5 phút **bằng giọng nói**, nói "Save my session, 5 minutes".
4. **Đạt** khi có dòng mới đúng cột và mọi câu "Mình đã nói" tìm thấy trong đoạn chat.

## B. Kiểm thử trên máy
`node --test tests/` → mọi kiểm thử đạt.

## C. Telegram
1. Tạo bot bằng BotFather, nhắn cho bot một tin.
2. Thêm `TELEGRAM_TOKEN` và `TELEGRAM_CHAT_ID` vào Script Properties.
3. Chạy `sendTest` → nhận một tin thử. Chạy `setup` → có một trigger mỗi phút.
4. Lưu một phiên → một tin xác nhận trong 10 phút, không trùng.
5. Sửa Band thành 65 ở một lần lưu mới → nhận cảnh báo.

## D. Lời khuyên
1. Tạo tác vụ hẹn giờ theo `claude/scheduled-tasks.md`, chạy thử một lần → có dòng trong `Advice`.
2. 22:00 → một tin tổng kết ngày kèm lời khuyên, số liệu khớp khi đếm tay.
