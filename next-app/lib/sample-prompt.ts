export type SamplePromptPresetId = 'general' | 'japanese' | 'it'

export interface SamplePromptPreset {
  id: SamplePromptPresetId
  label: string
  description: string
  prompt: string
}

function buildSharedJsonRules(tagExample: string): string {
  return `QUY TẮC BẮT BUỘC VỀ ĐỊNH DẠNG ĐẦU RA:
1. CHỈ trả về DUY NHẤT một khối mã \`\`\`json ... \`\`\` hợp lệ. KHÔNG viết lời chào, giải thích mở đầu hay kết luận bên ngoài khối JSON.
2. Cấu trúc JSON phải tuân thủ chính xác các khóa sau:
   - "title" (bắt buộc, chuỗi): Tên bộ đề ngắn gọn, rõ chủ đề.
   - "description" (tùy chọn, chuỗi): Mô tả ngắn phạm vi ôn tập.
   - "tags" (tùy chọn, mảng chuỗi): 1–3 thẻ phân loại ngắn gọn dạng kebab-case không dấu, không cần dấu # (ví dụ: ${tagExample}).
   - "questions" (bắt buộc, mảng): Danh sách các câu hỏi (có thể trộn linh hoạt 4 dạng bài hoặc tập trung 1 dạng theo yêu cầu).
3. Mỗi phần tử trong "questions" đều có các trường chung:
   - "type" (bắt buộc, chuỗi): Một trong 4 giá trị: "SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "FILL_BLANK".
   - "question" (bắt buộc, chuỗi): Nội dung câu hỏi (hỗ trợ Markdown: **in đậm**, \`code\`, xuống dòng \\n, danh sách).
   - "hint" (nên có, chuỗi): Gợi ý tư duy ngắn gọn để người học tự suy luận, TUYỆT ĐỐI KHÔNG tiết lộ trực tiếp đáp án.
   - "explanation" (bắt buộc với FILL_BLANK, nên có với các dạng khác): Tóm tắt quy tắc mở rộng, mẹo nhớ hoặc so sánh sắc thái — KHÔNG lặp lại nguyên văn giải thích của từng phương án.
4. Quy tắc riêng cho từng giá trị "type":
   - "SINGLE_CHOICE" (Trắc nghiệm 1 đáp án): dùng mảng "options" (khuyến nghị 4 phương án, mỗi phương án có "text", "isCorrect", "explanation"); ĐÚNG DUY NHẤT 1 phương án "isCorrect": true. KHÔNG tự thêm "A.", "B.", "C.", "D." vào "text".
   - "MULTIPLE_CHOICE" (Chọn nhiều đáp án đúng): dùng mảng "options" (4–6 phương án, mỗi phương án có "text", "isCorrect", "explanation"); phải có ÍT NHẤT 2 phương án "isCorrect": true và ít nhất 1 phương án sai.
   - "TRUE_FALSE" (Đúng / Sai): dùng mảng "options" gồm ĐÚNG 2 phương án theo thứ tự "Đúng" rồi "Sai" (1 phương án "isCorrect": true, 1 phương án "isCorrect": false), mỗi phương án đều có "explanation" ngắn gọn.
   - "FILL_BLANK" (Điền từ vào chỗ trống): KHÔNG dùng "options", mà dùng:
     + "acceptedAnswers" (bắt buộc, mảng chuỗi 1–20 phần tử): Đáp án chuẩn ở vị trí đầu tiên và các cách viết hợp lệ khác (nếu có).
     + "caseSensitive" (tùy chọn, boolean, mặc định false): chỉ đặt true nếu bắt buộc phân biệt chữ HOA/thường.
     + "explanation" (nên viết rõ, chuỗi): Giải thích vì sao đáp án đó chính xác.
5. Phân tách 2 tầng giải thích gọn gàng: "options[].explanation" chỉ giải thích trực tiếp trong 1 câu ngắn vì sao phương án đó đúng/sai; "question.explanation" tổng hợp quy tắc chung, mẹo nhớ hoặc phân biệt sắc thái.
6. Đảm bảo JSON hợp lệ 100%: KHÔNG viết comment \`//\`, KHÔNG có dấu phẩy thừa ở phần tử cuối, escape đúng \`\\"\` và \`\\n\`; ưu tiên dùng ngoặc Nhật 「」 hoặc ngoặc đơn '...' khi trích dẫn bên trong chuỗi JSON thay vì dấu ngoặc kép ".
7. Chất lượng & phân bổ câu hỏi:
   - Các phương án nhiễu phải hợp lý, độ dài tương đương nhau, tránh làm lộ đáp án đúng.
   - Xáo trộn ngẫu nhiên vị trí các phương án đúng trong mảng "options" (KHÔNG đặt cố định ở vị trí đầu tiên).
   - Phân bổ đều nội dung người dùng cung cấp (tránh hỏi lặp cùng một từ/ý khi danh sách còn nội dung chưa dùng) và xuất hiện đủ cả 4 dạng bài nếu số câu hỏi ≥ 4 (trừ khi người dùng chỉ định cụ thể dạng bài).`
}

