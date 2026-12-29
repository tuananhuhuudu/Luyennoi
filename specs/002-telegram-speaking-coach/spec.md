# Feature Specification: Nhật ký luyện speaking và lời khuyên qua Telegram

**Feature Branch**: `main` (chưa tạo nhánh riêng)

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "t vẫn luyện trên claude nhưng mà mỗi tuần nó sẽ tổng hợp và đưa lời khuyên cải thiện; thêm 1 lệnh để mỗi ngày nói xong nó tự tổng hợp lên Google Sheet; viết lời khuyên ra tele luôn vì t không muốn truy cập vào cái sheet thường xuyên; t đang tạo 5 phiên trên claude để luyện mỗi ngày; tổng kết ngày cũng nhắc t và đưa lời khuyên"

## Tổng quan luồng

Người học vẫn luyện nói với Claude như hiện nay. Cuối mỗi phiên, người học nói một câu lệnh để Claude ghi nhật ký vào một Google Sheet. Hệ thống tự đọc nhật ký và gửi xác nhận, lời nhắc, tổng kết ngày và tổng kết tuần qua Telegram.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Lưu phiên luyện bằng một câu lệnh và được xác nhận (Priority: P1)

Luyện xong, người học nói "Save my session, 30 minutes" ngay trong đoạn chat. Claude ghi lỗi, câu đúng, từ mới và điểm ước lượng vào nhật ký. Telegram báo đã ghi, hoặc cảnh báo nếu dữ liệu thiếu hay sai.

**Why this priority**: Mọi tổng kết đều dựa vào nhật ký. Đây cũng là mắt xích chưa được chứng minh nên phải thử đầu tiên.

**Independent Test**: Luyện 5 phút bằng giọng nói, nói câu lệnh, rồi so các dòng nhật ký với đoạn chat và kiểm tra tin xác nhận.

**Acceptance Scenarios**:

1. **Given** vừa luyện xong một phiên có 3 lỗi, **When** người học nói "Save my session, 30 minutes", **Then** nhật ký có 3 dòng lỗi cùng một lần lưu, ghi 30 phút, và Claude báo đã lưu 3 dòng.
2. **Given** nhật ký vừa có lần lưu mới hợp lệ, **When** tối đa 10 phút trôi qua, **Then** Telegram gửi đúng một tin xác nhận ghi tên phiên, số lỗi và số phút.
3. **Given** một dòng thiếu ngày hoặc có điểm ngoài khoảng 0–9, **When** hệ thống đọc nhật ký, **Then** Telegram gửi cảnh báo nêu dòng và chỗ sai, và dòng đó không được tính vào số liệu.
4. **Given** đã lưu phần đầu của một đoạn chat, **When** luyện tiếp rồi lưu lần nữa, **Then** chỉ phần mới được ghi.
5. **Given** người học báo nghỉ mà chưa lưu, **When** Claude trả lời, **Then** Claude hỏi có muốn lưu trước không.
6. **Given** buổi luyện bằng giọng nói không có mốc giờ và người học không nói số phút, **When** lưu, **Then** nhật ký ghi số phút ước lượng dạng `~10`, Claude không hỏi lại, và mọi tin Telegram có số đó đều hiện dấu `~`. *(thêm 2026-12-29)*
7. **Given** trong ngày có một lần lưu 20 phút và một lần `~10`, **When** nhận tổng kết, **Then** tổng ghi `~30 minutes`.

---

### User Story 2 - Nhận tổng kết ngày kèm lời khuyên và lời nhắc (Priority: P2)

Mỗi tối, người học nhận một tin gộp tất cả phiên trong ngày: đã học gì, lỗi chính, lỗi gặp ở nhiều phiên và một lời khuyên cho ngày mai. Nếu đến tối mà chưa lưu phiên nào, người học được nhắc luyện.

**Why this priority**: Đây là giá trị nhìn thấy mỗi ngày mà không phải mở nhật ký.

**Independent Test**: Tạo nhật ký mẫu gồm 4 phiên trong một ngày, chạy tổng kết và đối chiếu số liệu.

**Acceptance Scenarios**:

