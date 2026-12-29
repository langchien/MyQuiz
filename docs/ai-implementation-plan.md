# Kế hoạch Triển khai Dự án cho AI (`GeminiQuiz`)

> **Mục đích:** Bản hướng dẫn thực thi từng bước (Milestone-based Execution Plan) dành riêng cho AI Agent khi xây dựng dự án **GeminiQuiz**.  
> **Tài liệu gốc bắt buộc tham chiếu:**
> - Luật cứng Always-on: [AGENTS.md](../AGENTS.md)
> - Đặc tả chức năng: [core_features_spec.md](./core_features_spec.md)
> - Kiến trúc & Công nghệ: [tech-stack.md](./tech-stack.md)
> - Checklist nghiệm thu của con người: [human-checklist.md](./human-checklist.md)

---

## 1. Quy ước Làm việc Bắt buộc dành cho AI

### 1.1 Nguyên tắc Checkpoint theo Milestone (`M0` → `M14`)
1. **Thực hiện tuần tự từng Milestone một:** Chỉ triển khai duy nhất Milestone đang được giao. **Tuyệt đối không tự ý làm gộp sang Milestone tiếp theo** khi con người chưa xác nhận nghiệm thu Milestone hiện tại.
2. **Không tự ý đánh dấu checklist của con người:** Không tự sửa các ô `[ ]` thành `[x]` trong `docs/human-checklist.md`. Khi hoàn thành Milestone, chỉ báo cáo kết quả và liệt kê các mục con người cần kiểm tra.
3. **Trình bày thiết kế ngắn trước khi code ở các mốc có quyết định mở:** Vì kế hoạch này không khóa cứng mã nguồn Schema/JSON ngay từ đầu, ở những Milestone có mục *"Điểm cần thiết kế trước khi code"* (như `M1`, `M9`, `M13`, `M14`), AI phải đề xuất nhanh thiết kế (Prisma schema, Zod JSON contract, hành vi edge-case) hoặc ghi rõ lựa chọn hợp lý nhất trước khi viết code sâu.

### 1.2 Quy trình 5 bước chuẩn cho mỗi Milestone
1. **Đọc ngữ cảnh & Agent Skills:** Đọc lại mục tiêu Milestone, đối chiếu `docs/core_features_spec.md`, `docs/tech-stack.md` và tra cứu skill tương ứng trong `skills-lock.json` (xem mục 1.3).
2. **Thiết kế chi tiết phạm vi Milestone:** Xác định chính xác bảng DB, Server Actions / Route Handlers, Zod schema và cấu trúc component cần tạo/sửa.
3. **Triển khai mã nguồn đúng quy chuẩn:**
   - Tuân thủ nghiêm 10 quy tắc tự động trong `next-app/scripts/check-rules.mjs` (R1–R6 & R8–R10 ở mức `ERROR`, R7 > 400 dòng ở mức `WARNING`).
   - Giữ component `.tsx` ≤ 400 dòng (chủ động tách component con/hooks khi tiệm cận giới hạn).
   - Dùng React 19 (không dùng `forwardRef`, không dùng `useContext(` trực tiếp) và Base UI (dùng prop `render` thay `asChild`, thêm `nativeButton={false}` cho non-button, dùng Base UI `toast` thay `sonner`).
   - Bảo toàn 3 nguyên tắc thiết kế dữ liệu cốt lõi: có sẵn trường `type` + `imageUrl` tùy chọn, mỗi câu hỏi có `id` cố định, tách biệt hoàn toàn **Đề gốc** với **Dữ liệu học tập**.
4. **Kiểm thử & Chạy cổng chất lượng:** Viết test tương ứng cho logic mới, sau đó chạy bắt buộc `pnpm check` (và lệnh kiểm tra riêng của Milestone nếu có). Mọi lỗi phải được xử lý về `0` trước khi bàn giao.
5. **Bàn giao Checkpoint:** Báo cáo ngắn gọn bằng tiếng Việt:
   - Các file/module đã tạo hoặc thay đổi (kèm link).
   - Kết quả thực tế của các lệnh kiểm tra (`pnpm check`, migration, test, build...).
   - Hướng dẫn ngắn 2–4 bước để con người kiểm thử thực tế trên trình duyệt/máy local, tương ứng với mục `M<x>` trong `docs/human-checklist.md`.
   - **Dừng lại chờ xác nhận từ con người.**

### 1.3 Ánh xạ Agent Skills (`skills-lock.json`) cần tra cứu theo Tác vụ
| Tác vụ đang làm | Skill cần ưu tiên tham chiếu |
| :--- | :--- |
| Thiết lập / contract / migrate / truy vấn **Prisma ORM 8** | `prisma-orm-setup` → sau `M0` chạy `prisma skills sync` và dùng `.agents/skills/prisma-8/SKILL.md` *(không cài lại 5 skill Prisma 6/7 cũ)* |
| Xây dựng giao diện, component `components/ui/`, token CSS | `shadcn` (chế độ Base UI + Base UI `toast`), `tailwind-4-docs` (dùng fallback nếu chưa sync), `web-design-guidelines` |
| Tối ưu React 19, Server Components, hiệu năng & composition | `vercel-react-best-practices`, `vercel-composition-patterns`, `vercel-optimize`, `vercel-react-view-transitions` |
| Xây dựng bảng Kho câu sai / Lịch sử có lọc & phân trang | `tanstack-table` (và `tanstack-query` nếu dùng client cache) |

### 1.4 Ràng buộc Hệ thống không được phá vỡ
- **Cấu trúc thư mục:** Ứng dụng chính nằm trong `next-app/`; hạ tầng Docker (`docker-compose.yml`), CI (`.github/workflows/ci.yml`) và `docs/` nằm ở thư mục gốc.
- **Không xung đột môi trường local:** Docker PostgreSQL dùng port `15433:5432` (volume `gemini_quiz_pgdata`), ứng dụng chạy container dùng port `13001:3000` (tách biệt với `learn-kanji` ở `15432`/`13000`).
- **Bảo mật render nội dung:** Mọi nội dung Markdown câu hỏi/giải thích phải render qua `react-markdown` + `remark-gfm`, không sử dụng `dangerouslySetInnerHTML`.
- **An toàn dữ liệu test:** Integration test luôn chạy trên `TEST_DATABASE_URL` tách biệt với `DATABASE_URL` phát triển.