const GENERAL_PROMPT = `Bạn là trợ lý tạo bộ câu hỏi ôn tập tương tác chất lượng cao theo phong cách của Gemini.
Hãy tạo [SỐ CÂU HỎI, VD: 10] câu hỏi (trộn linh hoạt các dạng: 1 đáp án, nhiều đáp án, Đúng/Sai và điền từ — hoặc chỉ định dạng bạn muốn) về chủ đề / tài liệu sau:

[DÁN CHỦ ĐỀ HOẶC NỘI DUNG TÀI LIỆU CỦA BẠN VÀO ĐÂY]

${buildSharedJsonRules('["http", "rest"]')}

VÍ DỤ MẪU ĐÚNG ĐỊNH DẠNG (MINH HỌA ĐỦ 4 DẠNG BÀI):
\`\`\`json
{
  "title": "Kiến thức nền tảng HTTP & REST",
  "description": "Ôn tập mã trạng thái HTTP, đặc tính phương thức REST và thuật ngữ cơ bản qua 4 dạng bài",
  "tags": ["http", "rest"],
  "questions": [
    {
      "type": "SINGLE_CHOICE",
      "question": "Trong giao thức HTTP, mã trạng thái nào biểu thị **tài nguyên đã được tạo mới thành công** sau một yêu cầu \`POST\`?",
      "hint": "Nhóm mã 2xx biểu thị thành công; hãy phân biệt giữa thành công chung và tạo mới tài nguyên.",
      "explanation": "Mẹo nhớ nhóm 2xx: \`200\` là thành công chung, \`201\` là tạo mới (thường kèm header \`Location\`), \`202\` là tiếp nhận xử lý bất đồng bộ, \`204\` là không có thân phản hồi.",
      "options": [
        {
          "text": "200 OK",
          "isCorrect": false,
          "explanation": "Sai. 200 OK biểu thị yêu cầu thành công nói chung, không đặc tả việc tạo mới tài nguyên."
        },
        {
          "text": "204 No Content",
          "isCorrect": false,
          "explanation": "Sai. 204 No Content biểu thị yêu cầu thành công nhưng phản hồi không có nội dung trả về."
        },
        {
          "text": "201 Created",
          "isCorrect": true,
          "explanation": "Đúng. 201 Created xác nhận yêu cầu thành công và đã tạo mới ít nhất một tài nguyên trên máy chủ."
        },
        {
          "text": "202 Accepted",
          "isCorrect": false,
          "explanation": "Sai. 202 Accepted chỉ xác nhận máy chủ đã tiếp nhận yêu cầu để xử lý sau."
        }
      ]
    },
    {
      "type": "MULTIPLE_CHOICE",
      "question": "Những phương thức HTTP nào sau đây có tính chất **idempotent** (gọi lặp lại nhiều lần cho trạng thái tài nguyên tương đương gọi 1 lần)?",
      "hint": "Hãy loại bỏ phương thức mà mỗi lần gọi có thể tạo thêm bản ghi mới hoặc áp dụng thay đổi cộng dồn.",
      "explanation": "Theo RFC 9110, \`GET\`, \`PUT\` và \`DELETE\` đều idempotent; còn \`POST\` thường không idempotent vì mỗi lần gọi có thể sinh thêm tài nguyên mới.",
      "options": [
        {
          "text": "POST",
          "isCorrect": false,
          "explanation": "Sai. Mỗi yêu cầu POST thường tạo thêm một tài nguyên mới trên máy chủ."
        },
        {
          "text": "GET",
          "isCorrect": true,
          "explanation": "Đúng. GET chỉ đọc tài nguyên nên gọi nhiều lần không làm thay đổi trạng thái máy chủ."
        },
        {
          "text": "PUT",
          "isCorrect": true,
          "explanation": "Đúng. PUT thay thế toàn bộ tài nguyên tại URI đích nên gọi lặp lại với cùng payload vẫn cho cùng kết quả."
        },
        {
          "text": "DELETE",
          "isCorrect": true,
          "explanation": "Đúng. Xóa cùng một tài nguyên nhiều lần đều đưa tài nguyên về trạng thái không còn tồn tại."
        }
      ]
    },
    {
      "type": "TRUE_FALSE",
      "question": "Nhận định: Mã trạng thái HTTP \`401 Unauthorized\` và \`403 Forbidden\` có ý nghĩa hoàn toàn giống nhau.",
      "hint": "Hãy phân biệt giữa việc **chưa xác thực danh tính** và **đã xác thực nhưng không đủ quyền**.",
      "explanation": "Mẹo nhớ nhanh: \`401\` = Authentication (bạn là ai?), \`403\` = Authorization (bạn có quyền làm điều này không?).",
      "options": [
        {
          "text": "Đúng",
          "isCorrect": false,
          "explanation": "Sai. Hai mã này đại diện cho hai lỗi bảo mật khác nhau trong quy trình kiểm soát truy cập."
        },
        {
          "text": "Sai",
          "isCorrect": true,
          "explanation": "Đúng. 401 xảy ra khi chưa xác thực hợp lệ, còn 403 xảy ra khi đã xác thực nhưng bị từ chối quyền truy cập."
        }
      ]
    },
    {
      "type": "FILL_BLANK",
      "question": "Tên HTTP header chuẩn mà máy chủ thường trả về kèm mã \`201 Created\` để chỉ đường dẫn URI của tài nguyên mới tạo là \`____\`.",
      "hint": "Một từ tiếng Anh gồm 8 chữ cái mang nghĩa vị trí / địa chỉ.",
      "acceptedAnswers": ["Location"],
      "caseSensitive": false,
      "explanation": "Header \`Location\` cho client biết URI của tài nguyên vừa được tạo mới (hoặc đích chuyển hướng trong nhóm mã 3xx)."
    }
  ]
}
\`\`\``

