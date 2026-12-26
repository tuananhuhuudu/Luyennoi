# Feature Specification: Web lập lịch và nhắc học tiếng Anh, tiếng Trung

**Feature Branch**: `docs-readme` (chưa tạo nhánh riêng)

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "hiện tại t muốn làm 1 web để tối ưu hoá việc học ngôn ngữ tiếng anh và tiếng trung để phân phối đạt am cho hiệu quả nó có thể thông báo để nhắc t đến h lý tưởng để học kĩ năng gì đó"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Có lịch học tuần cân đối giữa hai ngôn ngữ (Priority: P1)

Người học khai báo các khung giờ rảnh trong tuần, tỉ lệ thời gian muốn dành cho tiếng Anh và tiếng Trung, và các kĩ năng cần ưu tiên. Hệ thống tạo lịch tuần, trong đó mỗi buổi ghi rõ học ngôn ngữ nào, kĩ năng nào, lúc nào và trong bao lâu.

**Why this priority**: Phân bổ thời gian là giá trị cốt lõi. Nếu không có lịch thì không có gì để nhắc hay theo dõi.

**Independent Test**: Nhập giờ rảnh và tỉ lệ, tạo lịch, rồi so tổng thời gian từng ngôn ngữ với tỉ lệ đã chọn.

**Acceptance Scenarios**:

1. **Given** người học có 10 buổi 30 phút trong tuần và chọn tỉ lệ Anh 60%, Trung 40%, **When** tạo lịch, **Then** lịch có 6 buổi tiếng Anh và 4 buổi tiếng Trung, tất cả nằm trong giờ rảnh.
2. **Given** kĩ năng nói tiếng Trung được đặt ưu tiên cao và các kĩ năng tiếng Trung khác ở mức thường, **When** tạo lịch, **Then** không kĩ năng tiếng Trung nào khác có nhiều thời gian hơn kĩ năng nói.
3. **Given** đã có lịch, **When** người học dời một buổi sang khung giờ khác, **Then** thay đổi được lưu và các buổi khác giữ nguyên.

---

### User Story 2 - Được nhắc đúng giờ học đúng kĩ năng (Priority: P2)

Khi đến giờ học, người học nhận được thông báo cho biết ngôn ngữ, kĩ năng và thời lượng, rồi có thể bắt đầu, hoãn hoặc bỏ qua buổi học.

**Why this priority**: Lời nhắc biến lịch thành thói quen, nhưng cần có lịch trước.

**Independent Test**: Đặt một buổi học sắp diễn ra, chờ đến giờ và kiểm tra nội dung cùng các lựa chọn của lời nhắc.

**Acceptance Scenarios**:

1. **Given** có buổi nghe tiếng Anh 30 phút lúc 07:00 và lời nhắc đang bật, **When** đến 07:00, **Then** người học nhận thông báo ghi "tiếng Anh", "nghe" và "30 phút".
2. **Given** vừa nhận lời nhắc, **When** người học chọn hoãn 15 phút, **Then** lời nhắc xuất hiện lại sau 15 phút.
3. **Given** người học đã tắt lời nhắc, **When** đến giờ học, **Then** không có thông báo nào được gửi.

---

### User Story 3 - Theo dõi thời gian học thực tế (Priority: P3)

Người học đánh dấu buổi đã hoàn thành và xem trong tuần đã học bao nhiêu cho từng ngôn ngữ, từng kĩ năng, so với kế hoạch.

**Why this priority**: Giúp nhận ra phần đang bị bỏ quên, nhưng lịch và lời nhắc vẫn hữu ích khi chưa có phần này.

**Independent Test**: Đánh dấu vài buổi hoàn thành hoặc bỏ qua, rồi đối chiếu số liệu tổng hợp.

**Acceptance Scenarios**:

1. **Given** tuần này có 6 buổi tiếng Anh, **When** người học hoàn thành 3 buổi, **Then** tổng kết hiển thị 3/6 buổi và tổng số phút đã học.
2. **Given** một buổi đã qua mà chưa được đánh dấu, **When** xem tổng kết, **Then** buổi đó được tính là chưa hoàn thành và vẫn có thể cập nhật lại.

### Edge Cases

