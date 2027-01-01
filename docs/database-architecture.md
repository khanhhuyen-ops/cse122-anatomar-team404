# Kiến trúc Cơ sở dữ liệu & Tích hợp Backend — AnatomAR

> [!IMPORTANT]
> **Trạng thái triển khai Cloud hiện tại:** `[PENDING CLOUD CREDENTIALS]`
> Bản vận hành dùng Supabase Auth và PostgreSQL. Phần khảo sát mô tả tình trạng ban đầu của đồ án trước khi chuyển sang Cloud.

Tài liệu này mô tả khảo sát hiện trạng, quyết định chọn nền tảng miễn phí, kiến trúc dữ liệu trước–sau, sơ đồ ERD, từ điển 31 bảng, ma trận phân quyền RLS, hướng dẫn thiết lập Supabase Cloud và chiến lược tối ưu hạn mức miễn phí cho **AnatomAR**.

Liên kết liên quan: [Schema SQL ban đầu](../supabase/migrations/0001_initial_schema.sql) · [Chính sách RLS](../supabase/migrations/0002_rls_policies.sql) · [Báo cáo dữ liệu seed](../supabase/seed-report.json) · [Mẫu cấu hình trình duyệt](../js/config.example.js) · [Mẫu biến môi trường](../.env.example)

---

## 1. Khảo sát hiện trạng (Giai đoạn 0)

Trước khi tích hợp backend, AnatomAR là ứng dụng web tĩnh (35 trang HTML trong `pages/`, 35 module ES trong `js/modules/`) chạy hoàn toàn phía trình duyệt.

### 1.1 Nguồn dữ liệu hiện tại

| Nguồn lưu trữ | Khóa / Đường dẫn | Phạm vi dữ liệu |
| --- | --- | --- |
| JSON tĩnh chỉ đọc | `db.json` | Atlas 11 hệ cơ quan, 210 cơ quan/cấu trúc, 38 nguồn giải phẫu, 12 metadata mô hình, 19 tài khoản mẫu, học liệu mẫu, lớp học, quiz, thẻ, tiến độ mẫu. |
| `localStorage` | `anatomar.mock.v1` | Thay đổi nghiệp vụ cục bộ: đăng ký, cập nhật hồ sơ, tạo lớp/nhiệm vụ, nộp quiz, đánh giá thẻ, ghi chú, câu hỏi bài học, hàng đợi duyệt. |
| `localStorage` | `anatomar.dataConfig.v1` | Tùy chọn ghi đè cấu hình chế độ dữ liệu khi kiểm thử cục bộ (không lưu khóa bí mật). |
| `sessionStorage` | `anatomar.session.v1` | Phiên đăng nhập mô phỏng riêng cho từng tab trình duyệt. |
| `IndexedDB` | Trình duyệt cục bộ | Bộ tệp mô hình 3D `.glb` do giảng viên tải lên tại biên soạn (T05), tối đa 100 MB/tệp. |
| Static assets | `assets/models/`, `assets/data/`, `assets/organ-svg/`, `assets/images/`, `assets/animations/`, `assets/icons/` | 56 mô hình GLB, SVG toàn thân, ảnh minh họa, hoạt ảnh và 36 icon SVG. Trình đọc dùng bản PDF 61,6 MB đã gắn với tài nguyên R2 riêng tư. |

### 1.2 Các nhóm trang sử dụng dữ liệu

- **Công khai / Khách (X01–X08, P01–P03):** `index.html`, `pages/visitor-systems-overview.html`, `pages/visitor-organ-preview.html`, `pages/visitor-topic-suggestion.html`, `pages/login.html`, `pages/register.html`, `pages/forgot-password.html`, `pages/profile.html`, `pages/settings.html`, `pages/notifications.html`.
- **Sinh viên (S01–S06):** dashboard, xem hệ cơ quan, xem mô hình 3D/lý thuyết, trắc nghiệm, thẻ ghi nhớ, kết quả quiz.
- **Giảng viên (T01–T11):** dashboard, quản lý lớp, tạo quiz/thẻ, tiến độ sinh viên, biên soạn Atlas/cơ quan, kho học liệu, nhiệm vụ, đề xuất học liệu, hỏi đáp.
- **Quản trị viên (A01–A06):** dashboard, người dùng, cấu hình hệ cơ quan, thư viện mô hình, hàng đợi duyệt, cài đặt hệ thống.

### 1.3 Chức năng hoạt động thật vs. chỉ mô phỏng UI

