# Báo cáo rà soát yêu cầu dự án AnatomAR

- **Nhánh rà soát & khắc phục**: `fix/audit-requirements` (nền `1080cb5` → sau khắc phục `cf23567`)
- **Tài liệu đối chiếu**: [AnatomAR-project-requirements.md](../.agents/skills/AnatomAR-project-requirements.md)
- **Tham chiếu Git**: `dev` = `1080cb5`, `origin/dev` = `6b88b57`, `origin/main` = `fee7f5a`
- **Ngày cập nhật báo cáo**: 2026-12-23
- **Phạm vi**: Rà soát và khắc phục trên HTML/CSS/giao diện (§§08, 09, 11, 20), JavaScript/`db.json`/xác thực (§§05, 07, 09, 10, 12, 13, 22), tài liệu/tài nguyên/bản quyền/nhánh Git (§§14–23).

## 1. Tổng quan (Trước vs Sau khắc phục)

Tổng số mục yêu cầu rà soát: **26**.

| Trạng thái | Trước khắc phục (`1080cb5`) | Sau khắc phục (`cf23567`) | Thay đổi |
| :--- | :---: | :---: | :--- |
| **ĐẠT** | 9 | **11** | +2 (`§07 Auth`, `§09 Inline CSS`) |
| **ĐẠT MỘT PHẦN** | 10 | **9** | -1 (-2 lên ĐẠT, +1 `§16` từ CHƯA ĐẠT lên ĐẠT MỘT PHẦN) |
| **CHƯA ĐẠT** | 2 | **1** | -1 (`§16` đã sửa `.gitignore` & gỡ tracking `.pyc`; còn lệch tên khóa thô `db.json` dù đã ánh xạ trong `README.md`) |
| **`[BLOCKED]`** (ngoài repo / thủ công) | 5 | **5** | Giữ nguyên (`§15`, `§17`, `§18`, `§19`, `§23`) |

### Kết quả kiểm tra tự động sau khắc phục (`cf23567`)

| Hạng mục | Kết quả trước | Kết quả sau (`cf23567`) |
| :--- | :--- | :--- |
| `node --check` trên các tệp JS ngoài `vendor` | 37/37 PASS | **37/37 PASS, 0 FAIL** |
| Kiểm tra ES module `import` trong `js/` | 107/107 hợp lệ | **107/107 hợp lệ, 0 lỗi** |
| Kiểm tra JSON `db.json` & timestamps | Hợp lệ, thiếu timestamps | **Hợp lệ**; thiếu `id`/`createdAt`/`updatedAt`: `notifications` (11) = `0/0/0`, `bodySystems` (11) = `0/0/0`, `organs` (210) = `0/0/0` |
| Inline `style=` / `<style>` trong HTML & JS ngoài `vendor` | 2 HTML + JS props | **0 hits trong 36 HTML; 0 hits trong JS ngoài `vendor`** |
| Cân bằng dấu ngoặc `{}` trong 5 tệp CSS | Hợp lệ | **PASS** (`responsive.css` 38/38, `role-pages.css` 506/506, `style.css` 217/217, `viewer.css` 101/101, `visitor-pages.css` 62/62) |
| Đường dẫn cục bộ `href`/`src` trong HTML (36 tệp) | 0 lỗi | **0 lỗi** |
| `git diff --check 1080cb5..HEAD` & conflict markers | — | **PASS** (exit `0`, 0 conflict marker) |
| `rag/` bytecode đã track & `.gitignore` | 26 tệp `.pyc` bị track | **0 tệp `__pycache__/*.pyc` bị track**; `.gitignore` đã có `__pycache__/`, `*.pyc`, `.pytest_cache/`, `debug.log` |
| Liên kết Markdown tương đối (`README.md` + `docs/*.md`) | 45 liên kết, 1 hỏng (`ai-usage-report.md:36`) | **53 liên kết, 1 hỏng** (`ai-usage-report.md:36` đã hết lỗi; phát hiện mới `docs/anatomy-audit.md:28 -> ../assets/data/anatomy-source-audit.csv`) |