const JAPANESE_PROMPT = `Bạn là giáo viên tiếng Nhật tạo bộ câu hỏi ôn tập chuyên sâu (Kanji, từ vựng, ngữ pháp, mẫu câu).
Hãy tạo [SỐ CÂU HỎI, VD: 10] câu hỏi tiếng Nhật trình độ [TRÌNH ĐỘ, VD: JLPT N4 / N3] (kết hợp linh hoạt 4 dạng: 1 đáp án, nhiều đáp án, Đúng/Sai và điền từ) cho nội dung sau:

[DÁN DANH SÁCH KANJI / TỪ VỰNG / NGỮ PHÁP HOẶC CHỦ ĐỀ VÀO ĐÂY]

YÊU CẦU CHUYÊN BIỆT CHO TIẾNG NHẬT:
- Ưu tiên đặt từ vựng/Kanji/ngữ pháp trong câu ngữ cảnh tự nhiên để người học hiểu cách dùng thực tế.
- Từ vựng và Kanji trong phần ngữ cảnh phải nằm trong trình độ mục tiêu trở xuống; nếu bắt buộc dùng chữ Kanji vượt cấp (không phải từ đang kiểm tra), hãy gắn Furigana dạng 漢字（かんじ）.
- KHÔNG chèn Furigana (cách đọc Hiragana trong ngoặc) ngay cạnh chữ Kanji đang được kiểm tra cách đọc để tránh lộ đáp án.
- Với câu \`SINGLE_CHOICE\` về ngữ pháp/trợ từ/từ vựng, ngữ cảnh phải đủ chặt để đảm bảo CHỈ CÓ DUY NHẤT 1 phương án đúng tự nhiên (tránh tình huống 2 phương án đều đúng ngữ pháp chỉ khác nhẹ sắc thái).
- Với câu \`FILL_BLANK\` điền vào câu, dùng ký hiệu chỗ trống rõ ràng \`（　）\` (hoặc \`___\`) tại vị trí cần điền và nêu rõ yêu cầu nhập (VD: chỉ điền cách đọc Hiragana, chỉ điền trợ từ, hay điền động từ đã chia thể); liệt kê đầy đủ các cách viết hợp lệ trong \`acceptedAnswers\` (chỉ gộp Kanji + Hiragana khi câu hỏi chấp nhận cả hai).
- Phần giải thích viết bằng tiếng Việt rõ ràng: nêu nghĩa tiếng Việt, quy tắc biến âm hoặc sắc thái khác biệt giữa các mẫu ngữ pháp gần nghĩa; chỉ nêu âm Hán-Việt khi chắc chắn chính xác, không suy đoán.
- Các phương án nhiễu nên đánh vào lỗi sai phổ biến (nhầm âm On/Kun, thiếu/thừa trường âm, nhầm âm ngắt っ hoặc bán đục âm, nhầm trợ từ/chia thể).

${buildSharedJsonRules('["kanji-n4", "tro-tu", "chia-the"]')}

VÍ DỤ MẪU ĐÚNG ĐỊNH DẠNG (MINH HỌA ĐỦ 4 DẠNG BÀI):
\`\`\`json
{
  "title": "Kanji & Ngữ pháp N4 — Ôn tập tổng hợp",
  "description": "Luyện biến âm Kanji, phân biệt trợ từ và chia thể động từ trình độ N4",
  "tags": ["kanji-n4", "ngu-phap-n4"],
  "questions": [
    {
      "type": "SINGLE_CHOICE",
      "question": "Chọn cách đọc đúng của từ **出発** trong câu:「明日、朝早く**出発**します。」",
      "hint": "Ghép âm On của chữ 出 (XUẤT) và 発 (PHÁT); chú ý hiện tượng âm ngắt っ làm biến đổi âm hàng は.",
      "explanation": "Quy tắc biến âm thường gặp: âm cuối つ + hàng は (は/ひ/ふ/へ/ほ) chuyển thành っぱ/っぴ/っぷ/っぺ/っぽ. 出発（しゅっぱつ, Hán-Việt: XUẤT PHÁT）nghĩa là khởi hành.",
      "options": [
        {
          "text": "しゅつはつ",
          "isCorrect": false,
          "explanation": "Sai. Thiếu biến âm つ + は thành っぱ trong từ ghép Hán-Nhật."
        },
        {
          "text": "しゅっはつ",
          "isCorrect": false,
          "explanation": "Sai. Sau âm ngắt っ, âm は trong 発 phải đổi sang bán đục âm ぱ."
        },
        {
          "text": "しゅっぱつ",
          "isCorrect": true,
          "explanation": "Đúng. 出（しゅつ）+ 発（はつ）biến âm thành しゅっぱつ (khởi hành)."
        },
        {
          "text": "でぱつ",
          "isCorrect": false,
          "explanation": "Sai. で là âm Kun của 出, không ghép với âm On 発 trong từ này."
        }
      ]
    },
    {
      "type": "MULTIPLE_CHOICE",
      "question": "Những động từ nào dưới đây thuộc **nhóm II (一段動詞)**?",
      "hint": "Động từ nhóm II kết thúc bằng âm hàng い hoặc え trước る, nhưng hãy cẩn thận các ngoại lệ nhóm I!",
      "explanation": "Mẹo nhớ các động từ ngoại lệ nhóm I hay nhầm sang nhóm II ở N5–N4: 帰る（かえる）, 走る（はしる）, 入る（はいる）, 知る（しる）, 切る（きる）.",
      "options": [
        {
          "text": "帰る（かえる）",
          "isCorrect": false,
          "explanation": "Sai. Dù kết thúc bằng え + る nhưng 帰る là ngoại lệ thuộc nhóm I (帰ります)."
        },
        {
          "text": "食べる（たべる）",
          "isCorrect": true,
          "explanation": "Đúng. Kết thúc bằng âm え (べ) + る và chia thể ます là 食べます, thuộc nhóm II."
        },
        {
          "text": "走る（はしる）",
          "isCorrect": false,
          "explanation": "Sai. 走る là ngoại lệ thuộc nhóm I (chia thể ます là 走ります)."
        },
        {
          "text": "起きる（おきる）",
          "isCorrect": true,
          "explanation": "Đúng. Kết thúc bằng âm い (き) + る và chia thể ます là 起きます, thuộc nhóm II."
        }
      ]
    },
    {
      "type": "TRUE_FALSE",
      "question": "Nhận định: Trong câu「図書館**で**勉強します。」, có thể thay trợ từ **で** bằng **に** mà nghĩa vẫn tự nhiên như cũ.",
      "hint": "Phân biệt trợ từ chỉ nơi diễn ra **hành động** với nơi **tồn tại**.",
      "explanation": "Mẹo phân biệt địa điểm: dùng で với động từ hành động động (勉強する, 食べる, 働く), còn dùng に với động từ tồn tại/cư trú (ある, いる, 住む).",
      "options": [
        {
          "text": "Đúng",
          "isCorrect": false,
          "explanation": "Sai. 勉強します là hành động diễn ra tại địa điểm nên không dùng trợ từ に."
        },
        {
          "text": "Sai",
          "isCorrect": true,
          "explanation": "Đúng. Câu này bắt buộc dùng で vì đang nêu nơi diễn ra hành động học tập."
        }
      ]
    },
    {
      "type": "FILL_BLANK",
      "question": "Chia động từ **行く** sang **thể て** để điền vào chỗ trống:「スーパーへ（　）、パンを買いました。」*(Chỉ điền động từ đã chia, bằng Kanji+Hiragana hoặc toàn Hiragana)*",
      "hint": "Động từ 行く là ngoại lệ quan trọng nhất khi chia thể て của nhóm I.",
      "acceptedAnswers": ["行って", "いって"],
      "caseSensitive": false,
      "explanation": "Thông thường động từ nhóm I đuôi く đổi thành いて (như 書く → 書いて), nhưng 行く là ngoại lệ duy nhất đổi thành 行って（いって）."
    }
  ]
}
\`\`\``

