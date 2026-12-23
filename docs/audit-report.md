# Báo cáo rà soát yêu cầu dự án AnatomAR

- **Nhánh rà soát**: `fix/audit-requirements` (`1080cb5`)
- **Tài liệu đối chiếu**: [AnatomAR-project-requirements.md](../.agents/skills/AnatomAR-project-requirements.md)
- **Tham chiếu Git**: `dev` = `1080cb5`, `origin/dev` = `6b88b57`, `origin/main` = `fee7f5a`
- **Ngày lập báo cáo**: 2026-12-23
- **Phạm vi**: Kiểm tra chỉ đọc trên HTML/CSS/giao diện (§§08, 09, 11, 20), JavaScript/`db.json`/xác thực (§§05, 07, 09, 10, 12, 13, 22), tài liệu/tài nguyên/bản quyền/nhánh Git (§§14–23).

## 1. Tổng quan

- **Tổng số mục yêu cầu rà soát**: **26**
- **ĐẠT**: **9**
- **ĐẠT MỘT PHẦN**: **10**
- **CHƯA ĐẠT**: **2**
- **`[BLOCKED]`** (minh chứng ngoài kho mã nguồn hoặc cần xác nhận thủ công): **5**

### Kết quả kiểm tra tự động nhanh

| Hạng mục | Kết quả |
| --- | --- |
| `node --check` trên các tệp JS ngoài `vendor` | **37/37 PASS, 0 FAIL** (loại trừ `js/vendor/sha256.js`) |
| Kiểm tra ES module `import` trong `js/` | **107/107 hợp lệ, 0 lỗi** |
| Kiểm tra JSON `db.json` | Hợp lệ (`368,680` byte, 26 khóa cấp cao nhất) |
| Kiểm tra đường dẫn cục bộ `href`/`src` trong HTML (36 tệp) | **0 liên kết hỏng** |
| Kiểm tra liên kết Markdown tương đối (`README.md` + `docs/*.md`) | **45 liên kết, 1 hỏng** (`docs/ai-usage-report.md:36 -> anatomy-audit.md`) |
| Cân bằng dấu ngoặc `{}` trong 5 tệp CSS | Hợp lệ (`style.css` 181/181, `responsive.css` 38/38, `role-pages.css` 498/498, `viewer.css` 101/101, `visitor-pages.css` 62/62) |
| Quét bí mật trong `rag/storage/index/manifest.json` & `ingestion_report.json` | **0 phát hiện** (`rag/.env` chỉ có cục bộ, đã bị `.gitignore` bỏ qua) |

## 2. Bảng đối chiếu chi tiết (Traceability Matrix)

