# AnatomAR

Website giáo dục giải phẫu cho Khách, Sinh viên, Giảng viên và Quản trị viên. Nhóm hiện có hai thành viên. Bản mô phỏng gồm các trang dùng chung và màn hình P01–P03, S01–S06, T01–T08, A01–A06 theo bảng kiểm kê.

- [Đề xuất dự án](docs/project-proposal.md)
- [Thiết kế AnatomAR trên Figma](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=0-1)
- [Yêu cầu dự án CSE122](.agents/skills/AnatomAR-project-requirements.md)
- [Đặc tả thiết kế](design/DESIGN.md)
- [Bảng kiểm kê màn hình](design/screen-list.md)
- [Luồng người dùng](design/user-flow.md)
- [Phân công hai thành viên](docs/team-assignment.md)
- [Rà soát giải phẫu 11 hệ](docs/anatomy-audit.md)
- [Nghiệm thu CSE122 và trạng thái phát hành](docs/nghiem-thu-cse122.md)
- [Nguồn icon và animation](docs/icon-animation-sources.md)
- [Báo cáo kiểm toán yêu cầu](docs/audit-report.md)
- [Kiến trúc cơ sở dữ liệu & Supabase](docs/database-architecture.md)
- [Thiết lập thư viện tài nguyên Supabase và R2](docs/r2-supabase-setup.md)
- [Báo cáo sử dụng AI](docs/ai-usage-report.md)

## Cấu trúc thư mục

