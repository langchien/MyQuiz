#!/usr/bin/env python3
"""
GeminiQuiz — Prompt & Workflow Launcher (Tkinter Desktop GUI)

Công cụ hỗ trợ chọn Milestone (M0–M14), xem gợi ý Model + Effort (mức suy luận)
+ Slash Command chuẩn của Antigravity, nhập ghi chú bổ sung và copy nhanh Prompt
vào clipboard để dán trực tiếp vào chat.

Chạy bằng lệnh:
    python scripts/prompt_launcher.py
"""

from __future__ import annotations

import ctypes
import re
import tkinter as tk
from dataclasses import dataclass
from pathlib import Path
from tkinter import ttk

ROOT_DIR = Path(__file__).resolve().parent.parent
CHECKLIST_PATH = ROOT_DIR / "docs" / "human-checklist.md"

SLASH_COMMANDS: list[tuple[str, str]] = [
    ("", "(Không gắn slash command)"),
    ("/plan", "/plan — Lập kế hoạch từng bước trước khi code"),
    ("/grill-me", "/grill-me — AI phỏng vấn chốt điểm mở thiết kế"),
    ("/goal", "/goal — Chạy xuyên suốt mục tiêu đã chốt rõ"),
    ("/browser", "/browser — Mở trình duyệt kiểm tra UI thực tế"),
    ("/compact", "/compact — Nén ngữ cảnh khi cuộc trò chuyện dài"),
    ("/boost", "/boost — Tư duy sâu & kiểm chứng đa góc độ"),
    ("/learn", "/learn — Lưu bài học/sửa lỗi cho phiên sau"),
]


@dataclass(frozen=True)
class StepRecommendation:
    model: str
    effort: str
    slash: str
    reason: str


@dataclass(frozen=True)
class MilestoneSpec:
    code: str
    phase: str
    title: str
    summary: str
    step1: StepRecommendation
    step2: StepRecommendation
    step3: StepRecommendation
    has_ui_check: bool = True


