# Contract: Tin Telegram

Tiếng Anh; tên phiên và nội dung trong Sheet giữ nguyên. Chữ thuần, không định dạng, để câu của người học không làm hỏng tin. Tin dài quá 4096 kí tự được cắt có báo; tổng kết ngày nhiều phiên thì chia thành nhiều tin.

Ngày có từ 2 phiên, tổng kết ngày và `/homnay` tách từng phiên với lỗi và nhận xét riêng, rồi tới phần chung.

| Tin | Khi nào | Bắt buộc có |
|---|---|---|
| Xác nhận | Lần lưu hợp lệ đã ổn định | phiên, số lỗi, số phút hoặc "no time given", tối đa 3 lỗi nên sửa trước, "Next time" |
| Cảnh báo | Lần lưu có dòng sai | số dòng trong Sheet và chỗ sai |
| Nhắc luyện | Từ giờ đã đặt (mặc định 20:30), chưa có lần lưu hôm nay | chuỗi ngày nếu có, phiên từ 3 ngày chưa luyện, một lỗi cũ nếu có, nút mở phiên |
| Gọi dậy | Từ giờ đặt bằng `/gio sang`, 5 phút một lần, tối đa 12 lần; mặc định tắt | lần thứ mấy, cách tắt, nút mở phiên, dòng đếm ngược nếu đã đặt ngày thi; dừng khi người học nhắn bất cứ gì |
| Tổng kết ngày | Từ giờ đã đặt (mặc định 22:00), thứ Hai đến thứ Bảy, có lần lưu | số phiên, phút, lỗi chính, lỗi nhiều phiên, từ mới, lời khuyên hoặc ghi chú chưa có |
| Tổng kết tuần | Từ giờ đã đặt (mặc định 22:00) Chủ nhật | số liệu và so sánh tuần trước, lỗi lặp nhất kèm ví dụ, lời khuyên; tuần trống thì chỉ nhắc |
| Nhận xét tuần | Có dòng "tuần" mới trong `Advice` (gõ `/tuan` trong Claude); trong 1 giờ trước tổng kết Chủ nhật thì đi cùng tổng kết tuần | như tổng kết tuần, kèm "🎓 Feedback" |
| `/homnay` | Vài giây khi bật webhook, nếu không thì ở nhịp kiểm tra kế tiếp (khoảng 1 phút) | như tổng kết ngày; chưa lưu hôm nay thì gửi buổi gần nhất |
| `/tuannay` | như trên | như tổng kết tuần, tính đến lúc hỏi |
| Ôn lỗi cũ | Từ giờ đã đặt (mặc định 12:00), hoặc nhắn `/on` | một câu đã nói sai và loại lỗi, chưa lộ đáp án |
| Trả lời câu ôn | Có câu đang hỏi và người học nhắn chữ, `/dapan`, `/dung` hoặc `/bo` | đúng hay đáp án để tự so, và khi nào hỏi lại |
| `/homnay <tên phiên>`, `/tuannay <tên phiên>` | như trên | chỉ các phiên khớp tên; không khớp thì liệt kê phiên đã lưu |
| `/chuoi` | như trên | chuỗi hiện tại, dài nhất, lần luyện gần nhất của từng phiên |
| Band tháng | `/band`, hoặc 9:00 ngày 1 cho tháng trước | band theo tuần và theo phiên, lỗi mỗi lần lưu so với tháng trước |
| `/gio` | như trên | giờ hiện tại và cách đổi; đổi thì báo giờ mới và gửi lại trong hôm nay nếu giờ đó chưa qua, sai thì báo lỗi và không đổi gì |
| `/luyen`, `/luyen <tên phiên>` | như trên | mỗi phiên một nút mở thẳng Claude; không khớp tên thì hiện tất cả |
| `/link <tên phiên> <link>` | như trên | báo đã đổi kèm nút để thử; sai thì báo lỗi và không đổi gì |
| `/thi`, `/thi 15/04`, `/thi thang 4`, `/thi 7.0`, `/thi tat` | như trên | số ngày còn lại, mục tiêu, band hiện tại; mới biết tháng thì tính tới ngày 1 và nói rõ; sai thì báo lỗi và không đổi gì |
| Lời khuyên ngày | Claude viết xong sau khi tổng kết ngày đã gửi | lời khuyên, gửi một lần |

Khi trang `Advice` chưa có lời khuyên của Claude, dùng "Buổi sau cần cải thiện" của lần lưu mới nhất trong kì.

Bot chỉ trả lời chủ bot (`TELEGRAM_CHAT_ID`); tin của người khác bị bỏ qua.