| Mã YC | Nội dung yêu cầu | File/Vị trí liên quan | Trạng thái | Mức độ | Mô tả lỗi / Ghi chú |
| :--- | :--- | :--- | :--- | :--- | :--- |
| §05 (O4) | JS/DOM tương tác, tìm kiếm, lọc theo hệ, kiểm tra hợp lệ | `js/*.js` | ĐẠT | — | Cú pháp 37/37 PASS, import 107/107 hợp lệ. Tìm kiếm/lọc theo `systemId` ở 21 tệp; kiểm tra hợp lệ (`check`/`reportValidity`/`setCustomValidity`/`aria-invalid`) ở 13 tệp. |
| §05 (O5) | Dữ liệu mock API / LocalStorage qua `db.json` | `js/api.js`, `db.json` | ĐẠT | — | Mock API đầy đủ trên `db.json` + snapshot `localStorage` (`anatomar.mock.v1`), có `reconcileSharedKnowledge` và mã lỗi `MockError` (401/403/404/409/422/503). |
| §07 | Bao phủ trạng thái nghiệp vụ (Tải, Rỗng, Thành công, Lỗi, Vô hiệu hóa, Đang chờ, Từ chối, Hoàn thành, Lưu trữ/Hủy) | `js/modules/role-ui.js`, `js/modules/auth.js`, `js/modules/*-pages.js` | ĐẠT | — | Có trạng thái tải (`Đang tải…`, `aria-busy`), rỗng (23 tệp), lỗi + thử lại (18 tệp, `role="alert"`), các trạng thái nghiệp vụ (25 tệp) và xóa mềm/lưu trữ/vô hiệu hóa (27 tệp). |
| §07 (Auth) | Bảo vệ vai trò / phân quyền (401/403) | `js/api.js:247,271`, `js/modules/role-ui.js:170` | ĐẠT MỘT PHẦN | Minor | `withRole`/`authenticate` kiểm tra phiên, `isActive` và vai trò nghiêm ngặt; chặn đăng nhập demo một chạm cho `admin`. Tuy nhiên `createManagedUser` (`api.js:247`) và `updateManagedUser` (`api.js:271`) chưa tự gọi `authenticate(..., 'admin')` ở nội bộ (phụ thuộc vào `mount('admin', ...)`). `role-ui.js:170` nhúng mật khẩu demo `'AnatomAR-demo'` cho mock login SV/GV. |
| §07 (Nav) | Nhất quán tệp trang và luồng điều hướng cũ | `js/modules/role-entry.js:5-7` | ĐẠT MỘT PHẦN | Minor | `teacher-anatomy-manage.html` và `teacher-organ-editor.html` chuyển hướng ngay về `teacher-visual-builder.html` (khớp luồng mới nhưng cần đồng bộ ghi chú trên bảng kiểm kê). |
| §08 | Đủ 16 màn hình cốt lõi + 9 màn hình dùng chung + mở rộng | `index.html`, `pages/*.html` (36 tệp) | ĐẠT | — | Đủ mã màn hình X01–X10, P01–P03, S01–S06, T01–T11, A01–A06 với đúng tên tệp theo `design/screen-list.md`. |
| §09 (Paths) | Đường dẫn tương đối hợp lệ trong HTML | `index.html`, `pages/*.html` | ĐẠT | — | 0 đường dẫn cục bộ `href`/`src` hỏng (`css/`, `js/`, `assets/`, `favicon.ico`) trên toàn bộ 36 tệp HTML. |
| §09 (Nav) | Điều hướng nhất quán giữa các vai trò | `js/modules/site-shell.js:46-54`, `js/modules/role-ui.js:13-36,208-218` | ĐẠT | — | Thanh điều hướng công khai (`#primary-navigation`) và theo vai trò (`#role-sidebar`, `aria-label="Điều hướng vai trò"`) có `aria-current="page"` và nút mở menu trên di động. |
| §09 (A11y) | HTML ngữ nghĩa và khả năng tiếp cận cơ bản | `index.html`, `pages/*.html` (36 tệp) | ĐẠT MỘT PHẦN | Minor | Đủ `lang="vi"`, viewport, `<title>`, skip link, `<main>`, 0 `<img>` thiếu `alt`. Tuy nhiên 25 trang render bằng JS (`admin-*`, `student-*`, `teacher-*`, `visitor-organ-preview.html`, `visitor-topic-suggestion.html`) có HTML tĩnh `h1=0` (23 trang shell vai trò thiếu `<header>`/`<nav>` tĩnh trước khi JS chạy). |
| §09 (Inline CSS) | Tránh CSS nội tuyến trong HTML/JS | `pages/settings.html:26`, `pages/visitor-systems-overview.html:27`, `js/modules/icons.js:14`, `js/modules/role-viewer.js:281-282` | ĐẠT MỘT PHẦN | Minor | Có 0 thẻ `<style>`. Còn 2 tệp HTML dùng `style="mask-image: url(...)"` cho icon. Trong JS, `icons.js:14` gán `style="--icon-source: url(...)"`; `role-viewer.js:281-282` cập nhật `tooltip.style.left/top` động (hợp lý về chức năng). |
| §09 (CSS) | Cú pháp CSS, responsive, giảm chuyển động | `css/style.css`, `css/responsive.css`, `css/role-pages.css`, `css/viewer.css`, `css/visitor-pages.css` | ĐẠT | — | Đủ cân bằng dấu ngoặc; breakpoint bao phủ `340–1279px`; có `@media (prefers-reduced-motion: reduce)` trong `responsive.css:176-184` và `role-pages.css`. Số `!important`: 4 (`responsive.css`), 5 (`style.css`), 2 (`role-pages.css`). |
| §10, §13 (Entities) | 8 entity bắt buộc trong `db.json` | `db.json` | CHƯA ĐẠT | Major | Thiếu 2 tên khóa bắt buộc cấp cao nhất: `quizQuestions` và `flashcards` (ứng dụng đang dùng `quizzes` (15), `flashcardGroups` (14), `contentVersions` (29), `flashcardReviews` (10)). 6 khóa còn lại có đủ (`users` 19, `bodySystems` 11, `organs` 210, `organModels` 12, `quizAttempts` 12, `memorizedMarkers` 7). |
| §10, §13 (Fields) | Đủ `id`, `createdAt`, `updatedAt` và dữ liệu mẫu | `db.json` | ĐẠT MỘT PHẦN | Minor | `bodySystems` (0/11) và `organs` (0/210) thiếu `createdAt`/`updatedAt` (`organs` cũng không có `position {x,y}`/`image` trên bản ghi gốc). `notifications` thiếu `updatedAt` trên 3/11 bản ghi (`notification-student-welcome`, `notification-student-settings`, `notification-teacher-profile`). `anatomicalRelationships` (21) và `anatomyPrototypeBindings` (5) thiếu `id`/`createdAt`/`updatedAt`; `systemSubdivisions` (45), `visualLayers` (7), `anatomyReferenceAssets` (13) thiếu timestamps. `moderationRequests` và `lessonQuestions` rỗng (0 bản ghi). |
| §11 | Tối thiểu 3 cách truyền đạt kiến thức trực quan | `js/modules/body-atlas.js`, `js/modules/role-viewer.js`, `js/modules/student-pages.js` | ĐẠT | — | Đủ 4 phương thức: (1) Sơ đồ SVG tương tác (`body_atlas.svg`), (2) Trình xem mô hình 3D GLB (Three.js, xoay/phóng to/đánh dấu đã thuộc), (3) Thẻ flashcard lật + tự đánh giá, (4) Trắc nghiệm vị trí/chức năng kèm giải thích `explanationVi`. |
| §12 | Ý tưởng AI / RAG (tùy chọn) | `rag/`, `css/rag-chatbot.css` | ĐẠT MỘT PHẦN | Minor | `rag/.env` đã gitignore, không lộ bí mật trong chỉ mục. Tuy nhiên nhánh hiện tại không có mã nguồn `.py`, `css/rag-chatbot.css` hay `js/modules/rag-*.js`; chỉ có tệp biên dịch `.pyc` và index bị commit nhầm (xem §16). |
| §15 | Phân công nhóm (3 SV theo yêu cầu vs 2 SV thực tế) | `docs/team-assignment.md`, `README.md`, `AGENTS.md` | `[BLOCKED]` | Minor | Yêu cầu §15 ghi 3 sinh viên (SV1–SV3); tài liệu dự án hiện phân công cho nhóm 2 thành viên (SV1–SV2). Cần xác nhận/ghi chú rõ với giảng viên. |
| §16 | Kho mã nguồn GitHub & vệ sinh commit trên `dev` | Commit `7bc2e5d`, `.gitignore`, nhánh từ xa | CHƯA ĐẠT | Critical | Commit `7bc2e5d` trên `dev` đã đưa 30 tệp nhị phân/sinh tự động trong `rag/` (`__pycache__/*.pyc`, `rag/storage/index/*`, `ingestion_report.json`) nhưng **0 tệp mã nguồn `.py`**. `.gitignore` thiếu `__pycache__/`, `*.pyc`, `.pytest_cache/`, `debug.log`. Còn 6 nhánh từ xa chưa hợp nhất (xem Mục 4). |
| §17 | Bảng công việc Trello / Jira / Notion | Bảng ngoài repo | `[BLOCKED]` | Major | Không thể kiểm chứng tự động từ kho mã nguồn cục bộ. |
| §18 | Video OBS giảng giải (1 video/màn hình) | Minh chứng ngoài repo | `[BLOCKED]` | Critical | Không có đường dẫn/tệp xác thực trong repo; cần nhóm quay và gắn mã task/PR. |
| §19 | Figma / Canva (wireframe, mockup, prototype) | `design/figma-link.txt`, `design/mockups/Minh-hoa-tim.png` | `[BLOCKED]` | Minor | Có tệp `figma-link.txt` và 1 ảnh mockup cục bộ; không thể xác thực trạng thái frame/prototype trực tuyến trên Figma ở chế độ chỉ đọc. |
| §20 (Root & Design) | Cấu trúc thư mục gốc và `design/` | Root, `design/` | ĐẠT | — | Đủ `README.md`, `docs/`, `design/`, `pages/`, `assets/`, `css/`, `js/`, `db.json`, `figma-link.txt`, `mockups/`. Thư mục gốc có thêm tệp tạm không theo dõi (`debug.log`, `.pytest_cache/`). |
| §20 (Docs & Links) | Tài liệu `docs/`, sơ đồ `README.md` và liên kết nội bộ | `README.md`, `docs/*.md` | ĐẠT MỘT PHẦN | Minor | **1 liên kết hỏng**: `docs/ai-usage-report.md:36 -> anatomy-audit.md` (tệp `docs/anatomy-audit.md` chỉ tồn tại trên `origin/feature/svg-atlas-redesign`). Sơ đồ thư mục trong `README.md` đã lỗi thời (thiếu `css/viewer.css`, `docs/icon-animation-sources.md`, `docs/teacher-refactor-report.md`, `pages/student-*`, `pages/teacher-*`, và nhiều tệp `js/modules/`). |
| §20 (Assets & Licenses) | Nguồn gốc và giấy phép tài nguyên | `assets/`, `docs/icon-animation-sources.md`, `README.md` | ĐẠT MỘT PHẦN | Major | 36 SVG icon (CC0/ISC) + 3 hoạt ảnh MP4/WebP (CC0/CC BY-SA 4.0) ghi đầy đủ. `heart_full_animated.glb` (CC BY 4.0) và mô hình Grab3D (CC0) đã ghi. **Cần bổ sung/xác nhận**: 13 GLB bộ phận tim (`assets/models/heart/`) chưa có metadata tác giả/giấy phép; `assets/images/heart-openstax.jpg`, `assets/organ-svg/thorax.svg`, `assets/data/open-anatomy-catalog.json` chưa có mục ghi nguồn trong `README.md`/`docs/*.md`; PDF `Giai Phau Nguoi-DH Y HN - virad.org.pdf` (61,6 MB) cần xác nhận điều kiện chia sẻ. |
| §21 | Khai báo sử dụng AI | `docs/ai-usage-report.md` | ĐẠT MỘT PHẦN | Minor | Có lịch sử chi tiết (91 KB), nhưng cần sửa liên kết hỏng dòng 36 và tiếp tục ghi bổ sung sau mỗi phiên làm việc liên quan. |
| §22 | Phạm vi sản phẩm tối thiểu (MVP) | Toàn dự án | ĐẠT MỘT PHẦN | Major | Giao diện, điều hướng, CRUD mô phỏng, tìm kiếm/lọc và 4 phương thức trực quan (§11) đã hoàn chỉnh; còn thiếu/lệch tên 2 entity `db.json` (§10/§13), vệ sinh commit `rag/` (§16), xác nhận giấy phép một số tài nguyên (§20) và minh chứng ngoài repo (§§17–19). |
| §23 | Chuỗi minh chứng duyệt đề đầu-cuối | Toàn dự án | `[BLOCKED]` | Major | Chưa thể xác nhận trọn vẹn vì còn các hạng mục ngoài repo (Trello, Figma trực tuyến, video OBS, xác nhận nhóm 2 SV). |

