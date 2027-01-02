# Phân công nhóm hai thành viên

Nhóm dùng mã `SV1` và `SV2` để phân công trong lúc chưa ghi tên thành viên vào tài liệu. Đây là phương án cho nhóm hiện tại. Người phụ trách cụ thể của mỗi màn hình nằm trong [bảng kiểm kê](../design/screen-list.md).

| Thành viên | Màn hình phụ trách | Trách nhiệm tích hợp |
| --- | --- | --- |
| SV1 | X01–X04, X08–X10, P01–P03, S01–S02, S05, A01, A03–A04, A06 | Điều hướng dùng chung, atlas 3D, responsive và dữ liệu danh mục hệ, cơ quan, mô hình. |
| SV2 | X05–X07, S03–S04, S06, T01–T11, A02, A05 | Biên tập, giao và duyệt học liệu, quản lý lớp, tài khoản, mock API và dữ liệu ôn tập. |

Hai thành viên thống nhất ID và hợp đồng dữ liệu trước khi ghép các phần. SV1 và SV2 review chéo các thay đổi ảnh hưởng tới luồng giữa vai trò. Khi đổi người phụ trách, cập nhật bảng kiểm kê và mục phân công ở đây.

## Luồng thực hiện để làm minh chứng

- **SV1** triển khai luồng khám phá từ P01 đến P02 hoặc luồng chọn cơ quan ở S02. [Luồng F01–F02](../design/user-flow.md).
- **SV2** triển khai luồng tạo câu hỏi tại T03 và chuyển sang bước duyệt A05. [Luồng F09–F10](../design/user-flow.md).

Mỗi người hoàn thành ít nhất một luồng từ thiết kế qua HTML, CSS, JavaScript và dữ liệu mô phỏng. Dùng mã màn hình để tìm task, nhánh, PR, ca kiểm thử và video OBS. Mỗi video gắn với màn hình đã duyệt và phần người phụ trách có thể giải thích, làm lại. [Yêu cầu CSE122 §§15–18](../.agents/skills/AnatomAR-project-requirements.md).

## Liên kết minh chứng cá nhân

LMS ngày 02/01/2027 hiển thị nhóm hai thành viên đã được giảng viên duyệt và khóa thành viên, đề tài. Hai màn hình dưới đây thuộc phần việc đã phân công. Figma cấp quyền xem cho người có liên kết. Các liên kết giúp mỗi thành viên chọn trang khai báo cá nhân và đối chiếu phần mình sẽ tự dựng lại. [Bảng công việc LMS](https://vietcodedi.id.vn/student/projects/44#bang-cong-viec).

| Thành viên · Màn hình | Thẻ công việc | Figma | Lịch sử phát triển | Demo và kiểm thử | Video cá nhân |
| --- | --- | --- | --- | --- | --- |
| SV1 · P02 Mô hình mẫu | Giao diện khách | [Desktop](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=2-2025) · [Mobile](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=115-11596) | [Nhánh `fix/guest-ui`](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/tree/fix/guest-ui) · [Commit cải thiện màn hình khách](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/commit/4ed1dc120c6ea421d975934e641e9df31c1486cd) · [PR tích hợp #6](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/6) | [Mô hình Tim](https://vtkh.cloud/cse122-anatomar-team404/pages/visitor-organ-preview.html?system=circulatory&organ=organ.heart) · [QA P02](qa-report.md#website-thực--khôi-phục-tải-mô-hình-và-video-công-khai-p02) | Chờ SV1 khai báo |
| SV2 · A02 Quản lý người dùng | Chi tiết quản trị và đồng bộ dữ liệu học liệu | [Desktop](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=2-1555) · [Mobile](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=2-4747) | [Nhánh `feat/admin-detail`](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/tree/feat/admin-detail) · [PR chi tiết quản trị #7](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/7) | [A02 trên demo](https://vtkh.cloud/cse122-anatomar-team404/pages/admin-user-management.html) · [QA A02](qa-report.md#website-thực--quản-lý-tài-khoản-a02) | Chờ SV2 khai báo |

LMS có mục khai báo một trang do mỗi sinh viên chọn. Mốc 4 còn yêu cầu bộ video theo từng màn hình thực tế đã duyệt. Video và commit sửa trực tiếp do chính thành viên thực hiện. [Khai báo cá nhân](https://vietcodedi.id.vn/student/projects/44#khai-bao) · [Mốc 4](https://vietcodedi.id.vn/student/projects/44#moc-tien-do).