1. **Given** hôm nay có 4 lần lưu từ 4 phiên với tổng 65 phút, **When** đến 22:00, **Then** người học nhận một tin ghi 4 phiên, 65 phút, lỗi chính, lỗi gặp ở nhiều phiên và một lời khuyên.
2. **Given** đến 20:30 chưa có lần lưu nào trong ngày, **When** hệ thống kiểm tra, **Then** người học nhận một lời nhắc kèm một lỗi cũ để ôn, nếu đã có lỗi trong nhật ký.
3. **Given** lời khuyên chưa được viết kịp, **When** đến 22:00, **Then** tin vẫn được gửi với đủ số liệu và ghi rõ là chưa có lời khuyên.
4. **Given** cả ngày (thứ Hai đến thứ Bảy) không có lần lưu nào, **When** đến 22:00, **Then** người học nhận một tin ngắn: hôm nay chưa lưu gì, chuỗi ngày đang có, thời gian còn lại tới nửa đêm, và nút mở từng phiên. *(đổi 2026-12-29: trước đây bot im lặng nên không phân biệt được với bot hỏng)*
5. **Given** máy chủ chạy bù sau nửa đêm, **When** hôm qua không có lần lưu nào, **Then** không gửi tin đó cho hôm qua.

---

### User Story 4 - Bấm một nút là vào đúng phiên trên Claude (Priority: P2, thêm 2026-12-28)

Người học muốn luyện thì bấm nút trong Telegram và vào thẳng phiên đó trên Claude, không phải mở ứng dụng rồi tìm.

**Why this priority**: Càng ít bước thì càng dễ bắt đầu, nhất là lúc vừa bị gọi dậy.

**Independent Test**: Nhắn `/luyen`, bấm từng nút, kiểm tra mở đúng phiên.

**Acceptance Scenarios**:

1. **Given** các phiên đã có link, **When** nhắn `/luyen`, **Then** thấy đủ một nút cho mỗi phiên và nút nào mở đúng phiên đó.
2. **Given** nhắn `/luyen youtube`, **When** bot trả lời, **Then** chỉ có nút của phiên khớp tên.
3. **Given** tin gọi dậy, nhắc luyện hoặc tin 22:00 của ngày chưa học, **When** tin tới, **Then** có sẵn các nút bên dưới.
4. **Given** người học mở phiên mới, **When** nhắn `/link part2 <link>`, **Then** chỉ link của phiên đó đổi; link sai hoặc tên không rõ thì không đổi gì.

---

### User Story 5 - Thêm một phiên luyện mới (Priority: P2, thêm 2026-12-29)

Người học mở thêm phiên "IELTS Speaking practice" (hỏi Part 1 theo chủ đề, sửa từng câu, cho bản band 7 rồi nói lại). Phiên này phải lưu được, có nút mở và có nhận xét như các phiên cũ.

**Why this priority**: Phiên nằm ngoài project thì không có lệnh lưu, nên luyện xong vẫn bị tính là chưa học.

**Independent Test**: Lưu một buổi ở phiên mới, kiểm tra tên trong nhật ký, tin xác nhận và nút trong `/luyen`.

**Acceptance Scenarios**:

1. **Given** phiên mới đã nằm trong project, **When** nói "Save my session", **Then** nhật ký ghi đúng tên "IELTS Speaking practice", không lẫn với "Luyện speaking with Claude".
2. **Given** trang `Links` có sáu phiên, **When** nhắn `/luyen`, **Then** thấy sáu nút.
3. **Given** hai phiên cùng luyện Part 1, **When** nhắn `/luyen part1` hoặc `/homnay part1`, **Then** kết quả gồm cả hai; nhắn `practice` hoặc `claude` thì chỉ ra một phiên.
4. **Given** buổi luyện qua nửa đêm hoặc quên lưu hôm qua, **When** nói "Save yesterday's session", **Then** chỉ tin của hôm qua được ghi, với ngày giờ của tin cuối hôm qua.

---

### User Story 6 - Mỗi lúc tập một cấu trúc nói (Priority: P2, thêm 2026-12-29)