---

## 2. Bản đồ Tổng quan 4 Giai đoạn & 15 Milestone

| Giai đoạn | Milestone | Trọng tâm chính |
| :--- | :--- | :--- |
| **Giai đoạn 0: Nền tảng** | `M0` | Khởi tạo `next-app/`, Docker, Prisma 8, CI, App Shell & `pnpm check` (R1–R10) |
| **Giai đoạn 1: MVP** | `M1` | Prisma 8 Data Contract (MVP), chuẩn JSON Import & Prompt mẫu |
| | `M2` | Cây thư mục đa cấp (CRUD, di chuyển, chống vòng lặp) |
| | `M3` | Import JSON (dán/tải file), Copy Prompt mẫu & Preview kiểm lỗi |
| | `M4` | Màn hình làm bài chuẩn Gemini (shuffle, hint, khóa câu, giải thích, Markdown) |
| | `M5` | Màn hình Tổng kết, nút làm lại nhanh, lưu ngầm lịch sử & E2E smoke MVP |
| **Giai đoạn 2: Dùng hằng ngày** | `M6` | Chỉnh sửa trực tiếp câu hỏi/đáp án/giải thích (kể cả khi đang làm bài) |
| | `M7` | Hệ thống Tag nhiều-nhiều & Sidebar 2 phân khu song song |
| | `M8` | Tìm kiếm nhanh (`cmdk`) & Làm bài tổng hợp (Thư mục đệ quy + Tag) |
| | `M9` | Export JSON 3 cấp độ (đề lẻ, nhánh thư mục, backup) & Restore |
| **Giai đoạn 3: Thông minh & Ảnh** | `M10` | Kho câu sai (`@tanstack/react-table`), lọc, ôn tập & gỡ câu đã thuộc |
| | `M11` | Đính kèm & hiển thị hình ảnh minh họa trong câu hỏi/giải thích |
| | `M12` | Thống kê học tập cơ bản khai thác từ dữ liệu lịch sử ngầm |
| **Giai đoạn 4: Mở rộng** | `M13` | Dạng câu hỏi mới (Nhiều đáp án, Điền từ, Đúng/Sai) tương thích ngược |
| | `M14` | Phân khu Flashcard độc lập & Kiểm thử hoàn thiện toàn hệ thống |

---

## 3. Kế hoạch Thực thi Chi tiết theo Milestone

### Giai đoạn 0: Khởi tạo Nền tảng & Hạ tầng

#### `M0` — Khởi tạo Dự án `next-app/`, Docker, Prisma 8 & Cổng Kiểm tra Chất lượng
- **Mục tiêu:** Thiết lập khung dự án sạch, chạy được `pnpm dev` kết nối PostgreSQL local, đồng bộ skill `prisma-8` và vượt qua đầy đủ cổng `pnpm check` (R1–R10).
- **Phạm vi công việc:**
  1. Khởi tạo dự án Next.js 16 + React 19 + TypeScript 5 (`strict: true`, `output: 'standalone'`) trong `next-app/` với `pnpm`.
  2. Cấu hình Tailwind CSS v4, semantic CSS tokens (`globals.css`), `shadcn/ui` (`base-rhea`, `stone`, `@base-ui/react`, kèm Base UI `toast` — không cài `sonner`), `lucide-react`, `next-themes`, `react-markdown`, `remark-gfm`, `zod`.
  3. Cấu hình bộ font `Noto Sans`, `Noto Sans JP`, `Geist Mono` qua `next/font/google`.
  4. Cài đặt **Prisma ORM 8** (`prisma@8`, `@prisma/orm-postgres`), khởi tạo qua `prisma orm init --yes --target postgres --authoring psl`, chạy `prisma skills sync` để nạp `.agents/skills/prisma-8/SKILL.md`, cấu hình `prisma.config.ts` & `.env.example`.
  5. Tạo `docker-compose.yml` (`db` PostgreSQL theo phiên bản phù hợp capability `prisma-8` trên port `15433:5432`, `app` port `13001:3000`, volume `gemini_quiz_pgdata`), `next-app/Dockerfile` (multi-stage), `.github/workflows/ci.yml` (3 job: `quality`, `integration-e2e`, `docker-build`), cập nhật `.gitignore`.
  6. Cấu hình ESLint, Prettier (`prettier-plugin-tailwindcss`), `tsx --test`, Playwright, viết `next-app/scripts/check-rules.mjs` (đủ **10 quy tắc R1–R10** theo `AGENTS.md` / `docs/tech-stack.md`, với R1–R6 & R8–R10 là `ERROR`, R7 là `WARNING`) và thiết lập chuỗi script `pnpm check`.
  7. Tạo khung App Shell ban đầu: Sidebar 2 phân khu (placeholder Thư mục & Tag), vùng nội dung chính, nút chuyển Light/Dark mode, Base UI Toast provider và trạng thái chào mừng cơ bản.
- **Module / File tác động:** `docker-compose.yml`, `.github/workflows/ci.yml`, `.gitignore`, `next-app/*`, `next-app/app/layout.tsx`, `next-app/app/globals.css`, `next-app/scripts/check-rules.mjs`, `next-app/lib/prisma.ts`, `next-app/prisma.config.ts`.
- **Điểm cần thiết kế trước khi code:** Kiểm tra tài liệu `.agents/skills/prisma-8/SKILL.md` sau `prisma skills sync` để chốt đúng phiên bản image PostgreSQL (`postgres:16-alpine` hay `postgres:18-alpine`), biến môi trường (`DATABASE_URL`, `TEST_DATABASE_URL`) và bố cục responsive cơ bản của App Shell.
- **Tiêu chí hoàn thành (DoD):**
  - Container PostgreSQL (`gemini_quiz_db`) chạy `healthy` qua `docker compose up -d db` và kết nối thành công qua client Prisma 8.
  - `.agents/skills/prisma-8/SKILL.md` đã được đồng bộ thành công.
  - `pnpm check` (kiểm tra contract Prisma 8, typecheck, lint, `check-rules.mjs` R1–R10, unit test mẫu) đạt 0 lỗi.
  - `pnpm build` thành công và truy cập trang chủ local hiển thị đúng font Việt/Nhật/Mono + Light/Dark mode + Base UI Toast.
