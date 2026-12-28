# Minh chứng kiểm tra quyền và đối chiếu giao diện phần Quản trị

- **Nhánh thực hiện**: `feature/admin-auth-qa-evidence`
- **Ngày thực hiện**: 2026-12-28
- **Người phụ trách theo bảng công việc**: Cung Hồng Linh (`A02`, `A03`, `A04` và kiểm tra quyền từ đăng nhập đến thư viện mô hình)
- **Tài liệu Figma tham chiếu**: [AnatomAR trên Figma](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=0-1)

---

## 1. Kiểm tra quyền từ trang đăng nhập đến thư viện mô hình (A04)

> Không ghi mật khẩu trong tài liệu này. Các tài khoản kiểm thử đều dùng tài khoản mẫu trong `db.json` (chế độ Local Demo).

### Tài khoản theo vai trò đã kiểm thử
| Vai trò | Email mẫu | Ghi chú |
| --- | --- | --- |
| Quản trị viên | `admin@anatomar.test` | Quyền quản trị mẫu (nhập thủ công trên `pages/login.html`, không có nút điền nhanh) |
| Sinh viên | `demo.sv02@anatomar.test` | Tài khoản sinh viên có dữ liệu đầy đủ nhất (1 lớp, 3 quiz, 2 thẻ, 3 nhiệm vụ) |
| Giảng viên | `teacher@anatomar.test` | Tài khoản giảng viên kiểm tra chặn chéo sang khu vực Quản trị |
| Chưa đăng nhập | — | Không có phiên trong `sessionStorage` |

### Các bước thực hiện và kết quả thực tế (kiểm thử tự động Node.js ESM trên `js/api.js` + `js/modules/admin-data.js`)
| STT | Bước kiểm thử | Kỳ vọng | Kết quả thực tế | Trạng thái |
| :-: | --- | --- | --- | :-: |
| 1 | Gọi `adminSnapshot()` khi chưa đăng nhập | Chặn với mã lỗi `401` | Ném lỗi `MockError` status `401` | **ĐẠT** |
| 2 | Đăng nhập `admin@anatomar.test` và mở dữ liệu A04 (`adminSnapshot()`) | Nạp đủ danh sách tài nguyên, tài khoản, hệ cơ quan | Nạp thành công `12` tài nguyên, `19` tài khoản, `11` hệ cơ quan | **ĐẠT** |
| 3 | Quản trị viên sửa tiêu đề tài nguyên `asset.heart-model` rồi đọc lại (mô phỏng tải lại trang) | Dữ liệu đã sửa được giữ sau khi tải lại | Tiêu đề mới `(Kiểm thử A04)` tồn tại trong `localStorage` và trả lại đúng sau khi gọi `adminSnapshot()` (sau đó đã khôi phục tiêu đề gốc) | **ĐẠT** |
| 4 | Quản trị viên thử lưu trữ tài nguyên đang được tham chiếu (`asset.heart-model`) | Bị chặn để bảo vệ toàn vẹn tham chiếu (`409`) | Bị chặn với `MockError` status `409` | **ĐẠT** |
| 5 | Quản trị viên tạo 1 tài nguyên mẫu không bị tham chiếu, lưu trữ rồi tải lại | Trạng thái chuyển sang `archived` và giữ sau khi tải lại | Trạng thái `archived` tồn tại đúng sau khi đọc lại `adminSnapshot()` | **ĐẠT** |
| 6 | Đăng xuất, đăng nhập `demo.sv02@anatomar.test`, thử gọi `getSession('admin')`, `adminSnapshot()`, `saveLibraryAsset()`, `archiveLibraryAsset()`, `createManagedUser()`, `updateManagedUser()` | Tất cả bị chặn với `403` | Toàn bộ 6 lời gọi đều ném lỗi `403` (trên trình duyệt `role-ui.js` sẽ chặn/chuyển hướng về trang `403.html`) | **ĐẠT** |
| 7 | Đăng xuất, đăng nhập `teacher@anatomar.test`, thử truy cập `getSession('admin')` và `adminSnapshot()` | Bị chặn với `403` | Cả 2 lời gọi đều ném lỗi `403` | **ĐẠT** |

### Kiểm tra cú pháp các module liên quan
- `node --check js/modules/admin-data.js`: **ĐẠT**
- `node --check js/modules/admin-pages.js`: **ĐẠT**
- `node --check js/modules/role-entry.js`: **ĐẠT**
- `node --check js/modules/role-ui.js`: **ĐẠT**
- `node --check js/api.js`: **ĐẠT**

---

## 2. Đối chiếu giao diện và gom minh chứng phần Quản trị (A02, A03, A04)

| Mã màn hình | Tệp | Chức năng chính trên bản demo | Responsive CSS & Khả năng tiếp cận | Trạng thái đối chiếu Figma |
| --- | --- | --- | --- | --- |
| **A02** | `pages/admin-user-management.html` | Quản lý danh sách 19 tài khoản, lọc/tìm kiếm, xem chi tiết, thêm/sửa vai trò, vô hiệu hóa/kích hoạt lại | Nạp `style.css`, `responsive.css`, `role-pages.css`; `lang="vi"`, viewport chuẩn, skip link, 0 CSS inline | Chờ mở Chrome đối chiếu trực tiếp frame Figma Desktop & Mobile |
| **A03** | `pages/admin-body-system-config.html` | Cấu hình 11 hệ cơ quan, đề mục, quản lý cơ quan trong hệ, chặn lưu trữ khi còn tham chiếu | Nạp `style.css`, `responsive.css`, `role-pages.css`; `lang="vi"`, viewport chuẩn, skip link, 0 CSS inline | Chờ mở Chrome đối chiếu trực tiếp frame Figma Desktop & Mobile |
| **A04** | `pages/admin-model-library.html` | Danh sách 12 tài nguyên (mô hình GLB, ảnh, video, SVG), xem trước, sửa/thêm mới, lưu trữ có kiểm tra tham chiếu | Nạp `style.css`, `responsive.css`, `role-pages.css`; `lang="vi"`, viewport chuẩn, skip link, 0 CSS inline | Chờ mở Chrome đối chiếu trực tiếp frame Figma Desktop & Mobile |

### Ghi chú kiểm thử trình duyệt trực tiếp
- Trong lượt chạy này, công cụ trình duyệt tự động không kết nối được Chrome do chưa bật remote debugging (`DevToolsActivePort` không tồn tại tại `C:\Users\admin\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`).
- **Phần đã xác minh đầy đủ**: toàn bộ luồng logic phân quyền (`401` / `403` / `409`), lưu trữ & tải lại trên A04, cú pháp JS, cấu trúc HTML/CSS và 0 CSS inline.
- **Còn chờ nhóm tự chụp minh chứng**: bật Chrome (`chrome://inspect/#remote-debugging`) hoặc mở thủ công `A02`, `A03`, `A04` trên Desktop (`1440×900`) và Mobile (`390×844`) để chụp ảnh đối chiếu song song với frame Figma và đính kèm vào thẻ công việc / video OBS.
