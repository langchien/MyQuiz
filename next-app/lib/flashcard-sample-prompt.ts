import type { SamplePromptPreset, SamplePromptPresetId } from './sample-prompt'

const SHARED_FLASHCARD_JSON_RULES = `QUY TẮC BẮT BUỘC VỀ ĐỊNH DẠNG ĐẦU RA:
1. CHỈ trả về DUY NHẤT một khối mã \`\`\`json ... \`\`\` hợp lệ. KHÔNG viết lời chào, giải thích mở đầu hay kết luận bên ngoài khối JSON.
2. Cấu trúc JSON phải tuân thủ chính xác các khóa sau:
   - "exportType" (khuyến nghị, chuỗi): Đặt giá trị cố định là "flashcard_deck".
   - "title" (bắt buộc, chuỗi): Tên bộ thẻ Flashcard ngắn gọn, rõ chủ đề.
   - "description" (tùy chọn, chuỗi): Mô tả ngắn phạm vi ôn tập.
   - "tags" (tùy chọn, mảng chuỗi): 1–3 thẻ phân loại ngắn gọn không cần dấu # (ví dụ: ["kanji-n4", "tu-vung"]).
   - "cards" (bắt buộc, mảng): Danh sách các thẻ Flashcard (mỗi thẻ ôn đúng 1 ý / 1 từ / 1 khái niệm cốt lõi).
3. Mỗi phần tử trong "cards" gồm các trường:
   - "front" (bắt buộc, chuỗi): Mặt trước — câu hỏi ngắn, từ khóa, chữ Kanji hoặc tình huống gợi nhớ (hỗ trợ Markdown: **in đậm**, \`code\`, xuống dòng \\n).
   - "hint" (tùy chọn, chuỗi): Gợi ý ngắn giúp người học tự nhớ lại trước khi lật thẻ, TUYỆT ĐỐI KHÔNG tiết lộ trực tiếp đáp án ở mặt sau.
   - "back" (bắt buộc, chuỗi): Mặt sau — đáp án rõ ràng, súc tích kèm giải thích ngắn, ví dụ ngữ cảnh hoặc quy tắc ghi nhớ bằng Markdown.
4. Đảm bảo JSON hợp lệ 100% (escape đúng dấu ngoặc kép \\" và xuống dòng \\n trong chuỗi, không có dấu phẩy thừa ở phần tử cuối).
5. Thiết kế thẻ theo nguyên tắc Active Recall: mặt trước cô đọng, mặt sau dễ quét mắt nhanh trong 3–5 giây.`

const FLASHCARD_GENERAL_PROMPT = `Bạn là trợ lý thiết kế bộ thẻ Flashcard chuẩn Active Recall phục vụ tự học hằng ngày.
Hãy tạo [SỐ THẺ, VD: 15] thẻ Flashcard chất lượng cao về chủ đề / tài liệu sau:

[DÁN CHỦ ĐỀ HOẶC NỘI DUNG TÀI LIỆU CỦA BẠN VÀO ĐÂY]

${SHARED_FLASHCARD_JSON_RULES}

VÍ DỤ MẪU ĐÚNG ĐỊNH DẠNG:
\`\`\`json
{
  "exportType": "flashcard_deck",
  "title": "Thuật ngữ HTTP & Bảo mật Web cơ bản",
  "description": "Ghi nhớ nhanh mã trạng thái HTTP, header và cơ chế xác thực phổ biến",
  "tags": ["http", "web"],
  "cards": [
    {
      "front": "Phân biệt nhanh mã trạng thái HTTP \`401\` và \`403\`?",
      "hint": "Một mã về danh tính (Authentication), một mã về quyền hạn (Authorization).",
      "back": "- **401 Unauthorized**: Chưa xác thực danh tính hợp lệ (thiếu hoặc sai token/cookie).\\n- **403 Forbidden**: Đã biết danh tính nhưng **không đủ quyền** truy cập tài nguyên."
    },
    {
      "front": "Tính chất **Idempotent** trong REST API nghĩa là gì?",
      "hint": "Liên quan tới kết quả trạng thái máy chủ khi gọi lặp lại cùng một yêu cầu.",
      "back": "Gọi lặp lại cùng một yêu cầu nhiều lần tạo ra **trạng thái tài nguyên tương đương** với việc gọi 1 lần.\\n\\n- Idempotent: \`GET\`, \`PUT\`, \`DELETE\`\\n- Thường không idempotent: \`POST\`"
    }
  ]
}
\`\`\``

