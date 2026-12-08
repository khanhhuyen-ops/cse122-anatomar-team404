# Bàn giao phân hệ Giảng viên AnatomAR

## Rà soát và thay đổi

| Phần | Hiện trạng trước khi sửa | Kết quả |
| --- | --- | --- |
| Điều hướng và editor | Sidebar dẫn thẳng tới trình soạn quiz, thẻ và Atlas. T02/T06 đã có redirect. Các bảng quản lý nằm tách theo loại. | Sidebar có nhóm Giảng dạy và Học liệu, active theo route, thu gọn desktop và menu mobile. Kho tập trung mở các editor có sẵn. |
| Quyền và phiên bản | Mock API đã kiểm tra `ownerId`, quyền lớp và phiên bản xuất bản. Lựa chọn «Công khai» ở biểu mẫu dùng chung cho hai đối tượng. | Giữ chủ sở hữu và quy trình duyệt. Biểu mẫu chọn dùng chung cho sinh viên hoặc theo lớp. Phiên bản mẫu công khai cũ vẫn đọc được theo cấu hình A06. |
| Biên soạn Atlas | T05 dùng SVG toàn thân, hỗ trợ GLB nguyên vẹn, GLB bộ phận và mô tả theo mesh. Vị trí giải phẫu của bài đã bị ẩn trong biểu mẫu. | Tìm cơ quan, biên tập tên và vị trí dạng văn bản, gắn mesh với cấu trúc đã định danh, xem trước và trình chiếu. Nhãn SVG tiếp tục gắn theo ID cơ quan. |
| Quản lý lớp và tiến độ | T07 đã có CRUD thành viên, lưu trữ. T04 chủ yếu liệt kê ghi nhớ, quiz và ôn thẻ. | T07 có năm tab, mô tả và tìm thành viên. T04 có báo cáo lớp và sinh viên, lọc hệ và nhiệm vụ, ba nhóm chỉ số riêng và thống kê câu sai có dữ liệu. |
| Nhiệm vụ | Lượt học tự do đã có, chưa có cấu trúc giao bài. | T10 giao học liệu đã duyệt theo lớp, ghim phiên bản, có hạn, nhắc nhở, đóng/hủy và kết quả. S01 mở lại S02–S06 theo mục được giao. |
| Đề xuất và duyệt | T01 có nút tiếp nhận và liên kết. A05 đã lưu lý do từ chối và xuất bản phiên bản mới. F13 còn trỏ T06. | T11 xử lý tập trung đề xuất được giao. A05 hiển thị phiên bản, nguồn, lớp và xem trước. F13 trỏ T11/T05. |
| Tổng quan | Thống kê lớp, bản chờ và đề xuất. | Thêm số sinh viên duy nhất, bản xuất bản, nhiệm vụ hoạt động, báo cáo lớp, việc cần xử lý và thao tác nhanh. |

## Route và thành phần

| Màn hình | Route trong `pages/` |
| --- | --- |
| T01, T04, T05, T07 | `teacher-dashboard.html`, `teacher-student-progress.html`, `teacher-visual-builder.html`, `teacher-class-management.html` |
| T03, T08 | `teacher-quiz-builder.html?new=1` hoặc `?edit=...`, `teacher-flashcard-builder.html?new=1` hoặc `?edit=...`. URL danh sách cũ mở kho theo loại. |
| T09, T10, T11 | `teacher-library.html`, `teacher-assignments.html`, `teacher-proposals.html` |
| T02, T06 | `teacher-anatomy-manage.html`, `teacher-organ-editor.html` chuyển về T05 và giữ tham số. |
| Sinh viên, quản trị | S01 mở nhiệm vụ bằng `?assignment=...`. S02–S05 mở mục được giao bằng `assignment` và `item`. S06 tiếp tục mở theo `attempt`. A05 tiếp tục dùng `admin-review-queue.html`. |

Tái sử dụng shell, biểu mẫu, modal, thông báo, bộ chọn SVG toàn thân, trình xem Atlas và cơ quan 3D, render học liệu, chấm quiz và lưu lượt ôn thẻ. Chế độ giảng dạy dùng hộp thoại mở rộng. Giảng viên có thể chọn cơ quan đã được ánh xạ rồi mở bài tương ứng. GLB nguyên vẹn tiếp tục là tệp tùy chọn cho bộ phần rời.

## Dữ liệu

- Hai tập mới `assignments` và `assignmentProgress` đọc mặc định từ `db.json`. Mỗi mục nhiệm vụ ghim `contentId`, `versionId` và `resourceId` nếu có.
- Lượt quiz và ôn thẻ ghi thêm cặp `assignmentId` và `itemId` khi làm theo nhiệm vụ. Lượt tự do tiếp tục dùng cấu trúc cũ. Tiến độ duy nhất theo nhiệm vụ, mục và sinh viên.
- Các bản ghi cũ giữ ID, phiên bản và quan hệ đã có. Trường mới gồm `scientificName`, `structureId`, mô tả lớp, ảnh chụp báo cáo nhiệm vụ lúc lưu trữ và giai đoạn đề xuất.
- Mock store lưu bản ghi trong trình duyệt và Blob GLB trong IndexedDB. Báo cáo ghi nhớ tính theo học liệu người học được xem. Báo cáo quiz theo điểm lượt đã nộp. Báo cáo nhiệm vụ tính số người hoàn thành trên tổng lượt giao trong phạm vi lọc.

