# AGENTS.md — Quy ước & Bản đồ Dự án (`GeminiQuiz`)

> File này được nạp tự động vào mọi phiên làm việc. Đọc đúng file cần thiết theo bảng điều hướng bên dưới; **không yêu cầu người dùng gửi lại system design**.

---

## 1. Nguyên tắc Làm việc & Giao tiếp

- **Ngôn ngữ:** Giao tiếp, lập kế hoạch và báo cáo bằng **Tiếng Việt** (giữ nguyên thuật ngữ kỹ thuật).
- **Làm từng Milestone một (`M0` → `M14`):** Chỉ triển khai duy nhất Milestone đang được giao trong `docs/ai-implementation-plan.md`. Không tự nhảy sang Milestone tiếp theo khi con người chưa duyệt.
- **Không tự đánh dấu checklist người dùng:** Không tự đổi `[ ]` thành `[x]` trong `docs/human-checklist.md`.
- **Hỏi lại khi có điểm mở:** Nếu Milestone có mục *"Điểm cần thiết kế trước khi code"* hoặc phát sinh thêm thư viện ngoài `docs/tech-stack.md`, đề xuất ngắn gọn để người dùng chốt trước khi code sâu.
- **Chống bịa (Anti-Hallucination):**
  - *Grounding trước khi code API mới:* Luôn đọc `.agents/skills/prisma-8/SKILL.md`, `npx shadcn@latest docs <component>` hoặc file `.d.ts` trong `node_modules` trước khi viết code Prisma 8 / Base UI — không đoán từ trí nhớ.
  - *Chứng cứ bằng lệnh thật:* Không khẳng định "đã pass / đã hoạt động" nếu chưa chạy thật lệnh xác minh (`pnpm check`, test, build...).
  - *Quy tắc 2 lần sửa (2-strike rule):* Sửa cùng một lỗi 2 lần vẫn fail thì dừng lại, đọc stack trace + `git diff` để xác định nguyên nhân gốc trước khi sửa tiếp.
  - *Self-Audit trước khi bàn giao:* Rà `git diff` đối chiếu `docs/core_features_spec.md` và `AGENTS.md`, đảm bảo không sót mock/hardcode hay package ngoài `docs/tech-stack.md`.
- **Cổng bàn giao bắt buộc:** Trước khi báo hoàn thành, phải chạy `pnpm check` trong `next-app/` đạt **0 lỗi** (và lệnh build/test riêng của Milestone nếu có).

---

## 2. Bản đồ Đọc nhanh theo Tác vụ (Single Source of Truth)

Mở đúng file liên quan thay vì tìm kiếm dàn trải:

| Khi cần biết... | Đọc trực tiếp file này |
| :--- | :--- |
| Chức năng & yêu cầu nghiệp vụ | `docs/core_features_spec.md` |
| Công nghệ, phiên bản, hạ tầng Docker/CI | `docs/tech-stack.md` |
| Phạm vi & DoD của từng Milestone | `docs/ai-implementation-plan.md` |
| Danh mục con người sẽ tự kiểm thử | `docs/human-checklist.md` |
| Thiết kế Database thực tế | `next-app/prisma/contract.prisma` & `next-app/prisma.config.ts` |
| Chuẩn JSON Import/Export & Prompt mẫu | `next-app/lib/quiz-json-schema.ts` & `next-app/lib/sample-prompt.ts` |
| Luật kiến trúc & UI cưỡng chế tự động | `next-app/scripts/check-rules.mjs` |
| Design tokens & màu sắc semantic | `next-app/app/globals.css` |
| Quy ước `cursor-pointer` & `FieldError` UI | `docs/ui-conventions.md` |

---

## 3. Cấu trúc Module Tự mô tả (`next-app/features/<domain>/`)

Ứng dụng Next.js nằm trong `next-app/`. Mỗi nghiệp vụ tự chứa trong một thư mục `features/<domain>/` (`folders`, `tags`, `import-export`, `quiz`, `editor`, `search`, `history`, `mistakes`, `flashcards`) với quy ước file thống nhất:

- `queries.ts` — Truy vấn đọc DB phía server (RSC / Route Handlers).
- `actions.ts` — Server Actions (`'use server'` ở dòng đầu, bắt buộc validate đầu vào bằng `zod`).
- `schemas.ts` — Zod schemas & kiểu dữ liệu dùng chung của domain.
- `components/*.tsx` — UI components của domain (giữ mỗi file ≤ 400 dòng).

---

## 4. Luật thép Kỹ thuật & Xử lý Xung đột Skills

Toàn bộ skills nằm tại `.agents/skills/` (khôi phục từ `skills-lock.json`). Khi làm việc, **các luật dưới đây ưu tiên cao hơn mặc định của từng skill**:

