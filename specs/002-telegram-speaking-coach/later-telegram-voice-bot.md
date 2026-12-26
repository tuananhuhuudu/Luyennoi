> **Bản để dành**: phương án luyện nói ngay trong Telegram, chưa làm. Spec đang dùng là [spec.md](./spec.md).

# Feature Specification: Luyện speaking qua Telegram với Claude

**Feature Branch**: `main` (chưa tạo nhánh riêng)

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "Hiện nay t đang luyện speaking qua claude ở trong trang của nó hiện tại mục tiêu của t là muốn học qua tele nhưng lõi là claude và có thêm các tính năng như hiện nay ví dụ t hay để 1 video của yotube vào đây rồi để con claude nó tự hỏi và t trả lời kiểu đi thi dùng mấy từ hay của người đó để áp dụng vào và nó tự check lỗi sửa cho t và nói cho t nghe chỗ nào cần sửa nói chung là h t muốn dùng nó qua tele được không nhỉ nhưng lõi là claude và hàng tuần nó sẽ tóm tăt tuần này t học được gì thời lượng bao nhiêu lời khuyên cần cải tiến các kiểu"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Luyện nói và được sửa lỗi ngay trong Telegram (Priority: P1)

Người học mở cuộc trò chuyện, chọn chế độ IELTS Speaking hoặc hỏi đáp tự do, nhập một chủ đề, nghe câu hỏi và trả lời bằng tin nhắn thoại. Sau mỗi câu trả lời, trợ lý sửa lần lượt từng câu và chờ người học nói lại cho đúng, sau đó mới đưa bản hoàn chỉnh để nói lại cả bài, rồi hỏi tiếp. Luồng này lấy từ các buổi luyện thật của người học.

**Why this priority**: Đây là vòng luyện tập cốt lõi, thay được việc đang làm trên trang Claude ngay cả khi chưa có video hay tổng kết.

**Independent Test**: Bắt đầu một buổi theo chủ đề, trả lời bằng một tin nhắn thoại có lỗi biết trước, rồi kiểm tra phần sửa lỗi và câu hỏi tiếp theo.

**Acceptance Scenarios**:

1. **Given** chưa có buổi luyện nào đang mở, **When** người học bắt đầu buổi hỏi đáp tự do với chủ đề "du lịch", **Then** nhận được một câu hỏi về du lịch bằng cả chữ và giọng nói.
2. **Given** đang chờ trả lời, **When** người học gửi tin nhắn thoại "Yesterday I go to the beach", **Then** nhận được bản chép lời, câu gốc, lỗi "go" kèm cách sửa "went", lý do ngắn gọn, câu mẫu để nghe và lời mời nói lại câu đó.
3. **Given** câu trả lời có 3 câu cần sửa, **When** người học nói lại đúng câu thứ nhất, **Then** trợ lý chuyển sang câu thứ hai; bản hoàn chỉnh chỉ xuất hiện sau khi xong cả 3 câu.
4. **Given** câu trả lời không có lỗi, **When** nhận phản hồi, **Then** trợ lý nói rõ là không có lỗi cần sửa, không bịa ra lỗi.
5. **Given** người học chọn IELTS Part 1, 2 hoặc 3, **When** xong một câu trả lời, **Then** nhận được khoảng điểm ước lượng, lý do ngắn gọn và một việc cần làm để lên mức tiếp theo.
6. **Given** người học chọn hỏi đáp tự do, **When** kết thúc buổi, **Then** nhận được tóm tắt lỗi và không có điểm số.
7. **Given** người học đã nói lại cùng một câu 3 lần mà vẫn chưa đúng, **When** nhận phản hồi, **Then** trợ lý đưa câu dễ hơn hoặc cho đi tiếp và ghi lại để ôn sau.
8. **Given** đang sửa dở câu thứ hai, **When** người học báo bận rồi quay lại vào hôm khác, **Then** trợ lý nhắc lại chỗ đang dở và cho chọn làm tiếp hoặc khởi động bằng một câu hỏi dễ.
9. **Given** người học đang nói dở một bài Part 2 qua nhiều tin nhắn thoại, **When** chưa báo xong, **Then** trợ lý không ngắt lời và không sửa.

---

### User Story 2 - Luyện nói từ một video YouTube (Priority: P2)

Người học gửi liên kết YouTube. Trợ lý rút ra các từ và cụm từ hay mà người trong video dùng, hỏi các câu xoay quanh nội dung đó và khuyến khích người học dùng lại những từ này khi trả lời.