- **Handoff:** Báo cáo hoàn tất `M0` và chờ con người nghiệm thu mục `M0` trong `docs/human-checklist.md`.

---

### Giai đoạn 1: Xương sống & Làm bài Cốt lõi (MVP)

#### `M1` — Thiết kế Database Contract (MVP), Chuẩn JSON Import & Prompt mẫu
- **Mục tiêu:** Chốt nền móng dữ liệu bền vững cho cả 4 giai đoạn trên Prisma ORM 8 và bộ quy chuẩn JSON để làm việc trơn tru với Gemini.
- **Phạm vi công việc:**
  1. Thiết kế `next-app/prisma/contract.prisma` (theo đúng chuẩn `.agents/skills/prisma-8/SKILL.md`) cho MVP:
     - `Folder` (hỗ trợ cây đa cấp qua `parentId` tự tham chiếu).
     - `QuizSet` (mỗi bộ đề thuộc duy nhất 1 `Folder`, kèm metadata tiêu đề, mô tả, timestamp).
     - `Question` (có `id` cố định, trường `type` mặc định `SINGLE_CHOICE` sẵn sàng mở rộng, nội dung câu hỏi, `hint` tùy chọn, `imageUrl` tùy chọn, thứ tự câu, danh sách đáp án + giải thích từng phương án).
     - `QuizAttempt` & `AttemptAnswer` (tách biệt hoàn toàn khỏi Đề gốc; lưu thời điểm, tổng điểm, danh sách đáp án đã chọn, trạng thái đúng/sai và cờ đã dùng gợi ý).
  2. Biên dịch contract (`prisma contract emit`) và áp dụng migration đầu tiên lên PostgreSQL.
  3. Thiết kế bộ Zod schema validate JSON Import (`lib/quiz-json-schema.ts`): phân loại rõ lỗi bắt buộc (blocking errors: thiếu câu hỏi, thiếu đáp án đúng, JSON sai cú pháp...) và cảnh báo thiếu trường tùy chọn (warnings: thiếu gợi ý, thiếu giải thích cho từng phương án...).
  4. Viết hằng số **Prompt mẫu** (rõ ràng, yêu cầu AI xuất JSON thuần đúng schema, có giải thích cho từng phương án sai/đúng và gợi ý).
  5. Viết unit test đầy đủ cho Zod validator (case hợp lệ, thiếu trường bắt buộc, thiếu trường tùy chọn, JSON hỏng, giữ tương thích trường `type` & `imageUrl`).
- **Module / File tác động:** `next-app/prisma/contract.prisma`, `next-app/prisma/migrations/*`, `next-app/lib/quiz-json-schema.ts`, `next-app/lib/sample-prompt.ts`, `next-app/tests/unit/*`.
- **Điểm cần thiết kế trước khi code:** Cấu trúc biểu diễn danh sách phương án & giải thích từng phương án (bảng `QuestionOption` riêng vs JSONB — ưu tiên phương án dễ truy vấn/chỉnh sửa/mở rộng sang Giai đoạn 4) và format JSON Import gọn nhất để Gemini ít sinh lỗi nhất.
- **Tiêu chí hoàn thành (DoD):**
  - Migration áp dụng sạch lên PostgreSQL.
  - Unit test validator đạt 100% pass cho tất cả trường hợp biên.
  - `pnpm check` đạt 0 lỗi.
- **Handoff:** Trình bày ngắn cấu trúc JSON chuẩn & Prompt mẫu để con người thử dán vào Gemini thật và duyệt mục `M1`.

#### `M2` — Quản lý Cây Thư mục Đa cấp
- **Mục tiêu:** Cho phép tổ chức kho đề bằng cây thư mục lồng cấp không giới hạn ngay trên thanh điều hướng.
- **Phạm vi công việc:**
  1. Xây dựng Server Actions / service trong `features/folders/`: tạo thư mục (gốc hoặc con), đổi tên, di chuyển thư mục sang thư mục cha khác (có kiểm tra chống vòng lặp cha-con), di chuyển bộ đề giữa các thư mục, xóa thư mục và xóa bộ đề.
  2. Xử lý an toàn khi xóa thư mục đang chứa thư mục con hoặc bộ đề (hộp thoại xác nhận rõ ràng, tránh mất dữ liệu ngoài ý muốn).
  3. Xây dựng UI Cây thư mục tối giản trên Sidebar: đóng/mở nhánh, hiển thị tên thư mục & tên bộ đề gọn gàng, menu thao tác ngữ cảnh gọn sạch.
  4. Tạo trang xem nội dung thư mục / chi tiết bộ đề cơ bản (nút "Bắt đầu làm bài", nút "Import vào thư mục này").
  5. Viết unit test cho hàm dựng cây + kiểm tra chống vòng lặp, và integration test cho CRUD thư mục trên DB test.
- **Module / File tác động:** `next-app/features/folders/*`, `next-app/app/*`, `next-app/tests/*`.
- **Điểm cần thiết kế trước khi code:** Hành vi mặc định khi xóa thư mục không rỗng (chặn xóa nếu còn dữ liệu, hoặc cho chọn giữa xóa đệ quy / chuyển lên thư mục cha).
- **Tiêu chí hoàn thành (DoD):**
  - Tạo, lồng nhiều cấp, đổi tên, di chuyển và xóa hoạt động đồng bộ tức thì với DB.
  - Không thể di chuyển một thư mục vào chính nó hoặc thư mục con của nó.
  - Unit + Integration test và `pnpm check` đạt 0 lỗi.
- **Handoff:** Bàn giao `M2` để con người tạo thử cấu trúc thư mục thực tế và tick checklist.