## 2. Bảng đối chiếu chi tiết (Traceability Matrix)

| Mã YC | Nội dung yêu cầu | File/Vị trí liên quan | Trạng thái (Sau sửa) | Mức độ | Mô tả / Commit khắc phục |
| :--- | :--- | :--- | :--- | :--- | :--- |
| §05 (O4) | JS/DOM tương tác, tìm kiếm, lọc theo hệ, kiểm tra hợp lệ | `js/*.js` | ĐẠT | — | Cú pháp 37/37 PASS, import 107/107 hợp lệ. Tìm kiếm/lọc theo `systemId` ở 21 tệp; kiểm tra hợp lệ ở 13 tệp. |
| §05 (O5) | Dữ liệu mock API / LocalStorage qua `db.json` | `js/api.js`, `db.json` | ĐẠT | — | Mock API đầy đủ (`anatomar.mock.v1`), `MockError` (401/403/404/409/422/503). Đã gộp đồng bộ dữ liệu Visitor/Admin (`cd33266`). |
| §07 | Bao phủ trạng thái nghiệp vụ | `js/modules/role-ui.js`, `js/modules/auth.js`, `js/modules/*-pages.js` | ĐẠT | — | Đủ trạng thái tải (`aria-busy`), rỗng, lỗi + thử lại (`role="alert"`), các trạng thái nghiệp vụ và lưu trữ/vô hiệu hóa. |
| §07 (Auth) | Bảo vệ vai trò / phân quyền (401/403) | `js/api.js:247-249,272-274` | **ĐẠT** *(trước: ĐẠT MỘT PHẦN)* | — | Đã sửa tại `4609809`: bổ sung `authenticate(users, "admin")` trực tiếp trong `createManagedUser` và `updateManagedUser`. `withRole`, `getSession`, `isRecord`, `signIn` giữ nguyên. |
| §07 (Nav) | Nhất quán tệp trang và luồng điều hướng cũ | `js/modules/role-entry.js:5-7` | ĐẠT MỘT PHẦN | Minor | `teacher-anatomy-manage.html` và `teacher-organ-editor.html` chuyển hướng về `teacher-visual-builder.html` (khớp luồng mới; cần đồng bộ ghi chú trên bảng kiểm kê). |
| §08 | Đủ 16 màn hình cốt lõi + 9 dùng chung + mở rộng | `index.html`, `pages/*.html` (36 tệp) | ĐẠT | — | Đủ mã màn hình X01–X10, P01–P03, S01–S06, T01–T11, A01–A06 với đúng tên tệp theo `design/screen-list.md`. |
| §09 (Paths) | Đường dẫn tương đối hợp lệ trong HTML | `index.html`, `pages/*.html` | ĐẠT | — | 0 đường dẫn cục bộ `href`/`src` hỏng trên 36 tệp HTML. |
| §09 (Nav) | Điều hướng nhất quán giữa các vai trò | `js/modules/site-shell.js`, `js/modules/role-ui.js` | ĐẠT | — | Đã gộp cải tiến sidebar thu gọn chỉ hiện logo + thích ứng camera 3D (`437414c`). |
| §09 (A11y) | HTML ngữ nghĩa và khả năng tiếp cận cơ bản | `index.html`, `pages/*.html` (36 tệp) | ĐẠT MỘT PHẦN | Minor | Đủ `lang="vi"`, viewport, `<title>`, skip link, `<main>`, 0 `<img>` thiếu `alt`. 25 trang render bằng JS chưa có `<h1>` tĩnh trước khi mount. |
| §09 (Inline CSS) | Tránh CSS nội tuyến trong HTML/JS | `pages/*.html`, `js/modules/icons.js`, `js/modules/role-viewer.js` | **ĐẠT** *(trước: ĐẠT MỘT PHẦN)* | — | Đã sửa tại `24fce88`: cherry-pick `0107124` (loại trừ `rag-chatbot.*`). Kiểm chứng #15: **0 hits** trong 36 HTML và 0 hits trong JS ngoài `vendor`. |
| §09 (CSS) | Cú pháp CSS, responsive, giảm chuyển động | `css/style.css`, `css/responsive.css`, `css/role-pages.css`, `css/viewer.css`, `css/visitor-pages.css` | ĐẠT | — | Cân bằng ngoặc 5/5 tệp; breakpoint `340–1279px` và `62rem`; có `prefers-reduced-motion`. |
| §10, §13 (Entities) | 8 entity bắt buộc trong `db.json` | `db.json`, `README.md` | CHƯA ĐẠT | Major | Giữ nguyên khóa `quizzes` (15), `flashcardGroups` (14), `contentVersions` (29) để không phá vỡ ứng dụng. Đã tài liệu hóa rõ ánh xạ với `quizQuestions`/`flashcards` trong `README.md` (`cf23567`). |
| §10, §13 (Fields) | Đủ `id`, `createdAt`, `updatedAt` và dữ liệu mẫu | `db.json` | ĐẠT MỘT PHẦN | Minor | Đã sửa tại `de13193`: bổ sung đủ `updatedAt` cho 3 `notifications`, `createdAt`/`updatedAt` cho 11 `bodySystems` và 210 `organs` (0 thiếu). Còn các bảng phụ thiếu timestamps và `moderationRequests`/`lessonQuestions` rỗng (0 bản ghi). |
| §11 | Tối thiểu 3 cách truyền đạt kiến thức trực quan | `js/modules/body-atlas.js`, `js/modules/role-viewer.js`, `js/modules/student-pages.js` | ĐẠT | — | Đủ 4 phương thức: SVG tương tác, mô hình 3D GLB, thẻ flashcard lật, trắc nghiệm có giải thích `explanationVi`. |
| §12 | Ý tưởng AI / RAG (tùy chọn) | `rag/`, `css/rag-chatbot.css` | ĐẠT MỘT PHẦN | Minor | `rag/.env` đã gitignore, 0 lộ bí mật. Mã nguồn Python/JS/CSS của RAG được khuyến nghị tách PR riêng (xem Mục 4). |
| §15 | Phân công nhóm (3 SV vs 2 SV thực tế) | `docs/team-assignment.md`, `README.md`, `AGENTS.md` | `[BLOCKED]` | Minor | Cần xác nhận/ghi chú với giảng viên về quy mô nhóm 2 thành viên (SV1–SV2). |
| §16 | Kho mã nguồn GitHub & vệ sinh commit trên `dev` | `.gitignore`, `rag/` | **ĐẠT MỘT PHẦN** *(trước: CHƯA ĐẠT)* | Minor | Đã sửa tại `1d7214d`: thêm `__pycache__/`, `*.pyc`, `.pytest_cache/`, `debug.log` vào `.gitignore` và gỡ tracking 26 tệp `.pyc` dưới `rag/`. Còn 4 tệp `rag/storage/*` từ `7bc2e5d` và PR RAG riêng cần xử lý sau. |
| §17 | Bảng công việc Trello / Jira / Notion | Bảng ngoài repo | `[BLOCKED]` | Major | Không thể kiểm chứng tự động từ repo cục bộ. |
| §18 | Video OBS giảng giải (1 video/màn hình) | Minh chứng ngoài repo | `[BLOCKED]` | Critical | Cần nhóm quay và gắn mã task/PR. |
| §19 | Figma / Canva (wireframe, mockup, prototype) | `design/figma-link.txt`, `design/mockups/` | `[BLOCKED]` | Minor | Cần nhóm kiểm tra và đồng bộ trực tiếp trên Figma. |
| §20 (Root & Design) | Cấu trúc thư mục gốc và `design/` | Root, `design/` | ĐẠT | — | Đủ `README.md`, `docs/`, `design/`, `pages/`, `assets/`, `css/`, `js/`, `db.json`. |
| §20 (Docs & Links) | Tài liệu `docs/`, sơ đồ `README.md` và liên kết nội bộ | `README.md`, `docs/*.md` | ĐẠT MỘT PHẦN | Minor | Đã đồng bộ sơ đồ `README.md` (`cf23567`) và khôi phục `docs/anatomy-audit.md` (`e5cb70e`), sửa xong liên kết `ai-usage-report.md:36`. Còn 1 liên kết hỏng trong tệp vừa khôi phục: `docs/anatomy-audit.md:28 -> ../assets/data/anatomy-source-audit.csv`. |
| §20 (Assets & Licenses) | Nguồn gốc và giấy phép tài nguyên | `assets/`, `docs/icon-animation-sources.md`, `README.md` | ĐẠT MỘT PHẦN | Major | Đã bổ sung ghi chú nguồn OpenStax / Open Anatomy catalog (`cf23567`). 13 GLB bộ phận tim (`assets/models/heart/`) và tệp PDF giáo trình (61,6 MB) vẫn chờ nhóm xác nhận giấy phép trước khi phát hành. |
| §21 | Khai báo sử dụng AI | `docs/ai-usage-report.md` | ĐẠT MỘT PHẦN | Minor | Đã giữ nguyên lịch sử (append-only) qua mọi lượt merge/cherry-pick và bổ sung mục ghi nhận phiên rà soát/khắc phục này. |
| §22 | Phạm vi sản phẩm tối thiểu (MVP) | Toàn dự án | ĐẠT MỘT PHẦN | Major | Phần kỹ thuật frontend cốt lõi đạt; còn xác nhận giấy phép tài nguyên và minh chứng ngoài repo (§§17–19). |
| §23 | Chuỗi minh chứng duyệt đề đầu-cuối | Toàn dự án | `[BLOCKED]` | Major | Phụ thuộc vào §§15, 17, 18, 19. |

