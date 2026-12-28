# Minh chứng kiểm tra quyền và đối chiếu giao diện phần Quản trị

- **Nhánh thực hiện**: `feature/admin-auth-qa-evidence`
- **Ngày thực hiện**: 2026-12-28
- **Người phụ trách theo bảng công việc**: Cung Hồng Linh (`A02`, `A03`, `A04` và kiểm tra quyền từ đăng nhập đến thư viện mô hình)
- **Tài liệu Figma tham chiếu**: [AnatomAR trên Figma](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=0-1)

---

## 1. Kiểm tra quyền từ trang đăng nhập đến thư viện mô hình (A04)

> Không ghi mật khẩu trong tài liệu này.

### Tài khoản theo vai trò đã kiểm thử
| Vai trò | Email mẫu | Ghi chú |
| --- | --- | --- |
| Quản trị viên | `admin@anatomar.test` | `Quản trị mẫu` (nhập thủ công trên `pages/login.html`, không bật nút điền nhanh) |
| Sinh viên | `demo.sv02@anatomar.test` | `Hoàng Phúc` (tài khoản sinh viên nhiều dữ liệu nhất, dùng nút «Điền nhanh») |
| Giảng viên | `teacher@anatomar.test` | Kiểm tra chặn chéo sang khu vực Quản trị |
| Chưa đăng nhập | — | Không có phiên trong `sessionStorage` |

### Kết quả kiểm thử thực tế trên Chrome (`http://127.0.0.1:8765`, Desktop `1440×900` & Mobile `390×844`)
- **Chế độ dữ liệu**: ban đầu hiển thị `Đang kết nối…` → **`Supabase Cloud`**. Đăng nhập bằng tài khoản demo mẫu ở chế độ Cloud bị từ chối đúng bảo mật (`"Email hoặc mật khẩu chưa chính xác."`). Chuyển sang chế độ **`Dữ liệu mẫu cục bộ`** (`local-demo`) để kiểm thử các tài khoản demo.
- **Đăng nhập Admin (`admin@anatomar.test`)**: thành công, liên kết «Về khu vực của tôi» trỏ đúng về `admin-dashboard.html`.
- **Thao tác sửa + lưu + tải lại trên A04 (`admin-model-library.html`)**:
  1. Chọn tài nguyên `"Mặt trước và mặt sau của tim"` → bấm **Sửa metadata**.
  2. Đổi tên thành `"Mặt trước và mặt sau của tim - QA"` → bấm **Lưu tài nguyên** → hiện thông báo `"Đã lưu tài nguyên học liệu."`.
  3. **Tải lại trang (reload)**: tiêu đề `"Mặt trước và mặt sau của tim - QA"` **được giữ nguyên**.
  4. Khôi phục lại tên gốc `"Mặt trước và mặt sau của tim"` và lưu lại thành công.
- **Đăng xuất Admin → đăng nhập Sinh viên (`demo.sv02@anatomar.test`) → mở trang quản lý**:
  - Mở `http://127.0.0.1:8765/pages/admin-model-library.html` → bị chuyển hướng về **`/pages/403.html?next=admin-model-library.html`**, heading **`Bạn chưa thể mở trang này`**.
  - Mở `http://127.0.0.1:8765/pages/admin-user-management.html` → bị chuyển hướng về **`/pages/403.html?next=admin-user-management.html`**, heading **`Bạn chưa thể mở trang này`**.

### Kiểm thử logic & phân quyền tự động (Node.js ESM trên `js/api.js` + `js/modules/admin-data.js`)
- Chưa đăng nhập gọi `adminSnapshot()` → **`401`**.
- Admin nạp đủ `12` tài nguyên, `19` tài khoản, `11` hệ cơ quan.
- Admin sửa `asset.heart-model` → giữ sau khi đọc lại (đã khôi phục gốc).
- Admin thử lưu trữ tài nguyên đang được tham chiếu (`asset.heart-model`) → bị chặn **`409`**.
- Admin tạo và lưu trữ 1 tài nguyên mẫu không bị tham chiếu → giữ trạng thái `archived` sau reload.
- Sinh viên (`demo.sv02@anatomar.test`) gọi `getSession('admin')`, `adminSnapshot()`, `saveLibraryAsset()`, `archiveLibraryAsset()`, `createManagedUser()`, `updateManagedUser()` → tất cả bị chặn **`403`**.
- Giảng viên (`teacher@anatomar.test`) truy cập khu vực quản trị → bị chặn **`403`**.