MILESTONES: list[MilestoneSpec] = [
    MilestoneSpec(
        code="M0",
        phase="GĐ 0: Nền tảng",
        title="Khởi tạo next-app/, Docker, Prisma 8 & pnpm check (R1–R10)",
        summary="Khởi tạo Next.js 16, Tailwind v4, shadcn Base UI + Base UI toast, Prisma 8 + prisma skills sync, Docker (15433/13001), CI và check-rules.mjs R1–R10.",
        step1=StepRecommendation("Gemini Neon", "Medium", "/plan", "Nhiều file cấu hình nền móng & cần đọc prisma-8/SKILL.md sau khi sync."),
        step2=StepRecommendation("Gemini Neon", "Medium", "", "Cài đặt và thiết lập tuần tự; có thể bật /goal nếu đã chốt hết thiết kế."),
        step3=StepRecommendation("Gemini Helium", "Medium", "", "Rà soát nhanh cấu hình, port Docker và kết quả pnpm check."),
    ),
    MilestoneSpec(
        code="M1",
        phase="GĐ 1: MVP",
        title="Database Contract (MVP), chuẩn JSON Import & Prompt mẫu",
        summary="Thiết kế prisma/contract.prisma (chừa type, imageUrl, id cố định, tách Đề gốc & Lịch sử), Zod validator JSON và Prompt mẫu cho Gemini.",
        step1=StepRecommendation("Gemini Neon", "High", "/grill-me", "Mốc kiến trúc lõi quyết định độ bền cho cả 4 giai đoạn — nên phỏng vấn chốt kỹ."),
        step2=StepRecommendation("Gemini Neon", "High", "", "Cần viết contract Prisma 8 + unit test Zod chính xác tuyệt đối."),
        step3=StepRecommendation("Gemini Helium", "High", "", "Kiểm tra lại tương thích ngược & các trường hợp biên của validator."),
        has_ui_check=False,
    ),
    MilestoneSpec(
        code="M2",
        phase="GĐ 1: MVP",
        title="Quản lý Cây Thư mục Đa cấp",
        summary="CRUD cây thư mục lồng cấp không giới hạn, di chuyển thư mục/bộ đề, chống vòng lặp cha-con và hiển thị tối giản trên Sidebar.",
        step1=StepRecommendation("Gemini Neon", "Medium", "/plan", "Chốt hành vi xóa thư mục có con và cấu trúc features/folders/."),
        step2=StepRecommendation("Gemini Neon", "Medium", "", "Triển khai CRUD + cây Sidebar + test chống vòng lặp."),
        step3=StepRecommendation("Gemini Helium", "Medium", "", "Soi git diff, kiểm tra R8–R10 và kích thước component <= 400 dòng."),
    ),
    MilestoneSpec(
        code="M3",
        phase="GĐ 1: MVP",
        title="Import JSON, Copy Prompt mẫu & Preview Kiểm lỗi",
        summary="Dán JSON (tự strip markdown fence) / tải file .json, nút Copy Prompt mẫu (Base UI toast), Preview phân loại lỗi chặn vs cảnh báo nhẹ.",
        step1=StepRecommendation("Gemini Neon", "Medium", "/plan", "Chốt luồng UX 2 tab Import + hiển thị lỗi/cảnh báo ở Preview."),
        step2=StepRecommendation("Gemini Neon", "Medium", "", "Triển khai features/import-export/ + transaction lưu Prisma 8."),
        step3=StepRecommendation("Gemini Helium", "Medium", "", "Kiểm tra thông báo lỗi tiếng Việt rõ ràng và không dùng sonner."),
    ),
    MilestoneSpec(
        code="M4",
        phase="GĐ 1: MVP",
        title="Trải nghiệm Làm bài Trắc nghiệm chuẩn Gemini",
        summary="Từng câu kèm thanh tiến độ, đảo đáp án A/B/C/D, bật/tắt đảo câu, Gợi ý có đánh dấu, khóa câu khi sai + giải thích từng phương án, Markdown.",
        step1=StepRecommendation("Gemini Neon", "High", "/grill-me", "Trải nghiệm cốt lõi của sản phẩm — cần chốt kỹ state machine, UX & phím tắt."),
        step2=StepRecommendation("Gemini Neon", "High", "", "Logic shuffle + state khóa câu + render Markdown tiếng Nhật/CNTT không lỗi."),
        step3=StepRecommendation("Gemini Helium", "High", "", "Rà soát edge-case trạng thái câu, kiểm tra Base UI & semantic tokens."),
    ),
    MilestoneSpec(
        code="M5",
        phase="GĐ 1: MVP",
        title="Màn hình Tổng kết, Làm lại nhanh, Lưu lịch sử & Chốt MVP",
        summary="Phân loại 3 nhóm (Đúng hoàn toàn / Dùng gợi ý / Sai), 3 nút làm lại nhanh, lưu ngầm lịch sử khi hoàn thành & E2E smoke test MVP.",
        step1=StepRecommendation("Gemini Neon", "Medium", "/plan", "Chốt công thức hiển thị điểm, chống double-submit lịch sử & kịch bản E2E."),
        step2=StepRecommendation("Gemini Neon", "Medium", "", "Hoàn thiện features/history/, Tổng kết, Playwright smoke & docker build."),
        step3=StepRecommendation("Gemini Helium", "Medium", "", "Đối chiếu trọn bộ Giai đoạn 1 trước khi chốt MVP."),
    ),
    MilestoneSpec(
        code="M6",
        phase="GĐ 2: Hằng ngày",
        title="Chỉnh sửa Trực tiếp Câu hỏi, Đáp án & Giải thích",
        summary="Sửa bộ đề/câu hỏi, thêm/xóa câu lẻ và nút 'Sửa nhanh câu này' ngay lúc đang làm bài; bảo toàn questionId cố định.",
        step1=StepRecommendation("Gemini Neon", "Medium", "/plan", "Chốt chính sách bảo toàn lịch sử khi sửa/xóa câu hỏi đã từng làm."),
        step2=StepRecommendation("Gemini Neon", "Medium", "", "Triển khai features/editor/ + modal sửa nhanh trong Quiz."),
        step3=StepRecommendation("Gemini Helium", "Medium", "", "Kiểm tra test bảo toàn questionId và độ dài component editor (R7)."),
    ),
    MilestoneSpec(
        code="M7",
        phase="GĐ 2: Hằng ngày",
        title="Hệ thống Tag & Sidebar 2 Phân khu Song song",
        summary="CRUD Tag, quan hệ nhiều-nhiều QuizSetTag, gắn Tag lúc Import/Sửa và hiển thị danh sách Tag song song cây thư mục.",
        step1=StepRecommendation("Gemini Neon", "Medium", "/plan", "Chốt quy tắc chuẩn hóa tên Tag (#, hoa/thường) và cập nhật contract.prisma."),
        step2=StepRecommendation("Gemini Neon", "Medium", "", "Triển khai features/tags/ + Sidebar 2 phân khu."),
        step3=StepRecommendation("Gemini Helium", "Medium", "", "Kiểm tra xóa Tag không làm xóa bộ đề và ranh giới module R9."),
    ),
    MilestoneSpec(
        code="M8",
        phase="GĐ 2: Hằng ngày",
        title="Tìm kiếm Nhanh (cmdk) & Làm bài Tổng hợp",
        summary="Command Palette (Ctrl+K) tìm tên bộ đề & Tag; sinh bài tổng hợp từ Thư mục cha (đệ quy con), Tag hoặc kết hợp cả hai + chọn số câu.",
        step1=StepRecommendation("Gemini Neon", "High", "/plan", "Truy vấn đệ quy cây thư mục + kết hợp lọc nhiều Tag (AND/OR) dễ sai biên."),
        step2=StepRecommendation("Gemini Neon", "High", "", "Triển khai features/search/ + tái sử dụng Quiz Engine."),
        step3=StepRecommendation("Gemini Helium", "High", "", "Kiểm tra test đệ quy nhiều cấp & tìm kiếm tiếng Việt/tiếng Nhật."),
    ),
    MilestoneSpec(
        code="M9",
        phase="GĐ 2: Hằng ngày",
        title="Export JSON 3 Cấp độ & Sao lưu / Khôi phục",
        summary="Xuất 1 bộ đề lẻ, xuất 1 nhánh thư mục, sao lưu toàn bộ (Backup) và Khôi phục (Restore) an toàn có schemaVersion.",
        step1=StepRecommendation("Gemini Neon", "High", "/plan", "Cần thiết kế kỹ schemaVersion, phân tách Đề gốc/Lịch sử và chế độ Restore an toàn."),
        step2=StepRecommendation("Gemini Neon", "High", "", "Triển khai 4 API Routes + integration test vòng lặp Export -> Restore."),
        step3=StepRecommendation("Gemini Helium", "High", "", "Kiểm tra bảo vệ dữ liệu lịch sử khi import đề trắng & E2E GĐ 2."),
    ),
    MilestoneSpec(
        code="M10",
        phase="GĐ 3: Thông minh",
        title="Kho Câu sai & Ôn tập Tập trung",
        summary="Tự gom câu sai theo questionId cố định, bảng @tanstack/react-table lọc theo Thư mục/Tag, ôn riêng và tự gỡ khi làm đúng lại.",
        step1=StepRecommendation("Gemini Neon", "Medium", "/grill-me", "Chốt quy tắc tự gỡ khỏi kho (đúng không gợi ý mới gỡ) & cập nhật Backup."),
        step2=StepRecommendation("Gemini Neon", "Medium", "", "Triển khai features/mistakes/ + tích hợp TanStack Table."),
        step3=StepRecommendation("Gemini Helium", "Medium", "", "Kiểm tra vòng đời: sai -> vào kho -> sửa chữ -> làm đúng -> gỡ kho."),
    ),
    MilestoneSpec(
        code="M11",
        phase="GĐ 3: Thông minh",
        title="Hình ảnh Minh họa trong Câu hỏi & Giải thích",
        summary="Upload/dán ảnh Ctrl+V cục bộ (volume Docker), phục vụ ảnh an toàn, hiển thị + zoom trong Quiz/Preview/Editor.",
        step1=StepRecommendation("Gemini Neon", "Medium", "/plan", "Chốt thư mục volume ảnh, bảo mật MIME/path traversal & cách đi cùng Backup."),
        step2=StepRecommendation("Gemini Neon", "Medium", "", "Triển khai API upload/serve ảnh + UI đính kèm & zoom."),
        step3=StepRecommendation("Gemini Helium", "Medium", "", "Kiểm tra chống path traversal, giới hạn dung lượng và khởi động lại Docker."),
    ),
    MilestoneSpec(
        code="M12",
        phase="GĐ 3: Thông minh",
        title="Thống kê Học tập Cơ bản từ Dữ liệu Lịch sử",
        summary="Tổng hợp số phiên, tỷ lệ Đúng/Gợi ý/Sai, danh sách điểm yếu theo bộ đề/Tag và trạng thái trống sạch sẽ.",
        step1=StepRecommendation("Gemini Neon", "Medium", "/plan", "Chốt các thẻ chỉ số tối giản, hữu ích nhất cho việc quyết định ôn gì tiếp."),
        step2=StepRecommendation("Gemini Neon", "Medium", "", "Triển khai truy vấn tổng hợp + trang Thống kê semantic tokens."),
        step3=StepRecommendation("Gemini Helium", "Medium", "", "Đối chiếu độ chính xác số liệu thống kê với dữ liệu DB thực tế."),
    ),
    MilestoneSpec(
        code="M13",
        phase="GĐ 4: Mở rộng",
        title="Mở rộng Dạng bài (Nhiều đáp án, Điền từ, Đúng/Sai)",
        summary="Nâng cấp QuestionType, Zod JSON, Prompt mẫu, Editor, Quiz Renderer & Kho câu sai hỗ trợ 4 dạng bài, 100% tương thích ngược JSON cũ.",
        step1=StepRecommendation("Gemini Neon", "High", "/plan", "Tác động diện rộng nhiều module — nên cân nhắc /boost nếu muốn kiểm chứng sâu."),
        step2=StepRecommendation("Gemini Neon", "High", "", "Cần đảm bảo regression test cho toàn bộ JSON cũ từ GĐ 1–3."),
        step3=StepRecommendation("Gemini Helium", "High", "", "Kiểm tra kỹ tương thích ngược và quy tắc chấm từng dạng bài mới."),
    ),
    MilestoneSpec(
        code="M14",
        phase="GĐ 4: Mở rộng",
        title="Phân khu Flashcard Độc lập & Nghiệm thu Toàn hệ thống",
        summary="Module features/flashcards/ tách biệt hoàn toàn (tạo/import/lật thẻ/đánh giá mức độ nhớ), gộp Backup và chạy toàn bộ test + Docker.",
        step1=StepRecommendation("Gemini Neon", "High", "/grill-me", "Chốt cơ chế ôn lặp thẻ (đơn giản trong phiên hay lịch SRS theo ngày)."),
        step2=StepRecommendation("Gemini Neon", "Medium", "", "Triển khai features/flashcards/ + tổng kiểm thử toàn hệ thống."),
        step3=StepRecommendation("Gemini Helium", "High", "", "Rà soát lần cuối pnpm check, E2E và docker compose up --build."),
    ),
]