```text
AnatomAR/
├── README.md
├── AGENTS.md
├── index.html
├── docs/
│   ├── ai-usage-report.md
│   ├── anatomy-audit.md
│   ├── audit-report.md
│   ├── database-architecture.md
│   ├── icon-animation-sources.md
│   ├── project-proposal.md
│   ├── screen-list.md
│   ├── teacher-refactor-report.md
│   └── team-assignment.md
├── design/
│   ├── DESIGN.md
│   ├── figma-link.txt
│   ├── screen-list.md
│   ├── user-flow.md
│   └── mockups/
├── pages/                       # 35 trang HTML
│   ├── 403.html, 404.html, about.html, forgot-password.html, login.html,
│   │   notifications.html, profile.html, register.html, settings.html
│   ├── visitor-systems-overview.html, visitor-organ-preview.html, visitor-topic-suggestion.html
│   ├── student-dashboard.html, student-system-view.html, student-organ-model.html,
│   │   student-memory-quiz.html, student-flashcards.html, student-quiz-result.html
│   ├── teacher-dashboard.html, teacher-class-management.html, teacher-quiz-builder.html,
│   │   teacher-flashcard-builder.html, teacher-student-progress.html, teacher-anatomy-manage.html,
│   │   teacher-organ-editor.html, teacher-visual-builder.html, teacher-library.html,
│   │   teacher-assignments.html, teacher-proposals.html
│   └── admin-dashboard.html, admin-user-management.html, admin-body-system-config.html,
│       admin-model-library.html, admin-review-queue.html, admin-system-settings.html
├── assets/
│   ├── images/                  # Ảnh minh họa giải phẫu (ví dụ: heart-openstax.jpg)
│   ├── icons/                   # 36 icon SVG (Health Icons CC0, Lucide ISC/MIT)
│   ├── data/                    # Catalog Open Anatomy & giáo trình PDF cục bộ
│   ├── organ-svg/               # Sơ đồ SVG toàn thân (body_atlas.svg) và thorax.svg
│   ├── models/                  # 56 mô hình GLB (tim, não, phổi, thận, dạ dày, tụy)
│   └── animations/              # 3 hoạt ảnh giải phẫu (MP4/WebP)
├── css/
│   ├── style.css
│   ├── responsive.css
│   ├── role-pages.css
│   ├── viewer.css
│   └── visitor-pages.css
├── js/
│   ├── main.js
│   ├── api.js
│   ├── config.example.js        # Mẫu cấu hình runtime (sao chép sang js/config.local.js)
│   ├── services/                # Lớp dịch vụ dữ liệu hai chế độ (Cloud Supabase / Local Demo)
│   │   ├── index.js, config.js, mode-state.js, http-client.js, local-adapter.js
│   │   └── auth-service.js, atlas-service.js, learning-service.js, assessment-service.js, user-service.js
│   └── modules/                 # 35 module ES theo nghiệp vụ
│       ├── site-shell.js, auth.js, icons.js, profile.js, settings.js, notifications.js
│       ├── visitor-entry.js, role-entry.js, role-ui.js, role-content.js, role-learning.js, role-assignments.js
│       ├── role-viewer.js, body-atlas.js, atlas-regions.js, organ-parts-data.js, organ-parts-viewer.js, organ-model-media.js, lesson-video.js, model-uploads.js
│       ├── student-pages.js, student-study-tools.js, textbook.js, textbook-pages.js
│       ├── teacher-pages.js, teacher-library.js, teacher-proposals.js, teacher-analytics.js, teacher-import.js, assignment-pages.js, lesson-questions.js, teaching-preview.js
│       └── admin-pages.js, admin-data.js, admin-curriculum.js
├── db.json
├── .env.example                 # Mẫu biến môi trường (chỉ dùng publishable/anon key)
├── scripts/
│   └── db/                      # migrate-db-json.mjs, verify-seed.mjs
├── supabase/
│   ├── config.toml
│   ├── seed.sql                 # 537 dòng dữ liệu idempotent (đã bỏ mật khẩu)
│   ├── seed-report.json
│   └── migrations/
│       ├── 0001_initial_schema.sql
│       └── 0002_rls_policies.sql
├── rag/                         # Dữ liệu RAG cục bộ (đang chờ hợp nhất mã nguồn Python riêng)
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

Khi sửa một lỗi giao diện, tìm mã màn hình trong bảng kiểm kê, mở luồng để xác định trạng thái, rồi đối chiếu trang và các tệp CSS, JS hoặc dữ liệu liên quan. Màn hình Sinh viên và Giảng viên dùng `css/role-pages.css` và `js/modules/role-entry.js`. Giữ đường dẫn tài nguyên tương đối và ghi nguồn khi thêm ảnh, SVG hoặc mô hình.

## Chế độ dữ liệu: Local Demo vs. Supabase Cloud

AnatomAR hỗ trợ hai chế độ dữ liệu thông qua `js/services/`. Xem [kiến trúc cơ sở dữ liệu nền](docs/database-architecture.md) để tra schema và RLS, cùng [bảng công việc Cloud](docs/cloud-migration-board.md) để theo dõi các phần đã di trú.

- **Local Demo (mặc định, gồm cả trang chủ).** Tài khoản, lớp, tiến độ và học liệu mẫu lấy từ `db.json`. Thao tác ghi lưu trong `localStorage`, còn phiên đăng nhập lưu trong `sessionStorage` của từng tab. Dữ liệu phát sinh chỉ dùng được trên cùng trình duyệt và cùng địa chỉ website.
- **Supabase Cloud.** Chọn **Bản Cloud** cạnh huy hiệu dữ liệu hoặc mở màn hình hỗ trợ với `?source=cloud`. Chọn **Bản Demo** để quay về nguồn cục bộ. Atlas, học liệu R2, lớp, bài giao và thẻ đã có đường Cloud trong repo. T03 mở ngân hàng quiz để soạn và gửi A05 duyệt. T10 giao phiên bản đã duyệt vào lớp, S04 làm quiz tự luyện và S06 đọc kết quả từ Supabase. Các RPC quiz và lô seed mới đã kiểm thử cục bộ, chờ áp dụng migration 0013–0014 lên dự án hosted. [Trạng thái và lệnh triển khai](docs/r2-supabase-setup.md#7-bàn-giao-ngân-hàng-quiz-và-seed-cloud)

| Truy cập Cloud sau khi nạp seed | Email demo | Mật khẩu |
| --- | --- | --- |
| [Giảng viên · Quản lý lớp](http://localhost:8000/pages/teacher-class-management.html?source=cloud) | `cloud.teacher@anatomar.test`, `cloud.teacher.02@anatomar.test`, `cloud.teacher.03@anatomar.test` | Cấp từ `ANATOMAR_DEMO_TEACHER_PASSWORD` |
| [Sinh viên · Xem tiến độ](http://localhost:8000/pages/student-dashboard.html?source=cloud) | `cloud.student@anatomar.test`, `cloud.student.02@anatomar.test`, `cloud.student.03@anatomar.test` | Cấp từ `ANATOMAR_DEMO_STUDENT_PASSWORD` |

Lô Cloud mẫu có 3 giảng viên, 5 lớp, 24 sinh viên và 15 bài giao. Mỗi giảng viên quản lý 1–2 lớp. Ba tài khoản sinh viên ở bảng trên lần lượt minh họa có nhiều bài đã nộp, đang học dở và mới vào lớp. A05 dùng tài khoản quản trị riêng được nhóm cấp. Khách có thể xem tên và số câu của các quiz công khai. [Cấu hình Supabase Auth](https://supabase.com/docs/reference/javascript/auth-admin-createuser)

## Chạy bản demo

Các trang cần tải `db.json`, vì vậy hãy chạy máy chủ tĩnh tại thư mục gốc dự án thay vì mở trực tiếp bằng `file://`:

