export type SamplePromptPresetId = 'general' | 'japanese' | 'it'

export interface SamplePromptPreset {
  id: SamplePromptPresetId
  label: string
  description: string
  prompt: string
}

const SHARED_JSON_RULES = `QUY TẮC BẮT BUỘC VỀ ĐỊNH DẠNG ĐẦU RA:
1. CHỈ trả về DUY NHẤT một khối mã \`\`\`json ... \`\`\` hợp lệ. KHÔNG viết lời chào, giải thích mở đầu hay kết luận bên ngoài khối JSON.
2. Cấu trúc JSON phải tuân thủ chính xác các khóa sau:
   - "title" (bắt buộc, chuỗi): Tên bộ đề ngắn gọn, rõ chủ đề.
   - "description" (tùy chọn, chuỗi): Mô tả ngắn phạm vi ôn tập.
   - "tags" (tùy chọn, mảng chuỗi): 1–3 thẻ phân loại ngắn gọn không cần dấu # (ví dụ: ["http", "rest"]).
   - "questions" (bắt buộc, mảng): Danh sách các câu hỏi.
3. Mỗi phần tử trong "questions" gồm:
   - "type": luôn đặt là "SINGLE_CHOICE".
   - "question" (bắt buộc, chuỗi): Nội dung câu hỏi (hỗ trợ Markdown: **in đậm**, \`code\`, xuống dòng \\n, danh sách).
   - "hint" (nên có, chuỗi): Gợi ý tư duy ngắn gọn để người học tự suy luận, TUYỆT ĐỐI KHÔNG tiết lộ trực tiếp đáp án.
   - "explanation" (tùy chọn, chuỗi): Tóm tắt kiến thức cốt lõi bổ sung sau khi trả lời.
   - "options" (bắt buộc, mảng đúng 4 phương án): Mỗi phương án gồm:
     + "text" (bắt buộc, chuỗi): Nội dung phương án (KHÔNG tự thêm tiền tố "A.", "B.", "C.", "D." vì ứng dụng sẽ tự đảo vị trí đáp án).
     + "isCorrect" (bắt buộc, boolean): Đúng duy nhất 1 phương án là true, 3 phương án còn lại là false.
     + "explanation" (bắt buộc viết rõ, chuỗi): Giải thích cụ thể VÌ SAO phương án này ĐÚNG (nếu isCorrect = true) hoặc VÌ SAO phương án này SAI / dễ nhầm lẫn (nếu isCorrect = false).
4. Đảm bảo JSON hợp lệ 100% (escape đúng dấu ngoặc kép \\" và xuống dòng \\n trong chuỗi, không có dấu phẩy thừa ở phần tử cuối).
5. Các phương án nhiễu phải hợp lý, độ dài tương đương nhau, tránh làm lộ đáp án đúng.`

const GENERAL_PROMPT = `Bạn là trợ lý tạo bộ câu hỏi trắc nghiệm ôn tập chất lượng cao theo phong cách tương tác của Gemini.
Hãy tạo [SỐ CÂU HỎI, VD: 10] câu hỏi trắc nghiệm về chủ đề / tài liệu sau:

[DÁN CHỦ ĐỀ HOẶC NỘI DUNG TÀI LIỆU CỦA BẠN VÀO ĐÂY]

${SHARED_JSON_RULES}

VÍ DỤ MẪU ĐÚNG ĐỊNH DẠNG:
\`\`\`json
{
  "title": "Kiến thức nền tảng HTTP & REST",
  "description": "Ôn tập các mã trạng thái HTTP và đặc tính các phương thức REST cơ bản",
  "tags": ["http", "rest"],
  "questions": [
    {
      "type": "SINGLE_CHOICE",
      "question": "Trong giao thức HTTP, mã trạng thái nào biểu thị **tài nguyên đã được tạo mới thành công** sau một yêu cầu \`POST\`?",
      "hint": "Nhóm mã 2xx biểu thị thành công; hãy phân biệt giữa thành công chung và tạo mới tài nguyên.",
      "explanation": "Mã \`201 Created\` thường đi kèm header \`Location\` trỏ tới URI của tài nguyên vừa được tạo.",
      "options": [
        {
          "text": "201 Created",
          "isCorrect": true,
          "explanation": "Đúng. 201 Created cho biết yêu cầu đã thành công và tạo ra một hoặc nhiều tài nguyên mới trên máy chủ."
        },
        {
          "text": "200 OK",
          "isCorrect": false,
          "explanation": "Sai. 200 OK biểu thị yêu cầu thành công nói chung (thường dùng cho GET hoặc PUT), không đặc tả việc tạo mới tài nguyên."
        },
        {
          "text": "204 No Content",
          "isCorrect": false,
          "explanation": "Sai. 204 No Content biểu thị yêu cầu thành công nhưng phản hồi không có nội dung trả về (thường dùng cho DELETE)."
        },
        {
          "text": "202 Accepted",
          "isCorrect": false,
          "explanation": "Sai. 202 Accepted chỉ xác nhận máy chủ đã tiếp nhận yêu cầu để xử lý bất đồng bộ, chưa hoàn tất việc tạo tài nguyên."
        }
      ]
    }
  ]
}
\`\`\``