#### `M3` — Luồng Import JSON, Nút Copy Prompt mẫu & Màn hình Preview Kiểm lỗi
- **Mục tiêu:** Hoàn thiện quy trình đưa đề từ Gemini vào ứng dụng nhanh chóng, kiểm lỗi rõ ràng trước khi lưu.
- **Phạm vi công việc:**
  1. Xây dựng màn hình / modal Import trong `features/import-export/` với 2 tab/phương thức:
     - Dán trực tiếp chuỗi JSON (tự động xử lý nếu người dùng lỡ copy kèm code fence ```` ```json ... ``` ```` từ Gemini).
     - Tải lên file `.json` từ máy tính.
  2. Đặt sẵn nút **"Copy Prompt mẫu"** ngay trong màn hình Import (sao chép vào clipboard + thông báo Base UI `toast`).
  3. Xây dựng bước **Preview trước khi lưu**:
     - Hiển thị tổng quan số câu hợp lệ, số lỗi bắt buộc (nếu có -> khóa nút Lưu và chỉ rõ số thứ tự câu + trường bị thiếu), và danh sách cảnh báo thiếu trường tùy chọn (vẫn cho phép lưu).
     - Cho phép xem trước nhanh danh sách câu hỏi, đặt/sửa tên bộ đề và chọn thư mục đích (mặc định theo thư mục đang mở).
  4. Lưu bộ đề vào DB bằng transaction Prisma, sinh `id` cố định cho từng câu hỏi (hoặc giữ nguyên nếu file import đã có `id` hợp lệ và không trùng).
  5. Viết unit test cho logic bóc tách JSON/code-fence + phân loại lỗi/cảnh báo, và integration test cho action lưu bộ đề.
- **Module / File tác động:** `next-app/features/import-export/*`, `next-app/app/import/*` (hoặc route phù hợp), `next-app/tests/*`.
- **Điểm cần thiết kế trước khi code:** Quy tắc chuẩn hóa khi dán JSON từ Gemini (strip markdown fence, báo vị trí lỗi dễ hiểu bằng tiếng Việt).
- **Tiêu chí hoàn thành (DoD):**
  - Nhập được cả bằng file `.json` lẫn dán trực tiếp; JSON lỗi bị chặn và báo rõ câu nào thiếu gì; JSON thiếu hint/giải thích hiện cảnh báo nhưng vẫn lưu được.
  - Bộ đề mới xuất hiện ngay trong đúng thư mục đã chọn.
  - `pnpm check` & integration test đạt 0 lỗi.
- **Handoff:** Bàn giao `M3` để con người copy prompt thật -> hỏi Gemini -> dán vào app kiểm tra Preview và tick checklist.

#### `M4` — Trải nghiệm Làm bài Trắc nghiệm chuẩn Gemini
- **Mục tiêu:** Tái hiện trọn vẹn cảm giác làm bài tương tác tập trung, chính xác như trên Gemini.
- **Phạm vi công việc:**
  1. Xây dựng màn hình thiết lập nhanh trước khi làm (hoặc header cấu hình phiên): bật/tắt **đảo thứ tự câu hỏi** (còn vị trí đáp án A/B/C/D luôn tự động đảo ngẫu nhiên mỗi lần làm).
  2. Xây dựng giao diện làm từng câu (`features/quiz/`):
     - Thanh tiến độ phía trên thể hiện trực quan trạng thái từng câu: chưa làm, đúng hoàn toàn, đúng có dùng gợi ý (ký hiệu/gạch chéo phân biệt rõ), sai.
     - Render nội dung câu hỏi, đáp án, gợi ý và giải thích qua component Markdown dùng chung (`react-markdown` + `remark-gfm`), hiển thị đẹp tiếng Nhật và code block/danh sách CNTT; chừa sẵn slot hiển thị hình ảnh nếu có `imageUrl`.
  3. Cơ chế **Gợi ý (Hint)**:
     - Nút xem gợi ý chỉ xuất hiện khi câu hỏi có dữ liệu `hint`.
     - Khi bấm xem gợi ý trước khi chọn đáp án, ghi nhận cờ `usedHint = true` cho câu đó.
  4. Cơ chế **Trả lời & Khóa câu**:
     - Chọn **đúng**: đánh dấu xanh (semantic success token), hiển thị giải thích củng cố kiến thức.
     - Chọn **sai**: khóa ngay câu hỏi (không cho chọn lại), làm nổi bật đáp án đúng, đồng thời hiển thị đầy đủ **lý do phương án vừa chọn bị sai** và **lý do đáp án đúng là đúng**.
  5. Điều hướng sang câu tiếp theo (hỗ trợ cả click nút lẫn phím tắt tiện dụng cho tự học hàng ngày).
  6. Viết unit test cho engine shuffle (bảo toàn đáp án đúng sau khi đảo) và máy trạng thái câu hỏi (khóa khi sai, gắn cờ gợi ý).
- **Module / File tác động:** `next-app/features/quiz/*`, `next-app/components/markdown-content.tsx`, `next-app/app/sets/[id]/practice/*`, `next-app/tests/unit/*`.
- **Điểm cần thiết kế trước khi code:** Quy ước hiển thị phản hồi khi câu hỏi thiếu giải thích riêng cho từng đáp án sai (fallback gọn gàng về giải thích chung của câu nếu có).
- **Tiêu chí hoàn thành (DoD):**
  - Mọi tương tác đúng/sai/khóa câu/gợi ý/đảo đáp án/đảo câu hỏi hoạt động chính xác không lỗi trạng thái.
  - Văn bản tiếng Nhật (Kanji/Kana) và định dạng Markdown CNTT hiển thị rõ ràng ở cả Light & Dark mode.
  - `pnpm check` đạt 0 lỗi.
- **Handoff:** Bàn giao `M4` để con người trực tiếp làm thử 1 bộ đề và đánh giá cảm giác trải nghiệm.

#### `M5` — Màn hình Tổng kết, Làm lại nhanh, Lưu ngầm Lịch sử & Chốt MVP
- **Mục tiêu:** Hoàn thiện khép kín vòng lặp luyện tập MVP và xác minh toàn bộ luồng đầu-cuối bằng E2E test.
- **Phạm vi công việc:**
  1. Xây dựng **Màn hình Tổng kết** trong `features/quiz/`:
     - Hiển thị điểm số, tỷ lệ phần trăm đúng, bảng/thẻ phân loại rõ 3 nhóm: *Đúng hoàn toàn*, *Đúng có dùng gợi ý*, *Làm sai*.
     - Hiển thị thanh/danh sách xem lại nhanh từng câu trong phiên vừa làm.
     - 3 nút hành động nhanh (tự ẩn/vô hiệu hóa nút nếu nhóm tương ứng có 0 câu): **Chỉ làm lại câu sai**, **Làm lại câu sai + câu đã xem gợi ý**, và **Làm lại toàn bộ**.
  2. Xây dựng module `features/history/` (phần ghi ngầm): tự động gọi Server Action lưu kết quả vào `QuizAttempt` + `AttemptAnswer` ngay khi hoàn thành câu cuối cùng (không lưu trạng thái làm dở giữa chừng; tránh ghi trùng lặp khi user refresh/double-submit).
  3. Viết Playwright E2E smoke test (`e2e/smoke.spec.ts`) phủ trọn luồng MVP: tạo thư mục -> import JSON -> kiểm tra Preview -> làm bài (có thử đúng, sai, gợi ý) -> kiểm tra màn hình Tổng kết -> bấm làm lại câu sai.
  4. Kiểm tra build production standalone (`pnpm build`) và kiểm thử build Docker image (`docker build`).
