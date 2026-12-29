# Data Model

## Lần lưu (Batch)
Các dòng `Log` có cùng **Lưu lúc** và **Phiên**.

| Trường | Kiểu | Quy tắc |
|---|---|---|
| savedAt | `yyyy-MM-dd HH:mm` | Bắt buộc, không ở tương lai quá 1 ngày |
| session | chữ | Bắt buộc |
| part, topic | chữ | Có thể "không rõ" |
| minutes | số | 1–300 hoặc trống; tính một lần mỗi lần lưu |
| aboutMinutes | đúng/sai | Đúng khi ô ghi `~N` |
| band | số | 0–9 hoặc trống; tính một lần mỗi lần lưu |
| phrases | danh sách | Ngăn cách bằng `;` |
| nextFocus | chữ | Có thể trống |
| errors | danh sách Lỗi | 0 hoặc nhiều |

## Lỗi (Mistake)
`said`, `correct`, `type`. Có `said` thì phải có `correct` và `type`. `type` thuộc danh sách trong [contracts/sheet.md](./contracts/sheet.md).

## Lời khuyên (Advice)
`kind` (`ngày` hoặc `tuần`), `date`, `text`, `example`. Với tuần, `date` là ngày Chủ nhật.

## Tin đã gửi
Khóa trong Script Properties, chỉ ghi sau khi Telegram nhận tin thành công.

| Khóa | Nghĩa |
|---|---|
| `batch:<savedAt>\|<session>` | Đã xác nhận hoặc cảnh báo |
| `nudge:<ngày>` | Đã xử lý lời nhắc |
| `day:<ngày>` | Đã xử lý tổng kết ngày, gồm cả tin của ngày chưa học |
| `week:<Chủ nhật>` | Đã gửi tổng kết tuần |

`EXAM` = `{date, month, target}`: ngày thi, `month` là true khi mới biết tháng (`date` là ngày 1), band mục tiêu 4.0–9.0.

## Trạng thái một lần lưu
`mới thấy` → `nội dung ổn định` → `đã xác nhận` hoặc `đã cảnh báo`. Dòng sai không được tính vào số liệu; sửa xong thì được tính ở tổng kết sau.
