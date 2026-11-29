# AnatomAR

Website giáo dục giải phẫu cho Khách, Sinh viên, Giảng viên và Quản trị viên. Nhóm hiện có hai thành viên. Bản mô phỏng hiện có S01–S06 và T01–T08 theo bảng kiểm kê.

- [Đề xuất dự án](docs/project-proposal.md)
- [Thiết kế AnatomAR trên Figma](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=0-1)
- [Yêu cầu dự án CSE122](.agents/skills/AnatomAR-project-requirements.md)
- [Đặc tả thiết kế](design/DESIGN.md)
- [Bảng kiểm kê màn hình](design/screen-list.md)
- [Luồng người dùng](design/user-flow.md)
- [Phân công hai thành viên](docs/team-assignment.md)
- [Báo cáo sử dụng AI](docs/ai-usage-report.md)

## Cấu trúc thư mục

```text
AnatomAR/
├── README.md
├── AGENTS.md
├── docs/
│   ├── project-proposal.md
│   ├── screen-list.md
│   ├── team-assignment.md
│   └── ai-usage-report.md
├── design/
│   ├── DESIGN.md
│   ├── figma-link.txt
│   ├── screen-list.md
│   ├── user-flow.md
│   └── mockups/
├── pages/
├── assets/
│   ├── images/
│   ├── icons/
│   ├── data/
│   ├── organ-svg/
│   ├── models/
│   └── animations/
├── css/
│   ├── style.css
│   └── responsive.css
├── js/
│   ├── main.js
│   ├── api.js
│   └── modules/
├── db.json
├── third-part/
└── .agents/
```

## Tra cứu và sửa lỗi

| Cần tìm | Nơi xem |
| --- | --- |
| Tên tệp, mã màn hình, người phụ trách | [Bảng kiểm kê gốc](design/screen-list.md). `docs/screen-list.md` dẫn về cùng bảng. |
| Bố cục, trạng thái và luồng | `design/` và các tài liệu tham chiếu của [skill AnatomAR](.agents/skills/anatomar-design/SKILL.md). |
| Trang HTML và kiểu hiển thị | `pages/` chứa trang. `css/style.css` dành cho kiểu dùng chung và `css/responsive.css` dành cho bố cục theo kích thước màn hình. |
| Tương tác và dữ liệu | `js/main.js` là điểm khởi tạo dự kiến. `js/modules/` chứa logic theo nghiệp vụ. `js/api.js` là điểm truy cập mock dự kiến từ `db.json`. |
| Tài nguyên | `assets/` chứa tài nguyên của AnatomAR theo loại. `assets/data/` dành cho dữ liệu phụ trợ. `third-part/` giữ hai demo tham khảo riêng. |

Khi sửa một lỗi giao diện, tìm mã màn hình trong bảng kiểm kê, mở luồng để xác định trạng thái, rồi đối chiếu trang và các tệp CSS, JS hoặc dữ liệu liên quan. Màn hình Sinh viên và Giảng viên dùng `css/role-pages.css` và `js/modules/role-entry.js`. Giữ đường dẫn tài nguyên tương đối và ghi nguồn khi thêm ảnh, SVG hoặc mô hình.

## Chạy khu vực Giảng viên và Sinh viên

Chạy từ thư mục AnatomAR.

```sh
python -m http.server 5517 --bind 127.0.0.1
```

- [Giảng viên](http://127.0.0.1:5517/pages/teacher-dashboard.html) và [Sinh viên](http://127.0.0.1:5517/pages/student-dashboard.html) có nút «Mở bản mô phỏng» ở cổng phiên khi mở bằng tab mới. Dữ liệu nghiệp vụ lưu theo trình duyệt. Mỗi tab dùng phiên riêng.
- Mã lớp mẫu `GP-C1-7K4Q` đã có sinh viên mẫu. Để thử thêm thành viên, tạo lớp mới rồi dùng mã mới trong khu vực Sinh viên. Tài khoản thử kết nối qua X02 dùng email miền `anatomar.test` và mật khẩu `AnatomAR-demo`.
- Atlas và trình xem GLB tải Three.js phiên bản ghim 0.180.0 và mô hình qua HTTPS. Danh mục, SVG, lý thuyết, lớp và bài ôn dùng được khi trình xem tải lỗi.

## Điểm ghép với các màn hình khác

- X02 dùng `login(email, password)` và `getSession()` từ `js/api.js`. Các trang vai trò dùng đường dẫn tương đối đến `login.html`, `profile.html`, `settings.html`, `notifications.html`, `403.html` và `404.html`. Kiểm tra đích `next` theo bảng kiểm kê và quyền của phiên trước khi điều hướng.
- A04 đăng ký tài nguyên sẵn sàng trong `organModels`. T06 và T05 chọn ID từ thư viện hoặc khai báo URL HTTPS có tác giả, nguồn và điều kiện sử dụng. Mỗi tài nguyên có phạm vi riêng. Phạm vi lớp cần ít nhất một lớp đang mở của giảng viên. Khi nhập URL ngoài, đơn vị lưu trữ chịu trách nhiệm cấp quyền truy cập tệp.
- A05 dùng `moderationQueue()`, `decideContent(requestId, approve, reason, confirmedOrganId?)`, `archivePublished(type, id)` và `confirmPublishedSuggestion(id)` từ `js/modules/role-content.js`. T01 chỉ xử lý đề xuất đang được giao. Đề xuất chưa có giảng viên phụ trách hệ thuộc hàng đợi A05.
- X07 đọc tập `notifications` theo `recipientId` của phiên và kiểm tra lại quyền ở đích. Kết quả quiz dùng `attempt`. Bài cơ quan dùng `system`, `organ` và tùy chọn `resource`. Atlas và sơ đồ dùng chung ID danh mục.
- Kho mock dùng `anatomar.mock.v1` trong `localStorage` và `anatomar.session.v1` trong `sessionStorage`. Nghiệm thu dữ liệu mô phỏng dùng một tab ghi tại một thời điểm. Khi triển khai thật, cần kiểm tra phiên và quyền tải tài nguyên ở máy chủ.
