# Implementation Plan: Nhật ký luyện speaking và lời khuyên qua Telegram

**Branch**: `main` | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)

## Summary

Claude ghi mỗi phiên luyện vào một Google Sheet khi người học nói "Save my session". Một đoạn mã gắn với Sheet chạy mỗi phút (đọc Sheet 2 phút một lần) để kiểm tra dòng mới, đếm số liệu và gửi Telegram. Tác vụ hẹn giờ của Claude đọc Sheet và viết lời khuyên ngày, tuần vào một trang riêng để đoạn mã gửi kèm.

## Technical Context

**Language/Version**: JavaScript (Google Apps Script, V8)

**Primary Dependencies**: Google Sheets, Telegram Bot API, kết nối Google Sheets và tác vụ hẹn giờ của Claude; không dùng thư viện ngoài

**Storage**: Google Sheet gồm trang `Log` và `Advice`; trạng thái tin đã gửi nằm trong Script Properties

**Testing**: `node --test` cho phần xử lý thuần; kiểm tra thật theo [quickstart.md](./quickstart.md)

**Target Platform**: Google Apps Script trên cloud

**Project Type**: Script tự động gắn với bảng tính

**Performance Goals**: Mỗi lần chạy dưới 10 giây; xác nhận trong 10 phút

**Constraints**: Tài khoản Google thường có 90 phút chạy trigger mỗi ngày; không máy chủ; không Claude API; không để lộ token

**Scale/Scope**: 1 người dùng, khoảng 5 phiên và 30 dòng mỗi ngày

## Constitution Check

`.specify/memory/constitution.md` vẫn là template trống nên không có nguyên tắc nào để đối chiếu. **Đạt** trước và sau thiết kế, không có vi phạm.

## Project Structure

### Documentation (this feature)

```text
specs/002-telegram-speaking-coach/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── sheet.md
│   └── telegram-messages.md
└── tasks.md             # do /speckit-tasks tạo
```

### Source Code (repository root)

```text
apps-script/
├── Core.gs              # xử lý thuần: đọc dòng, kiểm tra, đếm, soạn tin
├── Main.gs              # đọc Sheet, giờ hiện tại, trigger, gửi Telegram
└── appsscript.json      # múi giờ và quyền
claude/
├── project-instructions.md   # dán vào project "Ielts Speaking"
└── scheduled-tasks.md        # câu lệnh hẹn giờ ngày và tuần
tests/
└── core.test.js
```

**Structure Decision**: Tách `Core.gs` khỏi các dịch vụ của Google để kiểm thử được trên máy. `Main.gs` chỉ nối phần này với Sheet và Telegram.

## Thứ tự triển khai

1. **Cổng kiểm chứng**: thử Claude ghi vào Sheet bằng giọng nói. Không đạt thì đổi cách ghi, các phần còn lại giữ nguyên.
2. Kiểm tra dòng mới và gửi xác nhận (P1).
3. Tổng kết ngày và lời nhắc (P2).
4. Tổng kết tuần (P3).

## Complexity Tracking

Không có vi phạm cần giải trình.
