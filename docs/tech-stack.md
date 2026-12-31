# Tài liệu Kiến trúc & Công nghệ Sử dụng (`GeminiQuiz`)

> **Ngày chốt:** 2026-12-30  
> **Phạm vi:** Workspace `p:\Nodejs\GeminiQuiz` (ứng dụng chính trong `next-app/`, cấu hình Docker và GitHub Actions CI).  
> **Tài liệu liên quan:** [core_features_spec.md](./core_features_spec.md)

---

## 1. Tổng quan Định hướng Kỹ thuật

**GeminiQuiz** là ứng dụng web chạy local phục vụ tự học cá nhân (tiếng Nhật, lý thuyết CNTT...), kế thừa nền tảng kỹ thuật ổn định từ dự án `learn-kanji` (**Next.js 16 + React 19 + TypeScript + Tailwind v4 + shadcn/ui + PostgreSQL + Docker**) đồng thời nâng cấp lên **Prisma ORM 8** và **Base UI Toast gốc** để khớp trọn vẹn với hệ sinh thái mới và tinh chỉnh riêng cho bài toán trắc nghiệm cá nhân:

- **Tập trung vào dữ liệu có cấu trúc & quan hệ chặt:** Cây thư mục đa cấp, hệ thống Tag nhiều-nhiều, tách biệt đề gốc với lịch sử làm bài và Kho câu sai.
- **Chuẩn hóa quy trình Import/Export JSON từ AI:** Dùng `zod` kiểm tra nghiêm ngặt cấu trúc JSON, chỉ rõ lỗi thiếu trường bắt buộc/tùy chọn ở màn hình Preview trước khi lưu.
- **Hiển thị tốt song song tiếng Nhật & lý thuyết CNTT:** Kết hợp Markdown renderer (`react-markdown` + `remark-gfm`) với bộ font `Noto Sans`, `Noto Sans JP` và `Geist Mono`.
- **Thiết kế mở theo 4 giai đoạn:** Đảm bảo tương thích ngược với file JSON cũ khi nâng cấp hình ảnh, nhiều dạng câu hỏi và phân khu Flashcard.

---

## 2. Tổng hợp Công nghệ & Thư viện

### 2.1 Runtime & Quản lý gói
| Thành phần | Công nghệ / Phiên bản mục tiêu | Vai trò & Nguồn cấu hình |
| :--- | :--- | :--- |
| Runtime | Node.js `v24.x` (Docker `node:24-alpine`, CI `node-version: 24`) | `next-app/Dockerfile`, `.github/workflows/ci.yml` |
| Package Manager | `pnpm 11.x` (lockfile `pnpm-lock.yaml`) | `next-app/pnpm-workspace.yaml`, `.github/workflows/ci.yml` |
| Allow builds | `sharp`, `unrs-resolver`, `esbuild` *(kiểm tra bổ sung nếu Prisma 8 cần)* | `next-app/pnpm-workspace.yaml` |

### 2.2 Framework & Ngôn ngữ (`next-app/package.json`)
| Thư viện | Phiên bản mục tiêu | Vai trò |
| :--- | :--- | :--- |
| `next` | `16.x` | App Router, Server Components, Server Actions, Route Handlers, `output: 'standalone'`, `optimizePackageImports: ['lucide-react']` |
| `react` / `react-dom` | `19.x` | UI runtime (quy ước dùng API React 19; không dùng `forwardRef` và `useContext(` trực tiếp) |
| `typescript` | `^5` | Kiểm tra kiểu tĩnh (`strict: true`, `target: ES2017`, `moduleResolution: bundler`, alias `@/*`) |

