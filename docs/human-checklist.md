# Checklist Triển khai & Nghiệm thu Dự án (`GeminiQuiz`)

> **Mục đích:** Danh sách kiểm tra dành cho **con người** để theo dõi tiến độ, ra quyết định ở các điểm mở và tự tay trải nghiệm/duyệt từng Milestone trước khi cho AI đi tiếp.  
> **Tài liệu liên kết:** [AGENTS.md](../AGENTS.md) · [core_features_spec.md](./core_features_spec.md) · [tech-stack.md](./tech-stack.md) · [ai-implementation-plan.md](./ai-implementation-plan.md)

---

## Cách phối hợp với AI theo từng Milestone

1. **Mở chat mới cho mỗi Milestone** (theo chu kỳ `1 Milestone = 1 Chat = 1 Commit`), chọn model/effort phù hợp và dán **Bước 1** để AI thiết kế trước (chưa viết code).
2. **Duyệt thiết kế & triển khai:** Chốt các điểm mở nếu có, sau đó dán **Bước 2** để AI code, viết test và chạy `pnpm check` đạt 0 lỗi. Với Milestone lớn (`M1`, `M3`, `M4`, `M8`, `M9`, `M13`), chạy thêm **Bước 3** để AI tự soi `git diff`.
3. **Tự kiểm thử & Tick checklist:** Chạy thử trên trình duyệt theo các ô `- [ ]` của Milestone đó. Nếu ổn, tick `- [x]` ở dòng **ĐÃ DUYỆT**, commit Git rồi mới mở chat mới cho Milestone kế tiếp.

### Bộ 3 câu lệnh mẫu (Copy dùng cho từng Milestone `M0` → `M14`)

```text
# Bước 1 — Thiết kế trước (có thể gắn kèm /plan hoặc /grill-me cho mốc lớn)
Đọc M<x> trong docs/ai-implementation-plan.md và các skill/file liên quan.
Đề xuất thiết kế chi tiết (file cần tạo/sửa, schema/type/action, edge-case cần chốt). CHƯA viết code.

# Bước 2 — Triển khai & Kiểm chứng
Chốt phương án trên. Triển khai M<x>, viết đầy đủ test (happy path + edge-case)
và chạy pnpm check đạt 0 lỗi trước khi báo cáo.

# Bước 3 — Rà soát trước khi duyệt & commit (tùy chọn cho mốc lớn)
Rà soát git diff của M<x> đối chiếu với docs/core_features_spec.md, AGENTS.md
và docs/human-checklist.md xem có thiếu sót, mock thừa hoặc vi phạm nào không.
```

---

## Bảng Tổng quan Tiến độ

| Giai đoạn                  |  Mã   | Tên Milestone                                                   | Trạng thái |
| :------------------------- | :---: | :-------------------------------------------------------------- | :--------: |
| **GĐ 0: Nền tảng**         | `M0`  | Khởi tạo `next-app/`, Docker, Prisma 8 & Cổng kiểm tra (R1–R10) |   `[x]`    |
| **GĐ 1: MVP**              | `M1`  | Database Contract (MVP), chuẩn JSON Import & Prompt mẫu         |   `[x]`    |
|                            | `M2`  | Quản lý Cây thư mục đa cấp                                      |   `[x]`    |
|                            | `M3`  | Import JSON (dán/tải file), Copy Prompt mẫu & Preview kiểm lỗi  |   `[x]`    |
|                            | `M4`  | Trải nghiệm làm bài trắc nghiệm chuẩn Gemini                    |   `[x]`    |
|                            | `M5`  | Màn hình Tổng kết, làm lại nhanh, lưu lịch sử & Chốt MVP        |   `[x]`    |
| **GĐ 2: Dùng hằng ngày**   | `M6`  | Chỉnh sửa trực tiếp câu hỏi/đáp án/giải thích                   |   `[x]`    |
|                            | `M7`  | Hệ thống Tag & Sidebar 2 phân khu song song                     |   `[x]`    |
|                            | `M8`  | Tìm kiếm nhanh (`cmdk`) & Làm bài tổng hợp                      |   `[x]`    |
|                            | `M9`  | Export JSON 3 cấp độ & Sao lưu / Khôi phục                      |   `[x]`    |
| **GĐ 3: Thông minh & Ảnh** | `M10` | Kho câu sai & Luồng ôn tập tập trung                            |   `[x]`    |
|                            | `M11` | Đính kèm & hiển thị hình ảnh minh họa                           |   `[x]`    |
|                            | `M12` | Thống kê học tập cơ bản từ dữ liệu lịch sử                      |   `[ ]`    |
| **GĐ 4: Mở rộng**          | `M13` | Mở rộng dạng bài (Nhiều đáp án, Điền từ, Đúng/Sai)              |   `[ ]`    |
|                            | `M14` | Phân khu Flashcard độc lập & Nghiệm thu toàn hệ thống           |   `[ ]`    |