## 3. Danh sách lỗi cần sửa (theo mức độ ưu tiên)

### Critical
1. **Commit `7bc2e5d` trên `dev` đưa tệp nhị phân/cache của `rag/` thay vì mã nguồn (§16)**
   - **Nguyên nhân**: Thiếu quy tắc loại trừ `__pycache__/`, `*.pyc`, `.pytest_cache/`, `debug.log` trong `.gitignore` và quá trình commit chưa chọn đúng tệp nguồn.
   - **Hướng sửa**: Bổ sung các mẫu bỏ qua vào `.gitignore`; gỡ tracking các tệp `__pycache__/*.pyc` (và quyết định giữ hoặc hợp nhất mã nguồn từ `origin/fix/anatomar-inline-css` / `origin/feat/rag-chatbot-integration`).

### Major
2. **Thiếu 2 khóa cấp cao nhất bắt buộc `quizQuestions` và `flashcards` trong `db.json` (§10, §13)**
   - **Nguyên nhân**: Kiến trúc dữ liệu đã chuyển sang `quizzes`, `flashcardGroups`, `contentVersions` nhưng chưa giữ hoặc ánh xạ tên entity chuẩn theo đặc tả.
   - **Hướng sửa**: Đối chiếu và cập nhật tài liệu đặc tả hoặc bổ sung lớp tương thích/tài liệu hóa rõ ánh xạ trong `README.md` và `docs/`.