| Nhóm | Trạng thái trước tích hợp |
| --- | --- |
| Hiển thị Atlas 11 hệ, SVG, mô hình GLB, lọc/tìm kiếm | Hoạt động cục bộ trên `db.json` và tài nguyên tĩnh. |
| Đăng nhập/đăng ký, đổi mật khẩu, phân vai trò | Mô phỏng phía trình duyệt; kiểm tra quyền không có máy chủ xác thực. |
| CRUD lớp, nhiệm vụ, bài học, quiz, thẻ, duyệt phiên bản | Hoạt động trên `localStorage` (`anatomar.mock.v1`); không đồng bộ giữa thiết bị/tài khoản khác hồ sơ trình duyệt. |
| Thông báo, hỏi đáp bài học, đề xuất chủ đề | Hoạt động cục bộ trong cùng hồ sơ trình duyệt và cùng địa chỉ web. |
| Upload `.glb` trong T05 | Lưu vào `IndexedDB` của trình duyệt hiện tại; chưa có lưu trữ đám mây dùng chung. |
| Quên mật khẩu / gửi email xác thực | Chỉ mô phỏng UI (chưa có SMTP/Auth backend). |

### 1.4 Phân loại dữ liệu chuyển lên DB vs. giữ cục bộ

- **Chuyển lên PostgreSQL (Supabase):** hồ sơ người dùng (`profiles`), tùy chọn giao diện (`user_preferences`), danh mục giải phẫu & quan hệ, metadata mô hình/tài liệu (`organ_models`), học liệu có phiên bản (`content_versions`), lớp/thành viên/nhiệm vụ/tiến độ, hỏi đáp & FAQ ẩn danh, đề xuất chủ đề, kiểm duyệt, kết quả quiz, lượt ôn thẻ, ghi chú học tập, thi thử, thông báo và cấu hình công khai.
- **Giữ lại trong static assets / CDN (KHÔNG lưu BLOB vào DB):** tệp `.glb` 3D, tệp PDF giáo trình, ảnh raster, SVG, video/WebP hoạt ảnh và icon. DB chỉ lưu đường dẫn (`path`), URL nguồn (`source_url`), tác giả, giấy phép và checksum SHA-256.
- **Mật khẩu:** Tuyệt đối **không** chuyển `passwordHash`/`password` từ `db.json` lên bảng `public.profiles`. Khi kích hoạt Cloud, mật khẩu do **Supabase Auth** (`auth.users`) quản lý.

### 1.5 Rủi ro di trú dữ liệu đã nhận diện

1. **Dữ liệu JSON lồng nhau trong `db.json`:** `quizzes`, `flashcardGroups`, `organLessons`, `visualLessons` đều dùng cơ chế phiên bản `contentVersions`. Nếu tách phẳng sẽ phá vỡ luồng duyệt A05 và lịch sử nhiệm vụ — giải pháp là giữ mô hình `content_versions` chuẩn hóa kèm khóa ngoại.
2. **Bảo vệ danh tính sinh viên trong FAQ lớp:** Bạn cùng lớp không được thấy `student_id` của người đặt câu hỏi — giải pháp là tách view `public.class_lesson_faqs` ẩn cột `student_id`.
3. **Tách biệt thi thử và điểm lớp học:** `mock_exams` phải tách bảng riêng khỏi `quiz_attempts` để không làm sai lệch báo cáo tiến độ T04/T10.
4. **Rò rỉ khóa bí mật trên web tĩnh:** Mọi hosting tĩnh đều lộ mã nguồn JS cho trình duyệt — bắt buộc chỉ dùng `publishable`/`anon` key và chặn `service_role` trong `js/services/config.js`.
5. **Quyền phát hành học liệu.** Nhóm đã xác nhận bộ 13 GLB bộ phận Tim và quyền dùng bản PDF 516 trang trong AnatomAR. Bản PDF cần phiên đăng nhập để cấp URL R2. Nguồn và quyền được ghi ở README.

---

## 2. Lựa chọn nền tảng & hạn mức miễn phí ($0)