const IT_PROMPT = `Bạn là giảng viên Công nghệ Thông tin tạo bộ câu hỏi ôn tập lý thuyết & thực hành chuyên sâu (Mạng máy tính, Hệ điều hành, Cơ sở dữ liệu, Cấu trúc dữ liệu & Giải thuật, Kiến trúc phần mềm).
Hãy tạo [SỐ CÂU HỎI, VD: 10] câu hỏi (kết hợp linh hoạt 4 dạng: 1 đáp án, nhiều đáp án, Đúng/Sai và điền từ) về chủ đề / tài liệu CNTT sau:

[DÁN CHỦ ĐỀ HOẶC GHI CHÚ MÔN HỌC CNTT VÀO ĐÂY]

YÊU CẦU CHUYÊN BIỆT CHO LÝ THUYẾT CNTT:
- Sử dụng Markdown chuẩn trong câu hỏi và giải thích: **in đậm** từ khóa quan trọng, dùng \`inline code\` cho tên hàm/lệnh/cột/thuật ngữ kỹ thuật, và dùng code block (\`\`\`sql, \`\`\`ts, \`\`\`bash...) khi cần phân tích đoạn mã.
- Tập trung vào bản chất cơ chế, độ phức tạp, sự đánh đổi (trade-off) và tình huống thực tế thay vì chỉ hỏi định nghĩa học thuộc lòng.
- Với \`FILL_BLANK\`, bật \`"caseSensitive": true\` chỉ khi cú pháp/tên định danh bắt buộc phân biệt HOA/thường; liệt kê đủ biến thể hợp lệ trong \`acceptedAnswers\`.
- Mỗi phương án nhiễu đại diện cho một ngộ nhận kỹ thuật thực tế; giải thích từng phương án phải chỉ rõ cơ chế đúng/sai về mặt kỹ thuật.

${buildSharedJsonRules('["postgresql", "indexing"]')}

VÍ DỤ MẪU ĐÚNG ĐỊNH DẠNG (MINH HỌA ĐỦ 4 DẠNG BÀI):
\`\`\`json
{
  "title": "PostgreSQL — Indexing & Tối ưu Truy vấn",
  "description": "Các nguyên tắc hoạt động của B-Tree Index, phân tích execution plan và giao dịch trên PostgreSQL",
  "tags": ["postgresql", "indexing"],
  "questions": [
    {
      "type": "SINGLE_CHOICE",
      "question": "Cho bảng \`orders\` có composite B-Tree index trên \`(customer_id, created_at DESC)\`. Truy vấn nào dưới đây **tận dụng tốt nhất** index này mà không cần sắp xếp lại (Sort)?",
      "hint": "Hãy nhớ quy tắc tiền tố bên trái (leftmost prefix) và chiều sắp xếp của cột thứ hai trong B-Tree index.",
      "explanation": "Nguyên tắc composite B-Tree index: điều kiện lọc cần đi từ cột dẫn đầu và \`ORDER BY\` phải khớp đúng chiều quét thuận hoặc đảo toàn bộ chiều của các cột trong index.",
      "options": [
        {
          "text": "\`SELECT * FROM orders WHERE created_at >= NOW() - INTERVAL '7 days';\`",
          "isCorrect": false,
          "explanation": "Sai. Truy vấn bỏ qua cột dẫn đầu \`customer_id\` nên PostgreSQL thường không dùng hiệu quả B-Tree composite index này."
        },
        {
          "text": "\`SELECT * FROM orders WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 10;\`",
          "isCorrect": true,
          "explanation": "Đúng. Điều kiện lọc khớp cột dẫn đầu \`customer_id\` và \`ORDER BY created_at DESC\` khớp chính xác thứ tự lưu trong index."
        },
        {
          "text": "\`SELECT * FROM orders WHERE lower(customer_id::text) = '42';\`",
          "isCorrect": false,
          "explanation": "Sai. Ép kiểu và bọc hàm \`lower()\` lên cột làm vô hiệu hóa B-Tree index gốc trừ khi có expression index tương ứng."
        },
        {
          "text": "\`SELECT * FROM orders ORDER BY customer_id ASC, created_at ASC LIMIT 10;\`",
          "isCorrect": false,
          "explanation": "Sai. Chiều sắp xếp của hai cột không khớp chiều quét thuận hoặc nghịch của index \`(customer_id ASC, created_at DESC)\`."
        }
      ]
    },
    {
      "type": "MULTIPLE_CHOICE",
      "question": "Những loại index nào trong PostgreSQL phù hợp cho bài toán **tìm kiếm mảng (\`text[]\`) hoặc trường \`jsonb\`**?",
      "hint": "Hãy phân biệt index cho so sánh thứ tự tuyến tính với index cho cấu trúc dữ liệu phức hợp nhiều giá trị.",
      "explanation": "Trong thực tế PostgreSQL: chọn GIN cho truy vấn chứa phần tử trên \`jsonb\`/mảng/full-text; chọn GiST khi cần cấu trúc hình học, phạm vi (range) hoặc operator class đặc thù.",
      "options": [
        {
          "text": "BRIN (Block Range Index)",
          "isCorrect": false,
          "explanation": "Sai. BRIN lưu min/max theo dải block vật lý, phù hợp cột tăng dần theo thời gian chứ không lập chỉ mục phần tử con."
        },
        {
          "text": "GIN (Generalized Inverted Index)",
          "isCorrect": true,
          "explanation": "Đúng. GIN lập chỉ mục ngược từng phần tử/khóa bên trong mảng và \`jsonb\`, rất mạnh cho toán tử \`@>\`, \`?\`."
        },
        {
          "text": "Hash Index",
          "isCorrect": false,
          "explanation": "Sai. Hash index chỉ hỗ trợ so sánh bằng (\`=\`) toàn giá trị, không tra cứu phần tử con bên trong mảng hoặc \`jsonb\`."
        },
        {
          "text": "GiST (Generalized Search Tree)",
          "isCorrect": true,
          "explanation": "Đúng. GiST là khung cây tìm kiếm tổng quát hỗ trợ dữ liệu không gian, full-text và các kiểu phức hợp tùy operator class."
        }
      ]
    },
    {
      "type": "TRUE_FALSE",
      "question": "Nhận định: Trong PostgreSQL, việc tạo thêm càng nhiều B-Tree index trên một bảng thì tốc độ \`INSERT\` và \`UPDATE\` cũng tăng theo.",
      "hint": "Hãy nghĩ xem khi ghi 1 dòng dữ liệu mới, PostgreSQL cần cập nhật những cấu trúc nào trên đĩa.",
      "explanation": "Trade-off kinh điển của CSDL: index tối ưu chi phí đọc (\`SELECT\`) nhưng đánh đổi bằng dung lượng đĩa, WAL và chi phí cập nhật cây khi ghi (\`INSERT/UPDATE/DELETE\`).",
      "options": [
        {
          "text": "Đúng",
          "isCorrect": false,
          "explanation": "Sai. Mỗi index thêm vào đều phải được cập nhật đồng bộ khi dữ liệu thay đổi nên thao tác ghi sẽ chậm hơn."
        },
        {
          "text": "Sai",
          "isCorrect": true,
          "explanation": "Đúng. Càng nhiều index thì chi phí duy trì cấu trúc cây và ghi WAL khi \`INSERT\`/\`UPDATE\` càng lớn."
        }
      ]
    },
    {
      "type": "FILL_BLANK",
      "question": "Trong PostgreSQL, lệnh SQL dùng để vừa xem kế hoạch truy vấn vừa **chạy thật câu lệnh** để đo thời gian thực thi thực tế là \`____\`.",
      "hint": "Kết hợp từ khóa xem execution plan với từ khóa yêu cầu thực thi và đo đạc.",
      "acceptedAnswers": ["EXPLAIN ANALYZE", "EXPLAIN (ANALYZE)"],
      "caseSensitive": false,
      "explanation": "\`EXPLAIN ANALYZE\` thực thi thật truy vấn và in thời gian thực tế, số dòng thực tế bên cạnh ước lượng của planner."
    }
  ]
}
\`\`\``