3. **Thiếu xác nhận nguồn gốc/giấy phép cho một số tài nguyên `assets/` (§20)**
   - **Nguyên nhân**: 13 GLB bộ phận tim (`assets/models/heart/`) thiếu metadata giấy phép; `assets/images/heart-openstax.jpg`, `assets/organ-svg/thorax.svg`, `assets/data/open-anatomy-catalog.json` chưa được liệt kê trong `README.md`/`docs/*.md`; PDF giáo trình (61,6 MB) cần xác nhận quyền phát hành.
   - **Hướng sửa**: Ghi nguồn và điều kiện sử dụng vào `README.md` hoặc `docs/icon-animation-sources.md` (hoặc tài liệu nguồn tài nguyên riêng); nhóm xác nhận quyền chia sẻ cho 13 GLB tim và tệp PDF.

### Minor
4. **Liên kết Markdown hỏng tại `docs/ai-usage-report.md:36 -> anatomy-audit.md` (§20, §21)**
   - **Hướng sửa**: Khôi phục tệp `docs/anatomy-audit.md` (có trên `origin/feature/svg-atlas-redesign`) hoặc sửa liên kết trỏ tới tài liệu hiện hành.
5. **Sơ đồ thư mục trong `README.md` lỗi thời (§20)**
   - **Hướng sửa**: Cập nhật cây thư mục khớp với `css/viewer.css`, `docs/`, `pages/student-*`, `pages/teacher-*`, và `js/modules/`.
