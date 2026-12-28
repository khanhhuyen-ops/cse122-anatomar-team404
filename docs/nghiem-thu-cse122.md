# Nghiệm thu AnatomAR CSE122

Ngày 28-12-2026, múi giờ Việt Nam. Nguồn yêu cầu là [đề bài CSE122](../.agents/skills/AnatomAR-project-requirements.md). Mã màn hình, tệp, vai trò và người phụ trách lấy từ [bảng kiểm kê](../design/screen-list.md). Kết quả chức năng trong bảng dùng bản thử tại `127.0.0.1:8765` trên Edge 159, trên nhánh `fix/nghiem-thu-anatomar` tách từ `origin/dev` tại `26a87a9`.

## Bảng đối chiếu yêu cầu

`PASS` xác nhận đúng phạm vi thao tác ghi trong cột bằng chứng. `PARTIAL` có phần đã chạy và phần còn thiếu. `FAIL` tái hiện lỗi trên môi trường nêu ở dòng. `UNVERIFIED` thiếu minh chứng. Các mã màn hình trỏ tới đúng tệp trong bảng kiểm kê. Các dòng bổ sung đánh giá yêu cầu bao phủ, minh chứng và phát hành của cả dự án.

Tổng 51 dòng gồm 23 PASS, 17 PARTIAL, 1 FAIL và 10 UNVERIFIED. Không có dòng EXCEEDS. Bảng gồm cả màn hình mở rộng và tiêu chí phát hành.