- **Module / File tác động:** `next-app/features/quiz/*`, `next-app/features/history/*`, `next-app/e2e/smoke.spec.ts`, `next-app/tests/*`.
- **Điểm cần thiết kế trước khi code:** Quy tắc tính điểm hiển thị (tính `Đúng hoàn toàn + Đúng có gợi ý` là tổng số câu đúng kèm tỷ lệ rõ ràng, hay hiển thị song song cả tỷ lệ tự làm đúng).
- **Tiêu chí hoàn thành (DoD):**
  - Toàn bộ 3 chế độ làm lại chạy mượt, đảo lại đáp án mới.
  - Dữ liệu lịch sử được ghi chính xác vào PostgreSQL sau mỗi phiên hoàn thành.
  - `pnpm check`, `pnpm test:integration`, `pnpm build`, `pnpm test:e2e` và `docker build` đều pass.
- **Handoff:** Chốt hoàn thành **Giai đoạn 1 (MVP)**; chờ con người nghiệm thu mục `M5` trước khi mở sang Giai đoạn 2.

---

### Giai đoạn 2: Sửa bài, Tag, Tìm kiếm, Làm bài Tổng hợp & Export

#### `M6` — Chỉnh sửa Trực tiếp Câu hỏi, Đáp án & Giải thích
- **Mục tiêu:** Cho phép sửa lỗi chính tả, bổ sung gợi ý/giải thích hoặc thêm/xóa câu lẻ ngay trong app mà không làm mất lịch sử học.
- **Phạm vi công việc:**
  1. Xây dựng module `features/editor/`:
     - Màn hình quản lý & chỉnh sửa bộ đề: sửa tiêu đề/mô tả, sửa từng câu hỏi (nội dung, các phương án, đánh dấu đáp án đúng, giải thích từng phương án, gợi ý), thêm câu mới, xóa câu lẻ, sắp xếp lại thứ tự câu.
     - Hỗ trợ xem trước nhanh định dạng Markdown ngay trong form chỉnh sửa.
  2. Tích hợp nút **"Sửa nhanh câu này"** (modal/drawer) ngay trên màn hình làm bài (`features/quiz/`): lưu xong cập nhật lại nội dung câu đang hiển thị mà không làm gián đoạn phiên làm bài hiện tại.
  3. Đảm bảo tuyệt đối **giữ nguyên `questionId`** khi chỉnh sửa câu hỏi (và xử lý an toàn khóa ngoại khi xóa một câu đã từng xuất hiện trong lịch sử).
  4. Viết integration test xác minh sửa câu hỏi giữ nguyên `id` và dữ liệu lịch sử cũ không bị hỏng.
- **Module / File tác động:** `next-app/features/editor/*`, `next-app/features/quiz/*`, `next-app/app/sets/[id]/edit/*`, `next-app/tests/*`.
- **Điểm cần thiết kế trước khi code:** Chính sách xóa câu hỏi đã có trong `AttemptAnswer` (dùng `onDelete: SetNull` / snapshot hoặc soft-delete để không làm sai lệch tổng điểm lịch sử cũ).
- **Tiêu chí hoàn thành (DoD):**
  - Thêm/sửa/xóa câu hỏi hoạt động đầy đủ cả ở màn hình quản lý đề lẫn nút sửa nhanh khi đang làm bài.
  - Lịch sử làm bài cũ vẫn toàn vẹn sau khi chỉnh sửa đề.
  - `pnpm check` & integration test đạt 0 lỗi.
- **Handoff:** Bàn giao `M6` chờ con người nghiệm thu checklist.

#### `M7` — Hệ thống Tag & Thanh Điều hướng 2 Phân khu
- **Mục tiêu:** Bổ sung phân loại chéo bằng Tag song song với cây thư mục.
- **Phạm vi công việc:**
  1. Mở rộng `prisma/contract.prisma` (nếu chưa tạo ở `M1`): bảng `Tag` (tên chuẩn hóa/unique, màu hoặc slug tùy chọn) và bảng nối `QuizSetTag` (nhiều-nhiều) + chạy `prisma contract emit` & migration.
  2. Xây dựng module `features/tags/`: tạo/đổi tên/xóa Tag, gắn/gỡ nhiều Tag cho bộ đề (ngay tại màn hình chi tiết bộ đề, màn hình chỉnh sửa và bước Preview Import).
  3. Hoàn thiện Sidebar 2 phân khu song song: phân khu **Cây thư mục** và phân khu **Danh sách Tag** (click vào 1 Tag để lọc nhanh các bộ đề mang Tag đó).
  4. Viết integration test cho quan hệ nhiều-nhiều Tag ↔ QuizSet và lọc theo Tag.
- **Module / File tác động:** `next-app/prisma/contract.prisma`, `next-app/features/tags/*`, `next-app/features/import-export/*`, `next-app/app/*`, `next-app/tests/*`.
- **Điểm cần thiết kế trước khi code:** Quy tắc chuẩn hóa tên Tag (ví dụ tự trim, bỏ dấu `#` dư khi lưu, phân biệt hay không phân biệt hoa/thường để tránh trùng `#kanji-n4` và `#Kanji-N4`).
- **Tiêu chí hoàn thành (DoD):**
  - Một bộ đề gắn được nhiều Tag; xóa Tag chỉ gỡ liên kết, không xóa bộ đề.
  - Chuyển qua lại giữa duyệt theo Thư mục và duyệt theo Tag mượt mà trên Sidebar.
  - `pnpm check` & integration test đạt 0 lỗi.
- **Handoff:** Bàn giao `M7` chờ con người nghiệm thu checklist.