| Tiêu chí | Supabase Free | Firebase Spark |
| --- | --- | --- |
| Chi phí / Thẻ tín dụng | **$0**, không cần thẻ tín dụng | **$0**, không cần thẻ tín dụng |
| Cơ sở dữ liệu | PostgreSQL quan hệ, **500 MB** | Firestore NoSQL, **1 GiB** lưu trữ |
| Xác thực (Auth) | **50.000 MAU** | Miễn phí Auth cơ bản (email/password, OAuth) |
| Đọc / Ghi | Không tính theo lượt read/write cứng | Giới hạn cứng **50.000 reads/ngày**, **20.000 writes/ngày**, **20.000 deletes/ngày** |
| Băng thông (Egress) | **5 GB** DB egress + **5 GB** cached egress | **10 GiB/tháng** egress |
| Lưu trữ tệp (Storage) | **1 GB** | Không bao gồm Storage mới trên gói Spark miễn phí (cần Blaze nếu bật) |
| Số dự án hoạt động | **2 active projects** | Nhiều dự án, giới hạn tài nguyên theo gói |
| Cơ chế khi vượt hạn mức / ngủ | Tự tạm dừng sau **7 ngày không hoạt động**, có thể khôi phục trong **1 năm** | Khóa cứng (hard limit) khi chạm hạn mức ngày |
| Phân quyền phía DB | **Row Level Security (RLS)** SQL mạnh mẽ | Firestore Security Rules (khó join/kiểm tra quan hệ phức tạp) |

**Lý do chọn Supabase PostgreSQL cho AnatomAR:**
- Dữ liệu giải phẫu và LMS có **quan hệ khóa ngoại chặt chẽ** (hệ → phân khu → cơ quan → quan hệ giải phẫu; lớp → nhiệm vụ → mục nhiệm vụ → tiến độ; nội dung → phiên bản → kiểm duyệt). PostgreSQL hỗ trợ FK, ràng buộc `CHECK`, `UNIQUE`, chỉ mục GIN cho mảng và trigger `updated_at` tự nhiên.
- **RLS cấp bảng + view ẩn danh (`class_lesson_faqs`)** bảo vệ dữ liệu học tập nhiều vai trò ngay ở tầng DB, hạn chế tối đa IDOR và leo thang đặc quyền dù frontend là web tĩnh.
- Không bị khóa cứng theo số lượt đọc/ghi mỗi ngày như Firestore khi lớp học tải danh mục Atlas, bài đọc và quiz.

---

## 3. Kiến trúc vận hành

```text
HTML/CSS/JS → Supabase Auth + PostgREST/RPC → PostgreSQL
                   │                          │
                   └ SMTP Resend              └ Metadata và dịch vụ ký URL → R2
```

Supabase quản lý tài khoản, hồ sơ đã liên kết, vai trò và dữ liệu nghiệp vụ. RPC thực thi thao tác cần kiểm tra quyền, lưu phiên bản hoặc chấm điểm. RLS áp dụng hẹp cho bản ghi được phép truy cập. Mỗi lượt thi và nhiệm vụ ghim một phiên bản. Giáo trình riêng tư do người dùng mở từ tệp trên thiết bị.

Trình duyệt giữ phiên Auth, bộ đệm đọc và trạng thái giao diện. Khi có lỗi dịch vụ, trang báo lỗi và cung cấp thao tác thử lại. Thành phần sản phẩm luôn truy cập Supabase qua cùng một đường chạy. Bộ seed và adapter kiểm thử cũ phục vụ phát triển.

---

## 4. Sơ đồ ERD (nhóm bảng cốt lõi)

```mermaid
erDiagram
  profiles ||--o| user_preferences : "has"
  profiles ||--o{ body_systems : "curates"
  profiles ||--o{ classes : "teaches"
  profiles ||--o{ class_members : "joins"
  classes ||--o{ class_members : "contains"
  classes ||--o{ assignments : "assigns"
  assignments ||--o{ assignment_items : "includes"
  assignments ||--o{ assignment_progress : "tracks"
  assignment_items ||--o{ assignment_progress : "completed_by"
  profiles ||--o{ assignment_progress : "records"

  body_systems ||--o{ system_subdivisions : "divides"
  body_systems ||--o{ organs : "groups"
  organs ||--o{ organs : "parent_or_variant"
  organs ||--o{ anatomical_relationships : "from_or_to"
  anatomy_sources ||--o{ anatomical_relationships : "cites"
  visual_layers ||--o{ anatomy_reference_assets : "contains"
  organs ||--o| anatomy_prototype_bindings : "binds"
  organs ||--o{ organ_models : "has_media"

  profiles ||--o{ organ_lessons : "owns"
  profiles ||--o{ visual_lessons : "owns"
  profiles ||--o{ quizzes : "owns"
  profiles ||--o{ flashcard_groups : "owns"
  content_versions ||--o{ moderation_requests : "reviewed_by"

  classes ||--o{ lesson_questions : "hosts"
  organs ||--o{ lesson_questions : "about"
  profiles ||--o{ lesson_questions : "asks_or_answers"
  profiles ||--o{ topic_suggestions : "requests"

  profiles ||--o{ memorized_markers : "marks"
  organs ||--o{ memorized_markers : "marked"
  profiles ||--o{ quiz_attempts : "attempts"
  quizzes ||--o{ quiz_attempts : "for_quiz"
  profiles ||--o{ flashcard_reviews : "reviews"
  flashcard_groups ||--o{ flashcard_reviews : "for_group"
  profiles ||--o{ study_notes : "writes"
  profiles ||--o{ mock_exams : "takes"
  profiles ||--o{ notifications : "receives"
```

