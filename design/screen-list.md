# Bảng kiểm kê màn hình

Đường dẫn dự kiến nằm trong `pages/`. Tên tệp của 16 trang nền tảng và 9 trang dùng chung theo [yêu cầu dự án §§08–09](../.agents/skills/AnatomAR-project-requirements.md). Mã dùng để nối wireframe, [luồng người dùng](user-flow.md), task và video OBS. Cột người phụ trách dùng [phương án phân công nhóm hai thành viên](../docs/team-assignment.md). Các trang bổ sung được ghi rõ trong bảng.

CRUD dùng C (Tạo), R (Đọc), U (Sửa), D (Hủy/lưu trữ/vô hiệu hóa theo ngữ cảnh). Trang lấy dữ liệu có «Đang tải», rỗng và lỗi có thể thử lại. Biểu mẫu có kiểm tra hợp lệ, đang lưu, thành công và lỗi giữ lại đầu vào. Bảng ghi thêm các trạng thái nghiệp vụ. [Bố cục](../.agents/skills/anatomar-design/references/layout.md) · [Thành phần](../.agents/skills/anatomar-design/references/components.md).

Bản web hiện có X01–X10, P01–P03, S01–S06, T01–T11 và A01–A06. T02 và T06 giữ route chuyển hướng.

## Dùng chung

| Mã | Mục tiêu và nhiệm vụ | Giao diện · Tệp | CRUD / Trạng thái riêng | Luồng | Phụ trách |
| --- | --- | --- | --- | --- | --- |
| X01 | Hiểu khóa học, khám phá cơ thể 3D toàn thân | Trang chủ · `index.html` | R · Atlas công khai dùng chung với S02, đổi mẫu, bật/tắt lớp, tổng quan khi chọn bộ phận, thử tải lại, có «Khu vực của tôi» với phiên Sinh viên hoặc Giảng viên | F01, F04 | SV1 |
| X02 | Tiếp tục theo vai trò hoặc quay lại đích hợp lệ | Đăng nhập · `login.html` | C phiên · Sai thông tin, email chưa xác minh, gửi lại, vô hiệu hóa, hết phiên | F04 | SV1 |
| X03 | Tạo tài khoản Sinh viên | Đăng ký · `register.html` | C · Xác minh email, gửi lại liên kết | F01, F04 | SV1 |
| X04 | Lấy lại quyền truy cập | Quên mật khẩu · `forgot-password.html` | C/U · Gửi email, liên kết hết hạn, cập nhật mật khẩu | F04 | SV1 |
| X05 | Đọc và sửa thông tin cá nhân | Hồ sơ · `profile.html` | R/U · Chỉ đọc vai trò và email, lưu tên | F04 | SV2 |
| X06 | Điều chỉnh trải nghiệm | Cài đặt · `settings.html` | R/U · Ưu tiên giảm chuyển động, đã lưu | F04 | SV2 |
| X07 | Xem phản hồi đề xuất, nhận đề xuất được phân công và đi tới bản ghi | Thông báo · `notifications.html` | R/U · Chưa đọc, đã đọc, trống, liên kết tới câu hỏi và phản hồi | F04, F10, F13, F22 | SV2 |
| X08 | Hồi phục khi thiếu quyền | Không có quyền · `403.html` | R · Thiếu quyền, hết phiên có lối đăng nhập lại | F04 | SV1 |
| X09 | Hồi phục khi đường dẫn thiếu hoặc nội dung đã ẩn | Không tìm thấy · `404.html` | R · Không tồn tại, có đường về danh sách | F01, F04, F10 | SV1 |

## Dùng chung bổ sung

| Mã | Mục tiêu và nhiệm vụ | Giao diện · Tệp | CRUD / Trạng thái riêng | Luồng | Phụ trách |
| --- | --- | --- | --- | --- | --- |
| X10 | Giải thích mục tiêu, cách học và phạm vi nguyên mẫu AnatomAR | Giới thiệu · `about.html` | R · Nội dung công khai, điều hướng về X01 hoặc X03 | F14 | SV1 |

## Khách