6. **Thiếu `createdAt`/`updatedAt` (và `id` ở một số bảng phụ) trong `db.json` (§10, §13)**
   - **Hướng sửa**: Bổ sung `createdAt`/`updatedAt` cho `bodySystems`, `organs`, 3 bản ghi `notifications` còn thiếu, và chuẩn hóa trường định danh/thời gian cho các bảng phụ nếu cần.
7. **2 tệp HTML còn `style="mask-image: url(...)"` và `icons.js:14` dùng inline CSS custom property (§09)**
   - **Hướng sửa**: Chuyển 2 icon tĩnh tại `pages/settings.html:26` và `pages/visitor-systems-overview.html:27` sang lớp CSS trong `css/style.css` (hoặc `css/visitor-pages.css`).
8. **25 trang HTML render bằng JS chưa có thẻ `<h1>` tĩnh (§09 A11y)**
   - **Hướng sửa**: Ghi chú đây là kiến trúc SPA-lite/client-rendered hoặc bổ sung tiêu đề `<h1>` dự phòng trước khi JS mount.
9. **Kiểm tra quyền nội bộ trong `createManagedUser` / `updateManagedUser` (`js/api.js:247,271`) (§07 Auth)**
   - **Hướng sửa**: Bổ sung kiểm tra `authenticate(..., 'admin')` trực tiếp bên trong hai hàm ghi để tránh phụ thuộc hoàn toàn vào lớp gọi `mount('admin', ...)`.
10. **`moderationRequests` và `lessonQuestions` trong `db.json` chưa có dữ liệu mẫu (§10)**
    - **Hướng sửa**: Thêm bản ghi mẫu để trình diễn trạng thái mặc định mà không cần thao tác tay.
