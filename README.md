# AnatomAR

Website giáo dục giải phẫu cho Khách, Sinh viên, Giảng viên và Quản trị viên. Nhóm hiện có hai thành viên. Dự án đang triển khai theo các màn hình và luồng trong bảng kiểm kê.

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
├── index.html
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
│   ├── login.html
│   ├── register.html
│   ├── forgot-password.html
│   ├── about.html
│   ├── profile.html
│   ├── settings.html
│   ├── notifications.html
│   ├── 403.html
│   └── 404.html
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
| Tương tác và dữ liệu | `js/modules/site-shell.js` dựng Header/Footer dùng chung và kiểm tra phiên. `js/modules/` chứa logic theo nghiệp vụ. `js/api.js` là điểm truy cập mock từ `db.json`. |
| Tài nguyên | `assets/` chứa tài nguyên của AnatomAR theo loại. `assets/data/` dành cho dữ liệu phụ trợ. `third-part/` giữ hai demo tham khảo riêng. |

Khi sửa một lỗi giao diện, tìm mã màn hình trong bảng kiểm kê, mở luồng để xác định trạng thái, rồi đối chiếu trang và các tệp CSS, JS hoặc dữ liệu liên quan. Giữ đường dẫn tài nguyên tương đối và ghi nguồn khi thêm ảnh, SVG hoặc mô hình.

## Chạy bản demo

Các trang cần tải `db.json`, vì vậy hãy chạy máy chủ tĩnh tại thư mục gốc dự án thay vì mở trực tiếp bằng `file://`:

```powershell
python -m http.server 8000
```

Sau đó mở `http://localhost:8000/` để vào Landing page hoặc `http://localhost:8000/pages/login.html` để đăng nhập. Tài khoản demo dùng chung mật khẩu `AnatomAR123!`:

| Vai trò | Email |
| --- | --- |
| Sinh viên | `sinhvien@anatomar.vn` |
| Giảng viên | `giangvien@anatomar.vn` |
| Quản trị viên | `admin@anatomar.vn` |

Đăng ký mới và đổi mật khẩu được lưu cục bộ trong trình duyệt. Đây là dữ liệu và phiên mô phỏng phía client, không dùng cho tài khoản hoặc dữ liệu thật.