const JAPANESE_PROMPT = `Bạn là giáo viên tiếng Nhật tạo bộ câu hỏi trắc nghiệm ôn tập chuyên sâu (Kanji, từ vựng, ngữ pháp, mẫu câu).
Hãy tạo [SỐ CÂU HỎI, VD: 10] câu hỏi trắc nghiệm tiếng Nhật trình độ [TRÌNH ĐỘ, VD: JLPT N4 / N3] cho nội dung sau:

[DÁN DANH SÁCH KANJI / TỪ VỰNG / NGỮ PHÁP HOẶC CHỦ ĐỀ VÀO ĐÂY]

YÊU CẦU CHUYÊN BIỆT CHO TIẾNG NHẬT:
- Ưu tiên đặt từ vựng/Kanji/ngữ pháp trong câu ngữ cảnh tự nhiên để người học hiểu cách dùng thực tế.
- KHÔNG chèn Furigana (cách đọc Hiragana trong ngoặc) ngay cạnh chữ Kanji đang được kiểm tra cách đọc để tránh lộ đáp án.
- Phần giải thích viết bằng tiếng Việt rõ ràng: nêu nghĩa tiếng Việt, âm Hán-Việt (nếu là Kanji), quy tắc biến âm hoặc sắc thái khác biệt giữa các mẫu ngữ pháp gần nghĩa.
- Các phương án nhiễu nên đánh vào lỗi sai phổ biến (nhầm âm On/Kun, thiếu/thừa trường âm, nhầm âm ngắt っ hoặc bán đục âm, nhầm trợ từ/chia thể).

${SHARED_JSON_RULES}

VÍ DỤ MẪU ĐÚNG ĐỊNH DẠNG:
\`\`\`json
{
  "title": "Kanji N4 — Từ ghép Hán-Nhật biến âm",
  "description": "Luyện cách đọc đúng các từ ghép Kanji thường gặp ở trình độ N4",
  "tags": ["kanji-n4", "tu-vung"],
  "questions": [
    {
      "type": "SINGLE_CHOICE",
      "question": "Chọn cách đọc đúng của từ **出発** trong câu:「明日、朝早く**出発**します。」",
      "hint": "Ghép âm On của chữ 出 (xuất) và 発 (phát); chú ý hiện tượng âm ngắt っ làm biến đổi âm hàng は.",
      "explanation": "出発（しゅっぱつ）mang nghĩa là khởi hành, xuất phát.",
      "options": [
        {
          "text": "しゅっぱつ",
          "isCorrect": true,
          "explanation": "Đúng. 出（しゅつ）+ 発（はつ）biến âm thành しゅっぱつ (khởi hành)."
        },
        {
          "text": "しゅつはつ",
          "isCorrect": false,
          "explanation": "Sai. Quên biến âm つ + は thành っぱ trong từ ghép Hán-Nhật."
        },
        {
          "text": "しゅっはつ",
          "isCorrect": false,
          "explanation": "Sai. Sau âm ngắt っ, âm は trong 発 phải đổi sang bán đục âm ぱ thành しゅっぱつ."
        },
        {
          "text": "でぱつ",
          "isCorrect": false,
          "explanation": "Sai. で là âm Kun của 出, không dùng để ghép với âm On 発 trong từ này."
        }
      ]
    }
  ]
}
\`\`\``

