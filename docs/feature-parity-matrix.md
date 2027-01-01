# Khôi phục bản demo 31/12/2026

## Baseline và phạm vi

Checkout gốc trên ổ New Volume ở `0390037`, commit lúc 22:50 ngày 30/12 theo giờ Việt Nam. Reflog thu được khi gắn ổ ở chế độ chỉ đọc chưa có commit mới của checkout gốc vào chiều 31/12. Thư mục tham chiếu `anatomar-v1-baseline` được giữ từ lần đối chiếu trước, dùng cùng HEAD. Checkout gốc có thay đổi chưa commit. Cả hai bản đều còn trình mở PDF theo chương, mục lục và luồng nhiệm vụ đọc. Đã thao tác trên snapshot tham chiếu bằng Edge Chromium với SVG Tim, liên kết mô hình, Bài 20 ở trang PDF 214 và tìm mục lục. Đây là tham chiếu cho các luồng đã đối chiếu. Các hành vi chỉ có trong checkout gốc cần so sánh riêng.

Nhánh `fix/anatomar-full-feature-parity` bắt đầu tại `24bd7d8`. Production dùng GitHub Pages từ `dev`. Hai bản ghi nhiệm vụ đọc hiện có trên Supabase dùng ID giáo trình và phiên bản như demo, gồm Bài 20 và Bài 23. Bản PDF đã tải lên có 61.631.537 byte theo metadata hosted và đang thuộc đối tượng R2 đã gắn với tài nguyên. Nhóm xác nhận có quyền sử dụng bản PDF trong AnatomAR.

## Kiểm kê