#### `M8` — Tìm kiếm Nhanh (`cmdk`) & Làm bài Tổng hợp
- **Mục tiêu:** Nhảy nhanh tới bộ đề/Tag bất kỳ và sinh nhanh bài luyện tập tổng hợp linh hoạt từ nhiều nguồn.
- **Phạm vi công việc:**
  1. Cài đặt & tích hợp `cmdk` trong `features/search/`:
     - Hộp tìm kiếm nhanh trên header/sidebar kèm phím tắt (`Ctrl+K` / `Cmd+K`).
     - Lọc tức thì theo **tên bộ đề** và **tên Tag**, chọn kết quả để nhảy thẳng tới bộ đề hoặc danh sách lọc theo Tag.
  2. Xây dựng tính năng **Làm bài tổng hợp**:
     - Chọn phạm vi nguồn câu hỏi theo 3 chế độ: chọn 1 **Thư mục cha** (truy vấn đệ quy gom toàn bộ bộ đề trong mọi thư mục con), chọn 1 hoặc nhiều **Tag**, hoặc **kết hợp cả Thư mục và Tag** (hỗ trợ lọc giao/hợp rõ ràng).
     - Hiển thị tổng số câu hỏi khớp điều kiện hiện có; cho phép nhập/chọn số lượng câu muốn luyện (ví dụ 10, 20, 30, tất cả) và sinh phiên làm bài trộn ngẫu nhiên tái sử dụng hoàn toàn Quiz Engine của `M4`/`M5`.
  3. Viết unit/integration test cho truy vấn gom đề đệ quy thư mục con + lọc kết hợp Tag + lấy mẫu ngẫu nhiên không trùng lặp.
- **Module / File tác động:** `next-app/features/search/*`, `next-app/features/quiz/*`, `next-app/app/practice/custom/*`, `next-app/tests/*`.
- **Điểm cần thiết kế trước khi code:** Khi chọn nhiều Tag cùng lúc, xác định rõ ngữ nghĩa lọc (mặc định khớp **bất kỳ Tag nào** hay **chứa tất cả Tag**, hoặc cho nút gạt `OR / AND`).
- **Tiêu chí hoàn thành (DoD):**
  - `Ctrl+K` tìm chính xác tên bộ đề (kể cả tiếng Việt có dấu / tiếng Nhật) và tên Tag.
  - Phiên làm bài tổng hợp gom đúng câu từ thư mục con sâu nhiều cấp + Tag, hiển thị Tổng kết & lưu lịch sử bình thường.
  - `pnpm check` & integration test đạt 0 lỗi.
- **Handoff:** Bàn giao `M8` chờ con người nghiệm thu checklist.

#### `M9` — Export JSON 3 Cấp độ & Sao lưu / Khôi phục Toàn bộ
- **Mục tiêu:** Đảm bảo người dùng toàn quyền sở hữu, chia sẻ và sao lưu/khôi phục dữ liệu an toàn.
- **Phạm vi công việc:**
  1. Xây dựng 3 Route Handlers Export và UI kích hoạt tương ứng trong `features/import-export/`:
     - **Cấp 1 (`GET /api/export/set/[id]`):** Xuất 1 bộ đề lẻ (đề trắng, không dính lịch sử) đúng định dạng có thể Import lại trực tiếp qua `M3`.
     - **Cấp 2 (`GET /api/export/folder/[id]`):** Xuất 1 nhánh thư mục (bảo toàn cấu trúc thư mục con, bộ đề và Tag đi kèm), kèm hỗ trợ Import lại nguyên nhánh thư mục.
     - **Cấp 3 (`GET /api/export/backup`):** Sao lưu toàn bộ dữ liệu (cây thư mục, bộ đề, câu hỏi kèm `id` cố định, Tag, lịch sử làm bài) có gắn phiên bản schema (`schemaVersion`).
  2. Xây dựng luồng **Khôi phục (`POST /api/import/restore`)** có validate bằng Zod và 2 chế độ an toàn (hoặc chế độ gộp/thay thế rõ ràng kèm xác nhận hai bước), tuyệt đối không ghi đè nhầm dữ liệu lịch sử khi import đề trắng.
  3. Viết integration test đầy đủ cho vòng lặp `Export -> Import/Restore -> So sánh toàn vẹn dữ liệu` ở cả 3 cấp độ; cập nhật Playwright E2E cho các luồng Giai đoạn 2.
- **Module / File tác động:** `next-app/app/api/export/*`, `next-app/app/api/import/restore/route.ts`, `next-app/features/import-export/*`, `next-app/tests/integration/*`, `next-app/e2e/*`.
- **Điểm cần thiết kế trước khi code:** Cấu trúc gói JSON cho Cấp 2 (nhánh thư mục) và Cấp 3 (full backup) có trường `exportType` và `schemaVersion` để hệ thống tự nhận diện khi import/restore.
- **Tiêu chí hoàn thành (DoD):**
  - Tải xuống đủ 3 loại file `.json` hợp lệ; file đề lẻ import lại qua `M3` không lỗi; nhánh thư mục và bản backup khôi phục nguyên vẹn cấu trúc và lịch sử.
  - `pnpm check`, `pnpm test:integration`, `pnpm build` và `pnpm test:e2e` đạt 0 lỗi.
- **Handoff:** Chốt hoàn thành **Giai đoạn 2**; chờ con người nghiệm thu mục `M9` trước khi sang Giai đoạn 3.

---

### Giai đoạn 3: Ôn tập Thông minh, Hình ảnh & Thống kê