### 2.3 UI, Design System, Markdown & Typography
| Thư viện | Phiên bản mục tiêu | Vai trò trong GeminiQuiz |
| :--- | :--- | :--- |
| `tailwindcss` / `@tailwindcss/postcss` | `^4` | CSS utility-first & semantic tokens tại `next-app/app/globals.css` |
| `tw-animate-css` | `^1.4.0` | Hiệu ứng chuyển động nhẹ cho giao diện làm bài & dialog |
| `shadcn` (dev) | `^4.x` | CLI quản lý component UI (`style: base-rhea`, `baseColor: stone`, `cssVariables: true`, `rsc: true`) |
| `@base-ui/react` | `^1.x` | Primitives truy cập cho `components/ui/` (dùng prop `render` thay cho `asChild`) |
| `lucide-react` | `^1.x` | Bộ icon cho cây thư mục, Tag, gợi ý, đúng/sai, import/export |
| `class-variance-authority` | `^0.7.1` | Quản lý biến thể component (`cva`) |
| `cn` | `^0.5.x` | Ghép className Tailwind an toàn |
| `cmdk` | `^1.1.x` | Command palette cho tính năng **Tìm kiếm nhanh** tên bộ đề và Tag |
| `recharts` | `^3.8.x` | Thư viện biểu đồ nền cho `@shadcn/chart` (`components/ui/chart.tsx`), phục vụ biểu đồ hoạt động học tập 7/30 ngày trên trang Thống kê |
| Base UI `toast` (`shadcn/ui`) | Built-in `@base-ui/react` | Thông báo toast (`toast.add()`) theo đúng chuẩn Base UI cho shadcn/ui (copy prompt mẫu, lưu/sửa câu hỏi, import/export) — **không dùng `sonner`** |
| `next-themes` | `^0.4.6` | Chuyển đổi Light / Dark Mode |
| `react-markdown` + `remark-gfm` | Mới nhất | Render nội dung câu hỏi, đáp án, gợi ý và giải thích (in đậm, xuống dòng, danh sách, bảng, code block CNTT) an toàn |
| `next/font/google` | Built-in Next 16 | `Noto Sans` (`latin`, `vietnamese`), `Noto Sans JP` (Kanji/Kana sắc nét) và `Geist Mono` (`latin`, dùng cho code/thuật ngữ CNTT) |

### 2.4 Validation, Quản lý Dữ liệu & Bảng
| Thư viện | Phiên bản mục tiêu | Vai trò trong GeminiQuiz |
| :--- | :--- | :--- |
| `zod` | `^4.x` | Validate toàn bộ Server Actions, API Export/Import, và kiểm lỗi chi tiết từng câu hỏi ở màn hình **Preview Import JSON** |
| `@tanstack/react-table` | `^9.x` | Bảng lọc/sắp xếp/phân trang cho **Kho câu sai** và **Lịch sử làm bài** (Giai đoạn 3) |
| `@tanstack/react-query` *(tùy chọn)* | `^5.x` | Chỉ bổ sung khi cần cache/fetching phức tạp phía client; ưu tiên Server Components + Server Actions cho CRUD thông thường |

### 2.5 Cơ sở dữ liệu & ORM
| Thành phần | Phiên bản / Chi tiết | Vai trò |
| :--- | :--- | :--- |
| PostgreSQL | `postgres:16-alpine` hoặc `postgres:18-alpine` *(chốt theo yêu cầu capability của `prisma-8` trong `M0`; Docker host port đề xuất `15433:5432`)* | RDBMS chính, lưu trữ quan hệ cây thư mục, bộ đề, câu hỏi, Tag và dữ liệu học tập |
| `prisma` / `@prisma/orm-postgres` | `^8.0.x` | **Prisma ORM 8** (khởi tạo qua `prisma orm init --target postgres --authoring psl`, cấu hình tại `prisma.config.ts`, định nghĩa data contract tại `prisma/contract.prisma`, biên dịch bằng `prisma contract emit`, tự đồng bộ Agent Skill `prisma-8` qua `prisma skills sync`) |
| `dotenv` | `^17.x` / `^18.x` | Đọc biến môi trường (`DATABASE_URL`, `TEST_DATABASE_URL`) cho `prisma.config.ts` & scripts |

> [!NOTE]
> - Cổng host Docker đề xuất là `15433:5432` (DB) và `13001:3000` (App) với volume `gemini_quiz_pgdata` để có thể chạy song song trên máy local mà không xung đột với `learn-kanji` (`15432` / `13000`).
> - Vì dùng **Prisma ORM 8**, không dùng các gói legacy của Prisma 7 (`@prisma/client@7`, `@prisma/adapter-pg`, `@prisma/engines`) và luôn tham chiếu `.agents/skills/prisma-8/SKILL.md` sau khi chạy `prisma skills sync`.