| ID | § | Yêu cầu / trang | Bằng chứng và kết quả | Trạng thái | Việc còn mở / ưu tiên |
| --- | --- | --- | --- | --- | --- |
| X01 | 07, 08 | Trang chủ, dẫn vào học liệu | `public_catalog` tải trang, điều hướng bàn phím. `full_body_atlas` tải GLB và đổi Nam/Nữ | PASS | — |
| X02 | 08, 09 | Đăng nhập, vai trò, lỗi | `access_control` và ca theo vai trò dùng ba tài khoản mẫu, thử sai mật khẩu, sai vai trò và đăng xuất | PASS | Production tại REL-01 |
| X03 | 08, 09 | Đăng ký Sinh viên | `registration_and_recovery` tạo tài khoản trong trình duyệt thử nghiệm | PASS | — |
| X04 | 08, 09 | Đặt lại mật khẩu mô phỏng | `registration_and_recovery` nhận mã mẫu, đổi mật khẩu và đăng nhập | PASS | — |
| X05 | 08, 09 | Hồ sơ, sửa tên | `shared_settings` đổi tên và tải lại xác nhận | PASS | — |
| X06 | 08, 09 | Cài đặt, giảm chuyển động | `shared_settings` bật giảm chuyển động và tải lại xác nhận | PASS | — |
| X07 | 08, 09 | Thông báo, đọc và mở bản ghi | `shared_settings` đánh dấu đã đọc, tải lại và mở liên kết đích | PASS | — |
| X08 | 08, 09 | Trang 403 và lối phục hồi | `access_control` mở trang giảng viên với phiên sinh viên, nhận 403 | PASS | — |
| X09 | 08, 09 | Trang 404 và lối phục hồi | Trang 404 hiển thị khi yêu cầu cơ quan thiếu định danh trong lượt khảo sát | PARTIAL | Kiểm tra phím quay về và đường dẫn không có trên GitHub Pages / P1 |
| X10 | Kiểm kê | Giới thiệu | `pages/about.html` hợp lệ ở bước phân tích HTML | UNVERIFIED | Điều hướng và nội dung trên trình duyệt / P2 |
| P01 | 08, 09 | Danh mục hệ, tìm và trạng thái rỗng | `public_catalog` tìm không dấu, kiểm tra trạng thái rỗng, 5 viewport | PASS | — |
| P02 | 08, 11 | Mô hình mẫu | `heart_model` tải Canvas và dùng nút phóng to | PASS | Não, phổi, dạ dày và tài nguyên khác chưa kiểm từng mẫu |
| P03 | 08, 09 | Gửi và tra cứu đề xuất | `suggestion` tạo mã, tải lại và tra cứu đề xuất | PASS | Thông báo phản hồi sau duyệt tại X07 |
| S01 | 08, 09 | Tiến độ, lớp và nhiệm vụ | Dashboard từ `login`, nhận nhiệm vụ liên vai trò trong `assignment` | PASS | Các công cụ mở rộng ở EXT-01 |
| S02 | 08, 11 | Học theo hệ bằng SVG | `student_organ` mở S02 với Tim và SVG hiển thị. `full_body_atlas` kiểm tra Atlas dùng chung | PARTIAL | Click hotspot và đối chiếu vùng, tooltip / P1 |
| S03 | 08, 11 | Quan sát cơ quan và đánh dấu đã thuộc | `student_organ` lưu và tải lại dấu ghi nhớ. `heart_model` kiểm tra trình xem dùng chung | PARTIAL | Kiểm tra xoay, chọn mesh và tab video từ S03 / P1 |
| S04 | 08, 11 | Trắc nghiệm vị trí/chức năng | `student_quiz` lưu câu trả lời và nộp. `quiz_model` tải mô hình, phóng to, chọn phương án | PASS | Click chọn mesh để trả lời chưa được tự động hóa |
| S05 | 08, 11 | Ôn thẻ lật và đánh giá | `student_flashcards` lật, đánh giá và đến kết quả | PASS | — |
| S06 | Kiểm kê | Điểm và giải thích từng câu | `student_quiz` đến kết quả và kiểm tra trang đã render | PARTIAL | Đối chiếu điểm, giải thích và vùng đúng từng loại câu / P1 |
| T01 | 08, 09 | Tổng quan giảng dạy | Đăng nhập giảng viên mở dashboard qua điều hướng chuẩn | PARTIAL | Đối chiếu các số liệu và cảnh báo với dữ liệu mẫu / P1 |
| T02 | 08, 09 | Quản lý cơ quan và gắn hệ | `teacher_authoring` kiểm tra redirect giữ query/hash. `teacher_new_organ` tạo, sửa, gửi duyệt và xác nhận vào danh mục hệ | PARTIAL | Lưu trữ bài và kiểm tra chú thích SVG đầu-cuối / P1 |
| T03 | 08, 09 | Soạn trắc nghiệm C/R/U | `teacher_authoring` kiểm tra validation, tạo, đọc lại và đổi tiêu đề bản nháp | PASS | Duyệt và soạn câu 3D cần ca riêng |
| T04 | 08, 09 | Xem tiến độ sinh viên | `teacher_class` mở trang và xác nhận có điều khiển xuất báo cáo | PARTIAL | Chọn từng sinh viên và mở tệp CSV / P1 |
| T05 | 08, 09, 11 | Biên soạn Atlas, sơ đồ và mô hình | `teacher_new_organ` thao tác tại 360px. `teacher_authoring` mở bài Tim từ route cũ | PARTIAL | Chú thích SVG C/R/U/D, tải GLB, trình chiếu và lưu góc / P1 |
| T06 | Kiểm kê | Đường dẫn cũ tới T05 | Dùng cùng đoạn redirect như T02 trong `role-entry.js` | UNVERIFIED | Mở riêng route T06 với tham số / P2 |
| T07 | Kiểm kê | Quản lý lớp | `teacher_class` tạo, đổi tên, lưu trữ, kiểm tra focus và Escape | PASS | Thêm/gỡ thành viên và xuất CSV cần ca riêng |
| T08 | Kiểm kê | Soạn thẻ | `teacher_authoring` chặn dữ liệu trống và kiểm tra tạo, đọc, sửa | PASS | Duyệt, tải CSV và lưu trữ thẻ cần ca riêng |
| T09 | Kiểm kê | Kho học liệu | Lượt khảo sát mở kho theo loại quiz và flashcard | PARTIAL | Tìm kiếm, nhân bản và lưu trữ / P1 |
| T10 | Kiểm kê | Giao nhiệm vụ | `assignment` giao từ tài khoản giảng viên, kiểm tra nhiệm vụ xuất hiện bên sinh viên | PASS | Đóng/hủy và báo cáo hiện trạng cần ca riêng |
| T11 | Kiểm kê | Xử lý đề xuất và câu hỏi | `teacher-proposals.js`, `lesson-questions.js` | UNVERIFIED | Giao đề xuất, trả lời và xem bên sinh viên / P1 |
| A01 | 08, 09 | Dashboard quản trị | `admin_catalog` đăng nhập và tải dashboard | PARTIAL | Đối chiếu số liệu và liên kết thẻ / P1 |
| A02 | 08, 09 | Người dùng C/R/U/D | `admin_catalog` mở chi tiết, Escape trả focus. `admin_account_lifecycle` thêm, đổi vai trò, vô hiệu hóa và thử đăng nhập | PASS | — |
| A03 | 08, 09 | Cấu hình hệ C/R/U | `admin_system_lifecycle` thêm hệ, sửa mô tả và ẩn công khai | PASS | Tái kiểm tra ảnh hưởng ở P01 theo cấu hình riêng |
| A04 | Kiểm kê | Thư viện mô hình | `admin_catalog` mở giao diện | PARTIAL | Tạo, sửa, lưu trữ và xác nhận tài nguyên / P1 |
| A05 | Kiểm kê | Hàng đợi duyệt | `teacher_new_organ` duyệt đề xuất cơ quan và kiểm tra kết quả ở T05 | PARTIAL | Từ chối, đối chiếu phiên bản và đề xuất Khách / P1 |
| A06 | Kiểm kê | Cấu hình hệ thống | `admin-system-settings.html` và `admin-pages.js` | UNVERIFIED | Lưu cấu hình và kiểm tra trang công khai / P1 |
| REQ-01 | 01–07, 20 | Đề xuất, vai trò, luồng, cấu trúc repo | `project-proposal.md`, `design/user-flow.md`, 36 tệp HTML có trong repo | PASS | — |
| REQ-02 | Quy tắc phạm vi, 08–09 | Màn hình đủ nghiệp vụ, trạng thái tải/rỗng/lỗi/vô hiệu hóa/chờ/từ chối/hoàn thành/lưu trữ | Các ca browser đã chạy kiểm tra một số trạng thái và 4 vai trò | PARTIAL | Bổ sung trạng thái lỗi dữ liệu và bị từ chối theo từng loại trang / P1 |
| REQ-03 | 09, 22 | Semantic HTML, điều hướng, responsive và tiếp cận | Phân tích 36 HTML, 6 CSS, kiểm tra 5 kích thước ở trang đăng nhập và danh mục. axe mẫu 8 trang ở 390px | PARTIAL | Responsive theo toàn bộ role, kiểm tra trình đọc màn hình và trình duyệt khác / P1 |
| REQ-04 | 10, 13, 22 | Dữ liệu JSON và CRUD tám nhóm thực thể | `test-services.mjs` 25 PASS, `verify-seed.mjs` sạch, các nhóm câu hỏi/thẻ nằm trong `contentVersions` theo ánh xạ README | PARTIAL | Thử CRUD danh mục/mô hình và đủ dữ liệu minh chứng từng thực thể / P1 |
| REQ-05 | 11, 22 | Ba hình thức học trực quan | Đã chạy SVG, mô hình có phóng to, thẻ lật và trắc nghiệm | PASS | — |
| REQ-06 | 15 | Phân công, mỗi sinh viên tự làm ít nhất một luồng | Đề ghi ba người. Nhóm hiện có hai theo `docs/team-assignment.md` | UNVERIFIED | Nhóm xác nhận quy mô với giảng viên và gắn lát cắt do từng người thực hiện / P0 |
| REQ-07 | 16 | Nhánh, commit, PR, review, hợp nhất | Git có `main`, `dev`, lịch sử PR. Có commit tiếng Việt trên worktree, nhánh GitHub mới chỉ chứa commit gốc | PARTIAL | Cấp quyền đẩy mã, review PR và merge nhánh đã kiểm / P0 |
| REQ-08 | 17, 22 | Board với task, người phụ trách, hạn, nhánh, PR, OBS | Bảng công việc phía dưới đã cập nhật trong repo | UNVERIFIED | Liên kết Trello/Jira/Notion và minh chứng các thẻ / P0 |
| REQ-09 | 18, 22–25 | OBS từng màn hình và làm lại trực tiếp | Đã có mã màn hình và phụ trách trong `design/screen-list.md` | UNVERIFIED | Hai thành viên quay đúng vai trò và gắn video/task/PR / P0 |
| REQ-10 | 19 | Figma/Canva, desktop/mobile, prototype và trạng thái | Liên kết và ảnh trong `design/` | UNVERIFIED | Xác nhận quyền xem, frame đủ cho từng màn hình đã duyệt / P0 |
| REQ-11 | 20 | Nguồn, giấy phép tài nguyên | README và `docs/icon-animation-sources.md` ghi nguồn. SVG nhóm cung cấp, các GLB Tim tách rời và PDF còn chờ xác nhận | PARTIAL | Nhóm chốt quyền phát hành trước nghiệm thu / P0 |
| REQ-12 | 21 | Báo cáo sử dụng AI | Lưu prompt, phần AI thực hiện, phần nhóm và kiểm chứng trong `docs/ai-usage-report.md` | PASS | — |
| REQ-13 | 23, 25 | Chuỗi minh chứng đủ đến sản phẩm | Bảng sót minh chứng ở REQ-06–11 và REL-01 | UNVERIFIED | Giảng viên đối chiếu chuỗi khi có đủ tài liệu / P0 |
| REL-01 | Phát hành | Merge, deploy và smoke trên website thật | GitHub Pages đang chạy `dev` `26a87a9`. Đăng nhập sinh viên demo ở bản này trả «Email hoặc mật khẩu chưa chính xác.» Bản sửa mới qua QA cục bộ | FAIL | Đẩy nhánh, PR vào `dev` và `main`, xác minh deployment và chạy smoke / P0 |
| EXT-01 | 12, mở rộng | RAG, ghi chú, thi thử, giãn cách ôn tập, dạy trực tiếp | Có mã nguồn và test dịch vụ cục bộ. Phần mở rộng nằm ngoài kết luận MVP | UNVERIFIED | Chạy test riêng với cấu hình backend/học liệu phù hợp / P2 |