[Bảng kiểm kê màn hình](../design/screen-list.md) · [Luồng F01–F19](../design/user-flow.md) · [Hợp đồng dữ liệu](../.agents/skills/anatomar-design/references/mock-data.md)

## Chạy demo

Mở PowerShell từ thư mục gốc AnatomAR.

```powershell
Set-Location 'D:\abcdetuhoc\VTKH_prd\du_an\AnatomAR'
python -m http.server 8000
```

Mở [trang đăng nhập](http://localhost:8000/pages/login.html). Dùng cùng địa chỉ và hồ sơ trình duyệt khi đổi vai. Mật khẩu của ba tài khoản mẫu bên dưới là `AnatomAR-demo`.

1. **Giảng viên** đăng nhập `teacher@anatomar.test`. Vào [Tổng quan](http://localhost:8000/pages/teacher-dashboard.html), mở Kho học liệu hoặc bài Tim. Thử lưu nháp, gửi duyệt, tạo lớp và giao nhiệm vụ.
2. **Quản trị viên** đăng nhập `admin@anatomar.test`. Vào [Hàng đợi duyệt](http://localhost:8000/pages/admin-review-queue.html) để xem phiên bản, duyệt hoặc từ chối kèm lý do.
3. **Sinh viên** đăng nhập `student@anatomar.test`. Vào [Tổng quan](http://localhost:8000/pages/student-dashboard.html) hoặc Thông báo. Mở nhiệm vụ của lớp, xác nhận đã đọc/khám phá, làm quiz và ôn thẻ.
4. **Khách** mở [Trang chủ](http://localhost:8000/index.html) hoặc [Hệ cơ quan](http://localhost:8000/pages/visitor-systems-overview.html) để kiểm tra mẫu công khai.

## Kiểm thử

| Kịch bản | Minh chứng thực hiện |
| --- | --- |
| Kho, lớp và giao nhiệm vụ | Tạo lớp, thêm sinh viên và giao bốn mục gồm tài liệu, 3D, quiz và thẻ. Kiểm tra ID phiên bản và thông báo. |
| Phiên bản và duyệt | Học liệu cũ còn mở trong khi chờ duyệt. Sau duyệt, bài tự do mở bản mới và nhiệm vụ mở đúng bản ghim. Kiểm tra A05 xem trước, từ chối, xem lý do và hủy gửi duyệt. |
| Sinh viên và báo cáo | Xác nhận hai mục, làm quiz đủ điểm, ôn thẻ, reload S01 và xem kết quả 4/4 ở T04. Chặn học liệu riêng và nhiệm vụ đối với sinh viên ngoài lớp. Chặn báo cáo ngoài lớp với giảng viên khác. |
| Vòng đời nhiệm vụ | Thử lưu/giao lặp lại, đổi hạn, chỉ gửi một lời nhắc mỗi ngày, giữ hai lượt quiz riêng cho học tự do và nhiệm vụ, làm lại khi dưới ngưỡng, đóng nhiệm vụ và giữ báo cáo sau khi lưu trữ lớp. |
| Đề xuất | Sinh viên gửi đề xuất, giảng viên tiếp nhận và lưu liên kết, A05 duyệt, X07 báo sinh viên và bài xuất hiện. |
| Trình chiếu và hồi quy 3D | Kiểm tra Tim trong hộp thoại, phát/dừng, xoay, zoom, phân tách, chọn, reset, ẩn mô tả và thoát. Rà Tim, Não, Phổi, Thận, Dạ dày và Tụy ở trình xem hiện có, với kiểm tra phần rời, cảm ứng mô phỏng, giảm chuyển động và thử tải lại. |
| Lỗi và dữ liệu cũ | Gửi bài thiếu nguồn, giữ dữ liệu và gửi lại thành công một lần. Rà dữ liệu SVG lưu cũ, quyền lớp và lỗi tải SVG. |
| Bố cục và cú pháp | Kiểm tra Edge desktop, tablet và mobile mô phỏng. Chạy `node --check` cho các module, kiểm tra JSON và `git diff --check`. |

Đã dùng Edge/Playwright với dữ liệu kiểm tra riêng trong trình duyệt. Dự án gốc chạy tĩnh qua HTTP và không có script lint, type-check, test hoặc build cấp gốc. Còn chờ thử trên thiết bị cảm ứng thật, xác nhận giấy phép SVG do nhóm cung cấp và đánh giá quyền trên backend nếu có triển khai máy chủ.

## Tệp thay đổi theo nhóm

- Route mới: `pages/teacher-assignments.html`, `pages/teacher-library.html`, `pages/teacher-proposals.html`.
- Điều hướng và bố cục: `js/modules/role-ui.js`, `js/modules/auth.js`, `css/role-pages.css`.
- Giảng viên: `js/modules/teacher-pages.js`, `js/modules/teacher-library.js`, `js/modules/teacher-proposals.js`, `js/modules/assignment-pages.js`.
- Dữ liệu và học tập: `db.json`, `js/api.js`, `js/modules/role-content.js`, `js/modules/role-learning.js`, `js/modules/role-assignments.js`, `js/modules/student-pages.js`.
- Quản trị và viewer: `js/modules/admin-data.js`, `js/modules/admin-pages.js`, `js/modules/teaching-preview.js`, `js/modules/role-viewer.js`, `js/modules/organ-parts-viewer.js`.
- Tài liệu: README, đặc tả, bảng kiểm kê, luồng người dùng, phân công nhóm, hợp đồng dữ liệu, đặc tả viewer và báo cáo sử dụng AI.