#### `M10` — Kho Câu sai & Ôn tập Tập trung
- **Mục tiêu:** Tự động gom mọi câu làm sai vào một khu vực riêng để ôn lại cho đến khi thực sự thuộc.
- **Phạm vi công việc:**
  1. Thiết kế/cập nhật bảng hoặc trạng thái `MistakeRecord` gắn chặt theo `questionId` cố định (ghi nhận số lần sai, lần sai gần nhất, trạng thái đang ôn / đã thuộc) và cập nhật hook lưu lịch sử ở `M5` để tự động đồng bộ vào Kho câu sai khi người dùng làm sai.
  2. Cài đặt `@tanstack/react-table` và xây dựng màn hình **Kho câu sai** (`features/mistakes/`):
     - Lọc câu sai theo Thư mục (đệ quy con), theo Tag, và sắp xếp (mới sai gần nhất / sai nhiều lần nhất).
     - Nút **"Ôn ngay các câu đang lọc"** -> mở phiên Quiz với đúng tập câu sai đó.
     - Cơ chế gỡ câu khỏi kho: tự động gỡ khi người dùng làm đúng lại (không dùng gợi ý, hoặc cấu hình rõ quy tắc gỡ) và nút thủ công **"Đánh dấu đã thuộc"**.
  3. Cập nhật Export/Restore (`M9`) để sao lưu cả dữ liệu Kho câu sai.
  4. Viết unit/integration test cho vòng đời 1 câu hỏi: làm sai -> vào kho -> sửa nội dung câu -> vẫn còn đúng câu đó trong kho -> làm đúng lại -> gỡ khỏi kho.
- **Module / File tác động:** `next-app/prisma/contract.prisma`, `next-app/features/mistakes/*`, `next-app/features/history/*`, `next-app/app/mistakes/*`, `next-app/tests/*`.
- **Điểm cần thiết kế trước khi code:** Quy tắc gỡ tự động khi ôn Kho câu sai (làm đúng *không dùng gợi ý* mới tự gỡ, còn làm đúng có xem gợi ý thì giữ lại trong kho để ôn tiếp).
- **Tiêu chí hoàn thành (DoD):**
  - Kho câu sai gom đúng, lọc chuẩn theo Thư mục/Tag, ôn lại và tự động/thủ công gỡ câu chính xác.
  - Sửa câu hỏi ở `M6` không làm mất bản ghi trong Kho câu sai.
  - `pnpm check` & integration test đạt 0 lỗi.
- **Handoff:** Bàn giao `M10` chờ con người nghiệm thu checklist.

#### `M11` — Hỗ trợ Hình ảnh Minh họa trong Câu hỏi & Giải thích
- **Mục tiêu:** Cho phép đính kèm và hiển thị rõ ràng hình ảnh minh họa (sơ đồ mạng, cấu trúc dữ liệu, hình minh họa Kanji...).
- **Phạm vi công việc:**
  1. Thiết kế cơ chế lưu trữ ảnh cục bộ ổn định cho môi trường local & Docker (thư mục mount volume riêng + Route Handler phục vụ ảnh an toàn, kiểm tra MIME type & giới hạn kích thước file).
  2. Tích hợp upload/chọn ảnh (kéo thả, chọn file hoặc dán ảnh từ clipboard `Ctrl+V`) trong màn hình chỉnh sửa câu hỏi (`M6`) cho cả phần câu hỏi và phần giải thích.
  3. Hiển thị hình ảnh đẹp, responsive trong màn hình làm bài (`M4`), màn hình Preview (`M3`) và Kho câu sai (`M10`), kèm hộp thoại click-to-zoom xem phóng to.
  4. Rà soát xử lý đường dẫn/trường `imageUrl` trong luồng Export/Backup (`M9`) và dọn file ảnh không còn tham chiếu (nếu cần).
- **Module / File tác động:** `docker-compose.yml` (volume ảnh nếu tách riêng), `next-app/app/api/uploads/*`, `next-app/features/editor/*`, `next-app/features/quiz/*`, `next-app/tests/*`.
- **Điểm cần thiết kế trước khi code:** Cách lưu trữ ảnh (file trên disk + volume Docker so với lưu đường dẫn trong DB) và chiến lược xử lý ảnh khi Export backup (giữ path tương đối + hướng dẫn kèm thư mục ảnh, hoặc nhúng data URL tùy dung lượng).
- **Tiêu chí hoàn thành (DoD):**
  - Đính kèm/dán ảnh và hiển thị mượt trên giao diện làm bài, phóng to xem rõ nét.
  - Từ chối file sai định dạng/quá dung lượng và không rò đường dẫn hệ thống (path traversal).
  - `pnpm check` & integration test đạt 0 lỗi.
- **Handoff:** Bàn giao `M11` chờ con người nghiệm thu checklist.

#### `M12` — Thống kê Học tập Cơ bản từ Dữ liệu Lịch sử
- **Mục tiêu:** Biến dữ liệu lịch sử đã âm thầm tích lũy từ Giai đoạn 1 thành góc nhìn trực quan phục vụ ôn tập.
- **Phạm vi công việc:**
  1. Xây dựng truy vấn tổng hợp trong `features/history/`:
     - Tổng số phiên làm bài, tổng số câu đã luyện, tỷ lệ *Đúng hoàn toàn* / *Đúng nhờ gợi ý* / *Sai*.
     - Lịch sử các phiên làm bài gần đây (hiển thị nguồn bộ đề/tổng hợp, thời gian, điểm số, phân tách 3 nhóm).
     - Điểm yếu cần ưu tiên ôn: các bộ đề hoặc Tag có tỷ lệ sai / dùng gợi ý cao nhất và số lượng câu hiện nằm trong Kho câu sai.
  2. Xây dựng trang Thống kê gọn gàng (dùng semantic token, biểu đồ nhẹ hoặc thanh tỷ lệ trực quan, không làm rối giao diện).
  3. Viết integration test kiểm tra độ chính xác của các chỉ số tổng hợp trên bộ dữ liệu mẫu.
- **Module / File tác động:** `next-app/features/history/*`, `next-app/app/stats/*` (hoặc trang Tổng quan), `next-app/tests/*`.
- **Điểm cần thiết kế trước khi code:** Phạm vi các thẻ chỉ số tối giản, hữu ích nhất (tránh vẽ biểu đồ rườm rà không có giá trị hành động).
- **Tiêu chí hoàn thành (DoD):**
  - Số liệu thống kê khớp 100% với lịch sử các phiên đã làm và Kho câu sai hiện tại.
  - Hiển thị trạng thái trống (empty state) lịch sự khi chưa có lịch sử.
  - `pnpm check`, `pnpm test:integration` & `pnpm build` đạt 0 lỗi.
- **Handoff:** Chốt hoàn thành **Giai đoạn 3**; chờ con người nghiệm thu mục `M12`.

---

### Giai đoạn 4: Mở rộng Dạng bài & Flashcard

