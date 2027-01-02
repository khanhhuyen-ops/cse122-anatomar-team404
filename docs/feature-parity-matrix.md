# Khôi phục bản demo 31/12/2026

## Baseline và phạm vi

Checkout gốc trên ổ New Volume ở `0390037`, commit lúc 22:50 ngày 30/12 theo giờ Việt Nam. Reflog thu được khi gắn ổ ở chế độ chỉ đọc chưa có commit mới của checkout gốc vào chiều 31/12. Thư mục tham chiếu `anatomar-v1-baseline` được giữ từ lần đối chiếu trước, dùng cùng HEAD. Đối chiếu 41 tệp JavaScript, 35 trang, 6 tệp CSS, trang chủ và dữ liệu mẫu giữa checkout gốc và snapshot sau khi chuẩn hóa xuống dòng. Các tệp này khớp. Cả hai bản đều có trình mở PDF theo chương, mục lục và luồng nhiệm vụ đọc. Đã thao tác trên snapshot tham chiếu bằng Edge Chromium với SVG Tim, liên kết mô hình, Bài 20 ở trang PDF 214 và tìm mục lục. Đây là tham chiếu cho các luồng đã đối chiếu. Các hành vi chỉ có trong checkout gốc cần so sánh riêng.

Nhánh `fix/anatomar-full-feature-parity` bắt đầu tại `24bd7d8`. Production dùng GitHub Pages từ `dev`. Hai bản ghi nhiệm vụ đọc hiện có trên Supabase dùng ID giáo trình và phiên bản như demo, gồm Bài 20 và Bài 23. Bản PDF đã tải lên có 61.631.537 byte theo metadata hosted và đang thuộc đối tượng R2 đã gắn với tài nguyên. Nhóm xác nhận có quyền sử dụng bản PDF trong AnatomAR.

## Kiểm kê