---

## Giai đoạn 0: Khởi tạo Nền tảng & Hạ tầng

### `M0` — Khởi tạo Dự án `next-app/`, Docker, Prisma 8 & Cổng Kiểm tra

> _Mục tiêu: Máy local bật được DB riêng cho GeminiQuiz, đồng bộ skill `prisma-8`, chạy được khung web cơ bản và lệnh kiểm tra chất lượng (R1–R10) pass 100%._

- **Chuẩn bị của bạn:**
  - [ ] Đã bật Docker Desktop trên máy local.
  - [ ] Xác nhận cổng dự kiến (`15433` cho DB, `13001` cho app Docker) không đụng với dự án khác đang chạy.
- **Tự kiểm tra thực tế:**
  - [ ] Chạy `docker compose up -d db` thấy container PostgreSQL `gemini_quiz_db` lên trạng thái `healthy`.
  - [ ] Chạy `pnpm dev` trong `next-app/` và mở trình duyệt thấy App Shell sạch sẽ (Sidebar 2 phân khu placeholder + vùng nội dung chính).
  - [ ] Chuyển đổi **Light / Dark mode** mượt, không vỡ màu; chữ tiếng Việt, tiếng Nhật (Kanji/Kana) và chữ monospace hiển thị sắc nét.
- **Xác nhận từ AI:**
  - [ ] AI đã đồng bộ `.agents/skills/prisma-8/SKILL.md` và kiểm tra kết nối DB qua Prisma 8 thành công.
  - [ ] AI báo `pnpm check` (gồm R1–R10) và `pnpm build` đều **0 lỗi**.
- **Chốt Milestone:**
  - [ ] **ĐÃ DUYỆT `M0`** — Sẵn sàng chuyển sang `M1`.

---

## Giai đoạn 1: Xương sống & Làm bài Cốt lõi (MVP)

### `M1` — Database Contract (MVP), Chuẩn JSON Import & Prompt mẫu

> _Mục tiêu: Chốt cấu trúc DB bền vững, cấu trúc JSON gọn gàng và Prompt mẫu mà Gemini sinh ra đúng ngay từ lần đầu._

- **Quyết định & thử nghiệm thực tế của bạn:**
  - [x] Đã xem và đồng ý với đề xuất Schema DB (có sẵn `type`, `imageUrl`, `id` cố định, tách riêng Đề gốc và Lịch sử).
  - [x] Đã copy **Prompt mẫu** đem thử sang Gemini với 1 chủ đề tiếng Nhật và 1 chủ đề CNTT — thấy Gemini xuất JSON dễ đọc, đầy đủ giải thích từng phương án và gợi ý.
- **Xác nhận từ AI:**
  - [x] Migration DB đầu tiên chạy sạch không lỗi.
  - [x] Unit test bộ kiểm lỗi JSON pass 100% (cả trường hợp hợp lệ, thiếu trường bắt buộc và thiếu trường tùy chọn).
  - [x] `pnpm check` **0 lỗi**.
