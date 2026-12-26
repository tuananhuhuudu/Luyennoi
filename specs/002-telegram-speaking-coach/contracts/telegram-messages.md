# Contract: Tin Telegram

Chữ thuần, không định dạng, để câu của người học không làm hỏng tin. Tin dài quá 4096 kí tự được cắt có báo.

| Tin | Khi nào | Bắt buộc có |
|---|---|---|
| Xác nhận | Lần lưu hợp lệ đã ổn định | phiên, số lỗi, số phút hoặc "chưa rõ thời lượng", tối đa 3 lỗi nên sửa trước, "Buổi sau" |
| Cảnh báo | Lần lưu có dòng sai | số dòng trong Sheet và chỗ sai |
| Nhắc luyện | Từ 20:30, chưa có lần lưu hôm nay | một lỗi cũ nếu có |
| Tổng kết ngày | Từ 22:00, thứ Hai đến thứ Bảy, có lần lưu | số phiên, phút, lỗi chính, lỗi nhiều phiên, từ mới, lời khuyên hoặc ghi chú chưa có |
| Tổng kết tuần | Từ 22:00 Chủ nhật | số liệu và so sánh tuần trước, lỗi lặp nhất kèm ví dụ, lời khuyên; tuần trống thì chỉ nhắc |
| Nhận xét tuần | Có dòng "tuần" mới trong `Advice` (gõ `/tuan` trong Claude); từ 21:00 Chủ nhật thì đi cùng tổng kết tuần | như tổng kết tuần, kèm "🎓 Nhận xét" |
| `/homnay` | Trong nhịp kiểm tra kế tiếp (khoảng 1 phút) | như tổng kết ngày; chưa lưu hôm nay thì gửi buổi gần nhất |
| `/tuannay` | như trên | như tổng kết tuần, tính đến lúc hỏi |

Khi trang `Advice` chưa có lời khuyên của Claude, dùng "Buổi sau cần cải thiện" của lần lưu mới nhất trong kì.

Bot chỉ trả lời chủ bot (`TELEGRAM_CHAT_ID`); tin của người khác bị bỏ qua.