/**
 * Prompt ngắn gọn chỉ chứa cấu trúc JSON đầy đủ và các lưu ý bắt buộc
 * để dán cho bất kỳ AI nào (Gemini, ChatGPT, Claude...) tuân thủ khi xuất đề Trắc nghiệm.
 */
export const QUIZ_JSON_STRUCTURE_PROMPT = `Hãy xuất bộ câu hỏi dưới dạng DUY NHẤT một khối mã \`\`\`json ... \`\`\` tuân thủ chính xác cấu trúc JSON sau đây (không thêm lời chào, giải thích mở đầu hay kết luận bên ngoài khối JSON):

\`\`\`json
{
  "title": "Tên bộ đề ngắn gọn, rõ chủ đề",
  "description": "Mô tả ngắn phạm vi ôn tập (tùy chọn)",
  "tags": ["chu-de-1", "chu-de-2"],
  "questions": [
    {
      "type": "SINGLE_CHOICE",
      "question": "Nội dung câu hỏi 1 đáp án (hỗ trợ Markdown: **in đậm**, \`code\`, \\n)",
      "hint": "Gợi ý tư duy ngắn, không tiết lộ trực tiếp đáp án",
      "explanation": "Tóm tắt quy tắc mở rộng hoặc mẹo nhớ (không lặp nguyên văn giải thích phương án)",
      "options": [
        { "text": "Phương án nhiễu 1", "isCorrect": false, "explanation": "Sai. Giải thích ngắn 1 câu." },
        { "text": "Phương án đúng", "isCorrect": true, "explanation": "Đúng. Giải thích ngắn 1 câu." },
        { "text": "Phương án nhiễu 2", "isCorrect": false, "explanation": "Sai. Giải thích ngắn 1 câu." },
        { "text": "Phương án nhiễu 3", "isCorrect": false, "explanation": "Sai. Giải thích ngắn 1 câu." }
      ]
    },
    {
      "type": "MULTIPLE_CHOICE",
      "question": "Nội dung câu hỏi chọn nhiều đáp án đúng",
      "hint": "Gợi ý ngắn không lộ đáp án",
      "explanation": "Tổng hợp kiến thức cốt lõi của câu hỏi",
      "options": [
        { "text": "Phương án sai 1", "isCorrect": false, "explanation": "Sai. Giải thích ngắn 1 câu." },
        { "text": "Phương án đúng 1", "isCorrect": true, "explanation": "Đúng. Giải thích ngắn 1 câu." },
        { "text": "Phương án sai 2", "isCorrect": false, "explanation": "Sai. Giải thích ngắn 1 câu." },
        { "text": "Phương án đúng 2", "isCorrect": true, "explanation": "Đúng. Giải thích ngắn 1 câu." }
      ]
    },
    {
      "type": "TRUE_FALSE",
      "question": "Nhận định cần xác định Đúng hoặc Sai",
      "hint": "Gợi ý ngắn không lộ đáp án",
      "explanation": "Quy tắc tổng quát hoặc điểm cần lưu ý",
      "options": [
        { "text": "Đúng", "isCorrect": false, "explanation": "Sai. Lý do trực tiếp trong 1 câu." },
        { "text": "Sai", "isCorrect": true, "explanation": "Đúng. Lý do trực tiếp trong 1 câu." }
      ]
    },
    {
      "type": "FILL_BLANK",
      "question": "Nội dung câu hỏi điền từ vào chỗ trống ____ *(nêu rõ quy cách nhập)*",
      "hint": "Gợi ý ngắn không lộ đáp án",
      "acceptedAnswers": ["Đáp án chuẩn", "Biến thể hợp lệ khác"],
      "caseSensitive": false,
      "explanation": "Giải thích vì sao đáp án đó chính xác"
    }
  ]
}
\`\`\`

LƯU Ý BẮT BUỘC CHO AI KHI SINH JSON:
1. Cú pháp JSON chuẩn 100%: KHÔNG viết comment \`//\`, KHÔNG có dấu phẩy thừa ở phần tử cuối, escape đúng \`\\"\` và \`\\n\`. Khi trích dẫn bên trong chuỗi JSON, ưu tiên dùng ngoặc Nhật 「」 hoặc ngoặc đơn '...' thay cho dấu ngoặc kép ".
2. Trường gốc:
   - "title" (bắt buộc, chuỗi không rỗng) và "questions" (bắt buộc, mảng ≥ 1 câu hỏi).
   - "description" (tùy chọn, chuỗi hoặc null).
   - "tags" (tùy chọn, mảng 1–3 chuỗi ngắn gọn không cần dấu #, tối đa 20 thẻ).
3. Quy tắc bắt buộc theo từng "type" (nếu bỏ trống "type", hệ thống hiểu mặc định là "SINGLE_CHOICE"):
   - "SINGLE_CHOICE": dùng "options" (2–8 phương án, chuẩn 4), ĐÚNG DUY NHẤT 1 phương án "isCorrect": true. KHÔNG tự thêm "A.", "B.", "C.", "D." vào "text".
   - "MULTIPLE_CHOICE": dùng "options" (2–8 phương án, khuyến nghị 4–6), phải có ÍT NHẤT 2 phương án "isCorrect": true và ít nhất 1 phương án "isCorrect": false.
   - "TRUE_FALSE": dùng "options" gồm ĐÚNG 2 phương án theo thứ tự "Đúng" rồi "Sai" (1 true, 1 false); hoặc bỏ "options" và dùng dạng gọn "correctAnswer": true/false kèm "explanation".
   - "FILL_BLANK": KHÔNG dùng "options"; bắt buộc dùng "acceptedAnswers" (mảng 1–20 chuỗi không rỗng, đáp án chuẩn ở vị trí đầu tiên), "caseSensitive" (boolean, mặc định false) và nên có "explanation" rõ ràng. Trong "question" cần có chỗ trống rõ ràng (\`____\` hoặc \`（　）\`) và chỉ rõ yêu cầu định dạng nhập.
4. Các trường tùy chọn & an toàn import:
   - Không cần tự sinh "id" (hệ thống tự cấp UUID khi lưu).
   - Chỉ thêm "imageUrl" / "explanationImageUrl" nếu có đường dẫn ảnh \`http(s)://\` hợp lệ có thật — KHÔNG tự bịa URL ảnh.
   - Hỗ trợ Markdown trong "question", "hint", "explanation" và "options[].text".
5. Tránh thiên kiến & trùng lặp:
   - Xáo trộn ngẫu nhiên vị trí phương án đúng trong "options" (không dồn cố định lên vị trí đầu tiên).
   - Tách rõ 2 tầng giải thích: "options[].explanation" giải thích trực tiếp 1 câu tại sao đúng/sai; "question.explanation" tóm tắt quy tắc/mẹo nhớ không lặp lại.`