11. **`role-entry.js:5-7` chuyển hướng 2 trang cũ (`teacher-anatomy-manage`, `teacher-organ-editor`) (§07 Nav)**
    - **Hướng sửa**: Giữ chuyển hướng an toàn và ghi chú rõ trong bảng kiểm kê màn hình.

### Hạng mục `[BLOCKED]` (không sửa được bằng mã nguồn)
- **§15 Phân công nhóm**: Đối chiếu chính sách 3 SV (yêu cầu gốc) so với nhóm 2 SV thực tế (`docs/team-assignment.md`).
- **§17 Bảng Trello**: Minh chứng bên ngoài repo.
- **§18 Video OBS**: Minh chứng bắt buộc bên ngoài repo (1 video/màn hình đã duyệt).
- **§19 Figma**: Cần nhóm kiểm tra và đồng bộ trực tiếp trên Figma (`design/figma-link.txt`).
- **§23 Chuỗi minh chứng duyệt đề**: Phụ thuộc vào việc hoàn tất §§15, 17, 18, 19.

## 4. Đánh giá trạng thái các nhánh Git chưa hợp nhất

So sánh với `dev` (`1080cb5`). Cả 6 nhánh đều đi trước `origin/dev` (`6b88b57`) và `origin/main` (`fee7f5a`) cùng số commit tương ứng.

| Nhánh | Trước/Sau `dev` | Số tệp thay đổi (từ merge-base) | Xung đột với `dev` | Bị thay thế bởi nhánh khác? | Khuyến nghị |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `origin/feat/sidebar-collapse-camera-adaptation` | +5 / -14 | 6 (`css/role-pages.css`, `design/user-flow.md`, `docs/ai-usage-report.md`, `organ-parts-viewer.js`, `role-ui.js`, `role-viewer.js`) | `docs/ai-usage-report.md` | **Không** (chứa trọn `feature/teacher-live-teaching-tools`) | **MERGE** (giải quyết xung đột nối cuối `ai-usage-report.md`) |
| `origin/feature/teacher-live-teaching-tools` | +2 / -14 | 2 (`design/user-flow.md`, `docs/ai-usage-report.md`) | `docs/ai-usage-report.md` | **Có** — cả 2 commit (`96cb82d`, `2f674a6`) đều đã nằm trong `sidebar-collapse-camera-adaptation` | **SKIP** (đã bao gồm nếu merge nhánh trên) |
| `origin/fix/data-consistency` | +1 / -12 | 4 (`docs/ai-usage-report.md`, `js/api.js`, `admin-data.js`, `admin-pages.js`) | `docs/ai-usage-report.md`, `js/api.js` | **Không** (commit duy nhất `c260a5a`, +35/-15) | **CHERRY-PICK** `c260a5a` (rà kỹ xung đột trong `js/api.js`) |
| `origin/fix/anatomar-inline-css` | +18 / -14 | 49 (RAG + dọn CSS nội tuyến) | `docs/ai-usage-report.md`, `index.html`, `js/api.js` | **Không** (chứa trọn `feat/rag-chatbot-integration` + commit `0107124` xóa CSS nội tuyến) | **MERGE** (sau khi dọn rác `.pyc`/index của `7bc2e5d` trên `dev`) |
| `origin/feat/rag-chatbot-integration` | +15 / -14 | 42 (mã nguồn Python RAG + chatbot JS/CSS) | `docs/ai-usage-report.md`, `js/api.js` | **Có** — toàn bộ 15 commit đã nằm trong `fix/anatomar-inline-css` | **SKIP** (nếu merge `fix/anatomar-inline-css`) |
| `origin/feature/svg-atlas-redesign` | +5 / -89 | 15 (tài liệu thiết kế/skill/db/audit cũ) | 9 xung đột (`SKILL.md`, `DESIGN.md`, `db.json`, `screen-list.md`, `user-flow.md`, `ai-usage-report.md`, 3 tài liệu tham chiếu) | **Có** (merge-base `07cdfb1`, chậm hơn `dev` 89 commit) | **SKIP** (tùy chọn **CHERRY-PICK** riêng `docs/anatomy-audit.md` để sửa liên kết hỏng tại `docs/ai-usage-report.md:36`) |