STEP_OPTIONS: list[tuple[str, str]] = [
    ("step1", "Bước 1 — Thiết kế trước (chưa viết code)"),
    ("step2", "Bước 2 — Triển khai & Kiểm chứng"),
    ("step3", "Bước 3 — Rà soát git diff (Audit)"),
    ("browser", "Tiện ích — Kiểm thử UI thực tế (/browser)"),
    ("compact", "Tiện ích — Nén ngữ cảnh (/compact)"),
]


def load_approved_milestones(checklist_path: Path = CHECKLIST_PATH) -> set[str]:
    """Đọc docs/human-checklist.md để tìm các Milestone đã được con người tick duyệt."""
    approved: set[str] = set()
    if not checklist_path.exists():
        return approved
    content = checklist_path.read_text(encoding="utf-8")
    pattern = re.compile(r"-\s*\[[xX]\]\s*\*\*ĐÃ DUYỆT\s+`(M\d+)`")
    for match in pattern.finditer(content):
        approved.add(match.group(1))
    return approved


def get_recommendation(milestone: MilestoneSpec, step_key: str) -> StepRecommendation:
    if step_key == "step1":
        return milestone.step1
    if step_key == "step2":
        return milestone.step2
    if step_key == "step3":
        return milestone.step3
    if step_key == "browser":
        return StepRecommendation(
            model="Gemini Helium",
            effort="Medium",
            slash="/browser",
            reason="Mở trình duyệt kiểm tra trực tiếp giao diện trên localhost:3000 theo human-checklist.md.",
        )
    return StepRecommendation(
        model="Gemini Helium",
        effort="Medium",
        slash="/compact",
        reason="Nén lại ngữ cảnh cuộc trò chuyện khi Milestone kéo dài nhiều lượt debug.",
    )