---

## 5. Từ điển bảng (31 bảng + 1 view ẩn danh)

Số dòng di trú lấy chính xác từ [`supabase/seed-report.json`](../supabase/seed-report.json) (sinh từ `db.json` bởi `scripts/db/migrate-db-json.mjs`, tổng cộng **537 dòng**, đã loại bỏ 19 trường mật khẩu, không có lệnh `DELETE` phá hủy, tất cả upsert đều idempotent).

| # | Tên bảng | Nhóm | Vai trò chính | Khóa ngoại / Liên kết chính | Số dòng seed |
| ---: | --- | --- | --- | --- | ---: |
| 1 | `profiles` | Người dùng | Hồ sơ người dùng (`student`, `teacher`, `admin`), không lưu mật khẩu | `auth_user_id -> auth.users(id)` | 19 |
| 2 | `user_preferences` | Người dùng | Tùy chọn giao diện (`theme`, `reduced_motion`, hệ ưu tiên) | `user_id -> profiles`, `preferred_system_id -> body_systems` | 0 |
| 3 | `anatomy_sources` | Atlas | Nguồn tham chiếu giải phẫu, URL, giấy phép | — | 38 |
| 4 | `body_systems` | Atlas | 11 hệ cơ quan, thứ tự hiển thị, giảng viên phụ trách | `teacher_id -> profiles` | 11 |
| 5 | `system_subdivisions` | Atlas | Phân khu trong hệ cơ quan, mã TA2 | `system_id -> body_systems`, `parent_id -> system_subdivisions` | 45 |
| 6 | `organs` | Atlas | Cơ quan, phân vùng, cấu trúc, biến thể, TA2 | `system_id -> body_systems`, `parent_id/variant_of_id -> organs` | 210 |
| 7 | `anatomical_relationships` | Atlas | Quan hệ có hướng giữa hai cơ quan | `from_id/to_id -> organs`, `source_id -> anatomy_sources` | 21 |
| 8 | `visual_layers` | Atlas | Lớp hiển thị trực quan của Atlas | — | 7 |
| 9 | `anatomy_reference_assets` | Atlas | Tham chiếu tệp hình/GLB, SHA-256, số mesh node | `visual_layer_id -> visual_layers` | 13 |
| 10 | `anatomy_prototype_bindings` | Atlas | Ánh xạ cơ quan với tên bề mặt 3D prototype | `organ_id -> organs` | 5 |
| 11 | `organ_models` | Media | Metadata hình, SVG, GLB, PDF, video (không chứa BLOB) | `organ_id -> organs` | 12 |
| 12 | `organ_lessons` | Học liệu | Thực thể gốc bài học cơ quan & con trỏ bản phát hành | `owner_id -> profiles`, `organ_id -> organs` | 5 |
| 13 | `visual_lessons` | Học liệu | Thực thể gốc bài học sơ đồ trực quan | `owner_id -> profiles` | 2 |
| 14 | `quizzes` | Học liệu | Thực thể gốc bộ trắc nghiệm | `owner_id -> profiles` | 15 |
| 15 | `flashcard_groups` | Học liệu | Thực thể gốc bộ thẻ ghi nhớ | `owner_id -> profiles` | 14 |
| 16 | `content_versions` | Học liệu | Các phiên bản (`draft`/`pending`/`published`/`rejected`/`archived`/`superseded`) cho 4 loại học liệu | `system_id -> body_systems`, `organ_id -> organs` | 36 |
| 17 | `classes` | Giảng dạy | Lớp học, mã tham gia `join_code`, trạng thái mở/lưu trữ | `teacher_id -> profiles` | 7 |
| 18 | `class_members` | Giảng dạy | Danh sách sinh viên trong lớp | `class_id -> classes`, `student_id -> profiles` | 12 |
| 19 | `assignments` | Giảng dạy | Nhiệm vụ học tập theo lớp và hạn nộp | `class_id -> classes` | 2 |
| 20 | `assignment_items` | Giảng dạy | Các mục trong nhiệm vụ (bài đọc, quiz, thẻ) | `assignment_id -> assignments`, `system_id -> body_systems` | 6 |
| 21 | `assignment_progress` | Giảng dạy | Tiến độ hoàn thành từng mục của sinh viên | `student_id -> profiles`, `assignment_id -> assignments`, `item_id -> assignment_items` | 15 |
| 22 | `lesson_questions` | Hỏi đáp | Câu hỏi sinh viên gửi giảng viên theo lớp & cơ quan | `organ_id -> organs`, `student_id/answered_by -> profiles`, `class_id -> classes` | 0 |
| 23 | `topic_suggestions` | Đề xuất | Đề xuất chủ đề từ Khách/Sinh viên & trạng thái xử lý | `system_id -> body_systems`, `organ_id -> organs`, `requester_id/assignee_id/reviewed_by -> profiles` | 1 |
| 24 | `moderation_requests` | Kiểm duyệt | Yêu cầu duyệt phiên bản học liệu (A05) | `version_id -> content_versions`, `submitted_by/reviewed_by -> profiles` | 0 |
| 25 | `memorized_markers` | Tiến độ cá nhân | Đánh dấu cơ quan đã thuộc của sinh viên | `student_id -> profiles`, `organ_id -> organs` | 7 |
| 26 | `quiz_attempts` | Tiến độ cá nhân | Lượt làm trắc nghiệm (tự ôn hoặc theo nhiệm vụ) | `student_id -> profiles`, `quiz_id -> quizzes`, `assignment_id -> assignments` | 12 |
| 27 | `flashcard_reviews` | Tiến độ cá nhân | Lượt ôn và tự đánh giá thẻ ghi nhớ | `student_id -> profiles`, `group_id -> flashcard_groups`, `assignment_id -> assignments` | 10 |
| 28 | `study_notes` | Tiến độ cá nhân | Ghi chú & đánh dấu cá nhân (tối đa 600 ký tự) | `user_id -> profiles`, `system_id -> body_systems` | 0 |
| 29 | `mock_exams` | Tiến độ cá nhân | Bài thi thử tách biệt hoàn toàn khỏi điểm lớp học | `student_id -> profiles` | 0 |
| 30 | `notifications` | Hệ thống | Thông báo theo người nhận và trạng thái đã đọc | `recipient_id -> profiles`, `assignment_id -> assignments` | 11 |
| 31 | `public_settings` | Hệ thống | Cấu hình hiển thị công khai (`id = 'default'`) | — | 1 |
| **Tổng** | **31 bảng** | | | | **537** |