## 3. Các commit khắc phục đã thực hiện trên `fix/audit-requirements`

| Bước | Commit | Nội dung |
| :-: | :--- | :--- |
| 1 | `1d7214d` | `fix(repo): ignore python bytecode and untrack rag __pycache__` — bổ sung `.gitignore` và gỡ tracking 26 tệp `.pyc`. |
| 2 | `437414c` | `feat(viewer): merge sidebar collapse camera adaptation and live-teaching docs` — hợp nhất `origin/feat/sidebar-collapse-camera-adaptation` (chứa cả `origin/feature/teacher-live-teaching-tools`). |
| 3 | `cd33266` | `fix(data): synchronize visitor and admin data` — cherry-pick `c260a5a` và giữ nguyên kiểm tra bảo mật từ `fix/auth-role-guard`. |
| 4 | `24fce88` | `fix(ui): remove remaining inline CSS in HTML and JS` — cherry-pick `0107124` cho các tệp hiện có (loại trừ `css/rag-chatbot.css` và `js/modules/rag-chatbot.js`). |
| 5 | `4609809` | `fix(auth): enforce admin check in managed user mutations` — thêm `authenticate(users, "admin")` trong `createManagedUser` và `updateManagedUser`. |
| 6 | `de13193` | `fix(data): add missing timestamps to db.json seed records` — bổ sung `updatedAt` cho 3 `notifications`, `createdAt`/`updatedAt` cho 11 `bodySystems` và 210 `organs`. |
| 7 | `e5cb70e` | `docs: restore anatomy-audit.md referenced by ai-usage-report` — khôi phục từ `origin/feature/svg-atlas-redesign`. |
| 8 | `cf23567` | `docs(readme): sync project structure, db schema mapping, and asset sources` — đồng bộ cây thư mục, ánh xạ schema và nguồn tài nguyên. |