## Bảng công việc chung

| ID | Yêu cầu | Ưu tiên | Người làm | Nhánh | Triển khai | Kiểm thử | Commit | Merge | Deployment | Bằng chứng / bước tiếp |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FIX-01 | X01, X02, X08, P03, REL-01 | P0 | Codex | `fix/nghiem-thu-anatomar` | Local Demo và bỏ nạp nhầm module cấu hình | PASS cục bộ | `2b5218a` | Chờ push | Chưa phát hành | Đăng nhập 3 vai trò, 403, kiểm tra skip link, lỗi JS đã hết |
| FIX-02 | REQ-04, S04 | P1 | Codex | `fix/nghiem-thu-anatomar` | Tạo lại seed theo JSON | PASS cục bộ | `42ba65e` | Chờ push | Chưa áp seed live | 539 bản ghi/26 bảng. 7/7 test đọc Cloud. Seed live cần được cập nhật riêng nếu dùng Supabase trong phát hành sau |
| QA-02 | T02–T10, §08–09 | P1 | Gemini | Review T02/T05, không sửa nhánh | Checklist và nhận xét theo trích đoạn | Codex chạy kiểm thử | Ghi tại AI report | Nội dung đã đối chiếu | — | Vòng 1 không đọc được GitHub, vòng 2 xác định cần thử query/hash và nghiệp vụ trang đích |
| FIX-03 | T02, T05, A05 | P1 | Codex | `fix/nghiem-thu-anatomar` | Mở form đề xuất cơ quan, giữ query/hash, dùng lại duyệt | PASS cục bộ | `7c74e03` | Chờ push | Chưa phát hành | Playwright lưu nháp, sửa, duyệt, tra lại. Chưa bao phủ lưu trữ và tạo hotspot |
| QA-04 | 07–13, 22 | P1 | Codex | `fix/nghiem-thu-anatomar` | Bộ browser QA và bằng chứng | PASS các ca đã chọn | `f082d8a` | Chờ push | Smoke chưa chạy trên phiên bản mới | [Kịch bản Playwright](../scripts/qa/acceptance.py) và [kết quả QA](qa-report.md) |
| QA-05 | Các dòng PARTIAL/UNVERIFIED về chức năng | P1 | Codex | `fix/nghiem-thu-anatomar` | Tiếp tục theo dòng của ma trận | Chưa chạy phần còn mở | — | — | — | Bắt đầu X05–X07, các thao tác chưa phủ ở T05/A03–A06, sau đó các luồng mở rộng |
| REL-01 | §16, yêu cầu phát hành | P0 | Codex | `fix/nghiem-thu-anatomar` → `dev` → `main` | Đã tạo nhánh GitHub từ `dev`. Worktree chứa commit chưa đồng bộ | Smoke bản cũ tái hiện lỗi | `26a87a9` hiện còn trên site | Chờ quyền ghi | GitHub Pages lấy nhánh `dev` | HTTPS Git thiếu xác thực, connector ghi trả 403, Edge không có quyền tải tệp cục bộ |
| DOC-01 | REQ-06, REQ-08–13 | P0 | Codex + nhóm | `fix/nghiem-thu-anatomar` | Ma trận và bằng chứng cục bộ | Chờ minh chứng do nhóm tạo hoặc xác nhận | Báo cáo nghiệm thu | Chờ push | — | Gắn Trello, video OBS, frame Figma và xác nhận quyền nguồn |

