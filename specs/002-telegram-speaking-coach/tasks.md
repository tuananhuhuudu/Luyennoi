# Tasks: Nhật ký luyện speaking và lời khuyên qua Telegram

**Input**: Tài liệu thiết kế trong `specs/002-telegram-speaking-coach/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Có, cho phần xử lý thuần trong `apps-script/Core.gs`

**Kí hiệu**: việc có ghi **(người học)** cần tài khoản của người học nên không làm thay được.

## Phase 1: Setup

- [X] T001 Tạo `apps-script/appsscript.json` với múi giờ Asia/Ho_Chi_Minh, V8 và các quyền tối thiểu
- [X] T002 [P] Tạo khung kiểm thử nạp `apps-script/Core.gs` trong `tests/core.test.js`

## Phase 2: Foundational

- [X] T003 Đọc và kiểm tra dòng `Log`, gộp thành lần lưu trong `apps-script/Core.gs` theo data-model.md `Batch.savedAt`, `Batch.session`, `Batch.minutes`, `Batch.band`, `Batch.phrases`, `Mistake.said`, `Mistake.correct`, `Mistake.type`
- [X] T004 Kiểm thử đọc dòng, dòng sai và một lần lưu nhiều lỗi trong `tests/core.test.js`
- [X] T005 Đọc Sheet, đọc Script Properties, khóa chạy trùng và gửi Telegram trong `apps-script/Main.gs`

## Phase 3: User Story 1 - Lưu phiên và được xác nhận (P1) 🎯 MVP

**Goal**: Nói một câu là phiên được lưu và Telegram báo lại.

**Independent Test**: Mục A và C trong quickstart.md.

- [X] T006 [P] [US1] Viết hướng dẫn "Save my session" trong `claude/project-instructions.md` theo contracts/sheet.md
- [X] T007 [US1] Kiểm thử xác nhận, cảnh báo và chờ nội dung ổn định trong `tests/core.test.js`
- [X] T008 [US1] Soạn tin xác nhận, cảnh báo trong `apps-script/Core.gs` theo contracts/telegram-messages.md
- [X] T009 [US1] Thêm `setup`, `sendTest` và nhịp chạy 5 phút gửi xác nhận trong `apps-script/Main.gs`
- [ ] T010 [US1] **(người học)** Thử ghi bằng giọng nói theo mục A của `specs/002-telegram-speaking-coach/quickstart.md`

**Checkpoint**: T010 không đạt thì đổi cách ghi trong research.md mục 1 trước khi dùng thật.

## Phase 4: User Story 2 - Tổng kết ngày và lời nhắc (P2)

**Goal**: Mỗi tối có một tin gộp kèm lời khuyên.

**Independent Test**: Nhật ký mẫu 4 phiên, 65 phút cho ra đúng một tin đúng số.

- [X] T011 [US2] Kiểm thử lịch gửi, số liệu ngày, lỗi nhiều phiên và thiếu lời khuyên trong `tests/core.test.js`
- [X] T012 [US2] Tính số liệu ngày, đọc data-model.md `Advice.kind`, `Advice.date`, soạn lời nhắc và tổng kết ngày trong `apps-script/Core.gs`
- [X] T013 [US2] Nối lời nhắc, tổng kết ngày và giờ gửi đổi được vào nhịp chạy trong `apps-script/Main.gs`
- [X] T014 [P] [US2] Viết câu lệnh hẹn giờ hằng ngày trong `claude/scheduled-tasks.md`

## Phase 5: User Story 3 - Tổng kết tuần (P3)

**Goal**: Tối Chủ nhật thấy tiến bộ so với tuần trước.

**Independent Test**: Nhật ký mẫu 2 tuần cho ra số khớp khi đếm tay.

- [X] T015 [US3] Kiểm thử tuần có so sánh, tuần đầu và tuần trống trong `tests/core.test.js`
- [X] T016 [US3] Tính và soạn tổng kết tuần trong `apps-script/Core.gs`
- [X] T017 [US3] Nối tổng kết tuần vào nhịp chạy trong `apps-script/Main.gs`
- [X] T018 [US3] Viết câu lệnh hẹn giờ hằng tuần trong `claude/scheduled-tasks.md`

## Phase 6: Polish

- [X] T019 Chạy cả nhịp với Sheet và Telegram giả lập: gửi lỗi thì thử lại, không gửi trùng, trong `tests/core.test.js`
- [X] T020 [P] Viết hướng dẫn cài từng bước trong `README.md`
- [ ] T021 **(người học)** Cài thật theo mục C, D của `specs/002-telegram-speaking-coach/quickstart.md`

## Phase 7: User Story 4 - Nút mở phiên (P2, thêm 2026-12-28)

- [X] T022 [US4] Kiểm thử `/luyen`, `/link`, nút trong tin gọi dậy và khi thiếu trang `Links` trong `tests/core.test.js`
- [X] T023 [US4] Đọc link, soạn nút và hai lệnh trong `apps-script/Core.gs`
- [X] T024 [US4] Nối nút vào tin gửi, lưu link và thêm lệnh vào menu trong `apps-script/Main.gs`
- [X] T025 [US4] Đưa lên bot, điền trang `Links`, thử lệnh thật
- [ ] T026 [US4] **(người học)** Bấm nút trên điện thoại, xem có mở ứng dụng Claude không

## Phase 8: Đếm ngược ngày thi (thêm 2026-12-28)

- [X] T027 Kiểm thử `/thi` và dòng đếm ngược trong `tests/core.test.js`
- [X] T028 Lệnh `/thi` và dòng trong tin gọi dậy trong `apps-script/Core.gs`, `apps-script/Main.gs`
- [X] T029 Đưa lên bot và thử lệnh thật

## Phase 9: User Story 5 và tin của ngày chưa học (thêm 2026-12-29)

- [X] T030 [US5] Kiểm thử sáu phiên, `part1` ra hai phiên, tin 22:00 của ngày trống trong `tests/core.test.js`
- [X] T031 [US5] Tên gọi tắt và tin của ngày trống trong `apps-script/Core.gs`, nút trong `apps-script/Main.gs`
- [X] T032 [US5] Tên thứ sáu, cách chấm và lưu bù hôm qua trong `claude/project-instructions.md`
- [X] T033 [US5] Đưa lên bot, thêm dòng ở trang `Links`, cập nhật hướng dẫn trên claude.ai, thử `/luyen`
- [X] T034 [US5] Chuyển phiên mới vào project "Ielts Speaking"
- [ ] T035 [US5] **(người học)** Lưu một buổi thật ở phiên mới

## Phase 10: Số phút ước lượng (thêm 2026-12-29)

- [X] T036 [US1] Kiểm thử ô `~N`, tổng có và không có số ước lượng trong `tests/core.test.js`
- [X] T037 [US1] Đọc `~N` và hiện `~` trong `apps-script/Core.gs`
- [X] T038 [US1] Quy tắc ước lượng trong `claude/project-instructions.md`
- [X] T039 [US1] Đưa lên bot và claude.ai
- [ ] T040 [US1] **(người học)** Lưu một buổi giọng nói thật, so số phút với đồng hồ

## Phase 11: User Story 6 - Cấu trúc nói (thêm 2026-12-29)

- [X] T041 [US6] Kiểm thử danh sách, tiến độ, `/cautruc`, tin gọi dậy và so khớp với hướng dẫn trong `tests/core.test.js`
- [X] T042 [US6] Danh sách 30 cấu trúc và lệnh trong `apps-script/Core.gs`
- [X] T043 [US6] Nối lệnh, nút và menu trong `apps-script/Main.gs`
- [X] T044 [US6] Danh sách và cách tập trong `claude/speaking-structures.md`, dòng trỏ tới trong `claude/project-instructions.md`, một dòng trong `README.md`
- [X] T045 [US6] Đưa lên bot và claude.ai, thử lệnh thật
- [ ] T046 [US6] **(người học)** Tập một cấu trúc trong buổi thật rồi lưu

## Dependencies

- Phase 1 → Phase 2 → US1 → US2 → US3 → Polish. US2 và US3 dùng chung nhịp chạy của US1.
- T010 không chặn việc viết mã, nhưng chặn T021.

## Parallel Example

- T006 làm cùng lúc với T007; T014 làm cùng lúc với T012.

## Implementation Strategy

MVP là US1: lưu được và Telegram báo lại. Sau đó thêm tổng kết ngày, rồi tổng kết tuần.