1. **Prisma ORM 8 (`8.x`) — PostgreSQL:**
   - Dự án dùng **Prisma ORM 8** (`prisma@8`, `@prisma/orm-postgres`, `prisma.config.ts`, `prisma/contract.prisma`, `prisma contract emit`).
   - Sau khi cài đặt trong `M0`, chạy `prisma skills sync` và **luôn tuân theo `.agents/skills/prisma-8/SKILL.md`** (cùng `prisma-orm-setup`).
   - **Không cài lại hoặc sử dụng** các skill dành cho Prisma 6/7 (`prisma-cli`, `prisma-client-api`, `prisma-database-setup`, `prisma-driver-adapter-implementation`, `prisma-upgrade-v7`).
2. **UI: `shadcn/ui` + `@base-ui/react` + Toast gốc Base UI:**
   - Dùng prop `render` của Base UI — **tuyệt đối không dùng `asChild`**.
   - Khi `render` chuyển `Button` hoặc trigger sang thẻ không phải `<button>` (như `<a>`, `<Link>`, `<span>`), bắt buộc thêm `nativeButton={false}`.
   - Dùng **Base UI `toast` (`toast.add()`)** qua `shadcn/ui` — **không cài hoặc dùng `sonner`**.
   - Ưu tiên primitives của shadcn (`FieldGroup`+`Field`, `Alert`, `Empty`, `Separator`, `Skeleton`, `Badge`) thay vì viết thẻ HTML/div thủ công.
   - Quy ước `cursor-pointer` cho `components/ui/` và giữ nguyên `FieldError` mặc định của shadcn/ui: xem `docs/ui-conventions.md`.
3. **Tailwind CSS v4 & Typography:**
   - Chỉ dùng semantic tokens trong `globals.css`; không dùng màu Tailwind raw (`bg-blue-500`...) và không dùng `dark:` color override.
   - Nếu skill `tailwind-4-docs` chưa chạy script sync docs snapshot, dùng trực tiếp fallback `references/gotchas.md` và `references/engineering-playbook.md` — không dừng giữa chừng để chờ sync.
   - Font chuẩn: `Noto Sans` (Việt/Latin), `Noto Sans JP` (tiếng Nhật), `Geist Mono` (code/CNTT).
4. **React 19 & Render Nội dung an toàn:**
   - Dùng API React 19: cấm `forwardRef`, cấm `useContext(` trực tiếp (dùng `use()`).
   - Mọi nội dung câu hỏi/giải thích Markdown render qua `react-markdown` + `remark-gfm`; **cấm `dangerouslySetInnerHTML`**.
5. **3 Bất biến Dữ liệu không được phá vỡ:**
   - Tách biệt hoàn toàn **Đề gốc** với **Dữ liệu học tập** (lịch sử, Kho câu sai).
   - Mỗi câu hỏi có **`id` cố định** (chỉnh sửa câu không làm mất liên kết lịch sử/Kho câu sai).
   - Luôn giữ trường **`type`** (mặc định `SINGLE_CHOICE`) và **`imageUrl`** (tùy chọn) tương thích ngược với file JSON cũ.
6. **Hạ tầng Local (tránh xung đột với `learn-kanji`):**
   - Docker PostgreSQL dùng host port `15433:5432` (volume `gemini_quiz_pgdata`); app container dùng `13001:3000`.
   - Integration test bắt buộc chạy trên `TEST_DATABASE_URL` tách biệt với `DATABASE_URL`.

---

## 5. Cổng Kiểm tra Tự động (`scripts/check-rules.mjs` trong `pnpm check`)

`pnpm check` chạy tuần tự kiểm tra contract Prisma 8, `tsc --noEmit`, `eslint`, `node scripts/check-rules.mjs` và `tsx --test`.

| Mã | Mức độ | Quy tắc cưỡng chế trong `scripts/check-rules.mjs` |
| :---: | :---: | :--- |
| **R1** | `ERROR` | Cấm `asChild`; yêu cầu `nativeButton={false}` khi `render` sang thẻ non-button (`<a`, `<Link`) |
| **R2** | `ERROR` | Cấm `space-x-*` / `space-y-*` (dùng `flex`/`grid` + `gap-*`) |
| **R3** | `ERROR` | Cấm thẻ HTML form/layout thuần (`<button>`, `<input>`, `<select>`, `<textarea>`, `<hr>`, `<table>`) ngoài `components/ui/` |
| **R4** | `ERROR` | Cấm màu Tailwind raw & `dark:` color override (dùng semantic tokens) |
| **R5** | `ERROR` | Cấm `forwardRef` và `useContext(` trực tiếp |
| **R6** | `ERROR` | Cấm `dangerouslySetInnerHTML` |
| **R7** | `WARN` | Cảnh báo file `.tsx` vượt ngưỡng **400 dòng** |
| **R8** | `ERROR` | **Boundary DB:** Cấm file `'use client'` hoặc `components/ui/` import lớp DB/Prisma (`@/lib/prisma`, `@prisma/orm-*`, `prisma/contract`) |
| **R9** | `ERROR` | **Boundary Module:** Cấm `features/<A>` import sâu vào nội bộ `features/<B>/components/*` |
| **R10** | `ERROR` | **Server Action Guard:** Mọi file `features/*/actions.ts` phải có `'use server'` ở đầu và import `zod` |