Người học được gợi ý đúng một cấu trúc linh hoạt mỗi lần, có ví dụ, rồi tự dùng nó khi luyện với Claude. Dùng được thì sang cấu trúc sau, chưa dùng được thì gặp lại.

**Why this priority**: Tiêu chí ngữ pháp cần nhiều kiểu câu dùng đúng. Danh sách dài thì không nhớ; tập từng cái trong câu của chính mình thì nhớ.

**Independent Test**: Nhắn `/cautruc`, nói số cấu trúc với Claude, dùng 2 lần, lưu buổi, rồi nhắn `/cautruc` và thấy cấu trúc mới.

**Acceptance Scenarios**:

1. **Given** chưa dùng cấu trúc nào, **When** nhắn `/cautruc`, **Then** thấy số, mẫu câu, lúc nên dùng, một ví dụ, câu cần nói với Claude và nút các phiên hợp với Part đó.
2. **Given** tin gọi dậy đầu tiên trong ngày hoặc câu trả lời `/day`, **When** tin tới, **Then** có cấu trúc đang tập kèm ví dụ; các lần réo sau không lặp lại.
3. **Given** người học nói "Structure 7", **When** luyện, **Then** Claude hỏi những câu hợp với cấu trúc 7 và nhắc dùng nó ít nhất 2 lần, nhưng không ép khi không tự nhiên.
4. **Given** đã dùng đúng 2 lần trong câu của mình, **When** lưu, **Then** tin xác nhận ghi cấu trúc đã xong và `/cautruc` chuyển sang cái sau.
5. **Given** mới dùng 1 lần, **When** nhắn `/cautruc`, **Then** vẫn là cấu trúc đó, ghi 1/2.
6. **Given** không thích cấu trúc đang tập, **When** nhắn `/cautruc tiep`, **Then** bỏ qua và sang cái sau; `/cautruc 7` chỉ xem, `/cautruc part2` xem cái đang chờ của Part 2, `/cautruc list` xem tiến độ.
7. **Given** Claude nói mẫu và người học chỉ nhắc lại, **When** lưu, **Then** lần đó không được tính.

---

### User Story 3 - Nhận tổng kết và lời khuyên hàng tuần (Priority: P3)

Tối Chủ nhật, người học nhận tổng kết tuần: số phiên, số phút, điểm ước lượng, lỗi lặp nhiều nhất, từ mới, so sánh với tuần trước và 3 việc cần làm.

**Why this priority**: Cho thấy tiến bộ dài hạn, nhưng cần có dữ liệu của nhiều ngày.

**Independent Test**: Tạo nhật ký mẫu của 2 tuần, chạy tổng kết và đối chiếu từng con số.

**Acceptance Scenarios**:

1. **Given** có nhật ký tuần này và tuần trước, **When** đến 22:00 Chủ nhật, **Then** người học nhận một tin gồm số liệu hai tuần, lỗi lặp nhiều nhất kèm ví dụ nguyên văn và tối đa 3 việc cần làm.
2. **Given** đây là tuần đầu tiên, **When** nhận tổng kết, **Then** tin ghi rõ chưa có tuần trước để so sánh.
3. **Given** cả tuần không có lần lưu nào, **When** đến giờ, **Then** người học nhận một lời nhắc ngắn, không có nhận xét về kĩ năng.

### Edge Cases

