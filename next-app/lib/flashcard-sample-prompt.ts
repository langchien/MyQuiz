import type { SamplePromptPreset, SamplePromptPresetId } from './sample-prompt'

function buildSharedFlashcardJsonRules(tagExample: string): string {
  return `QUY TẮC BẮT BUỘC VỀ ĐỊNH DẠNG ĐẦU RA:
1. CHỈ trả về DUY NHẤT một khối mã \`\`\`json ... \`\`\` hợp lệ. KHÔNG viết lời chào, giải thích mở đầu hay kết luận bên ngoài khối JSON.
2. Cấu trúc JSON phải tuân thủ chính xác các khóa sau:
   - "exportType" (bắt buộc khuyến nghị, chuỗi): Đặt giá trị cố định là "flashcard_deck".
   - "title" (bắt buộc, chuỗi): Tên bộ thẻ Flashcard ngắn gọn, rõ chủ đề.
   - "description" (tùy chọn, chuỗi): Mô tả ngắn phạm vi ôn tập.
   - "tags" (tùy chọn, mảng chuỗi): 1–3 thẻ phân loại ngắn gọn dạng kebab-case không dấu, không cần dấu # (ví dụ: ${tagExample}).
   - "cards" (bắt buộc, mảng): Danh sách các thẻ Flashcard (mỗi thẻ ôn đúng 1 ý / 1 từ / 1 khái niệm cốt lõi).
3. Mỗi phần tử trong "cards" gồm các trường:
   - "front" (bắt buộc, chuỗi): Mặt trước — câu hỏi ngắn, từ khóa, chữ Kanji hoặc tình huống gợi nhớ (hỗ trợ Markdown: **in đậm**, \`code\`, xuống dòng \\n).
   - "hint" (tùy chọn, chuỗi): Gợi ý ngắn giúp người học tự nhớ lại trước khi lật thẻ, TUYỆT ĐỐI KHÔNG tiết lộ trực tiếp đáp án ở mặt sau.
   - "back" (bắt buộc, chuỗi): Mặt sau — đáp án rõ ràng, súc tích kèm giải thích ngắn, ví dụ ngữ cảnh hoặc quy tắc ghi nhớ bằng Markdown.
4. Đảm bảo JSON hợp lệ 100%: KHÔNG viết comment \`//\`, KHÔNG có dấu phẩy thừa ở phần tử cuối, escape đúng \`\\"\` và \`\\n\`; ưu tiên dùng ngoặc Nhật 「」 hoặc ngoặc đơn '...' khi trích dẫn bên trong chuỗi JSON thay vì dấu ngoặc kép ".
5. Thiết kế thẻ theo nguyên tắc Active Recall: mặt trước cô đọng, mặt sau dễ quét mắt nhanh trong 3–5 giây; phân bổ đều nội dung đầu vào và KHÔNG tạo hai thẻ trùng mặt trước.`
}

