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
   - "questions" (bắt buộc, mảng): Danh sách các câu hỏi (có thể trộn linh hoạt 4 dạng bài hoặc tập trung 1 dạng theo yêu cầu).
3. Mỗi phần tử trong "questions" đều có các trường chung:
   - "type" (bắt buộc, chuỗi): Một trong 4 giá trị: "SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "FILL_BLANK".
   - "question" (bắt buộc, chuỗi): Nội dung câu hỏi (hỗ trợ Markdown: **in đậm**, \`code\`, xuống dòng \\n, danh sách).
   - "hint" (nên có, chuỗi): Gợi ý tư duy ngắn gọn để người học tự suy luận, TUYỆT ĐỐI KHÔNG tiết lộ trực tiếp đáp án.
   - "explanation" (bắt buộc với FILL_BLANK, nên có với các dạng khác): Tóm tắt kiến thức cốt lõi sau khi trả lời.
4. Quy tắc riêng cho từng giá trị "type":
   - "SINGLE_CHOICE" (Trắc nghiệm 1 đáp án): dùng mảng "options" (khuyến nghị 4 phương án, mỗi phương án có "text", "isCorrect", "explanation"); ĐÚNG DUY NHẤT 1 phương án "isCorrect": true. KHÔNG tự thêm "A.", "B.", "C.", "D." vào "text".
   - "MULTIPLE_CHOICE" (Chọn nhiều đáp án đúng): dùng mảng "options" (4–6 phương án, mỗi phương án có "text", "isCorrect", "explanation"); phải có ÍT NHẤT 2 phương án "isCorrect": true và ít nhất 1 phương án sai.
   - "TRUE_FALSE" (Đúng / Sai): dùng mảng "options" gồm ĐÚNG 2 phương án theo thứ tự "Đúng" rồi "Sai" (1 phương án "isCorrect": true, 1 phương án "isCorrect": false), mỗi phương án đều có "explanation" rõ ràng.
   - "FILL_BLANK" (Điền từ vào chỗ trống): KHÔNG dùng "options", mà dùng:
     + "acceptedAnswers" (bắt buộc, mảng chuỗi 1–20 phần tử): Đáp án chuẩn ở vị trí đầu tiên và các cách viết hợp lệ khác (nếu có).
     + "caseSensitive" (tùy chọn, boolean, mặc định false): chỉ đặt true nếu bắt buộc phân biệt chữ HOA/thường.
     + "explanation" (nên viết rõ, chuỗi): Giải thích vì sao đáp án đó chính xác.
5. Đảm bảo JSON hợp lệ 100% (escape đúng dấu ngoặc kép \\" và xuống dòng \\n trong chuỗi, không có dấu phẩy thừa ở phần tử cuối).
6. Các phương án nhiễu phải hợp lý, độ dài tương đương nhau, tránh làm lộ đáp án đúng.`

const GENERAL_PROMPT = `Bạn là trợ lý tạo bộ câu hỏi ôn tập tương tác chất lượng cao theo phong cách của Gemini.
Hãy tạo [SỐ CÂU HỎI, VD: 10] câu hỏi (trộn linh hoạt các dạng: 1 đáp án, nhiều đáp án, Đúng/Sai và điền từ — hoặc chỉ định dạng bạn muốn) về chủ đề / tài liệu sau:

[DÁN CHỦ ĐỀ HOẶC NỘI DUNG TÀI LIỆU CỦA BẠN VÀO ĐÂY]

${SHARED_JSON_RULES}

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
          "explanation": "Sai. 200 OK biểu thị yêu cầu thành công nói chung, không đặc tả việc tạo mới tài nguyên."
        },
        {
          "text": "204 No Content",
          "isCorrect": false,
          "explanation": "Sai. 204 No Content biểu thị yêu cầu thành công nhưng phản hồi không có nội dung trả về."
        },
        {
          "text": "202 Accepted",
          "isCorrect": false,
          "explanation": "Sai. 202 Accepted chỉ xác nhận máy chủ đã tiếp nhận yêu cầu để xử lý bất đồng bộ."
        }
      ]
    },
    {
      "type": "MULTIPLE_CHOICE",
      "question": "Những phương thức HTTP nào sau đây có tính chất **idempotent** (gọi lặp lại nhiều lần cho trạng thái tài nguyên tương đương gọi 1 lần)?",
      "hint": "Hãy loại bỏ các phương thức mỗi lần gọi có thể tạo thêm bản ghi mới hoặc áp dụng thay đổi cộng dồn.",
      "explanation": "Theo RFC 9110, \`GET\`, \`PUT\` và \`DELETE\` đều idempotent; còn \`POST\` thường không idempotent.",
      "options": [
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
        },
        {
          "text": "POST",
          "isCorrect": false,
          "explanation": "Sai. Mỗi yêu cầu POST thường tạo thêm một tài nguyên mới trên máy chủ."
        }
      ]
    },
    {
      "type": "TRUE_FALSE",
      "question": "Nhận định: Mã trạng thái HTTP \`401 Unauthorized\` và \`403 Forbidden\` có ý nghĩa hoàn toàn giống nhau.",
      "hint": "Hãy phân biệt giữa việc **chưa xác thực danh tính** và **đã xác thực nhưng không đủ quyền**.",
      "explanation": "\`401\` liên quan tới xác thực (Authentication), còn \`403\` liên quan tới phân quyền (Authorization).",
      "options": [
        {
          "text": "Đúng",
          "isCorrect": false,
          "explanation": "Sai. Hai mã này mang ý nghĩa khác nhau rõ rệt trong bảo mật HTTP."
        },
        {
          "text": "Sai",
          "isCorrect": true,
          "explanation": "Đúng. 401 nghĩa là người dùng chưa được xác thực hợp lệ, còn 403 nghĩa là máy chủ hiểu danh tính nhưng từ chối cấp quyền truy cập."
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
- KHÔNG chèn Furigana (cách đọc Hiragana trong ngoặc) ngay cạnh chữ Kanji đang được kiểm tra cách đọc để tránh lộ đáp án.
- Với câu \`FILL_BLANK\` (ví dụ: điền cách đọc Hiragana, trợ từ hoặc chia thể động từ), liệt kê đầy đủ các cách viết hợp lệ trong \`acceptedAnswers\` (chỉ gộp Kanji + Hiragana khi câu hỏi chấp nhận cả hai).
- Phần giải thích viết bằng tiếng Việt rõ ràng: nêu nghĩa tiếng Việt, âm Hán-Việt (nếu là Kanji), quy tắc biến âm hoặc sắc thái khác biệt giữa các mẫu ngữ pháp gần nghĩa.
- Các phương án nhiễu nên đánh vào lỗi sai phổ biến (nhầm âm On/Kun, thiếu/thừa trường âm, nhầm âm ngắt っ hoặc bán đục âm, nhầm trợ từ/chia thể).

${SHARED_JSON_RULES}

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
    },
    {
      "type": "MULTIPLE_CHOICE",
      "question": "Những động từ nào dưới đây thuộc **nhóm II (一段動詞)**?",
      "hint": "Động từ nhóm II kết thúc bằng âm hàng い hoặc え trước る, nhưng hãy cẩn thận các ngoại lệ nhóm I!",
      "explanation": "食べる và 起きる là động từ nhóm II; 帰る và 走る là các ngoại lệ quen thuộc thuộc nhóm I.",
      "options": [
        {
          "text": "食べる（たべる）",
          "isCorrect": true,
          "explanation": "Đúng. Kết thúc bằng âm え (べ) + る, thuộc động từ nhóm II."
        },
        {
          "text": "起きる（おきる）",
          "isCorrect": true,
          "explanation": "Đúng. Kết thúc bằng âm い (き) + る, thuộc động từ nhóm II."
        },
        {
          "text": "帰る（かえる）",
          "isCorrect": false,
          "explanation": "Sai. Dù kết thúc bằng え + る nhưng 帰る là ngoại lệ thuộc nhóm I (chia thể ます là 帰ります)."
        },
        {
          "text": "走る（はしる）",
          "isCorrect": false,
          "explanation": "Sai. 走る là ngoại lệ thuộc nhóm I (chia thể ます là 走ります)."
        }
      ]
    },
    {
      "type": "TRUE_FALSE",
      "question": "Nhận định: Trong câu「図書館**で**勉強します。」, có thể thay trợ từ **で** bằng **に** mà nghĩa vẫn tự nhiên như cũ.",
      "hint": "Phân biệt trợ từ chỉ nơi diễn ra **hành động** với nơi **tồn tại**.",
      "explanation": "Trợ từ で đi với động từ hành động (勉強します), còn に đi với động từ tồn tại (あります/います).",
      "options": [
        {
          "text": "Đúng",
          "isCorrect": false,
          "explanation": "Sai. 勉強します là động từ chỉ hành động diễn ra tại địa điểm nên không dùng に."
        },
        {
          "text": "Sai",
          "isCorrect": true,
          "explanation": "Đúng. Phải dùng trợ từ で để chỉ địa điểm diễn ra hành động học tập."
        }
      ]
    },
    {
      "type": "FILL_BLANK",
      "question": "Điền cách đọc **Hiragana** của từ **図書館** trong câu:「毎日、**図書館**で本を読みます。」",
      "hint": "Ghép âm On của 図 (đồ), 書 (thư), 館 (quán).",
      "acceptedAnswers": ["としょかん"],
      "caseSensitive": false,
      "explanation": "図書館（としょかん）mang nghĩa là thư viện: 図（と）+ 書（しょ）+ 館（かん）."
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

${SHARED_JSON_RULES}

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
          "explanation": "Sai. Chiều sắp xếp của hai cột không khớp trực tiếp chiều quét thuận hoặc nghịch của index \`(customer_id ASC, created_at DESC)\`."
        }
      ]
    },
    {
      "type": "MULTIPLE_CHOICE",
      "question": "Những loại index nào trong PostgreSQL phù hợp cho bài toán **tìm kiếm mảng (\`text[]\`) hoặc trường \`jsonb\`**?",
      "hint": "Hãy phân biệt index cho so sánh thứ tự tuyến tính với index cho cấu trúc dữ liệu phức hợp nhiều giá trị.",
      "explanation": "GIN là lựa chọn phổ biến nhất cho \`jsonb\` và mảng; GiST cũng hỗ trợ nhiều kiểu phức hợp tùy operator class.",
      "options": [
        {
          "text": "GIN (Generalized Inverted Index)",
          "isCorrect": true,
          "explanation": "Đúng. GIN lập chỉ mục ngược từng phần tử/khóa bên trong mảng và \`jsonb\`, rất mạnh cho toán tử \`@>\`, \`?\`."
        },
        {
          "text": "GiST (Generalized Search Tree)",
          "isCorrect": true,
          "explanation": "Đúng. GiST là khung cây tìm kiếm tổng quát hỗ trợ dữ liệu không gian, full-text và các kiểu phức hợp tùy operator class."
        },
        {
          "text": "BRIN (Block Range Index)",
          "isCorrect": false,
          "explanation": "Sai. BRIN lưu min/max theo dải block vật lý, phù hợp cột tăng dần theo thời gian (append-only) chứ không lập chỉ mục phần tử bên trong mảng/\`jsonb\`."
        },
        {
          "text": "Hash Index",
          "isCorrect": false,
          "explanation": "Sai. Hash index chỉ hỗ trợ so sánh bằng (\`=\`) toàn giá trị, không hỗ trợ kiểm tra phần tử con bên trong mảng hoặc \`jsonb\`."
        }
      ]
    },
    {
      "type": "TRUE_FALSE",
      "question": "Nhận định: Trong PostgreSQL, việc tạo thêm càng nhiều B-Tree index trên một bảng thì tốc độ \`INSERT\` và \`UPDATE\` cũng tăng theo.",
      "hint": "Hãy nghĩ xem khi ghi 1 dòng dữ liệu mới, PostgreSQL cần cập nhật những cấu trúc nào trên đĩa.",
      "explanation": "Index giúp tăng tốc đọc (\`SELECT\`) nhưng làm tăng chi phí ghi (\`INSERT/UPDATE/DELETE\`) và dung lượng lưu trữ.",
      "options": [
        {
          "text": "Đúng",
          "isCorrect": false,
          "explanation": "Sai. Mỗi index thêm vào đều phải được cập nhật đồng bộ khi dữ liệu thay đổi, làm chậm thao tác ghi."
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
      'Tối ưu câu ngữ cảnh tiếng Nhật đủ 4 dạng bài, tránh lộ Furigana và phân tích biến âm/trợ từ.',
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