- Chưa khai báo giờ rảnh: không tạo lịch, hướng dẫn người học thêm ít nhất một khung giờ.
- Giờ rảnh không đủ cho mọi kĩ năng: xếp kĩ năng ưu tiên cao trước và liệt kê kĩ năng chưa được xếp.
- Không thể chia đúng tỉ lệ: chọn cách chia gần nhất và hiển thị tỉ lệ thực tế.
- Khung giờ rảnh trùng nhau: gộp lại, không xếp hai buổi cùng lúc.
- Người học từ chối quyền thông báo: lịch vẫn dùng được, có cảnh báo rằng lời nhắc đang tắt.
- Thiết bị tắt hoặc mất mạng lúc đến giờ: buổi học vẫn hiện là chưa hoàn thành; không gửi dồn các lời nhắc đã quá giờ kết thúc.
- Đổi múi giờ: buổi học giữ nguyên giờ địa phương.
- Tạo lại lịch giữa tuần: giữ nguyên các buổi đã qua và kết quả đã ghi.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Người học MUST khai báo, sửa và xóa được các khung giờ rảnh theo từng ngày trong tuần.
- **FR-002**: Người học MUST đặt được tỉ lệ thời gian giữa tiếng Anh và tiếng Trung, với tổng là 100%.
- **FR-003**: Người học MUST chọn được mức ưu tiên (cao, thường, không học) cho từng kĩ năng của mỗi ngôn ngữ: nghe, nói, đọc, viết, từ vựng; riêng tiếng Trung có thêm chữ Hán và thanh điệu.
- **FR-004**: Hệ thống MUST tạo lịch tuần chỉ nằm trong giờ rảnh, không trùng buổi, với thời gian mỗi ngôn ngữ lệch không quá một buổi so với tỉ lệ đã chọn.
- **FR-005**: Trong cùng một ngôn ngữ, kĩ năng ưu tiên cao MUST không nhận ít thời gian hơn kĩ năng ưu tiên thường.
- **FR-006**: Hệ thống MUST xếp mỗi kĩ năng vào giờ phù hợp nhất trong các khung giờ rảnh và hiển thị lý do chọn giờ đó. [NEEDS CLARIFICATION: "giờ lý tưởng" được xác định bằng cách nào: người học tự đặt, gợi ý có sẵn, hay rút ra từ kết quả học thực tế?]
- **FR-007**: Người học MUST dời, đổi kĩ năng hoặc xóa được từng buổi trong lịch.
- **FR-008**: Hệ thống MUST gửi lời nhắc khi đến giờ học, gồm ngôn ngữ, kĩ năng và thời lượng. [NEEDS CLARIFICATION: lời nhắc cần đến đâu: máy tính, điện thoại, hay kênh khác, và có cần hoạt động khi đã đóng web không?]
- **FR-009**: Người học MUST bắt đầu, hoãn 15 phút hoặc bỏ qua được buổi học từ lời nhắc, và bật hoặc tắt được toàn bộ lời nhắc.
- **FR-010**: Khi bắt đầu một buổi, hệ thống MUST hiển thị ngôn ngữ, kĩ năng và thời gian còn lại. [NEEDS CLARIFICATION: web chỉ lập lịch và nhắc, hay có cả nội dung học như thẻ từ vựng và bài luyện?]
- **FR-011**: Người học MUST đánh dấu được buổi đã hoàn thành hoặc bỏ qua, kể cả sau khi buổi đã qua.
- **FR-012**: Hệ thống MUST tổng hợp theo tuần số buổi và số phút thực tế so với kế hoạch, theo từng ngôn ngữ và kĩ năng.
- **FR-013**: Hệ thống MUST giữ lại thiết lập, lịch và lịch sử học giữa các lần truy cập.

### Key Entities

- **Khung giờ rảnh**: ngày trong tuần, giờ bắt đầu, giờ kết thúc.
- **Mục tiêu học**: tỉ lệ giữa hai ngôn ngữ, mức ưu tiên từng kĩ năng, thời lượng mỗi buổi.
- **Buổi học**: ngôn ngữ, kĩ năng, thời điểm, thời lượng, trạng thái (sắp tới, hoàn thành, bỏ qua, chưa hoàn thành); nằm trong một khung giờ rảnh.
- **Lời nhắc**: thời điểm gửi và trạng thái (chờ, đã gửi, hoãn); gắn với một buổi học.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Người dùng mới có lịch tuần đầu tiên trong vòng 5 phút.
- **SC-002**: 100% lịch được tạo có thời gian mỗi ngôn ngữ lệch không quá một buổi so với tỉ lệ đã chọn.
- **SC-003**: Ít nhất 95% lời nhắc đến trong vòng 1 phút so với giờ đã đặt, khi thiết bị đang bật và có mạng.
- **SC-004**: Sau 4 tuần sử dụng, người học hoàn thành ít nhất 70% số buổi đã lên lịch.
- **SC-005**: Người học biết được ngôn ngữ và kĩ năng cần học tiếp theo trong vòng 5 giây sau khi mở web.

## Assumptions

- "Phân phối đạt am" trong mô tả được hiểu là phân bổ thời gian học hợp lý giữa hai ngôn ngữ và các kĩ năng.
- Bản đầu phục vụ một người dùng là chính chủ dự án; đăng nhập, nhiều người dùng và chia sẻ nằm ngoài phạm vi.
- Giao diện bằng tiếng Việt.
- Mặc định mỗi buổi dài 30 phút, tỉ lệ hai ngôn ngữ 50/50, mọi kĩ năng ở mức ưu tiên thường; đều có thể thay đổi.
- Không có một giờ học lý tưởng đúng cho tất cả mọi người, nên giờ do hệ thống chọn chỉ là gợi ý và người học luôn đổi được.
- Đây là sản phẩm web mới, độc lập với công cụ todo dòng lệnh hiện có trong kho mã.