| Mã | Mục tiêu và nhiệm vụ | Giao diện · Tệp | CRUD / Trạng thái riêng | Luồng | Phụ trách |
| --- | --- | --- | --- | --- | --- |
| P01 | Xem các hệ và số mô hình 3D công khai của từng hệ | Hệ cơ quan tổng quan · `visitor-systems-overview.html` | R · Hệ công khai, lọc/tìm rỗng có xóa bộ lọc | F01, F03, F12 | SV1 |
| P02 | Khám phá các mẫu công khai của hệ đang xem | Mô hình mẫu · `visitor-organ-preview.html` | R · Tim, Não, Phổi, Thận và Dạ dày có hoạt ảnh và chọn bộ phận khi phân tách. Tụy có mô hình tĩnh. Phổi, Dạ dày và Não bộ có video minh họa kèm nguồn. Có trạng thái tải GLB lỗi và chi tiết dạng văn bản | F01, F02, F12 | SV1 |
| P03 | Đề nghị bổ sung cơ quan hoặc hệ, tra cứu phản hồi | Đề xuất chủ đề · `visitor-topic-suggestion.html` | C/R · Đang chờ, đã chấp nhận, bị từ chối, mã không hợp lệ | F03, F13 | SV1 |

## Sinh viên

| Mã | Mục tiêu và nhiệm vụ | Giao diện · Tệp | CRUD / Trạng thái riêng | Luồng | Phụ trách |
| --- | --- | --- | --- | --- | --- |
| S01 | Xem mức ghi nhớ và nhiệm vụ được giao | Bảng điều khiển · `student-dashboard.html` | R · Nhiệm vụ, hạn, tiến độ, kết quả, thẻ đến hạn, giáo trình và câu hỏi của tôi. Sinh viên ở Bản Demo hoặc Bản Cloud có thể hỏi trợ lý và mở nguồn giải phẫu | F04, F05, F06, F07, F16, F21, F22, F24 | SV1 |
| S02 | Quan sát cấu trúc, mở học liệu và giáo trình theo hệ | Học theo hệ · `student-system-view.html` | R/C · Atlas 3D, sơ đồ SVG, đề xuất. Mục lục giáo trình có lọc, mở PDF theo trang từ tệp cục bộ và xác nhận bài đọc được giao | F02, F03, F05, F07, F24 | SV1 |
| S03 | Quan sát một cấu trúc, xoay, phóng to và đánh dấu đã thuộc | Mô hình cơ quan · `student-organ-model.html` | R/U, C/D của dấu ghi nhớ · Tách, chọn và đọc vị trí, chức năng của từng bộ phận trong mô hình mẫu hoặc bộ GLB đã duyệt. Tab Video / Hoạt ảnh phát video theo cơ quan. Hỏi đáp và mở mục giáo trình liên quan | F02, F05, F06, F22, F24 | SV2 |
| S04 | Chọn hệ, làm bài vị trí/chức năng và nộp | Trắc nghiệm ghi nhớ · `student-memory-quiz.html` | C/R, U bản nháp · Chưa làm, đang làm, nộp lỗi, hoàn thành. Nhãn nhận diện bộ có câu định vị 3D/SVG; trình xem 3D ẩn tên bộ phận, xoay/phân tách và bấm mesh đồng bộ nhóm radio dự phòng khi WebGL lỗi | F07, F20 | SV2 |
| S05 | Xem từng thẻ, lật và tự đánh giá | Thẻ ghi nhớ · `student-flashcards.html` | R thẻ, C/U kết quả ôn · Hai mặt, đã thuộc/cần ôn lại, kết thúc lượt, ôn theo cơ quan hoặc đến hạn | F06, F21 | SV1 |
| S06 | Xem điểm, từng câu và giải thích | Kết quả trắc nghiệm · `student-quiz-result.html` (bổ sung) | R · Lọc câu sai/bỏ trống, hiện cấu trúc đã chọn, tô nổi bật vùng/cấu trúc đúng trên SVG/3D kèm giải thích và liên kết ôn lại bài S03 hoặc thẻ | F07, F20, F21 | SV2 |

## Giảng viên

