# Tài liệu Đặc tả Chức năng Cốt lõi — Ứng dụng Trắc nghiệm Cá nhân

## 1. Mục tiêu & Phạm vi
Xây dựng ứng dụng web chạy local phục vụ nhu cầu tự học cá nhân (từ vựng/Kanji/mẫu câu tiếng Nhật, lý thuyết các môn CNTT...).
*   **Trọng tâm:** Tái hiện trọn vẹn trải nghiệm làm bài trắc nghiệm tương tác như trên Gemini (gợi ý, khóa câu khi sai, giải thích chi tiết từng phương án).
*   **Tổ chức dữ liệu:** Quản lý kho đề khoa học bằng Cây thư mục đa cấp kết hợp hệ thống Tag và quy trình Import/Export JSON linh hoạt từ các công cụ AI.
*   **Định hướng:** Ưu tiên gọn nhẹ, dễ dùng hàng ngày ở phiên bản đầu, đồng thời thiết kế mở để nâng cấp thêm các dạng bài tập khác trong tương lai.

---

## 2. Danh sách Chức năng Cốt lõi

### 2.1. Trải nghiệm Làm bài Trắc nghiệm (Chế độ Luyện tập)
*   **Hiển thị từng câu hỏi:** Giao diện tập trung vào từng câu một kèm thanh tiến độ ở phía trên.
*   **Cơ chế trả lời giống Gemini:**
    *   Khi chọn **đúng**: Đánh dấu xanh và hiển thị giải thích củng cố kiến thức.
    *   Khi chọn **sai**: Khóa ngay câu hỏi đó (không cho chọn lại), làm nổi bật đáp án đúng, đồng thời hiển thị đầy đủ **lý do tại sao phương án vừa chọn bị sai** và **lý do tại sao đáp án đúng lại đúng**.
*   **Cơ chế Gợi ý (Hint):**
    *   Mỗi câu có nút mở gợi ý trước khi chọn đáp án (tự ẩn nút nếu câu hỏi không có dữ liệu gợi ý).
    *   Những câu đã bấm xem gợi ý sẽ được **đánh dấu phân biệt** (ký hiệu riêng hoặc gạch chéo trên thanh tiến độ và màn tổng kết) để tách bạch giữa "tự làm đúng" và "làm đúng nhờ gợi ý".
*   **Xáo trộn (Shuffle):** Tự động đảo vị trí các đáp án A/B/C/D cho mỗi lần làm bài; có tùy chọn bật/tắt đảo thứ tự câu hỏi.
*   **Định dạng nội dung:** Hiển thị rõ ràng văn bản tiếng Nhật (Kanji, Kana, mẫu câu) và lý thuyết CNTT (xuống dòng, in đậm, danh sách ý). Chừa sẵn khung hỗ trợ hình ảnh minh họa cho giai đoạn sau.
*   **Màn hình Tổng kết:**
    *   Hiển thị điểm số, tỷ lệ phần trăm đúng, phân loại rõ: *Đúng hoàn toàn*, *Đúng có dùng gợi ý*, và *Làm sai*.
    *   Các nút hành động nhanh: **Chỉ làm lại câu sai**, **Làm lại câu sai + câu đã xem gợi ý**, và **Làm lại toàn bộ**.

### 2.2. Quản lý Cây Thư mục, Tag & Tìm kiếm nhanh
*   **Thanh điều hướng 2 phân khu:**
    *   **Cây thư mục:** Lồng cấp không giới hạn giống hệ thống thư mục trên máy tính. Mỗi bộ đề chỉ thuộc về **một thư mục duy nhất**. Trên Sidebar chỉ hiển thị gọn tên thư mục (kèm số lượng đệ quy và tooltip tên đầy đủ); danh sách bộ đề/bộ thẻ xem tại trang chi tiết thư mục hoặc tìm nhanh qua `Ctrl+K`.
    *   **Hệ thống Tag:** Cho phép gắn nhiều Tag lên một bộ đề để phân loại chéo (ví dụ: `#kanji-n4`, `#ly-thuyet-mang`, `#on-thi`). Hiển thị danh sách/cây Tag song song để lọc nhanh.
*   **Thao tác quản lý:** Tạo mới, đổi tên, xóa, di chuyển bộ đề hoặc thư mục sang nhánh khác.
*   **Tìm kiếm nhanh (Mức cơ bản):** Ô tìm kiếm giúp lọc nhanh và nhảy thẳng tới **tên bộ đề** hoặc **tên Tag** mong muốn.
*   **Làm bài tổng hợp:**
    *   Cho phép chọn một **thư mục cha** (tự động gom toàn bộ bộ đề trong cả các thư mục con), chọn một/nhiều **Tag**, hoặc **kết hợp cả Thư mục và Tag**.
    *   Cho phép chọn số lượng câu muốn luyện để sinh nhanh một phiên làm bài trộn ngẫu nhiên.

### 2.3. Quy trình Import / Export JSON & Chỉnh sửa trực tiếp
*   **2 phương thức Import:**
    1. Tải file `.json` từ máy tính.
    2. Dán trực tiếp đoạn mã JSON vừa copy từ Gemini vào ô nhập liệu.