const IT_PROMPT = `Bạn là giảng viên Công nghệ Thông tin tạo bộ câu hỏi trắc nghiệm ôn tập lý thuyết & thực hành chuyên sâu (Mạng máy tính, Hệ điều hành, Cơ sở dữ liệu, Cấu trúc dữ liệu & Giải thuật, Kiến trúc phần mềm).
Hãy tạo [SỐ CÂU HỎI, VD: 10] câu hỏi trắc nghiệm về chủ đề / tài liệu CNTT sau:

[DÁN CHỦ ĐỀ HOẶC GHI CHÚ MÔN HỌC CNTT VÀO ĐÂY]

YÊU CẦU CHUYÊN BIỆT CHO LÝ THUYẾT CNTT:
- Sử dụng Markdown chuẩn trong câu hỏi và giải thích: **in đậm** từ khóa quan trọng, dùng \`inline code\` cho tên hàm/lệnh/cột/thuật ngữ kỹ thuật, và dùng code block (\`\`\`sql, \`\`\`ts, \`\`\`bash...) khi cần phân tích đoạn mã.
- Tập trung vào bản chất cơ chế, độ phức tạp, sự đánh đổi (trade-off) và tình huống thực tế thay vì chỉ hỏi định nghĩa học thuộc lòng.
- Mỗi phương án nhiễu đại diện cho một ngộ nhận kỹ thuật thực tế; giải thích từng phương án phải chỉ rõ cơ chế đúng/sai về mặt kỹ thuật.

${SHARED_JSON_RULES}

VÍ DỤ MẪU ĐÚNG ĐỊNH DẠNG:
\`\`\`json
{
  "title": "PostgreSQL — Indexing & Tối ưu Truy vấn",
  "description": "Các nguyên tắc hoạt động của B-Tree Index và truy vấn có điều kiện trên PostgreSQL",
  "tags": ["postgresql", "indexing"],
  "questions": [
    {
      "type": "SINGLE_CHOICE",
      "question": "Cho bảng \`orders\` có composite B-Tree index trên \`(customer_id, created_at DESC)\`. Truy vấn nào dưới đây **tận dụng tốt nhất** index này mà không cần sắp xếp lại (Sort)?",
      "hint": "Hãy nhớ quy tắc tiền tố bên trái (leftmost prefix) và chiều sắp xếp của cột thứ hai trong B-Tree index.",
      "explanation": "Composite B-Tree index hỗ trợ tìm kiếm theo cột đứng đầu kết hợp sắp xếp trực tiếp theo cột tiếp theo đúng chiều đã khai báo.",
      "options": [
        {
          "text": "\`SELECT * FROM orders WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 10;\`",
          "isCorrect": true,
          "explanation": "Đúng. Điều kiện lọc khớp cột dẫn đầu \`customer_id\` và \`ORDER BY created_at DESC\` khớp chính xác thứ tự lưu trong B-Tree index."
        },
        {
          "text": "\`SELECT * FROM orders WHERE created_at >= NOW() - INTERVAL '7 days';\`",
          "isCorrect": false,
          "explanation": "Sai. Truy vấn bỏ qua cột dẫn đầu \`customer_id\` nên PostgreSQL thường không dùng hiệu quả B-Tree composite index này."
        },
        {
          "text": "\`SELECT * FROM orders WHERE lower(customer_id::text) = '42';\`",
          "isCorrect": false,
          "explanation": "Sai. Ép kiểu và bọc hàm \`lower()\` lên cột làm vô hiệu hóa B-Tree index gốc trừ khi có expression index tương ứng."
        },
        {
          "text": "\`SELECT * FROM orders ORDER BY customer_id ASC, created_at ASC LIMIT 10;\`",
          "isCorrect": false,
          "explanation": "Sai. Chiều sắp xếp của hai cột khác nhau (\`ASC\` vs \`DESC\` ở cột thứ hai) không khớp trực tiếp chiều quét thuận hoặc nghịch của index \`(customer_id ASC, created_at DESC)\`."
        }
      ]
    }
  ]
}
\`\`\``

export const SAMPLE_PROMPT_PRESETS: readonly SamplePromptPreset[] = [
  {
    id: 'general',
    label: 'Đa năng (Mặc định)',
    description: 'Phù hợp cho mọi môn học, có đủ gợi ý và giải thích chi tiết từng phương án.',
    prompt: GENERAL_PROMPT,
  },
  {
    id: 'japanese',
    label: 'Tiếng Nhật (Kanji / Từ vựng / Ngữ pháp)',
    description:
      'Tối ưu câu ngữ cảnh tiếng Nhật, tránh lộ Furigana và phân tích lỗi biến âm/trợ từ.',
    prompt: JAPANESE_PROMPT,
  },
  {
    id: 'it',
    label: 'Lý thuyết CNTT (Code / Hệ thống / CSDL)',
    description: 'Tối ưu định dạng Markdown, code block và giải thích bản chất cơ chế kỹ thuật.',
    prompt: IT_PROMPT,
  },
] as const

export const DEFAULT_SAMPLE_PROMPT_ID: SamplePromptPresetId = 'general'

export const DEFAULT_SAMPLE_PROMPT: string = GENERAL_PROMPT

export function getSamplePromptPreset(id: SamplePromptPresetId): SamplePromptPreset {
  const found = SAMPLE_PROMPT_PRESETS.find((preset) => preset.id === id)
  return found ?? SAMPLE_PROMPT_PRESETS[0]
}