| Màn hình | Hành vi baseline | Regression hoặc kiểm tra hiện tại | Mức | Trạng thái |
| --- | --- | --- | --- | --- |
| X01, X02, X06, X08 | Trang giới thiệu, chuyển hướng, lỗi quyền và không tìm thấy | Kiểm thử lại trang bắt đầu, điều hướng, màn hình lỗi và responsive | P2 | Chờ kiểm thử lại |
| X03–X05 | Đăng nhập, đăng ký, xác nhận email, khôi phục mật khẩu | Site URL và hai callback hosted đã đối chiếu. Cấu hình xác nhận email được bật. Chờ kiểm tra email thật trong lần nghiệm thu này | P1 | Chờ email thật |
| X07 | Thông báo và đọc lại | Đọc danh sách, đánh dấu, quay lại nhiệm vụ theo vai trò | P2 | Chờ kiểm thử lại |
| X09, X10 | Hồ sơ, tùy chọn giao diện | Hồ sơ Supabase và giảm chuyển động cần bảo toàn. Rà soát khả năng lưu chủ đề và khi mở phiên mới | P1 | Chờ kiểm thử lại |
| P01–P03 | Khám phá hệ, xem mẫu, đề xuất và tra cứu đề xuất | Rà liên kết, dữ liệu công khai, thẻ mẫu và quy trình gửi đề xuất | P1 | Chờ kiểm thử lại |
| S01 | Lớp, tiến độ, nhiệm vụ, ôn và lịch sử | Bài giao và ghi chú từng dùng hai nguồn. Luồng lớp, thành viên và bài giao đã chạy trên staging PostgreSQL qua PostgREST | P1 | PASS cho luồng đã chạy |
| S02, S03 | Chọn cấu trúc trên SVG, xem mô tả, mở lý thuyết, ảnh 2D, PDF, 3D hoặc giáo trình | Production cũ mở thư viện chung qua một bước trung gian. Đã nối bài xuất bản và tài nguyên theo ID cơ quan, giữ thẻ thông tin và thao tác trên mô hình | P0 | Chờ nghiệm thu toàn bộ kịch bản |
| S02 · Giáo trình | Mục lục và bộ lọc theo hệ, mở trang PDF, ghi chú và đánh dấu ôn | Production cũ chỉ còn chọn tệp. Khôi phục mục lục, khoảng trang, điều khiển PDF và ghi chú Supabase | P0 | Chờ nghiệm thu bản ứng viên |
| S01, S02 · Nhiệm vụ đọc | Mở đúng phiên bản, tới trang đã giao và xác nhận đã đọc | Đã sửa định tuyến theo ID giáo trình. Phân biệt đã mở với đã hoàn thành | P0 | Chờ nghiệm thu bản ứng viên |
| S04, S06 | Quiz, định vị, từng đáp án lưu, kết quả và thi thử | Đã kiểm thử lưu quiz được giao, nộp và xem điểm. Thi thử chọn hệ, tải lại giữ đáp án. Rà riêng quiz 3D và lịch sử | P1 | PASS cho quiz chữ và thi thử |
| S05 | Ôn thẻ thường, theo nhiệm vụ, cách quãng | Đã kiểm thử bộ thẻ được giao và tiến độ của lớp. Cần đối chiếu thêm nhóm đến hạn và thoát/tiếp tục | P1 | PASS cho lượt ôn được giao |
| T01–T03 | Tổng quan lớp, thành viên và báo cáo | Tạo lớp, vào lớp, thêm/gỡ thành viên, theo dõi số mục hoàn thành qua hai phiên | P1 | PASS trên staging |
| T04, T05, T09 | Kho học liệu, soạn bài Atlas và trình chiếu | Đã kiểm tra soạn bài và lưu góc nhìn. Khôi phục ánh xạ ID của mô hình khi trình chiếu qua URL R2, chờ thử tách mô hình và công bố đáp án. Bản soạn nhiều GLB có metadata từng mesh cần đối chiếu riêng | P1 | Chưa đạt toàn bộ |
| T06, T10 | Giao nhiệm vụ đúng loại, phiên bản và theo dõi kết quả | Atlas, quiz và thẻ đã được giao và chấm tiến độ trên staging. Bài đọc giáo trình đang nghiệm thu | P0 | PASS cho Atlas, quiz và thẻ |
| T07, T08, T11 | Soạn thẻ, quiz và phản hồi học liệu | Soạn quiz/thẻ và kiểm thử duyệt phiên bản đạt trên staging. Cần rà đầy đủ lọc, câu hỏi 3D, phản hồi đề xuất và hỏi đáp | P1 | Chưa đạt toàn bộ |
| A01–A06 | Quản trị tài khoản, danh mục, tài nguyên, duyệt và cấu hình | Quản trị đã duyệt bài, quiz, thẻ trên staging. Sinh viên bị chặn ở tuyến quản trị. Các thao tác còn lại cần tái kiểm thử | P1 | Chưa đạt toàn bộ |
| RAG và AR | Trợ lý và liên kết trang giáo trình, xem qua thiết bị hỗ trợ AR | Liên kết PDF của chatbot đi vào trình đọc. Hạ tầng backend giữ cấu hình hiện tại. Kiểm tra AR vật lý và hồi quy hội thoại cần chạy riêng | P1 | Chờ kiểm thử |

## Trạng thái bàn giao

Staging chạy frontend nhánh tích hợp trên loopback, PostgreSQL 18 và PostgREST 13. Phiên Auth được cấp bởi fixture của staging. Điều khiển mô hình được kiểm tra với asset R2 thật, đồng thời điều chỉnh CORS trong harness so với origin loopback. Website thực vẫn cần nghiệm thu CORS với origin `vtkh.cloud`. Các SQL mới được áp dụng trên database cô lập trước. Bộ dịch vụ chạy đạt 26/26 ca và signer Deno đạt 2/2, gồm kiểm tra phiên, quyền đọc bản PDF, định dạng và thời hạn URL ký. Bản sao dữ liệu public Supabase trước thay đổi được ghi ngoài Git.

Chỉ hợp nhất khi hoàn tất các ca bắt buộc và không còn regression nghiêm trọng trong phạm vi bản demo. Tại thời điểm ghi ma trận, bản ứng viên chưa hợp nhất và website công khai đang phục vụ `24bd7d8`.
