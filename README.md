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
│   ├── data/                    # Danh mục tham chiếu Open Anatomy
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
│   ├── services/                # Dịch vụ Supabase và adapter dùng trong kiểm thử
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
| Tương tác và dữ liệu | `js/modules/site-shell.js` dựng Header/Footer dùng chung và kiểm tra phiên. `js/modules/` chứa logic theo nghiệp vụ. `js/services/` gọi Supabase và dịch vụ tài nguyên. `db.json` cung cấp dữ liệu đầu vào cho seed và bài kiểm thử. |
| Tài nguyên | `assets/` chứa tài nguyên của AnatomAR theo loại. `assets/data/` dành cho dữ liệu phụ trợ. `third-part/` giữ hai demo tham khảo riêng. |

Khi sửa một lỗi giao diện, tìm mã màn hình trong bảng kiểm kê, mở luồng để xác định trạng thái, rồi đối chiếu trang và các tệp CSS, JS hoặc dữ liệu liên quan. Màn hình Sinh viên và Giảng viên dùng `css/role-pages.css` và `js/modules/role-entry.js`. Giữ đường dẫn tài nguyên tương đối và ghi nguồn khi thêm ảnh, SVG hoặc mô hình.

## Chạy AnatomAR

Bản [production](https://vtkh.cloud/cse122-anatomar-team404/) dùng Supabase Auth và PostgreSQL cho tài khoản, quyền và dữ liệu nghiệp vụ. Cloudflare R2 phục vụ tài nguyên đã duyệt qua dịch vụ cấp URL. Supabase gửi email xác minh và đặt lại mật khẩu qua SMTP Resend.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Mở [trang chủ](http://localhost:8000/) hoặc [đăng nhập](http://localhost:8000/pages/login.html). Môi trường phát triển chạy cùng trang, thành phần và hợp đồng API. Trên loopback, đặt `window.__ANATOMAR_CONFIG__` với `supabaseUrl` và `supabasePublishableKey` của dự án kiểm thử. Dùng phiên trình duyệt và tài khoản QA riêng khi kiểm thử thao tác ghi.

- **Sinh viên**. Xác minh email, dùng mã lớp để tham gia, mở bài được giao và xem tiến độ sau khi đăng nhập lại.
- **Giảng viên**. Quản lý lớp, mở Biên soạn Atlas để chỉnh nội dung và lưu góc nhìn trình chiếu. Gửi phiên bản học liệu để quản trị viên duyệt trước khi giao.
- **Quản trị viên**. Vai trò được cấp qua quy trình quản trị. Cấp riêng thông tin đăng nhập, sau đó quản lý tài khoản, cấu hình, tài nguyên và hàng đợi duyệt.
- **Dữ liệu mẫu**. Dùng script seed của Supabase cho hồ sơ mẫu có liên kết Auth. `db.json` là dữ liệu đầu vào cho seed và bài kiểm thử. [Hướng dẫn seed, migration và R2](docs/r2-supabase-setup.md).

Mở Giáo trình trong Atlas để đọc PDF từ R2 sau khi đăng nhập. Mục lục, ghi chú và tiến độ nhiệm vụ lưu theo tài khoản trong Supabase. Máy chủ kiểm tra bản ghi và quyền trước khi cấp URL R2. [Kiến trúc dữ liệu](docs/database-architecture.md) · [Bảng công việc v1.0](docs/cloud-migration-board.md#anatomar-v10).

### Ánh xạ schema `db.json` so với §10/§13

Để hỗ trợ quản lý phiên bản nội dung (duyệt A05, đối chiếu thay đổi và gắn nhiệm vụ theo bản phát hành), `db.json` tổ chức một số thực thể theo mô hình có phiên bản thay vì bảng phẳng:

| Thực thể §10/§13 | Tên thực tế trong `db.json` | Ghi chú |
| --- | --- | --- |
| `users`, `bodySystems`, `organs`, `organModels`, `quizAttempts`, `memorizedMarkers` | Giữ nguyên tên | Đều có `id`, `createdAt`, `updatedAt`. |
| `quizQuestions` | `quizzes` + `contentVersions` | Mỗi bộ quiz lưu siêu dữ liệu ở `quizzes`; câu hỏi từng phiên bản nằm trong `contentVersions`. Không đổi tên để giữ tương thích toàn bộ UI. |
| `flashcards` | `flashcardGroups` + `contentVersions` | Mỗi bộ thẻ lưu siêu dữ liệu ở `flashcardGroups`; nội dung thẻ nằm trong `contentVersions`. |

### Mô hình cơ quan và nguồn tài nguyên

- `assets/models/heart/heart_full_animated.glb` là bản GLB do AiZity phân phối từ mô hình của marxtrax. Metadata của tệp ghi bản phân phối đã căn giữa, đặt trên mặt phẳng, đổi tên và chuyển định dạng. AnatomAR phát clip gốc ở mức phân tách 0%. [Mô hình gốc trên Sketchfab](https://sketchfab.com/3d-models/human-heart-3d-model-5e442ad98b574fdf844432b246fcf323) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Nhóm xác nhận đã tạo 13 GLB bộ phận Tim với ChatGPT để minh họa và cho phép công bố trong AnatomAR. Các tệp được đưa lên Cloudflare R2. Khi người học tăng mức phân tách hoặc chọn bộ phận, trình xem tải mesh theo URL ký từ các bản ghi `asset.heart-part.*` trong Supabase. Các phần tách là hình minh họa gần đúng.
- Não, Phổi, Thận, Dạ dày và Tụy có trong [mô hình mẫu](http://localhost:8000/pages/visitor-systems-overview.html). Tệp gốc của các mẫu này do Grab3D phát hành theo [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). [Não](https://grab3d.com/models/anatomy/human-brain/) · [Phổi](https://grab3d.com/models/anatomy/human-lungs/) · [Thận](https://grab3d.com/models/anatomy/human-kidney/) · [Dạ dày](https://grab3d.com/models/anatomy/human-stomach/) · [Tụy](https://grab3d.com/models/anatomy/pancreas/).
- Các bản Não, Phổi, Thận và Dạ dày dùng hoạt ảnh minh họa có sẵn cùng 35 GLB bộ phận. Metadata mô tả các phần rời là vùng cắt gần đúng. Tụy dùng GLB nguyên vẹn. Mẫu công khai có đường vào riêng với phạm vi của bài học.
- `assets/icons/` (36 SVG từ Health Icons CC0 1.0 & Lucide ISC/MIT) và `assets/animations/` (3 tệp MP4/WebP) đã được ghi nhận đầy đủ giấy phép trong [docs/icon-animation-sources.md](docs/icon-animation-sources.md).
- `assets/images/heart-openstax.jpg` và `assets/organ-svg/thorax.svg`: tài liệu tham chiếu giải phẫu nguồn [OpenStax Anatomy and Physiology 2e](https://openstax.org/books/anatomy-and-physiology-2e/pages/1-2-structural-organization-of-the-human-body) (CC BY 4.0; giữ yêu cầu ghi công nguồn).
- `assets/organ-svg/body_atlas.svg` là sơ đồ minh họa toàn thân do nhóm tạo bằng ChatGPT. Nhóm xác nhận tệp được tạo trực tiếp, không dùng nguồn tham khảo bên ngoài. Commit `2770930` đưa tệp vào kho.
- `assets/data/open-anatomy-catalog.json`: danh mục tham chiếu thuật ngữ/cấu trúc giải phẫu nguồn Open Anatomy Project / Terminologia Anatomica 2 (xem thêm [docs/anatomy-audit.md](docs/anatomy-audit.md)).
- Giáo trình Giải phẫu người, Trường Đại học Y Hà Nội, NXB Y học 2006 có 516 trang PDF. Nhóm xác nhận quyền sử dụng trong AnatomAR. Trình đọc dùng tệp đã lưu trên R2 và cấp URL ký cho người dùng đăng nhập. Mục lục và ghi chú theo tài khoản lưu trong Supabase.

## Điểm ghép với các màn hình khác

- Đăng nhập dùng Supabase Auth. `role-entry.js` điều phối các trang vai trò và `role-ui.js` dựng sidebar, header và menu tài khoản. RLS và RPC kiểm tra quyền trên máy chủ.
- Giảng viên tạo bản nháp, gửi duyệt và giao phiên bản đã xuất bản. Mỗi nhiệm vụ giữ ID phiên bản, kể cả khi bản hiện hành thay đổi.
- Trang Atlas và trình chiếu dùng cùng điều khiển camera và danh mục R2. Mục tài nguyên chọn tệp đã xuất bản. Quiz 3D có phương án đọc và chọn bằng bàn phím nếu WebGL gặp lỗi.
- GitHub Pages phát hành từ `dev`. Chạy QA theo [báo cáo](docs/qa-report.md) và đối chiếu commit phát hành, sau đó kiểm tra HTTPS và các luồng trên website thật.