| Mã | Mục tiêu và nhiệm vụ | Giao diện · Tệp | CRUD / Trạng thái riêng | Luồng | Phụ trách |
| --- | --- | --- | --- | --- | --- |
| T01 | Xem thống kê, tiến độ lớp và việc cần xử lý | Tổng quan giảng dạy · `teacher-dashboard.html` | R/C · Lớp, sinh viên, học liệu, đề xuất, nhiệm vụ và lời nhắc theo bộ lọc cảnh báo | F04, F08, F15–F18 | SV2 |
| T02 | Đường dẫn biên tập cũ | `teacher-anatomy-manage.html` chuyển tới T05 | Giữ tham số của bản ghi | F09, F10 | SV2 |
| T03 | Tạo bộ câu hỏi theo hệ, sửa, xem thử, gửi duyệt | Soạn trắc nghiệm · `teacher-quiz-builder.html` | C/R/U · Nhập câu chữ/SVG bằng CSV hoặc JSON. Soạn câu định vị với bốn vùng SVG hoặc bốn cấu trúc từ bộ mô hình 3D có sẵn hay bộ GLB đã duyệt. Gán trực tiếp trên 3D hoặc dùng radio, xem trước rồi lưu nháp hoặc gửi duyệt | F09, F10, F20 | SV2 |
| T04 | Báo cáo lớp và chi tiết sinh viên, lọc hệ và nhiệm vụ | Tiến độ sinh viên · `teacher-student-progress.html` | R/C · Ghi nhớ, điểm, ôn thẻ, xác nhận bài đọc và xuất CSV theo phạm vi đang xem. Cảnh báo, nhắc sinh viên, thống kê câu sai và mở bài củng cố | F05, F08, F17, F21, F24 | SV2 |
| T05 | Biên tập lý thuyết, sơ đồ chú thích và bộ GLB | Biên soạn Atlas · `teacher-visual-builder.html` | C/R/U/D (lưu trữ) · Vị trí giải phẫu dạng văn bản, ID cơ quan và cấu trúc, đề xuất cơ quan mới trong hệ để duyệt, trình chiếu SVG/3D. Đường vào Tài nguyên trên Cloud theo cơ quan/hệ | F09, F10, F19 | SV2 |
| T06 | Đường dẫn biên tập cũ | `teacher-organ-editor.html` chuyển tới T05 | Giữ tham số của bản ghi | F09, F10 | SV2 |
| T07 | Tạo lớp, chỉnh thông tin, thành viên và lưu trữ | Quản lý lớp · `teacher-class-management.html` | C/R/U/D (lưu trữ) · Tổng quan, Thành viên, Nhiệm vụ, Học liệu, Tiến độ và xuất CSV cả lớp | F08, F16 | SV2 |
| T08 | Soạn hoặc sửa thẻ, xem hai mặt và gửi duyệt | Soạn thẻ ghi nhớ · `teacher-flashcard-builder.html` (bổ sung) | C/R/U/D (lưu trữ) · Nhập thẻ bằng CSV hoặc JSON. Nháp, đang chờ, bị từ chối, đã xuất bản | F06, F09, F10 | SV2 |
| T09 | Tìm, soạn, nhân bản, duyệt và giao học liệu của mình | Kho học liệu · `teacher-library.html` | C/R/U/D (lưu trữ) · Lọc theo tên, hệ, cơ quan, loại, trạng thái, phạm vi và ngày | F15, F16, F19 | SV2 |
| T10 | Giao nhiệm vụ theo lớp và theo dõi thực hiện | Nhiệm vụ học tập · `teacher-assignments.html` | C/R/U/D (đóng/hủy) · Chọn bài đọc theo khoảng trang và quiz đi kèm. Sao chép sang bản nháp cho lớp mở. Nháp, đã giao, hoạt động, đóng, hủy | F16, F17, F21, F24 | SV2 |
| T11 | Tiếp nhận, chuyển và liên kết đề xuất được giao | Đề xuất học liệu · `teacher-proposals.html` | R/U · Đề xuất theo trạng thái. Trả lời câu hỏi của lớp và gắn bài liên quan | F03, F13, F18, F22 | SV2 |

## Quản trị viên

| Mã | Mục tiêu và nhiệm vụ | Giao diện · Tệp | CRUD / Trạng thái riêng | Luồng | Phụ trách |
| --- | --- | --- | --- | --- | --- |

