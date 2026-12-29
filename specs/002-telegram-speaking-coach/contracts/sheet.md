# Contract: Google Sheet "IELTS Log"

Dòng 1 là tiêu đề, đúng tên và thứ tự. Thời gian theo giờ Việt Nam.

## Trang `Log`
`Lưu lúc | Phiên | Part | Chủ đề | Số phút | Band | Mình đã nói | Câu đúng | Loại lỗi | Từ mới | Buổi sau cần cải thiện`

- Mỗi lỗi một dòng. Các dòng của một lần lưu lặp lại giống nhau ở mọi cột, trừ ba cột lỗi.
- Không có lỗi: vẫn một dòng, để trống ba cột lỗi.
- Số phút: số nguyên 1–300 khi biết chắc, `~N` khi là ước lượng, hoặc trống.
- Từ mới: ngoài từ và cụm từ còn có mã cấu trúc đã dùng, dạng `#S07 x2` (cấu trúc 7, 2 lần), ngăn cách bằng `;`. Mã không có trong danh sách thì bị bỏ qua.

## Loại lỗi
`Thì` · `Số ít/số nhiều` · `Mạo từ` · `Chủ ngữ-động từ` · `Thiếu động từ` · `Giới từ` · `Dùng từ` · `Trật tự từ` · `Diễn đạt` · `Khác`

## Trang `Links`
`Phiên | Link`

- Mỗi phiên một dòng, theo thứ tự muốn thấy nút. Link dạng `https://claude.ai/chat/<mã>`; link khác bị bỏ qua.
- Bot là nơi duy nhất ghi vào trang này (lệnh `/link`), hoặc người học sửa tay.

## Trang `Advice`
`Loại | Ngày | Lời khuyên | Câu ví dụ`

- `Loại` là `ngày` hoặc `tuần`. Có nhiều dòng cùng loại và ngày thì dùng dòng cuối.