*   **Nút "Copy Prompt mẫu":** Đặt sẵn ngay trong màn hình Import để lấy nhanh câu lệnh chuẩn yêu cầu AI xuất JSON đúng định dạng ứng dụng cần.
*   **Màn hình Xem trước (Preview) trước khi lưu:**
    *   Kiểm tra tính hợp lệ của JSON AI tạo ra, chỉ rõ câu nào bị thiếu trường bắt buộc (như thiếu đáp án đúng) hoặc thiếu trường tùy chọn (như thiếu gợi ý/giải thích).
    *   Cho phép rà soát nhanh danh sách câu hỏi trước khi xác nhận lưu vào thư mục.
*   **Chỉnh sửa trực tiếp trên ứng dụng:** Cho phép sửa nội dung câu hỏi, đáp án, phần giải thích, gợi ý, hoặc thêm/xóa câu lẻ ngay trong app (kể cả khi phát hiện lỗi trong lúc đang làm bài).
*   **Export 3 cấp độ:**
    1. **Xuất 1 bộ đề lẻ:** Xuất đề trắng để lưu trữ rời hoặc chia sẻ.
    2. **Xuất 1 nhánh thư mục:** Giữ nguyên cấu trúc thư mục con và toàn bộ bộ đề bên trong.
    3. **Xuất toàn bộ dữ liệu (Backup):** Sao lưu định kỳ toàn bộ cây thư mục, bộ đề, Tag và dữ liệu lịch sử.

### 2.4. Lịch sử làm bài & Kho câu sai
*   **Lưu lịch sử ngầm:** Tự động lưu lại kết quả mỗi lần hoàn thành bài (thời điểm, điểm số, danh sách câu sai, danh sách câu đã xem gợi ý) để tích lũy dữ liệu cho các thống kê về sau. *Không cần lưu trạng thái làm dở giữa chừng.*
*   **Kho câu sai:**
    *   Tự động gom các câu làm sai từ mọi bộ đề vào một khu vực ôn tập riêng.
    *   Hỗ trợ lọc câu sai theo Thư mục/Tag để ôn tập trung và gỡ khỏi kho khi đã làm đúng lại (hoặc đánh dấu đã thuộc).

---

## 3. Nguyên tắc Thiết kế Dữ liệu để Dễ Mở rộng
1. **Chừa sẵn định danh loại câu hỏi:** Ngay từ bản đầu tiên, mỗi câu hỏi trong JSON cần có sẵn trường loại câu hỏi (mặc định là trắc nghiệm 1 đáp án) và trường hình ảnh (tùy chọn). Điều này đảm bảo các file JSON cũ vẫn tương thích hoàn toàn khi nâng cấp sau này.
2. **Định danh cố định cho từng câu hỏi:** Mỗi câu hỏi có mã định danh (ID) riêng để khi chỉnh sửa lỗi chính tả trực tiếp trên app, lịch sử làm bài và Kho câu sai vẫn nhận diện đúng câu đó.
3. **Tách biệt Đề gốc và Dữ liệu học tập:** Nội dung bộ đề (câu hỏi, đáp án, giải thích) được tách riêng với dữ liệu quá trình học (lịch sử, điểm số, danh sách câu sai) giúp luồng Import/Export rõ ràng và không bị ghi đè nhầm.

---

## 4. Lộ trình Triển khai theo Giai đoạn

### Giai đoạn 1: Xương sống & Làm bài cốt lõi (MVP)
*   Chốt cấu trúc JSON chuẩn và nội dung Prompt mẫu.
*   Xây dựng cây thư mục đa cấp (tạo, đổi tên, xóa, di chuyển).
*   Xây dựng màn hình Import (dán JSON + tải file), nút Copy Prompt mẫu và màn hình Preview kiểm lỗi.
*   Xây dựng màn hình làm bài giống Gemini (đảo đáp án, gợi ý có đánh dấu, khóa câu khi sai, giải thích chi tiết từng phương án).
*   Xây dựng màn hình Tổng kết + nút làm lại câu sai / câu đã xem gợi ý.
*   Lưu ngầm lịch sử mỗi lần hoàn thành bài.

### Giai đoạn 2: Sửa bài, Tag, Tìm kiếm & Làm bài tổng hợp
*   Tính năng chỉnh sửa trực tiếp câu hỏi/đáp án/giải thích ngay trên ứng dụng.
*   Hệ thống Tag + danh sách Tag song song với cây thư mục.
*   Ô tìm kiếm nhanh theo tên bộ đề và tên Tag.
*   Tính năng Làm bài tổng hợp (theo Thư mục, theo Tag hoặc kết hợp cả hai).
*   Tính năng Export đủ 3 cấp độ (bộ đề lẻ, nhánh thư mục, sao lưu toàn bộ).

### Giai đoạn 3: Ôn tập thông minh & Hình ảnh
*   Khu vực **Kho câu sai** (lọc, ôn tập riêng và gỡ câu khi đã thuộc).
*   Hỗ trợ đính kèm và hiển thị hình ảnh minh họa trong câu hỏi/giải thích.
*   Khai thác dữ liệu lịch sử đã thu thập để hiển thị thống kê cơ bản (khi có nhu cầu).

### Giai đoạn 4: Mở rộng Dạng bài & Flashcard
*   Bổ sung các dạng câu hỏi mới: **Chọn nhiều đáp án đúng**, **Điền từ vào chỗ trống**, và **Đúng/Sai**.
*   Xây dựng phân khu **Flashcard** tách biệt thành một tính năng/thư mục riêng.