- Người học tắt ngang, không nói câu lệnh: phiên đó không có trong nhật ký; lần sau có thể yêu cầu lưu bù trong cùng đoạn chat.
- Nói câu lệnh mà không kèm số phút: Claude cộng từ các mốc giờ; không có mốc thì ước lượng từ số lượt nói và ghi kèm dấu `~`. Ô trống chỉ còn khi không đủ dữ liệu, và tổng kết ghi "chưa rõ thời lượng".
- Phiên không có lỗi: vẫn có một dòng để tính phiên và số phút.
- Một lần lưu có nhiều dòng lỗi: số phút và điểm chỉ được tính một lần.
- Lưu sau 22:00: tính đúng ngày luyện trong số liệu tuần và được nhắc tới trong tổng kết ngày hôm sau.
- Claude không ghi được: Claude phải nói rõ là chưa ghi, và người học không nhận được tin xác nhận.
- Người học sửa hoặc xóa dòng trong nhật ký: tổng kết sau dùng dữ liệu mới, không gửi lại tin xác nhận cũ.
- Telegram tạm lỗi: hệ thống gửi lại ở lần chạy sau, không gửi trùng tin đã gửi được.
- Người lạ nhắn cho bot: không được trả lời và không nhận dữ liệu nào.
- Claude nghe nhầm từ khi luyện: nhật ký có thể sai theo; người học sửa trực tiếp được.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Người học MUST lưu được phiên luyện bằng câu "Save my session" khi nói, hoặc "/luu" khi gõ, trong bất kì đoạn chat nào thuộc project luyện nói.
- **FR-002**: Mỗi lần lưu MUST ghi: ngày giờ, tên phiên, phần thi, chủ đề, số phút, điểm ước lượng, từ mới, việc cần cải thiện; và với mỗi lỗi: câu đã nói, câu đúng, loại lỗi.
- **FR-003**: "Câu đã nói" MUST được chép nguyên văn từ đoạn chat; điều gì không chắc MUST ghi "không rõ".
- **FR-004**: Loại lỗi MUST chọn từ một danh sách cố định để đếm được lỗi lặp lại.
- **FR-005**: Mỗi lần lưu MUST chỉ gồm phần chưa lưu của đoạn chat đang mở.
- **FR-006**: Hệ thống MUST tự kiểm tra dữ liệu mới và gửi xác nhận hoặc cảnh báo qua Telegram trong vòng 10 phút, mỗi lần lưu đúng một tin.
- **FR-007**: Hệ thống MUST gộp mọi phiên trong ngày vào một tin tổng kết lúc 22:00, gồm số phiên, số phút, lỗi chính, lỗi gặp ở nhiều phiên, từ mới và một lời khuyên.
- **FR-008**: Hệ thống MUST nhắc luyện lúc 20:30 nếu trong ngày chưa có lần lưu nào.
- **FR-009**: Hệ thống MUST gửi tổng kết tuần lúc 22:00 Chủ nhật, từ thứ Hai đến Chủ nhật, gồm so sánh với tuần trước và tối đa 3 việc cần làm; tin này thay cho tổng kết ngày Chủ nhật.
- **FR-010**: Mọi con số trong tổng kết MUST được tính trực tiếp từ nhật ký. Số phút và band do Claude ghi có thể là ước lượng; số phút ước lượng MUST có dấu `~` (FR-023).
- **FR-011**: Lời khuyên MUST do Claude viết dựa trên nhật ký, và dẫn ít nhất một câu người học đã nói.
- **FR-012**: Thiếu lời khuyên MUST NOT làm chậm hay chặn việc gửi số liệu.
- **FR-013**: Lời khuyên và số liệu MUST hiện đầy đủ trong Telegram, không đòi hỏi mở nhật ký.
- **FR-014**: Hệ thống MUST chỉ gửi tin cho tài khoản Telegram của chủ dự án; thông tin bí mật của bot MUST NOT nằm trong nhật ký hoặc kho mã.
- **FR-015**: Người học MUST đổi được các giờ gửi và tạm tắt được lời nhắc.
- **FR-016**: Hệ thống MUST tiếp tục chạy khi máy tính của người học đang tắt.
- **FR-017**: Người học MUST mở được từng phiên trên Claude bằng một lần bấm trong Telegram, và đổi được link ngay trong Telegram.
- **FR-018**: Hệ thống MUST chỉ nhận link tới claude.ai; link MUST NOT nằm trong kho mã; thiếu link MUST NOT chặn tin nào.
- **FR-019**: Người học MUST đặt được ngày thi (hoặc chỉ tháng thi) và band mục tiêu trong Telegram; khi đã đặt, tin gọi dậy MUST có số ngày còn lại, mục tiêu và band trung bình 30 ngày qua; qua ngày thi thì dòng này tự mất.
- **FR-020**: Từ thứ Hai đến thứ Bảy, tối nào hệ thống cũng MUST gửi một tin vào giờ tổng kết ngày; ngày chưa có lần lưu thì tin nêu chuỗi ngày và thời gian còn lại, không nhận xét kĩ năng.
- **FR-021**: Thêm phiên mới MUST chỉ cần đưa phiên vào project, thêm tên vào hướng dẫn và thêm một dòng ở trang `Links`.
- **FR-022**: Người học MUST lưu bù được buổi của hôm qua, và buổi đó MUST được tính vào ngày hôm qua.
- **FR-023**: Số phút của mỗi lần lưu MUST lấy theo thứ tự: người học nói; cộng từ mốc giờ; ước lượng từ số lượt nói. Số ước lượng MUST ghi dạng `~N`, và tổng có ít nhất một số ước lượng MUST hiện `~`.
- **FR-024**: Hệ thống MUST gợi ý từng cấu trúc một, xen kẽ ba Part, từ một danh sách viết sẵn gồm các mẫu câu linh hoạt, không có câu học thuộc.
- **FR-025**: Một cấu trúc MUST chỉ được tính là xong khi nhật ký có tổng cộng ít nhất 2 lần dùng đúng trong câu của chính người học.
- **FR-026**: Việc ghi cấu trúc MUST NOT thêm cột, thêm lần ghi hay thêm lần duyệt; mã cấu trúc MUST NOT hiện lẫn trong danh sách từ mới.
- **FR-027**: Danh sách trong bot và trong hướng dẫn cho Claude MUST giống nhau về số và mẫu câu.