const FLASHCARD_GENERAL_PROMPT = `Bạn là trợ lý thiết kế bộ thẻ Flashcard chuẩn Active Recall phục vụ tự học hằng ngày.
Hãy tạo [SỐ THẺ, VD: 15] thẻ Flashcard chất lượng cao về chủ đề / tài liệu sau:

[DÁN CHỦ ĐỀ HOẶC NỘI DUNG TÀI LIỆU CỦA BẠN VÀO ĐÂY]

${buildSharedFlashcardJsonRules('["http", "web"]')}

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
- Ở "hint": có thể gợi ý bộ thủ, sắc thái ngữ pháp hoặc âm Hán-Việt (KHÔNG tiết lộ thẳng cách đọc Hiragana nếu thẻ đang hỏi cách đọc; chỉ nêu âm Hán-Việt khi chắc chắn chính xác, không suy đoán).
- Ở mặt sau ("back"): trình bày gọn đẹp bằng Markdown gồm: **Cách đọc Hiragana**, **Âm Hán-Việt** (chỉ ghi khi chắc chắn chính xác), **Nghĩa tiếng Việt**, và **1 câu ví dụ tự nhiên kèm dịch nghĩa**.
- Từ vựng và Kanji trong câu ví dụ phải nằm trong trình độ mục tiêu trở xuống; nếu bắt buộc dùng chữ Kanji vượt cấp, hãy gắn Furigana dạng 漢字（かんじ）.

${buildSharedFlashcardJsonRules('["kanji-n4", "tu-vung-n4"]')}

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

${buildSharedFlashcardJsonRules('["postgresql", "indexing"]')}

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

/**
 * Prompt ngắn gọn chỉ chứa cấu trúc JSON đầy đủ và các lưu ý bắt buộc
 * để dán cho bất kỳ AI nào (Gemini, ChatGPT, Claude...) tuân thủ khi xuất bộ thẻ Flashcard.
 */
export const FLASHCARD_JSON_STRUCTURE_PROMPT = `Hãy xuất bộ thẻ Flashcard dưới dạng DUY NHẤT một khối mã \`\`\`json ... \`\`\` tuân thủ chính xác cấu trúc JSON sau đây (không thêm lời chào, giải thích mở đầu hay kết luận bên ngoài khối JSON):

\`\`\`json
{
  "exportType": "flashcard_deck",
  "title": "Tên bộ thẻ Flashcard ngắn gọn, rõ chủ đề",
  "description": "Mô tả ngắn phạm vi ôn tập (tùy chọn)",
  "tags": ["chu-de-1", "chu-de-2"],
  "cards": [
    {
      "front": "Mặt trước ngắn gọn: từ khóa, câu hỏi hoặc tình huống gợi nhớ",
      "hint": "Gợi ý ngắn giúp tự nhớ lại, không tiết lộ trực tiếp đáp án (tùy chọn)",
      "back": "Mặt sau súc tích: đáp án rõ ràng, giải thích ngắn hoặc ví dụ (hỗ trợ Markdown và \\n)"
    },
    {
      "front": "Mặt trước thẻ thứ 2 (không trùng với thẻ trước)",
      "hint": "Gợi ý ngắn cho thẻ thứ 2",
      "back": "- **Ý chính**: Giải thích ngắn gọn\\n- **Ví dụ**: Ngữ cảnh sử dụng thực tế"
    }
  ]
}
\`\`\`

LƯU Ý BẮT BUỘC CHO AI KHI SINH JSON:
1. Cú pháp JSON chuẩn 100%: KHÔNG viết comment \`//\`, KHÔNG có dấu phẩy thừa ở phần tử cuối, escape đúng \`\\"\` và \`\\n\`. Khi trích dẫn bên trong chuỗi JSON, ưu tiên dùng ngoặc Nhật 「」 hoặc ngoặc đơn '...' thay cho dấu ngoặc kép ".
2. BẮT BUỘC giữ nguyên khóa \`"exportType": "flashcard_deck"\` ở cấp gốc để hệ thống tự nhận diện đây là bộ thẻ Flashcard khi import.
3. Trường gốc & giới hạn:
   - "title" (bắt buộc, chuỗi không rỗng, tối đa 200 ký tự).
   - "description" (tùy chọn, chuỗi ≤ 1000 ký tự hoặc null).
   - "tags" (tùy chọn, mảng 1–3 chuỗi ngắn gọn không cần dấu #, tối đa 20 thẻ).
   - "cards" (bắt buộc, mảng từ 1 đến 500 thẻ).
4. Trường trong mỗi thẻ của "cards":
   - "front" (bắt buộc, chuỗi không rỗng, cô đọng; tránh tạo hai thẻ trùng mặt trước).
   - "back" (bắt buộc, chuỗi không rỗng, dễ quét mắt nhanh, hỗ trợ Markdown).
   - "hint" (tùy chọn, chuỗi hoặc null; TUYỆT ĐỐI không tiết lộ trực tiếp đáp án ở mặt sau).
5. Các trường tùy chọn & an toàn import:
   - Không cần tự sinh "id" (hệ thống tự cấp UUID khi lưu).
   - Chỉ thêm "frontImageUrl" / "backImageUrl" nếu có đường dẫn ảnh \`http(s)://\` hợp lệ có thật — KHÔNG tự bịa URL ảnh.`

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
    description:
      'Tối ưu luyện nhớ Kanji & mẫu câu: không lộ Furigana ở mặt trước, khóa độ khó JLPT & ví dụ tự nhiên.',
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