## Phát hành và tiếp tục

- GitHub Pages đang phát hành từ `dev`. Deployment hiện tại [run 52269122847](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52269122847) có trạng thái thành công tại `26a87a9`. [Website thực tế](https://vtkh.cloud/cse122-anatomar-team404/) trả HTTP 200. GitHub Pages báo phiên bản đã triển khai qua API deployments.
- Local `main` tại `074b23c` có lịch sử riêng chưa đẩy. `origin/main` tại `fee7f5a`. `origin/dev` tại `26a87a9` chứa hai commit sau checkout `dev` gốc tại `4420994`. Worktree tách từ `origin/dev` và giữ nguyên checkout gốc có thay đổi của nhóm. Khi tích hợp, đối chiếu các commit riêng của `main` bằng `git log --cherry-pick --left-right origin/dev...main` và kiểm tra các diff trước khi chọn nội dung để hợp nhất.
- Sau khi có đường ghi GitHub, cập nhật nhánh sửa lỗi từ worktree, kiểm tra PR vào `dev`, xác minh cây nguồn sau merge và kiểm tra deployment. Dùng smoke trên phiên bản mới và đối chiếu file phục vụ với commit deployment. Chỉ được thêm trạng thái PASS production sau khi smoke đạt.
- [Bảng kiểm kê](../design/screen-list.md) là căn cứ ghi OBS. Mỗi dòng đã được giảng viên duyệt cần mã task, người quay, PR/commit, frame Figma và URL video. Dùng tên `{SV}-{mã-màn-hình}-{tên-trang}.mp4`; xác minh video có phần sửa và chạy lại trực tiếp.