| A01 | Xem tài khoản, nội dung và đề xuất cần xử lý; mở chi tiết từng mục và hoạt động gần đây | Bảng điều khiển · `admin-dashboard.html` | R · Thẻ thống kê dẫn tới khu vực liên quan, hàng đợi mở chi tiết, tài nguyên thiếu metadata, hoạt động gần đây, độ phủ học liệu theo hệ | F04, F11, F12, F13, F23 | SV1 |
| A02 | Xem chi tiết tài khoản, thêm, sửa, phân quyền, vô hiệu hóa/mở lại | Quản lý người dùng · `admin-user-management.html` | C/R/U/D (vô hiệu hóa) · Email trùng, đang hoạt động, vô hiệu hóa, lớp đang phụ trách, tài khoản quản trị mẫu chỉ đọc | F11 | SV2 |
| A03 | Xem mô tả, cơ quan, đề mục và tài nguyên liên quan; cấu hình hệ và quản lý cơ quan thuộc hệ | Cấu hình hệ cơ quan · `admin-body-system-config.html` | C/R/U/D (lưu trữ) · Modal chi tiết; thêm, sửa, ẩn hoặc khôi phục liên kết cơ quan theo từng hệ; giữ nguyên quan hệ dùng chung; tham chiếu chặn lưu trữ; độ phủ theo hệ | F12, F23 | SV1 |
| A04 | Xem chi tiết và xem trước theo loại; quản lý mô hình, hoạt ảnh, SVG, ảnh, tài liệu và giấy phép nguồn | Thư viện mô hình · `admin-model-library.html` (bổ sung) | C/R/U/D (lưu trữ/khôi phục) · Thiếu tệp, thiếu metadata, chờ xác nhận nguồn/giấy phép, đang được sử dụng. Thư viện Cloud xác nhận tải tệp và lưu metadata theo vai trò | F12, F23 | SV1 |
| A05 | Xem đầy đủ nội dung, người gửi và thời gian trước khi xử lý học liệu/đề xuất; đọc phản hồi quyết định | Hàng đợi duyệt · `admin-review-queue.html` (bổ sung) | R/U · Đang chờ, đã chấp nhận/đã xuất bản, bị từ chối, đã hủy; xem trước câu định vị 3D (kèm fallback văn bản khi WebGL lỗi), đối chiếu phiên bản, nhiệm vụ ghim bản cũ và lịch sử duyệt | F10, F13, F23 | SV2 |
| A06 | Chọn hệ, cơ quan, mô hình/sơ đồ/tài nguyên công khai và thứ tự hiển thị | Cấu hình hệ thống · `admin-system-settings.html` (bổ sung) | R/U · Tóm tắt lựa chọn, chưa lưu, đặt lại, xác nhận lưu cấu hình công khai; mẫu chưa xuất bản và thay đổi đã áp dụng | F12, F23 | SV1 |


Tìm kiếm, bộ lọc, dialog xác nhận, drawer chi tiết và toàn màn hình 3D là trạng thái của trang mở chúng. Ví dụ `student-system-view.html?system=circulatory&organ=heart` mở lại hệ và cơ quan. Trạng thái điều hướng và truy cập được quy định trong [tương tác](../.agents/skills/anatomar-design/references/interaction.md).

### Đường vào bản Cloud

- X02–X04 dùng xác minh và khôi phục qua email Supabase. X05–X07 đọc và ghi dữ liệu theo hồ sơ đã xác thực.
- S03 lưu ghi chú và hỏi đáp lớp. S04 lưu đáp án thi thử và xem kết quả. T01, T04 và T11 quản lý lớp, đọc tiến độ và trả lời câu hỏi theo quyền.

- X01 lấy danh mục hệ từ Supabase và hai mẫu Atlas từ R2. S02 có đường vào `?source=cloud` cho Atlas, sơ đồ và so sánh thông tin cơ quan.
- S03 và T09 mở học liệu R2 được cấp quyền, có lựa chọn AR với GLB đã xuất bản. Xem 3D tiếp tục hoạt động trên trình duyệt thiếu AR.
- S05 và T08 dùng `?source=cloud` để ôn hoặc soạn thẻ. T08 gửi phiên bản chờ duyệt vào A05. Kết quả S05 lưu theo tài khoản và phiên bản.
- T03, S04 và S06 bổ sung đường Cloud cho soạn quiz, gửi duyệt, tự luyện và xem kết quả. T10 ghim phiên bản đã duyệt khi giao quiz, S01 mở các bài đã giao. S02 có mục sơ đồ lồng ngực từ R2 sau khi phát hành tệp đã xác nhận giấy phép. Trên vtkh.cloud, các trang đã nối Cloud dùng Supabase mặc định.
- A01–A06 có các đường vào `?source=cloud`. Supabase Auth quyết định quyền truy cập quản trị. A04 dùng chung dịch vụ tệp R2.