**Why this priority**: Đây là cách học người dùng đang ưa thích, nhưng cần vòng hỏi đáp và sửa lỗi ở câu chuyện 1.

**Independent Test**: Gửi một video có lời thoại, đối chiếu các cụm từ được chọn với lời trong video, rồi trả lời có dùng một cụm từ và kiểm tra nó được ghi nhận.

**Acceptance Scenarios**:

1. **Given** một video có lời thoại lấy được, **When** người học gửi liên kết, **Then** nhận được tóm tắt ngắn và 5 đến 10 từ hoặc cụm từ có thật trong video, kèm nghĩa tiếng Việt và câu gốc chứa chúng.
2. **Given** đã có danh sách cụm từ, **When** buổi luyện bắt đầu, **Then** mỗi câu hỏi liên quan đến nội dung video và gợi ý ít nhất một cụm từ để dùng.
3. **Given** người học trả lời, **When** nhận phản hồi, **Then** phản hồi cho biết đã dùng cụm từ nào, dùng đúng hay sai, và gợi ý chỗ có thể dùng cụm từ còn lại.

---

### User Story 3 - Nhận tổng kết và lời khuyên hàng tuần (Priority: P3)

Mỗi tuần, người học tự động nhận một bản tổng kết: đã luyện bao lâu, học được gì, lỗi nào hay lặp lại và nên cải thiện gì trong tuần tới.

**Why this priority**: Giúp thấy tiến bộ dài hạn, nhưng chỉ có giá trị khi đã có dữ liệu từ các buổi luyện.

**Independent Test**: Hoàn thành vài buổi có thời lượng và lỗi biết trước, yêu cầu tổng kết, rồi đối chiếu số liệu.

**Acceptance Scenarios**:

1. **Given** trong tuần có 3 buổi với tổng 45 phút luyện, **When** đến giờ tổng kết, **Then** người học nhận bản tổng kết ghi 3 buổi, 45 phút, các cụm từ đã học, lỗi lặp lại nhiều nhất và tối đa 3 lời khuyên.
2. **Given** đã có dữ liệu tuần trước, **When** nhận tổng kết, **Then** thời lượng và các lỗi lặp lại được so với tuần trước.
3. **Given** trong tuần không có buổi nào, **When** đến giờ tổng kết, **Then** người học nhận lời nhắc ngắn, không có nhận xét về kĩ năng.

### Edge Cases

