# Kết quả kiểm thử AnatomAR

Ngày 28-12-2026, Edge 159 với Playwright 1.66.1. Dùng ngữ cảnh trình duyệt mới cho mỗi ca và chỉ dùng dữ liệu mẫu. [Kịch bản Playwright](../scripts/qa/acceptance.py) và [ma trận CSE122](nghiem-thu-cse122.md).

## Chạy lại

Khởi động `python -m http.server 8765 --bind 127.0.0.1` tại gốc repo. Cài Playwright vào môi trường Python riêng. Dùng `python -m playwright install chromium` hoặc đặt `ANATOMAR_BROWSER` tới trình duyệt Edge/Chromium đã có.

```sh
python scripts/qa/acceptance.py http://127.0.0.1:8765/ qa-artifacts/local/results.json --include-3d
node scripts/db/test-services.mjs
node scripts/db/verify-seed.mjs
node scripts/db/test-cloud-integration.mjs
python scripts/qa/acceptance.py https://vtkh.cloud/cse122-anatomar-team404/ qa-artifacts/live/results.json --smoke
```

Chế độ `--smoke` đọc dữ liệu và dùng tài khoản mẫu. Chế độ mặc định còn thực hiện thao tác ghi vào dữ liệu mẫu trong ngữ cảnh trình duyệt mới. `--include-3d` cần tải Three.js và tài nguyên 3D công khai.

## Kết quả cục bộ

19 ca Playwright PASS, 0 FAIL. Trong lần chạy này, các ca không ghi nhận lỗi JavaScript hoặc request thất bại.

| Nhóm | Ca thực thi | Kết quả |
| --- | --- | --- |
| Khách và dùng chung | `public_catalog`, `suggestion`, `access_control`, `registration_and_recovery`, `shared_settings` | 5 PASS |
| Sinh viên | `student_quiz`, `student_flashcards`, `student_organ` | 3 PASS |
| Giảng viên | `teacher_class`, `teacher_authoring`, `teacher_new_organ`, `assignment` | 4 PASS |
| Quản trị viên | `admin_catalog`, `admin_account_lifecycle`, `admin_system_lifecycle` | 3 PASS |
| Bố cục và 3D | `responsive`, `heart_model`, `full_body_atlas`, `quiz_model` | 4 PASS |

## Phạm vi và bằng chứng

- **Dịch vụ**. `test-services.mjs` đạt 25/25 và test live Supabase đạt 7/7 đối với đọc danh mục, RLS từ tài khoản công khai và trạng thái chế độ. `verify-seed.mjs` đối chiếu 539 bản ghi trên 26 bảng. Đây là xác minh seed trong repo, chưa nạp seed mới lên Supabase.
- **Kiểm tra tĩnh**. `node --check` đạt 57/57 tệp JS/MJS. `html5lib` phân tích 36 HTML không báo lỗi cú pháp. `tinycss2` phân tích 6 CSS không báo lỗi token. Không có đường dẫn tài nguyên tĩnh hoặc import tương đối bị thiếu trong phạm vi quét. `git diff --check` sạch. Chưa chạy bộ kiểm tra HTML/CSS về độ tương thích thuộc tính hay máy quét secret trên toàn lịch sử Git.
- **Tiếp cận**. axe-core 4.10.3 ở 390px không báo vi phạm ở 8 trang mẫu (trang chủ, đăng nhập, danh mục công khai, gửi đề xuất, dashboard sinh viên, danh sách thẻ, lớp giảng viên và Biên soạn Atlas). Thiết lập dùng nhóm quy tắc WCAG 2/2.1 A và AA. Đã thử focus khi dùng skip link và khi đóng hộp thoại. Chưa chạy trình đọc màn hình.
- **Responsive**. 360, 390, 768, 1280 và 1920 CSS px cho đăng nhập và danh mục công khai. Bản đề xuất cơ quan được thao tác ở 360px. Dùng viewport mô phỏng, chưa thử thiết bị vật lý.
- **3D**. Đã thấy Canvas WebGL cho mẫu Tim, Atlas toàn thân và quiz định vị 3D. Thử nút phóng to, chuyển Nam/Nữ và trả lời câu 3D bằng radio. Chưa kiểm thử picking hình học và luồng tải GLB riêng của giảng viên.
- **Môi trường thật**. `https://vtkh.cloud/cse122-anatomar-team404/` trả 200. Trang đăng nhập hiển thị «Supabase Cloud». Nút «Điền nhanh» cho Sinh viên điền đúng tài khoản mẫu nhưng submit trả «Email hoặc mật khẩu chưa chính xác.» trên deployment `26a87a9`. Phiên bản mới chưa lên website, nên smoke sau triển khai còn chờ.

Bằng chứng cục bộ được lưu dưới `qa-artifacts/local/` của worktree. `results.json` lưu các ca, lỗi JS và request thất bại. `axe.json` lưu kết quả quét 8 trang, `3d.json` lưu kết quả kiểm tra viewer. Các PNG đi kèm được thu bằng Playwright. Thư mục QA được `.gitignore` để ảnh và log không đi vào cây mã nguồn phát hành.