def build_prompt(
    milestone: MilestoneSpec,
    step_key: str,
    slash_cmd: str,
    extra_notes: str,
    include_meta_header: bool = False,
) -> str:
    """Sinh nội dung prompt hoàn chỉnh theo Milestone, Bước, Slash command và ghi chú."""
    code = milestone.code
    rec = get_recommendation(milestone, step_key)

    if step_key == "step1":
        body = (
            f"Đọc {code} ({milestone.title}) trong docs/ai-implementation-plan.md và các skill/file liên quan "
            f"(đối chiếu AGENTS.md, docs/core_features_spec.md, docs/tech-stack.md).\n"
            f"Đề xuất thiết kế chi tiết: danh sách file cần tạo/sửa, schema/contract/type/action và các edge-case cần chốt.\n"
            f"CHƯA viết code cho đến khi tôi duyệt phương án."
        )
    elif step_key == "step2":
        body = (
            f"Chốt phương án thiết kế cho {code} ({milestone.title}).\n"
            f"Triển khai đầy đủ {code} theo AGENTS.md và docs/ai-implementation-plan.md, viết đầy đủ test "
            f"(happy path + edge-case) và chạy pnpm check đạt 0 lỗi (kèm lệnh build/test riêng của {code} nếu có) trước khi báo cáo.\n"
            f"Không tự đánh dấu checklist trong docs/human-checklist.md và không nhảy sang Milestone tiếp theo."
        )
    elif step_key == "step3":
        body = (
            f"Rà soát toàn bộ git diff của {code} ({milestone.title}) đối chiếu với docs/core_features_spec.md, "
            f"docs/tech-stack.md, AGENTS.md và mục {code} trong docs/human-checklist.md.\n"
            f"Kiểm tra kỹ xem có: (1) thiếu yêu cầu/edge-case nào không, (2) dữ liệu mock/hardcode hoặc log thừa không, "
            f"(3) package mới ngoài tech-stack.md không, (4) file .tsx nào vượt 400 dòng (R7) hoặc vi phạm R1–R10 không. Nếu không  có vấn đề gì xấu thì commit giúp tôi"
        )
    elif step_key == "browser":
        body = (
            f"Mở ứng dụng tại http://localhost:3000 và tự kiểm thử giao diện của {code} ({milestone.title}) "
            f"theo các kịch bản kiểm tra trong mục {code} của docs/human-checklist.md "
            f"(gồm cả Light/Dark mode và hiển thị tiếng Việt/Nhật/Markdown nếu có). Báo cáo chi tiết lỗi phát hiện nếu có."
        )
    else:
        body = (
            f"Tóm tắt gọn ngữ cảnh hiện tại của {code} ({milestone.title}): các quyết định thiết kế đã chốt, "
            f"các file đã sửa/tạo, lỗi còn tồn đọng và việc cần làm tiếp ngay sau đây."
        )

    parts: list[str] = []
    if include_meta_header:
        parts.append(f"[Gợi ý cấu hình Antigravity: Model = {rec.model} | Effort = {rec.effort}]")

    prefix = f"{slash_cmd.strip()} " if slash_cmd.strip() else ""
    parts.append(f"{prefix}{body}")

    cleaned_notes = extra_notes.strip()
    if cleaned_notes:
        parts.append(f"Ghi chú / Yêu cầu bổ sung của tôi:\n{cleaned_notes}")

    return "\n\n".join(parts)