```powershell
python -m http.server 8000
```

Mở [Trang chủ](http://localhost:8000/) hoặc [Đăng nhập](http://localhost:8000/pages/login.html). Tài khoản demo trong bảng dùng mật khẩu `AnatomAR-demo`.

| Vai trò | Email | Dữ liệu để trình bày |
| --- | --- | --- |
| Sinh viên | `demo.sv02@anatomar.test` | Lớp Demo D1 · Tuần hoàn, có tiến độ và lượt ôn mẫu. `demo.sv01@anatomar.test` có bộ nhiệm vụ đã hoàn thành. |
| Giảng viên | `teacher@anatomar.test` | Các lớp đang mở, kho học liệu và báo cáo tiến độ của Demo D1 và Demo D2. |
| Quản trị viên | `admin@anatomar.test` | Tài khoản, hệ cơ quan, thư viện tài nguyên và cấu hình công khai. |

- Cổng phiên của [Sinh viên](http://localhost:8000/pages/student-dashboard.html), [Giảng viên](http://localhost:8000/pages/teacher-dashboard.html) và [Quản trị viên](http://localhost:8000/pages/admin-dashboard.html) có nút «Mở bản mô phỏng» dùng tài khoản tương ứng trong bảng.
- Giảng viên mở [Biên soạn Atlas](http://localhost:8000/pages/teacher-visual-builder.html), bật hệ trên sơ đồ toàn thân và chọn cơ quan để biên tập tên, vị trí giải phẫu, chức năng, cấu tạo, nguồn và tài liệu đính kèm. Lưu bản nháp hoặc gửi duyệt. Đường dẫn quản lý và biên tập cũ tự chuyển hướng về đây. Tài liệu bản demo lưu trong trình duyệt hiện tại.
- Mã lớp mẫu `GP-C1-7K4Q` đã có sinh viên mẫu. Để thử thêm thành viên, tạo lớp rồi dùng mã mới trong khu vực Sinh viên.
- Atlas công khai ở Trang chủ và tab Atlas của Sinh viên dùng chung mô hình Nam/Nữ, lớp hiển thị và camera theo từng mẫu trong cùng tab. Atlas và trình xem cơ quan tải Three.js phiên bản ghim 0.180.0. Atlas tải mô hình toàn thân từ nguồn HTTPS, còn mô hình mặt cắt Tim được phục vụ cùng website. Danh mục, SVG, lý thuyết, lớp và bài ôn dùng được khi trình xem tải lỗi.
- Đăng ký, đổi mật khẩu và dữ liệu nghiệp vụ mẫu lưu cục bộ trong trình duyệt. Mỗi tab dùng phiên mô phỏng riêng.

### Khách và Quản trị viên

- Khách khám phá [hệ cơ quan](http://localhost:8000/pages/visitor-systems-overview.html), xem [mô hình mẫu](http://localhost:8000/pages/visitor-organ-preview.html) và gửi/tra cứu [đề xuất chủ đề](http://localhost:8000/pages/visitor-topic-suggestion.html).
- Quản trị viên có thể mở [dashboard](http://localhost:8000/pages/admin-dashboard.html), quản lý tài khoản và danh mục, thư viện tài nguyên, hàng đợi duyệt, cùng cấu hình nội dung công khai. Các thao tác ghi dùng mock `anatomar.mock.v1` trong `localStorage`; tài khoản mẫu quản trị chỉ đọc.
- Đề xuất của Khách nhận mã tra cứu. Trạng thái và phản hồi được đọc từ cùng dữ liệu mock sau khi Quản trị viên tiếp nhận hoặc từ chối.

### Ánh xạ schema `db.json` so với §10/§13

Để hỗ trợ quản lý phiên bản nội dung (duyệt A05, đối chiếu thay đổi và gắn nhiệm vụ theo bản phát hành), `db.json` tổ chức một số thực thể theo mô hình có phiên bản thay vì bảng phẳng:

| Thực thể §10/§13 | Tên thực tế trong `db.json` | Ghi chú |
| --- | --- | --- |
| `users`, `bodySystems`, `organs`, `organModels`, `quizAttempts`, `memorizedMarkers` | Giữ nguyên tên | Đều có `id`, `createdAt`, `updatedAt`. |
| `quizQuestions` | `quizzes` + `contentVersions` | Mỗi bộ quiz lưu siêu dữ liệu ở `quizzes`; câu hỏi từng phiên bản nằm trong `contentVersions`. Không đổi tên để giữ tương thích toàn bộ UI. |
| `flashcards` | `flashcardGroups` + `contentVersions` | Mỗi bộ thẻ lưu siêu dữ liệu ở `flashcardGroups`; nội dung thẻ nằm trong `contentVersions`. |

### Mô hình cơ quan và nguồn tài nguyên

- `assets/models/heart/heart_full_animated.glb` là bản GLB do AiZity phân phối từ mô hình của marxtrax. Metadata của tệp ghi bản phân phối đã căn giữa, đặt trên mặt phẳng, đổi tên và chuyển định dạng. AnatomAR phát clip gốc ở mức phân tách 0%. [Mô hình gốc trên Sketchfab](https://sketchfab.com/3d-models/human-heart-3d-model-5e442ad98b574fdf844432b246fcf323) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Thư mục `assets/models/heart/` còn có 13 GLB bộ phận tĩnh do người dùng cung cấp, dùng để quan sát mạch máu, buồng và van tim khi phân tách. Các tệp bộ phận chưa ghi tác giả hay giấy phép trong metadata. **Còn chờ nhóm xác nhận nguồn/giấy phép trước khi phát hành.**
- Não, Phổi, Thận, Dạ dày và Tụy có trong [mô hình mẫu](http://localhost:8000/pages/visitor-systems-overview.html). Tệp gốc của các mẫu này do Grab3D phát hành theo [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). [Não](https://grab3d.com/models/anatomy/human-brain/) · [Phổi](https://grab3d.com/models/anatomy/human-lungs/) · [Thận](https://grab3d.com/models/anatomy/human-kidney/) · [Dạ dày](https://grab3d.com/models/anatomy/human-stomach/) · [Tụy](https://grab3d.com/models/anatomy/pancreas/).
- Các bản Não, Phổi, Thận và Dạ dày dùng hoạt ảnh minh họa có sẵn cùng 35 GLB bộ phận. Metadata mô tả các phần rời là vùng cắt gần đúng. Tụy dùng GLB nguyên vẹn. Mẫu công khai có đường vào riêng với phạm vi của bài học.
- `assets/icons/` (36 SVG từ Health Icons CC0 1.0 & Lucide ISC/MIT) và `assets/animations/` (3 tệp MP4/WebP) đã được ghi nhận đầy đủ giấy phép trong [docs/icon-animation-sources.md](docs/icon-animation-sources.md).
- `assets/images/heart-openstax.jpg` và `assets/organ-svg/thorax.svg`: tài liệu tham chiếu giải phẫu nguồn [OpenStax Anatomy and Physiology 2e](https://openstax.org/books/anatomy-and-physiology-2e/pages/1-2-structural-organization-of-the-human-body) (CC BY 4.0; giữ yêu cầu ghi công nguồn).
- `assets/data/open-anatomy-catalog.json`: danh mục tham chiếu thuật ngữ/cấu trúc giải phẫu nguồn Open Anatomy Project / Terminologia Anatomica 2 (xem thêm [docs/anatomy-audit.md](docs/anatomy-audit.md)).
- `assets/data/Giai Phau Nguoi-DH Y HN - virad.org.pdf` (61.6 MB) là bản giáo trình nhóm cung cấp. Bản cục bộ đọc từ tệp được Git bỏ qua. Bản Cloud đọc cùng bản PDF từ R2 riêng tư qua Supabase Auth.

## Điểm ghép với các màn hình khác

- X02 và các trang vai trò dùng chung tài khoản và phiên trong `js/api.js`. Trang đăng nhập xác định liên kết tiếp tục theo vai trò và trang đích `next` được phép. Các trang vai trò nối tới hồ sơ, cài đặt, thông báo và trang lỗi dùng chung.
- A04 đăng ký tài nguyên sẵn sàng trong `organModels`. T05 chọn ID từ thư viện hoặc khai báo URL HTTPS cho tài liệu đính kèm có tác giả, nguồn và điều kiện sử dụng. Phạm vi lớp cần ít nhất một lớp đang mở của giảng viên. Khi nhập URL ngoài, đơn vị lưu trữ chịu trách nhiệm cấp quyền truy cập tệp.
- Sơ đồ chú thích trong T05 và tab Sơ đồ SVG của S02 dùng chung `assets/organ-svg/body_atlas.svg`. Mỗi chú thích liên kết trực tiếp với ID cơ quan. Các nhãn đã soạn xuất hiện trong danh sách chú thích của hệ sau khi duyệt.
- [Kho học liệu](http://localhost:8000/pages/teacher-library.html), [Nhiệm vụ học tập](http://localhost:8000/pages/teacher-assignments.html) và [Đề xuất học liệu](http://localhost:8000/pages/teacher-proposals.html) là các mục mới của Giảng viên. Dùng cùng địa chỉ web và hồ sơ trình duyệt khi đổi tài khoản demo. [Hướng dẫn kiểm tra phân hệ Giảng viên](docs/teacher-refactor-report.md).
- Trong T05, chọn cơ quan rồi bấm «Thêm bộ mô hình 3D (.glb)». Chọn nhiều tệp GLB bộ phận dùng chung hệ tọa độ, gốc và tỷ lệ. Giảng viên nhập vị trí và chức năng của từng mesh. GLB nguyên vẹn là tùy chọn để hiển thị ở mức phân tách 0% và phát hoạt ảnh có sẵn. Tệp GLB 2.0 có dữ liệu nhúng, tối đa 100 MB mỗi tệp, lưu bằng IndexedDB trong cùng hồ sơ trình duyệt và địa chỉ web. Sau khi duyệt, sinh viên được cấp quyền dùng thanh phân tách và chọn từng mesh ở tab «Mô hình 3D».
- A05 dùng `moderationQueue()`, `decideContent(requestId, approve, reason, confirmedOrganId?)`, `archivePublished(type, id)` và `confirmPublishedSuggestion(id)` từ `js/modules/role-content.js`. T01 chỉ xử lý đề xuất đang được giao. Đề xuất chưa có giảng viên phụ trách hệ thuộc hàng đợi A05.
- X07 ghép thông báo mẫu với thông báo nghiệp vụ theo tài khoản, rồi kiểm tra lại quyền ở trang đích. Kết quả quiz dùng `attempt`. Bài cơ quan dùng `system`, `organ` và tùy chọn `resource`. Atlas và sơ đồ dùng chung ID danh mục.
- Kho mock dùng `anatomar.mock.v1` trong `localStorage` và `anatomar.session.v1` trong `sessionStorage`. Nghiệm thu dữ liệu mô phỏng dùng một tab ghi tại một thời điểm. Khi triển khai thật, cần kiểm tra phiên và quyền tải tài nguyên ở máy chủ.

### Demo ôn tập, hỏi đáp và duyệt phiên bản

- Giảng viên vào T03, tạo bộ theo hệ Tuần hoàn. Thêm kiểu «Định vị trên sơ đồ SVG», chọn Tim làm vùng đúng, thêm ba vùng khác và mô tả vị trí. Gửi A05 duyệt. Sinh viên mở bộ đã duyệt ở S04, chọn trên hình hoặc bằng radio. Sau nộp, S06 mở vùng đúng và liên kết ôn theo cơ quan. Thẻ đã đánh giá xuất hiện ở mục đến hạn của S01 sau 1 ngày nếu cần ôn lại hoặc 3 ngày nếu đã thuộc.
- Sinh viên vào bài Tim ở S03, bấm «Hỏi giảng viên» và chọn lớp mẫu. Giảng viên đọc, trả lời và chọn bài đính kèm tại T11. Sinh viên mở phản hồi từ Thông báo. T04 có nút «Soạn bài củng cố» cạnh câu sai nếu lớp có học liệu phù hợp.
- Quản trị viên mở «Đối chiếu phiên bản» tại A05, xem nội dung thay đổi và nhiệm vụ còn dùng bản trước, rồi kiểm tra quyết định trong lịch sử. A01/A03 hiển thị độ phủ học liệu theo hệ. A04 lọc trạng thái xác nhận nguồn và giấy phép. Dùng cùng hồ sơ trình duyệt và địa chỉ web khi đổi vai trò.

### Demo giao bài đọc giáo trình

- Bản PDF cục bộ đặt tại `assets/data/Giai Phau Nguoi-DH Y HN - virad.org.pdf`. Mục lục có 45 mục, mỗi mục dùng chung tệp 516 trang. Bài 20 «Tim và hệ bạch huyết» ở trang in 210–221, tương ứng trang PDF 214–225 của bản này.
- Sinh viên mở «Giáo trình» từ S01 hoặc S02, lọc theo hệ và tìm bài. Nút «Mở PDF» đưa đến trang đầu của bài. Bản cục bộ dùng tệp trên máy. Bản Cloud yêu cầu đăng nhập Supabase trước khi mở bản lưu trên R2.
- Giảng viên mở T10 và chọn «Giao bài đọc Tim» để điền sẵn Bài 20 và quiz mẫu 3 câu nếu quiz thuộc phạm vi giao của lớp. Các bài khác chọn trong «Bài đọc từ giáo trình Giải phẫu người». Chọn lớp và hạn trước khi giao.
- Sinh viên mở bài trong nhiệm vụ để ghi nhận đã mở và bấm «Xác nhận đã đọc» để hoàn thành mục đọc. Quiz giữ điểm riêng. T10 có cột bài đọc của từng sinh viên, T04 hiển thị tiến độ khi xem chi tiết. Dữ liệu demo dùng chung địa chỉ web và hồ sơ trình duyệt giữa các tài khoản. Tài khoản Cloud được cấp quyền có thể xem bản PDF qua liên kết R2 có thời hạn.

### Demo lớp học có tiến độ mẫu

Đăng nhập giảng viên bằng `teacher@anatomar.test`. Tài khoản sinh viên là `demo.sv01@anatomar.test` đến `demo.sv08@anatomar.test`. Các tài khoản demo này dùng mật khẩu `AnatomAR-demo`.

| Lớp | Sinh viên mẫu | Kịch bản trình bày |
| --- | --- | --- |
| [Demo D1 · Tuần hoàn](http://localhost:8000/pages/teacher-student-progress.html?class=demo.class.d1&assignment=demo.assignment.circulatory) | SV01–SV04 | SV01 hoàn thành 3/3 mục. SV02 đã đọc, quiz lần cuối đạt 2/4 và ôn dở ở thẻ 3. SV03 mới mở bài. SV04 chưa bắt đầu. |
| [Demo D2 · Tiêu hóa](http://localhost:8000/pages/teacher-assignments.html?assignment=demo.assignment.digestive) | SV05–SV08 | SV05 hoàn thành muộn. SV06 hoàn thành đúng hạn. SV07 xác nhận đọc nhưng quiz dưới ngưỡng. SV08 chưa bắt đầu. Hạn mẫu là 23:59 ngày 06/12/2026 giờ Việt Nam. |

Mỗi nhiệm vụ gồm bài đọc giáo trình, một quiz và một bộ thẻ. Quiz được giao yêu cầu ít nhất 75%. Số cơ quan sinh viên tự đánh dấu đã thuộc, tỷ lệ làm quiz và số thẻ tự đánh giá là các chỉ số riêng trên báo cáo tiến độ. Các lượt làm và đánh giá có sẵn là dữ liệu giả lập để trình diễn.

Sinh viên vào «Trắc nghiệm» và «Thẻ ghi nhớ», lọc theo hệ để xem 11 bộ mỗi loại. Mỗi bộ có 4 câu hoặc 4 thẻ. Các bộ ôn tập được soạn riêng cho demo. Nguồn tham khảo hiện ở đáp án và mặt sau thẻ. Giải phẫu người, ĐH Y Hà Nội, NXB Y học, 2006 · [OpenStax 5.1](https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin) · [OpenStax 5.2](https://openstax.org/books/anatomy-and-physiology-2e/pages/5-2-accessory-structures-of-the-skin) · [OpenStax 21.1](https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems)