### Lỗi còn tồn tại / cần xử lý tiếp

- **Major — `db.json` tên khóa gốc (§10, §13)**: Đã tài liệu hóa ánh xạ (`quizzes`/`flashcardGroups`/`contentVersions`) trong `README.md`; không đổi tên khóa để tránh phá vỡ ứng dụng.
- **Major — Giấy phép tài nguyên (§20)**: 13 GLB bộ phận tim (`assets/models/heart/`) và PDF giáo trình (61,6 MB) cần nhóm xác nhận điều kiện phát hành/chia sẻ.
- **Minor — Liên kết `docs/anatomy-audit.md:28 -> ../assets/data/anatomy-source-audit.csv`**: Xuất hiện sau khi khôi phục `docs/anatomy-audit.md` từ `origin/feature/svg-atlas-redesign` (tệp CSV chưa được khôi phục).
- **Minor — Dữ liệu mẫu trống & timestamps bảng phụ (§10, §13)**: `moderationRequests` và `lessonQuestions` hiện rỗng; một số bảng phụ thiếu timestamps.
- **Minor — A11y HTML tĩnh (§09)**: 25 trang render bằng JS chưa có `<h1>` tĩnh trước khi mount.
- **Minor — Điều hướng cũ (§07 Nav)**: Cập nhật ghi chú bảng kiểm kê cho 2 trang chuyển hướng (`teacher-anatomy-manage.html`, `teacher-organ-editor.html`).