class PromptLauncherApp:
    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.root.title("GeminiQuiz — Prompt & Workflow Launcher")
        self.root.geometry("1080x700")
        self.root.minsize(920, 620)

        self.approved: set[str] = load_approved_milestones()
        self.current_index: int = self._find_next_milestone_index()

        self.step_var = tk.StringVar(value="step1")
        self.use_slash_var = tk.BooleanVar(value=True)
        self.slash_label_var = tk.StringVar()
        self.include_meta_var = tk.BooleanVar(value=False)

        self.model_val_var = tk.StringVar()
        self.effort_val_var = tk.StringVar()
        self.reason_val_var = tk.StringVar()
        self.summary_val_var = tk.StringVar()
        self.status_var = tk.StringVar(value="Sẵn sàng — chọn Milestone và Bước rồi bấm Copy Prompt.")

        self._slash_label_to_cmd = {label: cmd for cmd, label in SLASH_COMMANDS}
        self._slash_cmd_to_label = {cmd: label for cmd, label in SLASH_COMMANDS}

        self._setup_style()
        self._build_ui()
        self._populate_milestones()
        self._select_milestone(self.current_index)

        self.root.bind("<Control-Shift-C>", lambda _e: self._copy_prompt())
        self.root.bind("<Control-Shift-c>", lambda _e: self._copy_prompt())

    def _find_next_milestone_index(self) -> int:
        for idx, item in enumerate(MILESTONES):
            if item.code not in self.approved:
                return idx
        return 0

    def _setup_style(self) -> None:
        style = ttk.Style(self.root)
        available = style.theme_names()
        if "vista" in available:
            style.theme_use("vista")
        elif "clam" in available:
            style.theme_use("clam")

        style.configure("Header.TLabel", font=("Segoe UI", 12, "bold"))
        style.configure("SubHeader.TLabel", font=("Segoe UI", 9, "bold"))
        style.configure("Badge.TLabel", font=("Segoe UI", 10, "bold"), foreground="#1d4ed8")
        style.configure("Effort.TLabel", font=("Segoe UI", 10, "bold"), foreground="#b45309")
        style.configure("Muted.TLabel", font=("Segoe UI", 9), foreground="#4b5563")
        style.configure("Primary.TButton", font=("Segoe UI", 10, "bold"), padding=(12, 6))

    def _build_ui(self) -> None:
        outer = ttk.Frame(self.root, padding=12)
        outer.pack(fill=tk.BOTH, expand=True)

        # Header bar
        header = ttk.Frame(outer)
        header.pack(fill=tk.X, pady=(0, 10))
        ttk.Label(header, text="GeminiQuiz — Bộ Tạo Prompt & Gợi Ý Model/Effort", style="Header.TLabel").pack(
            side=tk.LEFT
        )
        ttk.Button(header, text="↻ Cập nhật từ checklist", command=self._reload_checklist).pack(side=tk.RIGHT)

        # Main PanedWindow
        paned = ttk.PanedWindow(outer, orient=tk.HORIZONTAL)
        paned.pack(fill=tk.BOTH, expand=True)

        # Left column: Milestone list
        left = ttk.LabelFrame(paned, text="Danh sách Milestone (M0 → M14)", padding=8)
        paned.add(left, weight=1)

        list_container = ttk.Frame(left)
        list_container.pack(fill=tk.BOTH, expand=True)

        self.milestone_listbox = tk.Listbox(
            list_container,
            font=("Segoe UI", 9),
            activestyle="none",
            exportselection=False,
            selectbackground="#2563eb",
            selectforeground="#ffffff",
            width=36,
        )
        scrollbar = ttk.Scrollbar(list_container, orient=tk.VERTICAL, command=self.milestone_listbox.yview)
        self.milestone_listbox.configure(yscrollcommand=scrollbar.set)
        self.milestone_listbox.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        scrollbar.pack(side=tk.RIGHT, fill=tk.Y)
        self.milestone_listbox.bind("<<ListboxSelect>>", self._on_milestone_select)

        ttk.Label(
            left,
            text="Mẹo: [✓] tự đọc từ dòng ĐÃ DUYỆT trong docs/human-checklist.md",
            style="Muted.TLabel",
            wraplength=260,
        ).pack(fill=tk.X, pady=(6, 0))

        # Right column: Controls + Preview
        right = ttk.Frame(paned, padding=(10, 0, 0, 0))
        paned.add(right, weight=3)

        # 1. Recommendation card
        rec_card = ttk.LabelFrame(right, text="Gợi ý Model, Effort & Tóm tắt Milestone", padding=10)
        rec_card.pack(fill=tk.X, pady=(0, 8))

        rec_row = ttk.Frame(rec_card)
        rec_row.pack(fill=tk.X)
        ttk.Label(rec_row, text="Model:", style="SubHeader.TLabel").pack(side=tk.LEFT)
        ttk.Label(rec_row, textvariable=self.model_val_var, style="Badge.TLabel").pack(side=tk.LEFT, padx=(4, 16))
        ttk.Label(rec_row, text="Effort:", style="SubHeader.TLabel").pack(side=tk.LEFT)
        ttk.Label(rec_row, textvariable=self.effort_val_var, style="Effort.TLabel").pack(side=tk.LEFT, padx=(4, 16))
        ttk.Button(rec_row, text="📋 Copy Model & Effort", command=self._copy_model_effort).pack(side=tk.RIGHT)

        ttk.Label(rec_card, textvariable=self.reason_val_var, style="Muted.TLabel", wraplength=660).pack(
            fill=tk.X, pady=(6, 4)
        )
        ttk.Label(rec_card, textvariable=self.summary_val_var, wraplength=660).pack(fill=tk.X)

        # 2. Step & Slash command controls
        ctrl_card = ttk.LabelFrame(right, text="Chọn Bước & Slash Command", padding=10)
        ctrl_card.pack(fill=tk.X, pady=(0, 8))

        step_row = ttk.Frame(ctrl_card)
        step_row.pack(fill=tk.X, pady=(0, 8))
        for key, label in STEP_OPTIONS[:3]:
            ttk.Radiobutton(
                step_row,
                text=label,
                value=key,
                variable=self.step_var,
                command=self._on_step_changed,
            ).pack(side=tk.LEFT, padx=(0, 12))

        util_row = ttk.Frame(ctrl_card)
        util_row.pack(fill=tk.X, pady=(0, 8))
        for key, label in STEP_OPTIONS[3:]:
            ttk.Radiobutton(
                util_row,
                text=label,
                value=key,
                variable=self.step_var,
                command=self._on_step_changed,
            ).pack(side=tk.LEFT, padx=(0, 12))

        slash_row = ttk.Frame(ctrl_card)
        slash_row.pack(fill=tk.X)
        ttk.Checkbutton(
            slash_row,
            text="Gắn Slash Command:",
            variable=self.use_slash_var,
            command=self._refresh_prompt,
        ).pack(side=tk.LEFT)

        self.slash_combo = ttk.Combobox(
            slash_row,
            textvariable=self.slash_label_var,
            values=[label for _cmd, label in SLASH_COMMANDS],
            state="readonly",
            width=44,
        )
        self.slash_combo.pack(side=tk.LEFT, padx=(8, 12))
        self.slash_combo.bind("<<ComboboxSelected>>", lambda _e: self._refresh_prompt())

        ttk.Checkbutton(
            slash_row,
            text="Kèm ghi chú Model/Effort trong prompt",
            variable=self.include_meta_var,
            command=self._refresh_prompt,
        ).pack(side=tk.LEFT)

        # 3. Extra user notes
        notes_card = ttk.LabelFrame(right, text="Tóm tắt / Ghi chú bổ sung (tùy chọn — tự ghép vào cuối prompt)", padding=8)
        notes_card.pack(fill=tk.X, pady=(0, 8))

        self.notes_text = tk.Text(notes_card, height=3, font=("Segoe UI", 9), wrap=tk.WORD)
        self.notes_text.pack(fill=tk.X)
        self.notes_text.bind("<KeyRelease>", lambda _e: self._refresh_prompt())

        # 4. Prompt preview (editable)
        preview_card = ttk.LabelFrame(right, text="Prompt sẵn sàng copy (có thể chỉnh sửa trực tiếp)", padding=8)
        preview_card.pack(fill=tk.BOTH, expand=True, pady=(0, 8))

        preview_container = ttk.Frame(preview_card)
        preview_container.pack(fill=tk.BOTH, expand=True)

        self.prompt_text = tk.Text(preview_container, font=("Consolas", 10), wrap=tk.WORD)
        prompt_scroll = ttk.Scrollbar(preview_container, orient=tk.VERTICAL, command=self.prompt_text.yview)
        self.prompt_text.configure(yscrollcommand=prompt_scroll.set)
        self.prompt_text.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        prompt_scroll.pack(side=tk.RIGHT, fill=tk.Y)

        # 5. Action buttons & status
        actions = ttk.Frame(right)
        actions.pack(fill=tk.X)

        ttk.Button(actions, text="📋 Copy Prompt (Ctrl+Shift+C)", style="Primary.TButton", command=self._copy_prompt).pack(
            side=tk.LEFT
        )
        ttk.Button(actions, text="↺ Reset Prompt", command=self._refresh_prompt).pack(side=tk.LEFT, padx=(8, 0))
        ttk.Button(actions, text="Xóa ghi chú", command=self._clear_notes).pack(side=tk.LEFT, padx=(8, 0))
        ttk.Label(actions, textvariable=self.status_var, style="Muted.TLabel").pack(side=tk.RIGHT)

    def _populate_milestones(self) -> None:
        self.milestone_listbox.delete(0, tk.END)
        for item in MILESTONES:
            mark = "✓" if item.code in self.approved else " "
            self.milestone_listbox.insert(tk.END, f"[{mark}] {item.code} ({item.phase}) — {item.title}")

    def _select_milestone(self, index: int) -> None:
        self.current_index = max(0, min(index, len(MILESTONES) - 1))
        self.milestone_listbox.selection_clear(0, tk.END)
        self.milestone_listbox.selection_set(self.current_index)
        self.milestone_listbox.see(self.current_index)
        self._apply_defaults_for_selection()

    def _on_milestone_select(self, _event: tk.Event[tk.Listbox]) -> None:
        selection = self.milestone_listbox.curselection()
        if not selection:
            return
        self.current_index = int(selection[0])
        self._apply_defaults_for_selection()

    def _on_step_changed(self) -> None:
        self._apply_defaults_for_selection()

    def _apply_defaults_for_selection(self) -> None:
        milestone = MILESTONES[self.current_index]
        step_key = self.step_var.get()
        rec = get_recommendation(milestone, step_key)

        self.model_val_var.set(rec.model)
        self.effort_val_var.set(rec.effort)
        self.reason_val_var.set(f"Lý do gợi ý: {rec.reason}")
        self.summary_val_var.set(f"Phạm vi {milestone.code}: {milestone.summary}")

        default_label = self._slash_cmd_to_label.get(rec.slash, SLASH_COMMANDS[0][1])
        self.slash_label_var.set(default_label)
        self.use_slash_var.set(bool(rec.slash))

        self._refresh_prompt()

    def _refresh_prompt(self) -> None:
        milestone = MILESTONES[self.current_index]
        step_key = self.step_var.get()
        selected_slash = (
            self._slash_label_to_cmd.get(self.slash_label_var.get(), "") if self.use_slash_var.get() else ""
        )
        notes = self.notes_text.get("1.0", tk.END)
        prompt = build_prompt(
            milestone=milestone,
            step_key=step_key,
            slash_cmd=selected_slash,
            extra_notes=notes,
            include_meta_header=self.include_meta_var.get(),
        )
        self.prompt_text.delete("1.0", tk.END)
        self.prompt_text.insert("1.0", prompt)

    def _clear_notes(self) -> None:
        self.notes_text.delete("1.0", tk.END)
        self._refresh_prompt()
        self.status_var.set("Đã xóa ghi chú bổ sung.")

    def _reload_checklist(self) -> None:
        self.approved = load_approved_milestones()
        self._populate_milestones()
        self._select_milestone(self._find_next_milestone_index())
        self.status_var.set(f"Đã cập nhật tiến độ: {len(self.approved)}/{len(MILESTONES)} Milestone đã duyệt.")

    def _copy_to_clipboard(self, text: str, feedback: str) -> None:
        self.root.clipboard_clear()
        self.root.clipboard_append(text)
        self.root.update()
        self.status_var.set(feedback)

    def _copy_prompt(self) -> None:
        content = self.prompt_text.get("1.0", tk.END).strip()
        if not content:
            self.status_var.set("Prompt đang trống.")
            return
        milestone = MILESTONES[self.current_index]
        self._copy_to_clipboard(content, f"✓ Đã copy Prompt cho {milestone.code} ({len(content)} ký tự).")

    def _copy_model_effort(self) -> None:
        milestone = MILESTONES[self.current_index]
        text = f"{milestone.code} | Model: {self.model_val_var.get()} | Effort: {self.effort_val_var.get()}"
        self._copy_to_clipboard(text, f"✓ Đã copy: {text}")


def main() -> None:
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(1)
    except Exception:
        pass

    root = tk.Tk()
    PromptLauncherApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()