#### `M13` — Mở rộng Dạng Câu hỏi (Nhiều đáp án, Điền từ, Đúng/Sai)
- **Mục tiêu:** Nâng cấp hệ thống từ trắc nghiệm 1 đáp án sang đa dạng bài tập mà vẫn tương thích ngược 100% với toàn bộ dữ liệu và file JSON cũ.
- **Phạm vi công việc:**
  1. Mở rộng `QuestionType` trong Prisma data contract (`SINGLE_CHOICE`, `MULTIPLE_CHOICE`, `FILL_BLANK`, `TRUE_FALSE`) và cấu trúc chấm điểm/đáp án tương ứng (kèm migration không phá vỡ dữ liệu cũ).
  2. Mở rộng Zod JSON schema (`M1`), Prompt mẫu và màn hình Preview (`M3`) hỗ trợ cả 4 loại câu hỏi (mặc định nếu thiếu trường `type` trong file JSON cũ thì tự hiểu là `SINGLE_CHOICE`).
  3. Mở rộng màn hình Editor (`M6`) cho phép tạo & sửa cả 4 dạng câu hỏi (ví dụ: nhiều đáp án đúng, danh sách đáp án chấp nhận + tùy chọn bỏ qua hoa/thường khi điền từ, Đúng/Sai).
  4. Mở rộng Quiz Renderer (`M4`/`M5`) giữ đúng tinh thần phản hồi tức thì, khóa câu khi sai, gợi ý có đánh dấu và giải thích chi tiết cho từng dạng bài mới.
  5. Cập nhật Export/Restore (`M9`) và Kho câu sai (`M10`) hỗ trợ đầy đủ 4 dạng bài.
  6. Viết unit test chấm điểm cho từng dạng bài mới + regression test xác nhận file JSON cũ từ `M1` vẫn import và chạy không lỗi.
- **Module / File tác động:** `next-app/prisma/contract.prisma`, `next-app/lib/quiz-json-schema.ts`, `next-app/lib/sample-prompt.ts`, `next-app/features/quiz/*`, `next-app/features/editor/*`, `next-app/features/import-export/*`, `next-app/tests/*`.
- **Điểm cần thiết kế trước khi code:** Quy tắc chấm câu **Chọn nhiều đáp án đúng** (phải bấm nút "Kiểm tra" sau khi tick nhiều ô, chấm đúng tuyệt đối) và quy tắc chuẩn hóa chuỗi cho **Điền từ vào chỗ trống** (trim khoảng trắng, hoa/thường, nhiều cách viết hợp lệ).
- **Tiêu chí hoàn thành (DoD):**
  - Cả 4 dạng câu hỏi đều Import, Preview, Sửa, Làm bài, Lưu lịch sử, Vào kho câu sai và Export mượt mà.
  - 100% bộ đề và file JSON cũ từ Giai đoạn 1–3 hoạt động bình thường không cần chỉnh sửa tay.
  - `pnpm check` & integration test đạt 0 lỗi.
- **Handoff:** Bàn giao `M13` chờ con người nghiệm thu checklist.

#### `M14` — Phân khu Flashcard Độc lập & Nghiệm thu Toàn hệ thống
- **Mục tiêu:** Xây dựng khu vực Flashcard tách biệt hoàn toàn với luồng trắc nghiệm và chạy kiểm thử toàn diện toàn bộ sản phẩm.
- **Phạm vi công việc:**
  1. Thiết kế mô hình dữ liệu Flashcard tách biệt trong Prisma (`FlashcardDeck`, `Flashcard`, có thể tổ chức thư mục/Tag riêng hoặc gắn phân khu độc lập theo định hướng `core_features_spec.md`) + chạy migration.
  2. Xây dựng module `features/flashcards/`:
     - Quản lý bộ thẻ (tạo/sửa/xóa bộ thẻ & từng thẻ mặt trước/mặt sau, hỗ trợ Markdown, tiếng Nhật và hình ảnh).
     - Import/Export JSON cho bộ thẻ Flashcard (kèm Prompt mẫu riêng cho Flashcard).
     - Màn hình học lật thẻ mượt mà (hỗ trợ phím tắt `Space` để lật, phím số để đánh giá mức độ nhớ / ôn lại).
  3. Cập nhật luồng Backup/Restore toàn bộ (`M9`) bao gồm cả dữ liệu phân khu Flashcard.
  4. Chạy tổng kiểm thử toàn hệ thống:
     - `pnpm check` (0 lỗi, rà soát cảnh báo R7 > 400 dòng).
     - `pnpm test:integration`
     - `pnpm build`
     - `pnpm test:e2e` (mở rộng phủ cả Flashcard và đa dạng bài)
     - `docker build -t gemini-quiz ./next-app` và kiểm tra khởi chạy thực tế bằng `docker compose up --build`.
- **Module / File tác động:** `next-app/prisma/contract.prisma`, `next-app/features/flashcards/*`, `next-app/app/flashcards/*`, `next-app/app/api/export/backup/*`, `next-app/e2e/*`, `next-app/tests/*`.
- **Điểm cần thiết kế trước khi code:** Mức độ lập lịch ôn tập cho Flashcard (đánh giá 3 mức đơn giản *Chưa nhớ / Mơ hồ / Đã nhớ* với lặp lại trong phiên hay áp dụng lịch SRS cơ bản theo ngày).
- **Tiêu chí hoàn thành (DoD):**
  - Phân khu Flashcard hoạt động độc lập, không làm rối thanh điều hướng trắc nghiệm.
  - Toàn bộ bộ kiểm thử (`pnpm check`, integration, build, E2E, Docker Compose) pass 100%.
- **Handoff:** Bàn giao `M14` — hoàn tất toàn bộ 4 Giai đoạn của `GeminiQuiz`.

---

## 4. Quy tắc Cập nhật Tài liệu trong Quá trình Thực thi
- Khi một Milestone chốt một thiết kế quan trọng (ví dụ chuẩn JSON cuối cùng hoặc cấu trúc bảng DB chính thức), AI có thể bổ sung tài liệu đặc tả phụ trong `docs/` (ví dụ `docs/database-schema.md`, `docs/json-format.md`) nếu người dùng đồng ý.
- Nếu cần thêm thư viện mới ngoài danh sách trong `docs/tech-stack.md`, AI **phải hỏi xác nhận trước** và cập nhật lại `docs/tech-stack.md` sau khi được duyệt.