---

## 2. Đối chiếu giao diện và gom minh chứng phần Quản trị (A02, A03, A04)

| Mã | Tệp | Dữ liệu hiển thị | Desktop `1440×900` | Mobile `390×844` | Kết quả & Lỗi đã sửa |
| --- | --- | --- | --- | --- | --- |
| **A02** | `pages/admin-user-management.html` | `Quản lý người dùng`, **19 tài khoản**, lọc Vai trò/Trạng thái, Thêm tài khoản | Gọn gàng, không tràn ngang | Nội dung xếp dọc rõ ràng, không tràn ngang | Đã sửa lỗi `SyntaxError: export` trong `js/config.js` và lỗi header mobile `Menu` / `"Không gian quản trị"` |
| **A03** | `pages/admin-body-system-config.html` | `Cấu hình hệ cơ quan`, bảng `"Độ phủ học liệu theo hệ"`, danh sách đề mục | Gọn gàng, bảng đủ cột, không tràn ngang | Bảng cuộn trong vùng dữ liệu | Đã sửa lỗi `SyntaxError: export`, lỗi header mobile, và thêm `min-inline-size: 8.5rem` cho cột đầu `.teaching-table` tránh ngắt chữ giữa từ tiếng Việt |
| **A04** | `pages/admin-model-library.html` | `Thư viện mô hình`, **12 tài nguyên**, lọc Loại/Trạng thái/chờ xác nhận nguồn | Gọn gàng, không tràn ngang | Thẻ xếp dọc dễ đọc, không tràn ngang | Đã sửa lỗi `SyntaxError: export` và lỗi header mobile |

### Lỗi phát hiện khi chạy Chrome thật và đã xử lý trên nhánh này
1. **`Uncaught SyntaxError: Unexpected token 'export'` trên mọi trang**: `js/config.js` được nạp dạng classic script `<script src="../js/config.js"></script>` nhưng chứa `export const`. Đã chuyển `js/config.js` sang IIFE gán `window.__ANATOMAR_CONFIG__` và giữ `export const CLOUD_PUBLIC_CONFIG` trong `js/services/config.js` (cập nhật import ở `scripts/db/test-cloud-integration.mjs`).
2. **Header Mobile `390×844` (A02, A03, A04)**: chữ `Menu` tràn viền nút và `"Không gian quản trị"` xuống 4 dòng. Đã thêm `flex-shrink: 0; white-space: nowrap;` cho `.menu-toggle`, `overflow: hidden; text-overflow: ellipsis; white-space: nowrap;` cho `.role-header > strong`, và `flex-wrap: wrap` cho `.role-header` trong `css/role-pages.css`.
3. **Cột `"Hệ"` bảng A03 trên Mobile `390×844`**: bị bóp hẹp gãy chữ tiếng Việt. Đã bổ sung `min-inline-size: 8.5rem; overflow-wrap: break-word;` cho `.teaching-table th[scope="row"]`.
4. **Cảnh báo tiếp cận nhỏ (A02, A04)**: 3 trường form thiếu `id`/`name` (ghi nhận để tinh chỉnh sau, không ảnh hưởng chức năng).

### Kiểm chứng sau khi sửa
- `node --check js/config.js`, `js/services/config.js`: **PASS**.
- `css/role-pages.css`: cân bằng ngoặc **`514 / 514 OK`**.
- `node scripts/db/test-cloud-integration.mjs`: **7/7 PASS** (live Supabase Cloud).
- `node scripts/db/test-services.mjs`: **25/25 PASS**.
- Đối chiếu pixel trực tiếp với frame Figma (trình duyệt Figma ngoài repo): nhóm giữ link [Figma AnatomAR](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=0-1) để đính kèm kèm video quay phiên kiểm thử vào thẻ công việc / OBS.