- **Chốt Milestone:**
  - [x] **ĐÃ DUYỆT `M1`** — Sẵn sàng chuyển sang `M2`.

### `M2` — Quản lý Cây Thư mục Đa cấp

> _Mục tiêu: Tạo và sắp xếp cây thư mục đa cấp trên Sidebar giống máy tính, gọn mắt, dễ thao tác._

- **Quyết định của bạn (khi AI hỏi):**
  - [ ] Đã chốt hành vi khi xóa thư mục đang chứa thư mục con hoặc bộ đề (chặn xóa hay xóa kèm xác nhận mạnh).
- **Tự kiểm tra thực tế:**
  - [ ] Tạo được cây thư mục lồng ít nhất 3 cấp (ví dụ: `Tiếng Nhật` → `N4` → `Kanji`).
  - [ ] Đổi tên thư mục, đóng/mở nhánh, di chuyển thư mục con sang nhánh khác và di chuyển bộ đề giữa các thư mục đều cập nhật đúng (tải lại trang vẫn giữ nguyên).
  - [ ] Thử di chuyển thư mục cha vào chính thư mục con của nó -> hệ thống ngăn chặn hợp lý, không treo/lỗi.
  - [ ] Giao diện cây thư mục trên Sidebar tối giản, dễ nhìn, không bị rối thông tin thừa.
- **Xác nhận từ AI:**
  - [ ] `pnpm check` và integration test thư mục **0 lỗi**.
- **Chốt Milestone:**
  - [ ] **ĐÃ DUYỆT `M2`** — Sẵn sàng chuyển sang `M3`.

### `M3` — Import JSON, Copy Prompt mẫu & Màn hình Preview Kiểm lỗi

> _Mục tiêu: Đưa đề từ Gemini vào app trơn tru qua cả dán mã lẫn file `.json`, phát hiện lỗi rõ ràng trước khi lưu._