**Định hướng ánh xạ Data Contract (`prisma/contract.prisma`) với `core_features_spec.md`:**
- **Phân cấp & Phân loại:** `Folder` (quan hệ tự tham chiếu `parentId` hỗ trợ lồng cấp không giới hạn), `QuizSet` (thuộc duy nhất một `Folder`), `Tag` và bảng nối `QuizSetTag` (nhiều-nhiều).
- **Nội dung Đề gốc (tách biệt với lịch sử):** `Question` có `id` cố định (UUID/CUID), trường `type` (mặc định `SINGLE_CHOICE`, sẵn sàng mở rộng `MULTIPLE_CHOICE`, `FILL_BLANK`, `TRUE_FALSE`), `hint` (tùy chọn), `imageUrl` (tùy chọn cho Giai đoạn 3), cùng danh sách phương án/giải thích chi tiết từng phương án.
- **Dữ liệu học tập:** `QuizAttempt` (lưu ngầm thời điểm, điểm số, bộ lọc/nguồn làm bài), `AttemptAnswer` (ghi nhận đáp án đã chọn, đúng/sai, có dùng gợi ý hay không) và bảng/trạng thái theo dõi **Kho câu sai** (`MistakeRecord`) gắn theo `questionId` cố định.

### 2.6 Testing, Lint & Chuẩn hóa Code (`devDependencies`)
| Thư viện / Script | Phiên bản mục tiêu | Vai trò |
| :--- | :--- | :--- |
| `tsx` | `^4.x` | Chạy TypeScript unit test (`tsx --test` qua `node:test`) và integration test (`tests/integration/*.integration.ts`) |
| `@playwright/test` | `^1.x` | E2E smoke test với Chromium (`e2e/smoke.spec.ts`) cho các luồng chính (Import -> Làm bài -> Tổng kết -> Ôn câu sai) |
| `eslint` / `eslint-config-next` | `^10` / `16.x` | Kiểm tra chất lượng mã & Core Web Vitals (bỏ qua `components/ui/**`, `generated/**`, `.next/**`) |
| `prettier` / `prettier-plugin-tailwindcss` | `^3.x` / `^0.8.x` | Format code (`semi: false`, `singleQuote: true`, `printWidth: 100`, `endOfLine: lf`, sắp xếp class cho `cn`/`cva`) |
| `scripts/check-rules.mjs` | Nội bộ | Kiểm tra tự động **10 quy tắc UI & System Design-as-Code** (R1–R6, R8–R10 ở mức **ERROR** chặn `pnpm check`; R7 ở mức **WARNING**):<br>- **R1 (`ERROR`):** Cấm `asChild`; yêu cầu `nativeButton={false}` khi `render` sang thẻ non-button (`<a`, `<Link`)<br>- **R2 (`ERROR`):** Cấm `space-[xy]-*` (dùng `flex`/`grid` + `gap-*`)<br>- **R3 (`ERROR`):** Cấm thẻ HTML form/layout thuần (`<button>`, `<input>`, `<select>`, `<textarea>`, `<hr>`, `<table>`) ngoài `components/ui/`<br>- **R4 (`ERROR`):** Cấm màu Tailwind raw & `dark:` color override (dùng semantic token)<br>- **R5 (`ERROR`):** Cấm `forwardRef` và `useContext(` trực tiếp<br>- **R6 (`ERROR`):** Cấm `dangerouslySetInnerHTML` (ép dùng `react-markdown`)<br>- **R7 (`WARN`):** Cảnh báo file `.tsx` vượt ngưỡng 400 dòng<br>- **R8 (`ERROR`):** **Boundary DB** — cấm `'use client'` hoặc `components/ui/` import lớp DB/Prisma<br>- **R9 (`ERROR`):** **Boundary Module** — cấm `features/<A>` import sâu vào `features/<B>/components/*`<br>- **R10 (`ERROR`):** **Server Action Guard** — mọi file `features/*/actions.ts` phải có `'use server'` ở đầu và import `zod` |
| Type defs | `@types/node`, `@types/react`, `@types/react-dom` | Định nghĩa kiểu TypeScript |