| Màn hình | Hành vi baseline | Regression hoặc kiểm tra hiện tại | Mức | Trạng thái |
| --- | --- | --- | --- | --- |
| X01, X08, X09, X10 | Trang chủ, giới thiệu, thiếu quyền và không tìm thấy | Smoke test desktop và mobile các tuyến giới thiệu, Auth và lỗi. | P2 | PASS cho các tuyến đã mở |
| X02–X04 | Đăng nhập, đăng ký, xác nhận email, khôi phục mật khẩu | Đăng ký và đặt lại mật khẩu dùng hộp Gmail kiểm thử qua Resend. Đăng nhập trước xác minh bị từ chối, callback đúng trang, mật khẩu mới hoạt động và mật khẩu cũ bị từ chối. Tài khoản thử đã được dọn. | P1 | PASS trên website thực |
| X07 | Nhận thông báo, đánh dấu từng mục hoặc tất cả, mở đúng nội dung | Giảng viên giao hai bài đọc, sinh viên mở đúng nhiệm vụ từ thông báo. Đã đọc và read_at giữ qua đăng nhập lại. Tài khoản ngoài lớp không thấy thông báo. | P1 | PASS staging và vtkh.cloud |
| X05 | Đổi tên hồ sơ và giữ đúng vai trò | Tên mới giữ trong Supabase và xuất hiện ở phiên đăng nhập độc lập. | P1 | PASS trên vtkh.cloud |
| X06 | Đổi giao diện, giảm chuyển động và tải lại khi lỗi | Staging qua lỗi đọc và lỗi lưu. Trên vtkh.cloud, tùy chọn Tối và giảm chuyển động lưu và đọc lại ở phiên đăng nhập mới. | P1 | PASS staging và vtkh.cloud |
| P01 | Lọc hệ, tìm không dấu, giữ bộ lọc và trạng thái rỗng | Khách lọc từ danh mục, mở đúng mẫu Tim rồi quay lại. Xóa bộ lọc khôi phục số mục theo cấu hình Supabase. | P1 | PASS trên vtkh.cloud |
| P02 | Mở mẫu 3D, hoạt ảnh, nguồn và trạng thái lỗi | Đã kiểm sáu mô hình và ba video trên website. Staging mô phỏng lỗi ký hoặc hết hạn từng tệp, giữ phần chữ, giữ focus và thử lại. | P1 | PASS trên staging và vtkh.cloud. [QA](qa-report.md#website-thực--khôi-phục-tải-mô-hình-và-video-công-khai-p02) |
| P03/A05 | Khách gửi, quản trị xử lý, khách tra cứu phản hồi | Đã thử cả tiếp nhận và từ chối. Khách xem lại đúng phản hồi bằng mã trong phiên mới. | P1 | PASS trên vtkh.cloud. [QA](qa-report.md#website-thực--danh-mục-khách-và-phản-hồi-đề-xuất) |
| S01 | Lớp, tiến độ, nhiệm vụ, ôn và lịch sử | Bài giao và ghi chú từng dùng hai nguồn. Luồng lớp, thành viên và bài giao đã chạy trên staging PostgreSQL qua PostgREST | P1 | PASS cho luồng đã chạy |
| S01, S02, S03 · Đề xuất | Sinh viên gửi và xem yêu cầu, giảng viên phụ trách phản hồi | Đã kiểm thử gửi từ bài cơ quan, theo dõi trên dashboard, lọc theo cơ quan, phản hồi và đọc qua phiên khác. RPC xử lý gửi trùng và quyền riêng của người gửi. | P1 | PASS website cho gửi/lưu qua phiên, PASS staging cho phản hồi và RLS |
| S01 · Sổ tay | Lọc theo hệ, xem mục cần ôn, bỏ cờ, xóa mục và đi tới giáo trình | Đã kiểm thử liên kết từ trình đọc, ghi chú theo tài khoản, lọc, bỏ cờ, kiểm tra lại bằng phiên mới và xóa trên Supabase. | P1 | PASS trên vtkh.cloud |
| S02, S03 | Chọn cấu trúc trên SVG, xem mô tả, mở lý thuyết, ảnh 2D, PDF, 3D hoặc giáo trình | Production cũ mở thư viện chung qua một bước trung gian. Đã thao tác chọn Tim từ SVG, mở ảnh 2D, mô hình và kéo phân tách. TA2 mở PDF bằng trình duyệt trên trang nguồn vì máy chủ nguồn chặn iframe. | P0 | PASS trên vtkh.cloud (SVG, 2D, 3D) và staging (PDF ngoài) |
| S02 · So sánh cơ quan | So sánh song song lý thuyết bài đã xuất bản, đổi cột và mở S03 | Bản Cloud trước sửa chỉ dùng mô tả danh mục. Bản hiện tại chính xác theo bài Supabase và quyền lớp, giữ lựa chọn danh mục cho cơ quan chưa có bài. | P1 | PASS staging và website. [QA](qa-report.md#website-thực--so-sánh-cơ-quan-theo-bài-giải-phẫu) |
| S02 · Giáo trình | Mục lục và bộ lọc theo hệ, mở trang PDF, ghi chú và đánh dấu ôn | Production cũ chỉ còn chọn tệp. Đã mở Bài 20 tại trang 214, chuyển trang, tải lại, tìm tên không dấu và đọc ghi chú từ phiên đăng nhập mới. | P0 | PASS staging, trang 214 và điều khiển trang đã qua trên vtkh.cloud |
| S01, S02 · Nhiệm vụ đọc | Mở đúng phiên bản, tới trang đã giao và xác nhận đã đọc | Giảng viên giao Bài 20. Sinh viên mở đúng trình đọc, xác nhận sau khi mở tệp. Phiên khác và giảng viên cùng thấy hoàn thành 1/1. | P0 | PASS trên vtkh.cloud |
| S03, T11 · Hỏi đáp | Phiên bản bài và lớp, phản hồi có học liệu, FAQ ẩn danh | Trên website, sinh viên hỏi từ nhiệm vụ ghim, giảng viên đính kèm đúng bài, thành viên lớp mở được và bỏ ghim giữ phản hồi riêng. SQL kiểm tra link khi quyền thay đổi. | P1 | PASS trên vtkh.cloud |
| S04, S06 | Quiz, định vị, từng đáp án lưu, kết quả và thi thử | Quiz được giao lưu qua phiên. Trên website, quiz Tim 3D tải mô hình, giữ đáp án sau tải lại và chấm điểm. Thi thử giữ đáp án và đồng hồ ở phiên mobile mới. | P1 | PASS trên vtkh.cloud |
| S05 | Ôn thẻ thường, theo nhiệm vụ, cách quãng | Đã kiểm thử bộ thẻ được giao, tiến độ của lớp và liên kết vào bộ lọc thẻ đến hạn. | P1 | PASS các ca đã chạy |
| T01–T03 | Tổng quan lớp, thành viên và báo cáo | Tạo lớp, vào lớp, thêm/gỡ thành viên, theo dõi số mục hoàn thành qua hai phiên | P1 | PASS trên staging |
| T04, T05, T09 | Kho học liệu, soạn bài Atlas và trình chiếu | Đã nạp hai GLB bằng vé fixture, lưu metadata vào PostgreSQL, duyệt và phân tách bằng asset R2 thật. Kiểm tra mặt cắt, hoạt ảnh, đố ngẫu nhiên, công bố đáp án và lưu góc nhìn. | P1 | PASS staging |
| T05, T09 · Nhân bản | Chọn cơ quan cùng hệ còn trống, giữ học liệu và đặt lại gán cấu trúc | Kiểm tra nhân bản với GLB thật trên R2, chọn lại cấu trúc rồi lưu và đăng nhập lại. Supabase phân biệt thử lại cùng yêu cầu với yêu cầu đổi đích. | P1 | PASS trên vtkh.cloud |
| T05 · Gửi duyệt bộ GLB | Giữ bản nháp đang soạn. Yêu cầu vị trí và chức năng cho từng mesh trước khi gửi | Bộ mô tả thiếu bị chặn trên trình duyệt và ở Supabase. Bản đủ mô tả giữ đúng tệp R2 và xuất hiện trong hàng đợi sau đăng nhập lại. | P1 | PASS trên vtkh.cloud |
| T05, T09 | Xem trước bản đang soạn, tìm từng tài nguyên và giao theo lớp | Đã xem chú thích SVG, mô hình GLB và mô tả mesh trước khi lưu. Kho lọc được theo loại, xem trước ảnh và mở biểu mẫu giao đúng tệp của bản đã xuất bản cho lớp đủ quyền. | P1 | PASS trên vtkh.cloud |
| T03, T08 | Chọn cấu trúc trên mô hình và xem trước câu hỏi, hai mặt thẻ | Đã chọn một cấu trúc Tim trên canvas, gán đủ bốn phương án, xem đáp án, kiểm tra hai mặt thẻ và lưu qua Supabase. Danh sách thay cho canvas đã được kiểm thử với WebGL tắt. | P1 | PASS trên vtkh.cloud; fallback kiểm tra staging |
| T10 | Giao nhiệm vụ đúng loại, phiên bản và theo dõi kết quả | Atlas, quiz, thẻ, giáo trình, GLB, ảnh, PDF và bài lý thuyết đều mở đúng đích trên staging. | P0 | PASS staging |
| T07, T08, T11 | Soạn thẻ, quiz và phản hồi học liệu | Soạn quiz/thẻ, chọn bộ phận Tim trong trình soạn câu hỏi và duyệt phiên bản đã chạy. Các trang đề xuất và tiến độ mở được. | P1 | PASS ca nghiệp vụ và smoke đã chạy |
| A01–A06 | Quản trị tài khoản, danh mục, tài nguyên, duyệt và cấu hình | Quản trị duyệt bài, quiz, thẻ và mở giao diện xem mô hình. RLS chặn sinh viên ngoài lớp đọc bộ GLB, nhiệm vụ, ghi chú. Các tuyến quản trị mở được. | P1 | PASS ca nghiệp vụ và smoke đã chạy |
| A05 | Lọc lịch sử và xem phiên bản đã duyệt, nhiệm vụ ghim bản trước | Đã duyệt từ A01, kiểm tra lịch sử A05 qua hai phiên, lọc theo hệ/loại/quyết định, mở bộ câu hỏi 3D và kiểm tra chặn sai vai trò. | P1 | PASS trên vtkh.cloud |
| A02 | Chi tiết tài khoản, lớp phụ trách, lọc và tạo giảng viên | Đã mở chi tiết, lọc, xem lớp đang phụ trách, tạo giảng viên và kiểm tra quyền Auth thật. Đã kiểm tra vô hiệu hóa, từ chối đăng nhập và kích hoạt lại. | P1 | PASS trên vtkh.cloud |
| RAG và AR | Trợ lý và liên kết trang giáo trình, xem qua thiết bị hỗ trợ AR | Chatbot trả HTTP 200 và hiển thị phản hồi trên vtkh.cloud. Liên kết trang PDF trỏ vào trình đọc. AR trên thiết bị vật lý chưa thuộc lượt kiểm thử. | P2 | PASS chatbot |

## Trạng thái bàn giao

Staging chạy frontend nhánh tích hợp trên loopback, PostgreSQL 18 và PostgREST 13. Phiên Auth được cấp bởi fixture của staging. Điều khiển mô hình được kiểm tra với asset R2 thật, đồng thời điều chỉnh CORS trong harness so với origin loopback. Bản phát hành `e22f1f1` đã tải SVG, ảnh, GLB và PDF từ origin `vtkh.cloud` trong Playwright, sau khi xác minh 8 tệp frontend khớp Git. Các SQL mới được áp dụng trên database cô lập trước. Bộ dịch vụ chạy đạt 26/26 ca và signer Deno đạt 2/2, gồm kiểm tra phiên, quyền đọc bản PDF, định dạng và thời hạn URL ký. Bản sao dữ liệu public Supabase trước thay đổi được ghi ngoài Git.

Bản khôi phục chính đã vào `dev` và phát hành từ [PR 36](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/36). Nhánh bổ sung cho đề xuất và sổ tay chạy qua quy trình kiểm thử riêng. Vai trò, ca kiểm thử chưa chạy và trạng thái triển khai được ghi trong [báo cáo QA](qa-report.md).


## Bản phát hành thứ hai

PR 38 đã phát hành `3bc6389` trên `vtkh.cloud`. Đối chiếu 7/7 tệp cập nhật với Git. Đề xuất tạo từ bài Tim xuất hiện trong bảng `topic_suggestions` và ở dashboard qua phiên đăng nhập độc lập. Ghi chú PDF đã qua thao tác lọc, bỏ cờ, mở lại bằng phiên độc lập và xóa trực tiếp trên website. Kiểm thử tăng cường Firefox đạt đăng nhập, SVG, ảnh 2D, trang PDF 214–215 và lối mở sổ tay. [Lượt phát hành](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53067261882).

Phạm vi kiểm thử gồm 36 tuyến giao diện ở hai viewport, các luồng A–J được ghi trong QA và bộ test sau cập nhật. Đã chạy lại các ca SVG, ảnh Tim, trình đọc và sổ tay trên Firefox và WebKit. AR trên thiết bị vật lý và minh chứng của sinh viên theo hồ sơ CSE122 chờ xác minh riêng.


## Bản phát hành đề xuất và bàn giao

[PR 39](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/39) phát hành `c235578` trên Pages, xác minh 5/5 tệp JavaScript khớp Git. T11 và A05 đã qua hai luồng trực tiếp trên website. Giảng viên tiếp nhận và nối bản nháp, quản trị duyệt, sinh viên mở đúng học liệu, sau đó giảng viên chuyển một yêu cầu khác vào hàng đợi quản trị. Cả ba vai trò dùng tài khoản Supabase thực. [Lượt triển khai](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53068125756).


## Bản phát hành học liệu theo lớp

S01 khôi phục đường dẫn từ danh sách lớp vào học liệu được cấp và nhiệm vụ của lớp. Trên `vtkh.cloud`, giảng viên tạo lớp, quản trị duyệt bài dành riêng cho lớp, sinh viên mở đúng bài. Khi gỡ thành viên, quyền đọc bài và danh mục của lớp bị thu hồi. Staging cũng chạy trường hợp lớp lưu trữ và lọc nhiệm vụ cùng lớp. [Lượt phát hành 04c0114](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53068882186).

## Bản phát hành báo cáo giảng viên

| Màn hình | Hành vi đối chiếu | Trạng thái |
| --- | --- | --- |
| T01 | Tổng quan lớp, sáu thẻ nghiệp vụ, tiến độ theo lớp, cảnh báo và công việc cần xử lý | PASS luồng tổng quan và cảnh báo trên website |
| T04 | Lọc lớp, sinh viên, hệ, nhiệm vụ, lịch sử quiz và thẻ, câu sai, bài củng cố, CSV và nhắc theo dữ liệu đang xem | PASS ca lọc, chi tiết, câu sai, CSV, nhắn và chống trùng trên website |
| T04/T07 | Xuất theo lớp và bản chốt sau lưu trữ | PASS CSV toàn lớp trên staging, PASS bản chốt sau lưu trữ trên website. Lớp lưu trữ trước thời điểm triển khai có thể xem dữ liệu còn lưu. |

[QA và lượt phát hành](qa-report.md#website-thực--báo-cáo-giảng-viên).

## Bản phát hành quản lý lớp T07

T07 đã khôi phục danh sách có tìm kiếm, trạng thái và liên kết đúng vào Tổng quan, Thành viên, Nhiệm vụ, Học liệu, Tiến độ. Tạo/sửa mô tả, sinh viên tham gia bằng mã, gỡ thành viên, xem học liệu đã duyệt, xuất CSV và lưu trữ đã kiểm thử trên website. [QA](qa-report.md#website-thực--quản-lý-lớp-t07).

| Màn hình | Hành vi baseline | Kết quả kiểm tra | Trạng thái |
| --- | --- | --- | --- |
| A01 | Hoạt động gần đây và độ phủ học liệu theo hệ | Bản demo có hai vùng và bản Cloud trước thay đổi thiếu chúng. Kiểm tra bằng trình duyệt với vai trò quản trị, ảnh lưu ngoài Git. | PASS trên website sau khi khôi phục A01. [QA](qa-report.md#website-thực--bảng-điều-khiển-quản-trị) |

## Bản phát hành bảng điều khiển quản trị

| Màn hình | Hành vi baseline và đối chiếu | Trạng thái |
| --- | --- | --- |
| A01/A05 | Tác vụ, hoạt động gần đây, metadata và độ phủ. Hai bài thử được duyệt/từ chối, danh mục theo hệ chỉ mở bản đã công bố. | PASS ca nghiệp vụ trên website |
| A04 | Bản demo có thao tác lưu trữ, khôi phục và cảnh báo tham chiếu riêng. Cloud có trạng thái trong biểu mẫu sửa và nút Xóa trực tiếp. | PASS trên website cho lưu trữ, khôi phục và kiểm tra tham chiếu. [QA](qa-report.md#website-thực--lưu-trữ-và-khôi-phục-tài-nguyên) |

[QA và bằng chứng](qa-report.md#website-thực--bảng-điều-khiển-quản-trị).

## Bản phát hành lưu trữ tài nguyên A04

| Màn hình | Hành vi đối chiếu | Trạng thái |
| --- | --- | --- |
| A04 | Lưu trữ và khôi phục tài nguyên, chặn liên kết còn được sử dụng, giữ tệp, nạp lại qua phiên độc lập | PASS các thao tác đã xác minh trực tiếp trên website |
| A04 | Xem metadata các mục còn lưu riêng trong danh mục cơ quan | PASS trên website. Sau khi hợp nhất danh mục, A04 hiển thị 16 mục còn lưu riêng. [QA](qa-report.md#website-thực--danh-mục-và-metadata-a04) |
| A03 | Chi tiết hệ, đề mục và học liệu của từng cơ quan, thêm cơ quan trong hệ | PASS trên website cho chi tiết, đề mục, cơ quan, tài nguyên và lưu trữ. [QA](qa-report.md#website-thực--chi-tiết-hệ-cơ-quan) |

[QA trên website](qa-report.md#website-thực--lưu-trữ-và-khôi-phục-tài-nguyên).

## Bản phát hành chi tiết hệ cơ quan A03

A03 khôi phục chi tiết hệ, đề mục, cơ quan và học liệu gắn qua danh mục hoặc bài đã công bố. Đã thử trực tiếp tạo hệ, thêm đề mục, thêm và gỡ cơ quan, lưu trữ và khôi phục. Các mục còn tham chiếu bị chặn. Xem chi tiết trên desktop và mobile đạt. [QA trên website](qa-report.md#website-thực--chi-tiết-hệ-cơ-quan).

## Bản phát hành danh mục và metadata A04

| Hạng mục | Trạng thái hiện tại |
| --- | --- |
| Danh sách hợp nhất và metadata của A04 | PASS trên website. 29 mục khớp kiểm kê Supabase, 16 mục danh mục trước đó xuất hiện trong thư viện. |
| Lọc loại, trạng thái và quyền, mở một mục qua mã danh mục | PASS trên staging và website. Mô hình van động mạch chủ kết xuất bằng tệp R2 thật. |
| Sửa metadata và duyệt quyền cho mục chỉ có mã danh mục | PASS trên website cho cập nhật nguồn, giấy phép, xác nhận quyền, lưu trữ và khôi phục. Cập nhật metadata giữ nguyên tệp của mẫu đã duyệt. [QA](qa-report.md#website-thực--cập-nhật-quyền-và-metadata-a04) |
| Minh chứng môn học | Chưa có video OBS từng màn hình gắn người thực hiện, thẻ Trello và frame Figma được duyệt. AR trên thiết bị thật chờ ca thử có thiết bị. |

[QA trên website](qa-report.md#website-thực--danh-mục-và-metadata-a04).

## Bản phát hành cấu hình công khai A06

| Hạng mục | Trạng thái hiện tại |
| --- | --- |
| A06 · Chọn thứ tự, tóm tắt, đặt lại, xác nhận và xem mẫu | PASS thao tác chỉnh trên staging. Đã xác nhận lưu cấu hình, đọc đúng thứ tự, hiển thị mobile và phân quyền trên website. |
| S04, S06 · Quiz 3D và thi thử | PASS trên website cho mở viewer Tim, lưu đáp án, kết quả và khôi phục bài thi thử ở phiên mobile độc lập. |
| A05 · Lịch sử theo hệ, loại và quyết định | PASS trên website cho bộ lọc lịch sử, phiên bản đã duyệt và đối chiếu nhiệm vụ ghim. [QA](qa-report.md#website-thực--lịch-sử-duyệt-a05) |

[QA A06](qa-report.md#website-thực--cấu-hình-công-khai-a06) · [QA học tập](qa-report.md#website-thực--quiz-3d-và-thi-thử).

## Dữ liệu trình diễn Atlas

| Hạng mục | Trạng thái hiện tại |
| --- | --- |
| S01/S03/T10 · Bài Tim, sơ đồ lồng ngực, FAQ và tiến độ | PASS trên staging và website. Hai đích mở đúng loại. Tiến độ còn sau tải lại. Ghi chú riêng chỉ mở được bằng tài khoản chủ. |
| S01/S03/T10 · Nhiệm vụ mẫu mô hình 3D và ảnh Tim | PASS trên staging và website. Mỗi mục ghim đúng phiên bản và tài nguyên. Sinh viên mở GLB, dùng nút điều khiển, mở ảnh 2D và xác nhận từng mục. Tiến độ 1/2 qua phiên mới rồi 2/2 sau tải lại. [QA](qa-report.md#website-thực--nhiệm-vụ-mẫu-mô-hình-và-ảnh-tim) |
| Chạy lại dữ liệu khởi tạo | PASS trên PostgreSQL khởi tạo mới và có dữ liệu. Chỉnh sửa, tiến độ và liên kết đã thay đổi được giữ khi chạy lại. |

[QA website](qa-report.md#website-thực--dữ-liệu-trình-diễn-atlas).

## Biên soạn Atlas T05

| Hạng mục | Trạng thái hiện tại |
| --- | --- |
| URL nguồn mô hình riêng và ghi công theo phiên bản | PASS trên staging và website. URL mô hình và lý thuyết lưu riêng, hiện đúng nguồn trong Atlas và trong nhiệm vụ ghim phiên bản cũ. |
| Phạm vi xem riêng của bộ mô hình | PASS trên staging và website. Sinh viên ngoài lớp vẫn đọc lý thuyết. Tệp GLB, danh mục và nhiệm vụ được kiểm soát theo lớp và phiên bản. |
| Đính kèm tài liệu qua HTTPS | PASS trên staging và website. Tài liệu theo lớp giữ URL đã ghim. Khách đọc được bài công khai và không nhận tài liệu riêng. |
| Mở bài từ trình chiếu T05 | PASS trên website. SVG và Atlas 3D gọi đúng trình soạn. Nút ẩn tên không hiện liên kết tới đáp án. Đố nhanh SVG công bố đúng hệ, vị trí và chức năng theo quyền xem. [QA](qa-report.md#website-thực--mở-bài-cơ-quan-từ-trình-chiếu) |
| Bố cục T05 và danh mục tìm cơ quan | PASS trên staging và website. Chọn bằng SVG hoặc danh mục để soạn cùng trang, giữ nháp, mở phiên khác, xem trước và hủy gửi duyệt. |
| Điều hướng qua 11 hệ công khai | PASS trên website cho một cơ quan mỗi hệ. 10 hệ chọn trực tiếp trên SVG. Hệ sinh sản chọn qua danh mục. Bài chi tiết nhận đúng ID cơ quan và hệ. |

[QA website](qa-report.md#website-thực--nguồn-mô-hình-atlas-theo-phiên-bản).

## Kiểm tra nhanh bản Pages 27ff1697

| Phạm vi | Kết quả trên website |
| --- | --- |
| X01, P01–P03, X02, S01 khách | PASS hai kích thước cho mở tuyến, danh mục, mô hình Tim, biểu mẫu và chuyển hướng đăng nhập. |
| X10 | PASS nội dung giới thiệu, cách học và bố cục trên Edge desktop và mobile. |
| S02, S03 và trình đọc Bài 20 | PASS trên Edge, Firefox và WebKit. SVG Tim thao tác bằng phím Enter, ảnh 2D giải mã được, tệp PDF R2 trả HTTP 206. Trang 215 giữ sau tải lại. |

[Kiểm tra website và phạm vi](qa-report.md#website-thực--kiểm-tra-nhanh-bản-demo-ngày-02-01-2027).