### Hạng mục `[BLOCKED]` (không sửa được bằng mã nguồn)
- **§15 Phân công nhóm**: Xác nhận quy mô 2 SV thay cho 3 SV.
- **§17 Bảng Trello**: Minh chứng bên ngoài repo.
- **§18 Video OBS**: Minh chứng bắt buộc bên ngoài repo (1 video/màn hình đã duyệt).
- **§19 Figma**: Kiểm tra và đồng bộ trực tiếp trên Figma (`design/figma-link.txt`).
- **§23 Chuỗi minh chứng duyệt đề**: Phụ thuộc vào §§15, 17, 18, 19.

## 4. Trạng thái các nhánh Git chưa hợp nhất (sau đợt khắc phục)

| Nhánh | Trước/Sau `dev` (`1080cb5`) | Trạng thái / Khuyến nghị |
| :--- | :---: | :--- |
| `origin/feat/sidebar-collapse-camera-adaptation` | +5 / -14 | **ĐÃ MERGE** vào `fix/audit-requirements` tại `437414c`. |
| `origin/feature/teacher-live-teaching-tools` | +2 / -14 | **SKIP** — cả 2 commit (`96cb82d`, `2f674a6`) đã nằm trong `437414c`. |
| `origin/fix/data-consistency` | +1 / -12 | **ĐÃ CHERRY-PICK** `c260a5a` tại `cd33266` (giữ nguyên guard bảo mật). |
| `origin/fix/anatomar-inline-css` | +18 / -14 | **CHỈ CHERRY-PICK `0107124`** (phần tệp hiện có) tại `24fce88`. **14 commit mã nguồn RAG (`b070f24..1a873fa`, 38 tệp, +9.067/-8, sạch `.pyc`/`.env`)** nên tách thành **PR riêng** (ví dụ `feat/rag-chatbot-source`) kèm cleanup CSS cho `css/rag-chatbot.css` và `js/modules/rag-chatbot.js`. |
| `origin/feat/rag-chatbot-integration` | +15 / -14 | **SKIP** — toàn bộ 15 commit đã nằm trong `origin/fix/anatomar-inline-css`. |
| `origin/feature/svg-atlas-redesign` | +5 / -89 | **SKIP** (lỗi thời, 9 xung đột). Đã lấy riêng `docs/anatomy-audit.md` tại `e5cb70e`; tùy chọn khôi phục thêm `assets/data/anatomy-source-audit.csv` nếu muốn đóng liên kết ở `docs/anatomy-audit.md:28`. |