---

## 3. Cấu trúc Thư mục & Kiến trúc Module

Giữ nguyên bố cục `next-app/` tách biệt với cấu hình hạ tầng ở thư mục gốc:

```text
p:\Nodejs\GeminiQuiz\
├── AGENTS.md                      # Rule cứng Always-on cho AI (bản đồ đọc nhanh + luật thép)
├── docs/
│   ├── core_features_spec.md      # Đặc tả chức năng cốt lõi
│   ├── tech-stack.md              # Tài liệu kiến trúc & công nghệ (file này)
│   ├── ai-implementation-plan.md  # Kế hoạch triển khai theo Milestone cho AI
│   └── human-checklist.md         # Checklist nghiệm thu cho con người
├── .github/
│   └── workflows/
│       └── ci.yml                 # CI: quality, integration-e2e, docker-build
├── docker-compose.yml             # 2 service: db (PostgreSQL) & app
└── next-app/
    ├── Dockerfile                 # Multi-stage: base -> deps -> builder -> runner
    ├── prisma.config.ts           # Cấu hình Prisma ORM 8
    ├── prisma/
    │   ├── contract.prisma        # Data Contract GeminiQuiz (// use prisma-8)
    │   └── migrations/
    ├── scripts/
    │   └── check-rules.mjs        # Kiểm tra 10 quy tắc UI & System Design (R1–R10)
    ├── app/                       # Next.js App Router (pages, layouts, API routes)
    ├── components/
    │   └── ui/                    # shadcn/ui + Base UI primitives
    ├── features/                  # Tách module theo nghiệp vụ
    │   ├── folders/               # Cây thư mục đa cấp (CRUD, di chuyển)
    │   ├── tags/                  # Quản lý & lọc theo Tag
    │   ├── import-export/         # Import JSON, Copy Prompt mẫu, Preview kiểm lỗi, Export 3 cấp
    │   ├── quiz/                  # Màn hình làm bài kiểu Gemini, shuffle, hint, tổng kết
    │   ├── editor/                # Chỉnh sửa trực tiếp câu hỏi/đáp án/giải thích
    │   ├── search/                # Tìm kiếm nhanh (cmdk) & tạo phiên làm bài tổng hợp
    │   ├── history/               # Lưu ngầm lịch sử & thống kê cơ bản
    │   ├── mistakes/              # Kho câu sai & ôn tập trung
    │   └── flashcards/            # (Dự phòng Giai đoạn 4) Phân khu Flashcard tách biệt
    ├── lib/                       # Prisma client, Zod schemas, shuffle/quiz helpers
    ├── tests/                     # Unit & integration tests
    └── e2e/                       # Playwright smoke tests
```

**Nhóm Route Handlers (API) dự kiến:**
- `GET /api/export/set/[id]` — Xuất 1 bộ đề lẻ (JSON đề trắng).
- `GET /api/export/folder/[id]` — Xuất 1 nhánh thư mục (giữ nguyên cây thư mục con + bộ đề).
- `GET /api/export/backup` — Sao lưu toàn bộ dữ liệu (thư mục, bộ đề, Tag, lịch sử, kho câu sai).
- `POST /api/import/restore` — Khôi phục dữ liệu từ file backup JSON.

---

## 4. Hạ tầng Docker & CI/CD

| Thành phần | Thiết kế cho GeminiQuiz |
| :--- | :--- |
| **Docker Compose (`docker-compose.yml`)** | 2 service: `db` (`postgres:16-alpine` hoặc `postgres:18-alpine` theo capability Prisma 8, port `15433:5432`, volume `gemini_quiz_pgdata`, healthcheck `pg_isready`) và `app` (port `13001:3000`, `depends_on: db` healthy). |
| **Dockerfile (`next-app/Dockerfile`)** | Multi-stage (`base` → `deps` → `builder` → `runner`), cài tối giản `prisma@8` & runtime dependencies cần thiết cho bước migrate Prisma 8, khởi chạy migration rồi `node server.js`. |
| **GitHub Actions (`.github/workflows/ci.yml`)** | Trigger trên `push` (`main`, `master`), `pull_request`, `workflow_dispatch`. 3 job song song: `quality` (`pnpm check`), `integration-e2e` (PostgreSQL service + Playwright), và `docker-build`. |