- **Tự kiểm tra thực tế:**
  - [ ] Nút **"Copy Prompt mẫu"** nằm ngay trong màn hình Import; bấm vào copy được nội dung chuẩn kèm thông báo toast rõ ràng.
  - [ ] Thử **dán trực tiếp JSON từ Gemini** (kể cả khi còn dính ` ```json `) -> hệ thống đọc được và mở màn hình Preview.
  - [ ] Thử **tải file `.json` từ máy tính** -> mở màn hình Preview bình thường.
  - [ ] Thử cố tình làm thiếu đáp án đúng (trường bắt buộc) -> Preview chỉ rõ câu số mấy bị lỗi gì và **chặn không cho lưu**.
  - [ ] Thử bỏ trống gợi ý hoặc giải thích (trường tùy chọn) -> Preview hiện cảnh báo nhẹ nhưng **vẫn cho lưu**.
  - [ ] Chọn thư mục đích, bấm lưu -> bộ đề xuất hiện đúng vị trí trên cây thư mục.
- **Xác nhận từ AI:**
  - [ ] `pnpm check` và integration test Import **0 lỗi**.
- **Chốt Milestone:**
  - [ ] **ĐÃ DUYỆT `M3`** — Sẵn sàng chuyển sang `M4`.

### `M4` — Trải nghiệm Làm bài Trắc nghiệm chuẩn Gemini

> _Mục tiêu: Cảm giác làm bài tập trung, phản hồi ngay lập tức, khóa câu khi sai, có gợi ý và giải thích chi tiết._

- **Tự kiểm tra thực tế:**
  - [ ] Giao diện tập trung từng câu một kèm thanh tiến độ ở phía trên.
  - [ ] Đáp án A/B/C/D tự động đảo vị trí mỗi lần vào làm; công tắc bật/tắt đảo thứ tự câu hỏi hoạt động đúng.
  - [ ] Câu **có gợi ý** hiện nút mở gợi ý; câu **không có gợi ý** tự ẩn nút này.
  - [ ] Khi bấm xem gợi ý rồi chọn đáp án -> câu đó được **đánh dấu phân biệt** trên thanh tiến độ.
  - [ ] Chọn **đúng** -> hiện màu xanh và giải thích củng cố kiến thức.
  - [ ] Chọn **sai** -> **khóa ngay câu đó** (không bấm đổi đáp án được nữa), làm nổi bật đáp án đúng, hiển thị đủ **lý do phương án vừa chọn bị sai** và **lý do đáp án đúng là đúng**.
  - [ ] Nội dung tiếng Nhật (Kanji/Kana) và lý thuyết CNTT (in đậm, xuống dòng, danh sách, code block) hiển thị rõ ràng, dễ đọc ở cả Light & Dark mode.
- **Xác nhận từ AI:**
  - [ ] `pnpm check` và unit test Quiz Engine **0 lỗi**.
- **Chốt Milestone:**
  - [ ] **ĐÃ DUYỆT `M4`** — Sẵn sàng chuyển sang `M5`.

### `M5` — Màn hình Tổng kết, Làm lại nhanh, Lưu lịch sử & Chốt MVP

> _Mục tiêu: Khép kín trọn vẹn MVP; bạn có thể bắt đầu dùng app tự học hằng ngày ngay sau mốc này._

- **Tự kiểm tra thực tế:**
  - [ ] Hoàn thành bài -> màn hình Tổng kết hiển thị rõ điểm số, tỷ lệ % và tách bạch 3 nhóm: _Đúng hoàn toàn_, _Đúng có dùng gợi ý_, _Làm sai_.
  - [ ] Kiểm tra đủ 3 nút hành động nhanh: **Chỉ làm lại câu sai**, **Làm lại câu sai + câu đã xem gợi ý**, **Làm lại toàn bộ** (tự ẩn/khóa nếu không có câu tương ứng).
  - [ ] Bấm làm lại câu sai -> chỉ ra đúng những câu vừa sai và vị trí đáp án được đảo mới.
  - [ ] Thoát ngang giữa chừng khi chưa làm xong -> không lưu rác vào lịch sử; làm xong bài -> lịch sử được lưu ngầm thành công trong DB.
- **Xác nhận từ AI:**
  - [ ] `pnpm check`, `pnpm test:integration`, `pnpm build`, `pnpm test:e2e` (Playwright) và `docker build` đều **pass 100%**.
- **Chốt Giai đoạn 1 (MVP):**
  - [ ] **ĐÃ DUYỆT `M5` (Hoàn thành MVP)** — Sẵn sàng chuyển sang Giai đoạn 2 (`M6`).

---

## Giai đoạn 2: Sửa bài, Tag, Tìm kiếm, Làm bài Tổng hợp & Export

### `M6` — Chỉnh sửa Trực tiếp Câu hỏi, Đáp án & Giải thích

> _Mục tiêu: Phát hiện sai chính tả hoặc thiếu ý là sửa được ngay tại chỗ, kể cả khi đang làm bài._

- **Tự kiểm tra thực tế:**
  - [ ] Vào màn hình sửa bộ đề: sửa được nội dung câu hỏi, phương án, đáp án đúng, giải thích, gợi ý; thêm mới và xóa câu lẻ mượt mà.
  - [ ] Đang làm bài, bấm nút **"Sửa nhanh câu này"** -> lưu xong nội dung câu cập nhật ngay mà không mất tiến độ bài đang làm.
  - [ ] Thử sửa 1 câu đã từng làm trước đó -> không làm lỗi hoặc mất dữ liệu lịch sử cũ.
- **Xác nhận từ AI:**
  - [ ] `pnpm check` và integration test bảo toàn `questionId` **0 lỗi**.
- **Chốt Milestone:**
  - [ ] **ĐÃ DUYỆT `M6`** — Sẵn sàng chuyển sang `M7`.

### `M7` — Hệ thống Tag & Sidebar 2 Phân khu Song song

> _Mục tiêu: Phân loại chéo bộ đề bằng nhiều Tag và lọc nhanh ngay trên Sidebar._

- **Tự kiểm tra thực tế:**
  - [ ] Tạo, đổi tên, xóa được Tag (xóa Tag không xóa mất bộ đề).
  - [ ] Gắn được nhiều Tag cho 1 bộ đề (ví dụ `#kanji-n4`, `#on-thi`) cả lúc Import lẫn lúc chỉnh sửa bộ đề.
  - [ ] Sidebar hiển thị gọn gàng 2 phân khu song song: **Cây thư mục** và **Danh sách Tag**; bấm vào 1 Tag lọc ra đúng các bộ đề gắn Tag đó.
- **Xác nhận từ AI:**
  - [ ] `pnpm check` và integration test Tag **0 lỗi**.
- **Chốt Milestone:**
  - [ ] **ĐÃ DUYỆT `M7`** — Sẵn sàng chuyển sang `M8`.

### `M8` — Tìm kiếm Nhanh (`cmdk`) & Làm bài Tổng hợp

> _Mục tiêu: Tìm nhanh bộ đề/Tag trong tích tắc và tạo phiên ôn tổng hợp nhiều bộ đề theo ý muốn._

- **Tự kiểm tra thực tế:**
  - [ ] Bấm ô tìm kiếm (hoặc `Ctrl+K`) gõ tên bộ đề tiếng Việt/tiếng Nhật hoặc tên Tag -> gợi ý ra ngay và nhảy thẳng tới đích.
  - [ ] Vào **Làm bài tổng hợp**:
    - [ ] Chọn 1 **thư mục cha** -> tự gom đủ câu hỏi từ cả các thư mục con bên trong.
    - [ ] Chọn 1 hoặc nhiều **Tag** -> gom đúng bộ đề mang Tag.
    - [ ] Kết hợp **cả Thư mục lẫn Tag** -> hiển thị đúng số câu khả dụng.
  - [ ] Chọn giới hạn số lượng câu (ví dụ lấy ngẫu nhiên 15 câu) -> sinh bài trộn mượt, làm xong có Tổng kết và lưu lịch sử như bộ đề thường.
- **Xác nhận từ AI:**
  - [ ] `pnpm check` và integration test gom đề đệ quy + Tag **0 lỗi**.
- **Chốt Milestone:**
  - [ ] **ĐÃ DUYỆT `M8`** — Sẵn sàng chuyển sang `M9`.

### `M9` — Export JSON 3 Cấp độ & Sao lưu / Khôi phục

> _Mục tiêu: Xuất đề chia sẻ, xuất nguyên nhánh thư mục và sao lưu định kỳ toàn bộ dữ liệu an toàn._

- **Tự kiểm tra thực tế:**
  - [ ] **Cấp 1 (1 bộ đề lẻ):** Xuất ra file `.json` đề trắng -> đem Import lại vào một thư mục khác bằng màn hình Import (`M3`) thành công không lỗi.
  - [ ] **Cấp 2 (1 nhánh thư mục):** Xuất 1 thư mục có nhiều thư mục con + bộ đề -> Import lại giữ nguyên cấu trúc cây con và bộ đề.
  - [ ] **Cấp 3 (Backup toàn bộ):** Tải file backup -> thử Restore lại trên môi trường test/sạch thấy phục hồi đầy đủ cây thư mục, bộ đề, Tag và lịch sử làm bài.
- **Xác nhận từ AI:**
  - [ ] `pnpm check`, `pnpm test:integration`, `pnpm build` và `pnpm test:e2e` **0 lỗi**.
- **Chốt Giai đoạn 2:**
  - [ ] **ĐÃ DUYỆT `M9` (Hoàn thành Giai đoạn 2)** — Sẵn sàng chuyển sang Giai đoạn 3 (`M10`).

---

## Giai đoạn 3: Ôn tập Thông minh, Hình ảnh & Thống kê

### `M10` — Kho Câu sai & Ôn tập Tập trung

> _Mục tiêu: Mọi câu làm sai tự động tụ về một nơi để lọc, ôn tập trung và gỡ bỏ khi đã thuộc._

- **Quyết định của bạn (khi AI hỏi):**
  - [ ] Đã chốt quy tắc tự gỡ câu khỏi kho (ví dụ: chỉ tự gỡ khi làm đúng _không xem gợi ý_).
- **Tự kiểm tra thực tế:**
  - [ ] Làm sai vài câu từ nhiều bộ đề khác nhau -> mở **Kho câu sai** thấy tất cả câu sai đã xuất hiện đầy đủ.
  - [ ] Lọc danh sách câu sai theo Thư mục / Tag, sắp xếp và phân trang mượt mà.
  - [ ] Bấm ôn tập Kho câu sai -> làm đúng lại thấy câu đó tự động được gỡ khỏi kho; bấm **"Đánh dấu đã thuộc"** cũng gỡ ngay lập tức.
  - [ ] Thử sửa chữ trong 1 câu đang nằm trong Kho câu sai -> nội dung trong Kho tự cập nhật mà không bị nhân bản hay mất câu.
- **Xác nhận từ AI:**
  - [ ] `pnpm check` và integration test Kho câu sai **0 lỗi**.
- **Chốt Milestone:**
  - [ ] **ĐÃ DUYỆT `M10`** — Sẵn sàng chuyển sang `M11`.

### `M11` — Hình ảnh Minh họa trong Câu hỏi & Giải thích

> _Mục tiêu: Hỗ trợ ảnh sơ đồ CNTT, ảnh minh họa Kanji/ngữ cảnh rõ nét và tiện thao tác._

- **Tự kiểm tra thực tế:**
  - [ ] Đính kèm được ảnh (tải file hoặc dán `Ctrl+V`) vào cả phần câu hỏi và phần giải thích khi chỉnh sửa.
  - [ ] Ảnh hiển thị gọn đẹp trên màn hình làm bài, bấm vào phóng to xem rõ chi tiết (kể cả sơ đồ nhiều chữ).
  - [ ] Thử tải file sai định dạng / quá nặng -> app báo lỗi rõ ràng, không sập trang.
  - [ ] Ảnh vẫn còn hiển thị sau khi khởi động lại app / container Docker.
- **Xác nhận từ AI:**
  - [ ] `pnpm check` và integration test upload/phục vụ ảnh **0 lỗi**.
- **Chốt Milestone:**
  - [ ] **ĐÃ DUYỆT `M11`** — Sẵn sàng chuyển sang `M12`.

### `M12` — Thống kê Học tập Cơ bản

> _Mục tiêu: Nhìn nhanh tình hình học tập và điểm yếu từ dữ liệu lịch sử đã tích lũy._

- **Tự kiểm tra thực tế:**
  - [ ] Trang Thống kê hiển thị các con số khớp với số bài bạn vừa làm (số phiên, tỷ lệ đúng hoàn toàn / dùng gợi ý / sai).
  - [ ] Nhìn rõ các bộ đề / Tag hay sai nhất và số câu đang chờ trong Kho câu sai để biết nên ôn gì tiếp.
  - [ ] Giao diện tinh gọn, tải nhanh, không rối mắt.
- **Xác nhận từ AI:**
  - [ ] `pnpm check`, `pnpm test:integration` và `pnpm build` **0 lỗi**.
- **Chốt Giai đoạn 3:**
  - [ ] **ĐÃ DUYỆT `M12` (Hoàn thành Giai đoạn 3)** — Sẵn sàng chuyển sang Giai đoạn 4 (`M13`).

---

## Giai đoạn 4: Mở rộng Dạng bài & Flashcard

### `M13` — Mở rộng Dạng Câu hỏi (Nhiều đáp án, Điền từ, Đúng/Sai)

> _Mục tiêu: Luyện được đủ 4 dạng bài tập mà toàn bộ kho đề cũ từ GĐ 1–3 vẫn chạy không chút trục trặc._

- **Tự kiểm tra thực tế:**
  - [ ] Copy Prompt mẫu phiên bản mới sang Gemini -> tạo bộ đề trộn lẫn cả 4 dạng bài -> dán vào màn hình Preview nhận diện đúng từng loại câu hỏi.
  - [ ] Trải nghiệm làm bài với 3 dạng mới:
    - [ ] **Chọn nhiều đáp án đúng:** tick nhiều ô, bấm xác nhận, sai thì khóa & giải thích rõ từng lựa chọn.
    - [ ] **Điền từ vào chỗ trống:** gõ đáp án, chấm chính xác (không bị khó tính vô lý với khoảng trắng thừa).
    - [ ] **Đúng / Sai:** chọn nhanh, phản hồi & giải thích rõ ràng.
  - [ ] Mở lại một bộ đề cũ tạo từ Giai đoạn 1 và thử Import lại file JSON cũ -> chạy mượt 100%, không lỗi tương thích ngược.
- **Xác nhận từ AI:**
  - [ ] `pnpm check` và bộ regression test JSON cũ **0 lỗi**.
- **Chốt Milestone:**
  - [ ] **ĐÃ DUYỆT `M13`** — Sẵn sàng chuyển sang `M14`.

### `M14` — Phân khu Flashcard Độc lập & Nghiệm thu Toàn hệ thống

> _Mục tiêu: Có khu vực lật thẻ Flashcard tách biệt hoàn toàn và đóng gói sản phẩm chạy ổn định lâu dài._

- **Quyết định của bạn (khi AI hỏi):**
  - [ ] Đã chốt cơ chế ôn thẻ Flashcard (ôn lặp trong phiên đơn giản hay kèm lịch ôn theo ngày).
- **Tự kiểm tra thực tế:**
  - [ ] Khu vực **Flashcard** tách biệt rõ ràng với khu vực Trắc nghiệm, không gây rối thanh điều hướng.
  - [ ] Tạo/sửa/import được bộ thẻ Flashcard, lật mặt trước/mặt sau mượt mà (dùng được cả chuột lẫn phím tắt), hiển thị đẹp tiếng Nhật, Markdown và hình ảnh.
  - [ ] Thử Backup toàn bộ -> thấy bao gồm cả dữ liệu Flashcard.
  - [ ] Chạy thử bản đóng gói `docker compose up --build` và dùng thử qua cổng `13001` thấy toàn bộ tính năng ổn định.
- **Xác nhận từ AI:**
  - [ ] `pnpm check`, `pnpm test:integration`, `pnpm build`, `pnpm test:e2e` và `docker build` **pass 100%**.
- **Chốt Dự án:**
  - [ ] **ĐÃ DUYỆT `M14` — HOÀN THÀNH TOÀN BỘ KẾ HOẠCH `GeminiQuiz`!**

---

## Nhật ký Quyết định & Ghi chú Cần sửa

| Ngày       | Milestone | Nội dung quyết định đã chốt / Lỗi cần AI chỉnh lại                                                                                                                                                                                                                                        | Trạng thái |
| :--------- | :-------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------: |
| 2026-12-30 |   Chung   | Chốt stack PostgreSQL (Docker `15433`) + **Prisma ORM 8** + Next.js 16 (`next-app/`) + Base UI `toast` + Markdown + Font Việt/Nhật/Mono + Rule cứng `AGENTS.md` & `check-rules.mjs` (R1–R6, R8–R10 `ERROR`; R7 `WARNING`)                                                                 |  Đã chốt   |
| 2026-12-30 |   `M1`    | Chốt 6 bảng MVP (`Folder`, `QuizSet`, `Question`, `QuestionOption`, `QuizAttempt`, `AttemptAnswer`) dùng `Uuid` (`uuid(7)`), `onDelete: SetNull` cho lịch sử, `selectedOptionIds Uuid[]` + `submittedText`, JSON Object bắt buộc `title`, 3 preset Prompt mẫu (`general`/`japanese`/`it`) |  Đã chốt   |