export const SAMPLE_PROMPT_PRESETS: readonly SamplePromptPreset[] = [
  {
    id: 'general',
    label: 'Đa năng (Mặc định)',
    description: 'Hỗ trợ đủ 4 dạng bài (1 đáp án, nhiều đáp án, Đúng/Sai, điền từ) kèm giải thích.',
    prompt: GENERAL_PROMPT,
  },
  {
    id: 'japanese',
    label: 'Tiếng Nhật (Kanji / Từ vựng / Ngữ pháp)',
    description:
      'Tối ưu câu ngữ cảnh tiếng Nhật đủ 4 dạng bài, khóa độ khó JLPT, tránh lộ Furigana và phân tích biến âm/trợ từ.',
    prompt: JAPANESE_PROMPT,
  },
  {
    id: 'it',
    label: 'Lý thuyết CNTT (Code / Hệ thống / CSDL)',
    description:
      'Tối ưu định dạng Markdown, code block đủ 4 dạng bài và giải thích bản chất cơ chế kỹ thuật.',
    prompt: IT_PROMPT,
  },
] as const

export const DEFAULT_SAMPLE_PROMPT_ID: SamplePromptPresetId = 'general'

export const DEFAULT_SAMPLE_PROMPT: string = GENERAL_PROMPT

export function getSamplePromptPreset(id: SamplePromptPresetId): SamplePromptPreset {
  const found = SAMPLE_PROMPT_PRESETS.find((preset) => preset.id === id)
  return found ?? SAMPLE_PROMPT_PRESETS[0]
}