- Video không có lời thoại lấy được, bị riêng tư, bị xóa hoặc liên kết sai: báo rõ lý do, đề nghị gửi video khác, dán lời thoại hoặc luyện theo chủ đề.
- Video quá dài: đề nghị người học chọn một đoạn, không tự ý bỏ bớt nội dung mà không báo.
- Tin nhắn thoại không nghe rõ, quá ngắn hoặc im lặng: đề nghị nói lại, không chấm và không ghi lỗi.
- Chép lời sai so với điều đã nói: người học sửa được bản chép và nhận lại nhận xét; lỗi do chép sai không vào thống kê.
- Người học trả lời bằng chữ: vẫn được sửa lỗi, nhưng không tính vào thời gian nói.
- Người học chèn tiếng Việt vì quên từ: đưa từ tiếng Anh tương ứng, ghép vào câu và mời nói lại; không tính là lỗi ngữ pháp.
- Người học hỏi giữa buổi, bằng tiếng Việt hoặc tiếng Anh (nghĩa của từ, cách dùng, "trả lời vậy có đúng câu hỏi không"): trả lời ngắn gọn rồi quay lại đúng câu đang sửa.
- Câu trả lời đúng ngữ pháp nhưng quá ngắn hoặc lạc đề: nói rõ và gợi ý một lý do hoặc ví dụ để thêm vào.
- Cùng một từ bị nghe sai nhiều lần: nói rõ có thể do bản chép lời, gợi ý cách đọc, không bắt lặp quá 3 lần.
- Video không phải tiếng Anh: báo chưa hỗ trợ và đề nghị video khác.
- Bỏ dở giữa buổi: sau 30 phút không hoạt động, buổi tự tạm dừng, ngừng tính giờ và giữ nguyên chỗ đang dở để tiếp tục sau.
- Gửi video mới khi đang luyện: hỏi muốn kết thúc buổi hiện tại hay tiếp tục.
- Dịch vụ AI tạm lỗi hoặc hết hạn mức: báo cho người học và giữ câu trả lời để thử lại.
- Người lạ nhắn cho trợ lý: từ chối, không tiết lộ dữ liệu và không phát sinh chi phí AI.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Người học MUST bắt đầu, tạm dừng, tiếp tục và kết thúc được buổi luyện hoàn toàn trong Telegram.
- **FR-002**: Người học MUST bắt đầu được buổi luyện bằng một chủ đề hoặc một liên kết YouTube.
- **FR-003**: Hệ thống MUST đặt từng câu hỏi một, bằng cả chữ và giọng nói, theo chế độ người học chọn khi bắt đầu buổi: "IELTS Speaking" (chọn Part 1, Part 2, Part 3 hoặc cả bài) hoặc "hỏi đáp tự do" (kiểu phỏng vấn, không chấm điểm).
- **FR-004**: Hệ thống MUST nhận câu trả lời bằng tin nhắn thoại và hiển thị bản chép lời để người học đối chiếu và sửa.
- **FR-005**: Với mỗi câu trả lời, hệ thống MUST sửa lần lượt từng câu có lỗi ngữ pháp, dùng từ hoặc diễn đạt, mỗi lần một câu, gồm câu gốc, lỗi, câu sửa và lời mời nói lại; chỉ chuyển câu khi đã nói đúng hoặc đã thử 3 lần.
- **FR-006**: Ở chế độ IELTS, hệ thống MUST đưa ra khoảng điểm ước lượng cho mỗi câu trả lời dựa trên độ trôi chảy, vốn từ và ngữ pháp, kèm lý do. Lần đầu trong mỗi buổi MUST ghi rõ đây là điểm tham khảo, chưa gồm phát âm. Hệ thống MUST NOT chấm điểm phát âm, nhưng được nhắc cách đọc một từ khi bản chép lời cho ra từ khác.
- **FR-007**: Hệ thống MUST gửi bản nói mẫu của câu trả lời đã sửa để người học nghe.
- **FR-008**: Sau khi sửa xong từng câu, hệ thống MUST đưa bản hoàn chỉnh ở mức điểm mục tiêu, giữ ý của người học, mời nói lại cả bài và so sánh với lần đầu. MUST NOT đưa bản hoàn chỉnh trước khi sửa từng câu, trừ khi người học yêu cầu.
- **FR-009**: Với video có lời thoại lấy được, hệ thống MUST rút ra 5 đến 10 từ hoặc cụm từ có thật trong video, kèm nghĩa và câu gốc.
- **FR-010**: Trong buổi luyện theo video, hệ thống MUST đặt câu hỏi dựa trên nội dung video và theo dõi cụm từ nào đã được dùng đúng.
- **FR-011**: Hệ thống MUST ghi lại từng buổi: thời điểm, nguồn, thời lượng buổi, thời gian nói, câu hỏi, câu trả lời, lỗi và cụm từ đã học.
- **FR-012**: Hệ thống MUST tự gửi tổng kết mỗi tuần một lần gồm số buổi, thời lượng, điều đã học, lỗi lặp lại, so sánh với tuần trước và tối đa 3 lời khuyên; người học đổi được ngày giờ gửi và xem được tổng kết bất cứ lúc nào.
- **FR-013**: Mọi lời khuyên trong tổng kết MUST dẫn ít nhất một ví dụ từ các câu trả lời trong tuần.
- **FR-014**: Hệ thống MUST hỗ trợ luyện nói tiếng Anh.
- **FR-015**: Claude MUST là bộ não tạo câu hỏi, sửa lỗi và viết tổng kết.
- **FR-016**: Hệ thống MUST chỉ phục vụ các tài khoản Telegram được chủ dự án cho phép.
- **FR-017**: Người học MUST xóa được toàn bộ lịch sử học; bản ghi âm gốc không được lưu quá 7 ngày.
- **FR-018**: Chủ dự án MUST đặt được hạn mức sử dụng AI hàng tháng; khi chạm hạn mức, hệ thống báo cho người học và ngừng tạo thêm chi phí.
- **FR-019**: Với Part 2, hệ thống MUST đưa thẻ đề có các gợi ý, cho 1 phút chuẩn bị, nhận bài nói qua một hoặc nhiều tin nhắn thoại đến khi người học báo xong, và sau khi sửa thì mời kể lại không nhìn bài kèm một ý mới.
- **FR-020**: Người học MUST tạm dừng được bất cứ lúc nào bằng lời nói thường và tiếp tục đúng chỗ đang dở, kể cả sau nhiều ngày.
- **FR-021**: Hệ thống MUST nhận xét từ đệm như "uh", "um" khi chúng xuất hiện nhiều, và đưa xu hướng này vào tổng kết tuần.
- **FR-022**: Trước một câu hỏi khởi động hoặc câu hỏi mới, hệ thống MUST có thể gợi ý 2 đến 4 cụm từ đã học để người học dùng lại.
- **FR-023**: Người học MUST đặt được điểm mục tiêu; mặc định là 7.0.