const FLASHCARD_JAPANESE_PROMPT = `Bạn là giáo viên tiếng Nhật thiết kế bộ thẻ Flashcard (Kanji, từ vựng, mẫu ngữ pháp) theo nguyên tắc Active Recall.
Hãy tạo [SỐ THẺ, VD: 15] thẻ Flashcard tiếng Nhật trình độ [TRÌNH ĐỘ, VD: JLPT N4 / N3] cho nội dung sau:

[DÁN DANH SÁCH KANJI / TỪ VỰNG / MẪU NGỮ PHÁP VÀO ĐÂY]

YÊU CẦU CHUYÊN BIỆT CHO TIẾNG NHẬT:
- Ở mặt trước ("front"): ghi từ vựng/Kanji/mẫu câu rõ ràng, **KHÔNG gắn Furigana** cạnh chữ Kanji đang cần luyện nhớ cách đọc.
- Ở "hint": có thể gợi ý âm Hán-Việt, bộ thủ hoặc sắc thái ngữ pháp (không tiết lộ thẳng cách đọc Hiragana nếu thẻ đang hỏi cách đọc).
- Ở mặt sau ("back"): trình bày gọn đẹp bằng Markdown gồm: **Cách đọc Hiragana**, **Âm Hán-Việt** (nếu có Kanji), **Nghĩa tiếng Việt**, và **1 câu ví dụ tự nhiên kèm dịch nghĩa**.

${SHARED_FLASHCARD_JSON_RULES}

VÍ DỤ MẪU ĐÚNG ĐỊNH DẠNG:
\`\`\`json
{
  "exportType": "flashcard_deck",
  "title": "Từ vựng Kanji N4 — Chủ đề Di chuyển",
  "description": "Luyện nhớ mặt chữ, biến âm và ngữ cảnh sử dụng thực tế",
  "tags": ["kanji-n4", "tu-vung-n4"],
  "cards": [
    {
      "front": "**出発**\\n\\nĐọc và nêu nghĩa tiếng Việt?",
      "hint": "Hán-Việt: XUẤT PHÁT (chú ý biến âm âm ngắt っ + hàng は).",
      "back": "**しゅっぱつ** — Khởi hành, xuất phát\\n\\n- Cấu tạo: 出（しゅつ）+ 発（はつ）→ しゅっぱつ\\n- Ví dụ: 明日、朝早く**出発**します。*(Ngày mai tôi sẽ khởi hành từ sáng sớm.)*"
    },
    {
      "front": "Mẫu ngữ pháp **〜てみる** mang sắc thái gì?",
      "hint": "Kết hợp thể て của động từ với みる (nhìn/thử).",
      "back": "**Làm thử xem sao**\\n\\n- Cách chia: \`V-て + みる\`\\n- Ví dụ: この料理を食べて**みました**。*(Tôi đã ăn thử món này xem sao.)*"
    }
  ]
}
\`\`\``

const FLASHCARD_IT_PROMPT = `Bạn là giảng viên Công nghệ Thông tin thiết kế bộ thẻ Flashcard ôn tập kiến thức cốt lõi (Mạng máy tính, Hệ điều hành, CSDL, Giải thuật, Kiến trúc phần mềm).
Hãy tạo [SỐ THẺ, VD: 15] thẻ Flashcard cô đọng về chủ đề / ghi chú CNTT sau:

[DÁN CHỦ ĐỀ HOẶC GHI CHÚ MÔN HỌC CNTT VÀO ĐÂY]

YÊU CẦU CHUYÊN BIỆT CHO LÝ THUYẾT CNTT:
- Mỗi thẻ tập trung đúng 1 khái niệm, lệnh, độ phức tạp Big-O, cơ chế hoạt động hoặc sự đánh đổi (trade-off).
- Sử dụng Markdown chuẩn: **in đậm** ý chính, \`inline code\` cho lệnh/hàm/thuật ngữ, và danh sách gạch đầu dòng ngắn gọn ở mặt sau để dễ đọc lại nhanh.

${SHARED_FLASHCARD_JSON_RULES}

VÍ DỤ MẪU ĐÚNG ĐỊNH DẠNG:
\`\`\`json
{
  "exportType": "flashcard_deck",
  "title": "PostgreSQL — Index & Truy vấn cốt lõi",
  "description": "Ghi nhớ loại Index, nguyên tắc chọn Index và lệnh phân tích hiệu năng",
  "tags": ["postgresql", "indexing"],
  "cards": [
    {
      "front": "Khi nào nên chọn **GIN Index** thay cho **B-Tree Index** trong PostgreSQL?",
      "hint": "Nghĩ về kiểu dữ liệu chứa nhiều phần tử bên trong một cột.",
      "back": "Dùng **GIN (Generalized Inverted Index)** khi cần tìm kiếm phần tử con bên trong giá trị phức hợp:\\n\\n- Cột \`jsonb\` (toán tử \`@>\`, \`?\`)\\n- Cột mảng (\`text[]\`, \`uuid[]\`)\\n- Full-text search (\`tsvector\`)"
    },
    {
      "front": "Khác biệt giữa \`EXPLAIN\` và \`EXPLAIN ANALYZE\` trong PostgreSQL?",
      "hint": "Một lệnh chỉ dự đoán, một lệnh chạy thật.",
      "back": "- \`EXPLAIN\`: Chỉ hiển thị **kế hoạch dự kiến** của planner (không thực thi câu lệnh).\\n- \`EXPLAIN ANALYZE\`: **Thực thi thật** câu lệnh và báo cáo thêm thời gian thực tế, số dòng thực tế."
    }
  ]
}
\`\`\``

export const FLASHCARD_SAMPLE_PROMPT_PRESETS: readonly SamplePromptPreset[] = [
  {
    id: 'general',
    label: 'Đa năng (Mặc định)',
    description: 'Tạo thẻ Flashcard chuẩn Active Recall (mặt trước, gợi ý, mặt sau Markdown).',
    prompt: FLASHCARD_GENERAL_PROMPT,
  },
  {
    id: 'japanese',
    label: 'Tiếng Nhật (Kanji / Từ vựng / Ngữ pháp)',
    description: 'Tối ưu luyện nhớ Kanji & mẫu câu: không lộ Furigana ở mặt trước, đủ Hán-Việt & ví dụ.',
    prompt: FLASHCARD_JAPANESE_PROMPT,
  },
  {
    id: 'it',
    label: 'Lý thuyết CNTT (Code / Hệ thống / CSDL)',
    description: 'Cô đọng khái niệm, lệnh, độ phức tạp và trade-off bằng Markdown & inline code.',
    prompt: FLASHCARD_IT_PROMPT,
  },
] as const

export function getFlashcardSamplePromptPreset(id: SamplePromptPresetId): SamplePromptPreset {
  const found = FLASHCARD_SAMPLE_PROMPT_PRESETS.find((preset) => preset.id === id)
  return found ?? FLASHCARD_SAMPLE_PROMPT_PRESETS[0]
}