### Key Entities

- **Lần lưu**: ngày giờ, tên phiên, phần thi, chủ đề, số phút, điểm ước lượng, việc cần cải thiện; gồm không hoặc nhiều lỗi.
- **Lỗi**: câu đã nói, câu đúng, loại lỗi; thuộc một lần lưu.
- **Từ mới**: từ hoặc cụm từ gắn với một lần lưu.
- **Lời khuyên**: ngày hoặc tuần áp dụng, nội dung, câu ví dụ.
- **Tin đã gửi**: loại tin, đối tượng, thời điểm; dùng để tránh gửi trùng.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Lưu một phiên mất không quá 30 giây thao tác của người học.
- **SC-002**: Trong 3 phiên thử đầu tiên, không có câu "đã nói" nào không tìm thấy trong đoạn chat, và mỗi phiên sót không quá 1 lỗi chính.
- **SC-003**: 95% lần lưu hợp lệ được xác nhận trong vòng 10 phút, không có tin trùng.
- **SC-004**: 100% số liệu trong tổng kết khớp với kết quả đếm tay trên nhật ký mẫu.
- **SC-005**: Trong 4 tuần, người học không cần mở nhật ký ngoài lúc kiểm tra ban đầu hoặc khi có cảnh báo.
- **SC-006**: Trong 4 tuần, ít nhất 90% ngày có luyện nhận được tổng kết ngày trong khoảng 22:00–22:20.

## Assumptions

- Chỉ phục vụ một người dùng là chủ dự án, giờ Việt Nam.
- Luyện nói vẫn diễn ra trên Claude; luyện nói trong Telegram được để dành, xem [later-telegram-voice-bot.md](./later-telegram-voice-bot.md).
- Các phiên luyện nằm trong cùng một project để dùng chung hướng dẫn. "Luyện thi IELTS 7.0 qua video" cần được kiểm tra lại.
- Không phải ngày nào cũng luyện đủ các phiên, nên tổng kết chỉ liệt kê phiên đã lưu và không nhắc phiên thiếu.
- Điểm ước lượng do Claude đưa ra, chỉ để tham khảo.
- **Chưa kiểm chứng**: Claude ghi được vào Google Sheet khi đang ở chế độ giọng nói. Nếu không được, cần đổi cách ghi trước khi làm phần còn lại.
- **Chưa kiểm chứng**: gói Claude của người học có tác vụ hẹn giờ đọc và ghi được Google Sheet. Nếu không có, tổng kết vẫn gửi số liệu nhưng không có lời khuyên mới.