### Key Entities

- **Người học**: tài khoản Telegram được phép dùng, giờ địa phương, lịch nhận tổng kết.
- **Nguồn luyện**: chủ đề hoặc video, gồm liên kết, lời thoại và các cụm từ rút ra.
- **Buổi luyện**: người học, chế độ, nguồn, điểm ước lượng (nếu có), thời điểm, thời lượng, thời gian nói, trạng thái (đang luyện, tạm dừng, đã xong); gồm nhiều lượt hỏi đáp.
- **Lượt hỏi đáp**: câu hỏi, bản chép câu trả lời, các lỗi, câu đang sửa dở, bản hoàn chỉnh, điểm ước lượng, số lần nói lại.
- **Lỗi**: loại, câu gốc, cách sửa, lý do; dùng để tìm lỗi lặp lại.
- **Cụm từ**: nội dung, nghĩa, câu gốc, trạng thái (mới, dùng sai, dùng đúng).
- **Tổng kết tuần**: khoảng thời gian, số liệu, lỗi lặp lại, lời khuyên.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Người học nhận được câu hỏi đầu tiên trong vòng 1 phút sau khi gửi chủ đề hoặc liên kết video dài tối đa 20 phút.
- **SC-002**: 90% câu trả lời dài tối đa 2 phút nhận được phản hồi trong vòng 20 giây.
- **SC-003**: Trên bộ thử gồm ít nhất 30 câu trả lời có lỗi biết trước, hệ thống phát hiện ít nhất 85% lỗi, và không quá 10% lỗi được báo là sai.
- **SC-004**: 100% cụm từ được giới thiệu là "từ video" có mặt trong lời thoại của video đó.
- **SC-005**: Số buổi và tổng thời lượng trong tổng kết tuần khớp 100% với lịch sử buổi luyện.
- **SC-006**: Trong 4 tuần liên tiếp, người học thực hiện được toàn bộ việc luyện nói qua Telegram mà không phải quay lại trang Claude.
- **SC-007**: Trong 100% lượt có lỗi, bản hoàn chỉnh chỉ xuất hiện sau khi đã sửa từng câu, trừ khi người học yêu cầu trước.
- **SC-008**: Người học quay lại sau khi tạm dừng tiếp tục được đúng câu đang dở trong vòng 1 tin nhắn.

## Assumptions

- Bản đầu phục vụ một người dùng là chính chủ dự án; đăng kí công khai và thu phí nằm ngoài phạm vi.
- Luyện nói diễn ra qua tin nhắn thoại lần lượt; gọi thoại trực tiếp theo thời gian thực nằm ngoài phạm vi.
- Trong buổi luyện, trợ lý nói tiếng Anh đơn giản, ngắn gọn, và chèn tiếng Việt để giải nghĩa từ khó hoặc khi người học hỏi bằng tiếng Việt; tổng kết tuần bằng tiếng Việt.
- Luồng học từ video trong câu chuyện 2 dựa trên mô tả của người học, chưa đối chiếu được với buổi luyện thật.
- Tiếng Trung và chấm phát âm (từng âm, trọng âm, ngữ điệu) nằm ngoài phạm vi bản đầu, có thể thêm sau.
- Buổi luyện từ video dùng được cả hai chế độ; ở chế độ IELTS, câu hỏi bám theo chủ đề của video.
- Tổng kết mặc định gửi 20:00 Chủ nhật theo giờ Việt Nam.
- Thời lượng buổi tính từ câu hỏi đầu đến hoạt động cuối, không tính lúc tạm dừng; thời gian nói là tổng độ dài các tin nhắn thoại được chấp nhận.
- Lịch sử các cuộc trò chuyện cũ trên trang Claude không được chuyển sang.
- Việc dùng Claude ngoài trang Claude cần một tài khoản trả phí theo lượng dùng, do chủ dự án cung cấp.
- Tính năng phụ thuộc vào Telegram, Claude, khả năng chuyển đổi giữa giọng nói và chữ, và việc lấy được lời thoại của video.
- Tính năng này độc lập với bản nháp `001-language-study-planner`; lịch học và nhắc giờ học không thuộc phạm vi ở đây.
