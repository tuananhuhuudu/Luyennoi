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