**Ghi chú các bảng 0 dòng trong seed:**
- `lesson_questions` và `moderation_requests`: collection tương ứng (`lessonQuestions`, `moderationRequests`) trong `db.json` hiện đang rỗng.
- `user_preferences`, `study_notes`, `mock_exams`: dữ liệu cá nhân phát sinh khi người dùng thao tác thực tế.

**View bổ sung (ẩn danh hóa):**
- `public.class_lesson_faqs`: truy vấn các dòng `lesson_questions` có `is_faq = true` đã được trả lời trong lớp đang mở, **loại bỏ hoàn toàn cột `student_id`** để sinh viên cùng lớp tham khảo mà không lộ danh tính bạn học.

---

## 6. Ma trận RLS & phân quyền

Toàn bộ 31 bảng đều đã bật `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` trong [`0002_rls_policies.sql`](../supabase/migrations/0002_rls_policies.sql).

| Nhóm bảng | Public / Anon | Student | Teacher | Admin |
| --- | --- | --- | --- | --- |
| `profiles` | Không | Đọc/sửa hồ sơ của mình (không đổi được `role`, `is_active`) | Đọc hồ sơ của mình và sinh viên trong lớp mình dạy | Toàn quyền |
| `user_preferences`, `study_notes`, `memorized_markers`, `mock_exams` | Không | Toàn quyền trên dữ liệu của chính mình | Như chủ sở hữu | Toàn quyền |
| `anatomy_sources`, `body_systems`, `system_subdivisions`, `organs`, `anatomical_relationships`, `visual_layers`, `anatomy_reference_assets`, `anatomy_prototype_bindings`, `public_settings` | Đọc | Đọc | Đọc | Toàn quyền |
| `organ_models` | Đọc khi `status='ready'` và `public_use_allowed=true` | Như Public | Đọc tất cả | Toàn quyền |
| `organ_lessons`, `visual_lessons`, `quizzes`, `flashcard_groups` | Đọc bản `published` có `visibility='public'` | Đọc bản `published` theo phạm vi `public`/`students`/`class` | Đọc/ghi học liệu mình sở hữu | Toàn quyền |
| `content_versions` | Đọc `published` + `public` | Đọc `published` đúng phạm vi | Đọc/ghi phiên bản của mình ở trạng thái `draft`/`pending` | Toàn quyền (duyệt `published`/`rejected`) |
| `classes`, `assignments`, `assignment_items` | Không | Đọc lớp/nhiệm vụ mình là thành viên | Quản lý lớp & nhiệm vụ mình sở hữu | Toàn quyền |
| `class_members` | Không | Đọc membership của mình | Quản lý thành viên lớp mình sở hữu | Toàn quyền |
| `assignment_progress` | Không | Đọc/thêm/cập nhật của chính mình | Đọc tiến độ lớp mình dạy | Toàn quyền |
| `lesson_questions` | Không | Đọc câu của mình; gửi câu mới (bị khóa `is_faq=false`, `answer=null`) | Đọc/trả lời câu hỏi trong lớp mình dạy | Toàn quyền |
| `class_lesson_faqs` (view) | Không | Đọc FAQ ẩn danh của lớp đang mở mình tham gia | Đọc FAQ lớp mình dạy | Đọc tất cả |
| `topic_suggestions` | Không | Gửi đề xuất; đọc đề xuất của mình | Đọc/cập nhật đề xuất được giao (`assignee_id`) | Toàn quyền |
| `moderation_requests` | Không | Không | Tạo yêu cầu `pending`; rút lại yêu cầu của mình (`withdrawn`) | Toàn quyền duyệt |
| `quiz_attempts`, `flashcard_reviews` | Không | Toàn quyền trên lượt làm của chính mình | Đọc lượt làm gắn với nhiệm vụ của lớp mình dạy | Toàn quyền |
| `notifications` | Không | Đọc và đánh dấu đã đọc thông báo của mình | Như Student | Đọc/sửa và thêm thông báo |

