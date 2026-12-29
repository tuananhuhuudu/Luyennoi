# Research

## 1. Cách Claude ghi nhật ký
- **Decision**: Dùng kết nối Google Sheets có sẵn của Claude.
- **Rationale**: Tài liệu cho biết kết nối này tạo và sửa được Sheet, và công cụ đã kết nối dùng được trong chế độ giọng nói. Không cần xây hay thuê gì.
- **Alternatives considered**: Connector riêng (cần viết và bảo vệ một điểm nhận dữ liệu); Zapier (thêm dịch vụ trung gian); tự mở Chrome để đọc chat (dễ hỏng, cần bật máy).
- **Chưa xác nhận**: tài liệu không nói rõ kết nối Google Sheets hoạt động trên điện thoại hay việc thêm dòng khi đang nói. Phải thử trước.
- **Lưu ý quyền**: tài liệu nói quyền này cho Claude đọc, sửa và xóa mọi bảng tính mà tài khoản mở được. Người học cần biết trước khi đồng ý.

## 2. Phát hiện dòng mới
- **Decision**: Trigger theo thời gian, mỗi phút một lần; chỉ đọc Sheet ở phút chẵn hoặc khi có lệnh, để không vượt 90 phút chạy mỗi ngày.
- **Rationale**: Google nêu rõ thay đổi do API hoặc script không kích hoạt trigger `onEdit`/`onChange`, nên không dựa vào chúng được. 288 lần mỗi ngày với hạn mức 90 phút cho phép trung bình 18 giây mỗi lần.
- **Alternatives considered**: `onEdit`/`onChange` (không chạy khi Claude ghi); trigger 1 phút (dễ vượt hạn mức).

## 3. Tránh báo khi Claude đang ghi dở
- **Decision**: Chỉ xác nhận một lần lưu khi nội dung giống hệt nhau ở hai lần kiểm tra liên tiếp.
- **Rationale**: Claude có thể thêm từng dòng. Chờ thêm một nhịp vẫn nằm trong 10 phút.

## 4. Gửi đúng giờ
- **Decision**: Một trigger duy nhất tự kiểm tra tin nào đến hạn, thay vì mỗi tin một trigger.
- **Rationale**: Trigger theo giờ của Google không cam kết đúng phút. Cách này tự gửi lại khi lỗi và dễ chống trùng.

## 5. Ai tính số, ai viết lời khuyên
- **Decision**: Đoạn mã đếm; Claude chỉ viết lời khuyên vào trang `Advice` khoảng 21:30.
- **Rationale**: Số liệu kiểm chứng được. Claude chạy trễ thì số liệu vẫn được gửi.
- **Chưa xác nhận**: gói Claude của người học có tác vụ hẹn giờ dùng được Google Sheets.

## 6. Bí mật
- **Decision**: Token và chat id nằm trong Script Properties. Không ghi vào Sheet, kho mã hay log.

## 7. Số phút khi luyện bằng giọng nói (2026-12-29)
- **Quan sát**: Một buổi giọng nói thật không có mốc 🕘 nào; Claude chỉ dùng đồng hồ lúc lưu, nên ô số phút bị trống.
- **Decision**: Không có mốc thì ước lượng theo lượt: 0,5 phút cho mỗi lượt trả lời ngắn, 2 phút cho mỗi lượt nói dài (đã gồm lời Claude), ghi `~N`.
- **Rationale**: Claude không thấy giờ gửi của từng tin. Đếm lượt thì làm được ở mọi chế độ; dấu `~` giữ cho số ước lượng không lẫn với số đo.
- **Chưa kiểm chứng**: hai hệ số trên chưa đo với buổi thật có bấm giờ; chỉnh lại sau vài buổi.

## 8. Ghi lại cấu trúc đã dùng (2026-12-29)
- **Decision**: Claude thêm mã `#S07 x2` vào cột "Từ mới" trong cùng lần ghi.
- **Rationale**: Không đổi cột nên dữ liệu cũ vẫn đúng; chỉ một lần ghi nên người học không phải duyệt thêm.
- **Alternatives considered**: Trang mới (thêm một lần duyệt); cột mới (phải sửa mọi nơi đọc nhật ký).
- **Hạn chế**: Claude là bên quyết định một lần dùng có đúng không; bot chỉ đếm.

## 9. Nơi đặt danh sách cấu trúc cho Claude (2026-12-29)
- **Quan sát**: Ô hướng dẫn của project cắt phần vượt khoảng 8.000 ký tự mà không báo; hướng dẫn cũ đã dài gần 7.800.
- **Decision**: Danh sách và cách tập nằm trong một file của project; hướng dẫn chỉ có dòng trỏ tới.