---

## 5. Ánh xạ Công nghệ theo Lộ trình 4 Giai đoạn

Để giữ MVP gọn nhẹ nhưng không phải đập đi xây lại ở các giai đoạn sau:

| Giai đoạn (theo `core_features_spec.md`) | Thành phần kỹ thuật kích hoạt |
| :--- | :--- |
| **Giai đoạn 1: MVP (Xương sống & Làm bài)** | Next.js 16, React 19, Tailwind v4, shadcn/ui + Base UI (gồm Base UI `toast`), `react-markdown` + `remark-gfm`, Font `Noto Sans`/`Noto Sans JP`/`Geist Mono`, **Prisma ORM 8** + PostgreSQL (Docker), `zod` (Import + Preview), `next-themes`, `pnpm check` (R1–R10) + Unit Test. |
| **Giai đoạn 2: Sửa bài, Tag, Tìm kiếm, Tổng hợp & Export** | Kích hoạt `cmdk` cho tìm kiếm nhanh bộ đề/Tag; hoàn thiện truy vấn tổng hợp (đệ quy thư mục con + lọc Tag trên PostgreSQL); hoàn thiện 3 cấp Route Handlers Export JSON; bổ sung Playwright E2E. |
| **Giai đoạn 3: Kho câu sai, Hình ảnh & Thống kê** | Kích hoạt `@tanstack/react-table` cho Kho câu sai; bổ sung lưu trữ ảnh cục bộ (local volume/public upload) kết nối trường `imageUrl` đã chừa sẵn; khai thác bảng `QuizAttempt` cho thống kê cơ bản. |
| **Giai đoạn 4: Mở rộng Dạng bài & Flashcard** | Mở rộng enum `QuestionType` và renderer theo từng loại câu hỏi (nhiều đáp án, điền từ, đúng/sai); bổ sung module `features/flashcards/` tách biệt hoàn toàn với luồng Quiz. |

---

## 6. Cổng Kiểm tra Chất lượng & Quy trình Bảo trì

### 6.1 Lệnh kiểm tra chuẩn (chạy trong `next-app/`)
- **`pnpm check`** (chạy trước mỗi commit/PR):
  1. `pnpm check:prisma` (kiểm tra hợp lệ data contract Prisma 8 / `prisma contract emit`)
  2. `pnpm typecheck` (`tsc --noEmit`)
  3. `pnpm lint` (`eslint`)
  4. `pnpm check:rules` (`node scripts/check-rules.mjs` — R1–R6 & R8–R10 mức Error, R7 mức Warning)
  5. `pnpm test` (`tsx --test`)
- **Kiểm tra tích hợp & đóng gói** (chạy trước khi merge PR lớn hoặc release):
  1. `pnpm test:integration` (với `TEST_DATABASE_URL` tách biệt `DATABASE_URL`)
  2. `pnpm build` (standalone production build)
  3. `pnpm test:e2e` (Playwright Chromium smoke test)
  4. `docker build -t gemini-quiz ./next-app` (tại thư mục gốc)

### 6.2 Lịch trình bảo trì cơ bản
| Tần suất | Công việc chính |
| :--- | :--- |
| **Trước mỗi commit / PR** | Chạy `pnpm check` — yêu cầu 0 lỗi schema, type, lint, rules và 100% unit test pass. |
| **Hàng tuần (khi sử dụng thực tế)** | Xuất bản sao lưu toàn bộ qua `GET /api/export/backup` lưu ngoài repo; rà soát cảnh báo file `.tsx` > 400 dòng (R7). |
| **Hàng tháng** | Chạy `pnpm outdated` và `pnpm audit` để cập nhật các bản vá bảo mật cần thiết. |