### Bảo vệ chống leo thang đặc quyền & IDOR

1. **Chống tự nâng quyền (Privilege Escalation):** Policy `profiles_update_self` kiểm tra `with check` buộc `role` và `is_active` giữ nguyên giá trị cũ trong DB.
2. **Kiểm soát luồng duyệt:** Giảng viên chỉ được ghi `content_versions` ở trạng thái `draft` hoặc `pending`, và `moderation_requests` chỉ tạo mới ở `pending` hoặc tự rút sang `withdrawn`. Chỉ Admin mới chuyển sang `published`/`rejected`.
3. **Chống IDOR dữ liệu cá nhân:** Mọi hàm helper `SECURITY DEFINER` (`current_profile_id()`, `is_class_member()`, `owns_class()`, `is_content_owner()`) gắn cố định `set search_path = public` và đối chiếu trực tiếp với `auth.uid()` của JWT hợp lệ.
4. **Chặn khóa bí mật ở frontend:** `js/services/config.js` từ chối mọi khóa chứa `service_role`, JWT có `role: "service_role"` hoặc tiền tố bí mật (`sbp_`, `sk_`, `sb_secret_`, `secret_`).

---

## 7. Triển khai và bảo toàn dữ liệu

- Dùng Supabase hiện có, hoặc dự án kiểm thử riêng trong hạn mức miễn phí. Môi trường loopback nhận URL và khóa publishable riêng. Biến chứa quyền quản trị Auth dùng ở terminal hoặc backend.
- Đối chiếu lịch sử migration hosted. Sao lưu dữ liệu public trước thay đổi, chạy toàn bộ migration trên staging và chỉ áp dụng phần còn thiếu. Tài khoản Auth hiện hữu và ID liên kết phải được kiểm tra trước/sau. [Triển khai và seed](r2-supabase-setup.md).
- Seed SQL dùng dữ liệu mẫu có ID ổn định. Lô tài khoản mới dùng metadata phân biệt. Tài khoản ngoài lô giữ nguyên nếu trùng email với seed.
- Frontend deploy từ nhánh dev bằng GitHub Pages. Tải học liệu đã duyệt theo chính sách R2. Tài nguyên chưa xác nhận quyền nằm ngoài cấu hình phát hành. [Sổ theo dõi v1.0](cloud-migration-board.md#anatomar-v10).
