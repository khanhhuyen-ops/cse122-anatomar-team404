# Nghiệm thu AnatomAR CSE122

Ngày 28-12-2026, múi giờ Việt Nam. Nguồn yêu cầu là [đề bài CSE122](../.agents/skills/AnatomAR-project-requirements.md). Mã màn hình, tệp, vai trò và người phụ trách lấy từ [bảng kiểm kê](../design/screen-list.md). Đã kiểm tra ứng dụng bằng Edge 159 trên các bản cục bộ và hai bản phát hành GitHub Pages `66f8edfc` và `1bb74ea`. Thay đổi bắt đầu từ `origin/dev` tại `26a87a9`.

## Bảng đối chiếu yêu cầu

`PASS` xác nhận đúng phạm vi thao tác ghi trong cột bằng chứng. `PARTIAL` có phần đã chạy và phần còn thiếu. `FAIL` tái hiện lỗi trên môi trường nêu ở dòng. `UNVERIFIED` thiếu minh chứng. Các mã màn hình trỏ tới đúng tệp trong bảng kiểm kê. Các dòng bổ sung đánh giá yêu cầu bao phủ, minh chứng và phát hành của cả dự án.

Tổng 51 dòng gồm 33 PASS, 10 PARTIAL, 0 FAIL và 8 UNVERIFIED. Không có dòng EXCEEDS. Bảng gồm cả màn hình mở rộng và tiêu chí phát hành.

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
| X09 | 08, 09 | Trang 404 và lối phục hồi | Mở cơ quan với ID không tồn tại, quan sát 404 và liên kết về trang chủ | PASS | — |
| X10 | Kiểm kê | Giới thiệu | `pages/about.html` hợp lệ ở bước phân tích HTML | UNVERIFIED | Điều hướng và nội dung trên trình duyệt / P2 |
| P01 | 08, 09 | Danh mục hệ, tìm và trạng thái rỗng | `public_catalog` tìm không dấu, kiểm tra trạng thái rỗng, 5 viewport | PASS | — |
| P02 | 08, 11 | Mô hình mẫu | `heart_model` tải Canvas và dùng nút phóng to | PASS | Não, phổi, dạ dày và tài nguyên khác chưa kiểm từng mẫu |
| P03 | 08, 09 | Gửi và tra cứu đề xuất | `suggestion` tạo mã, tải lại và tra cứu đề xuất | PASS | Thông báo phản hồi sau duyệt tại X07 |
| S01 | 08, 09 | Tiến độ, lớp và nhiệm vụ | Dashboard từ `login`, nhận nhiệm vụ liên vai trò trong `assignment` | PASS | Các công cụ mở rộng ở EXT-01 |
| S02 | 08, 11 | Học theo hệ bằng SVG | `student_organ`, `full_body_atlas` và ca phím Enter trên hotspot Tim, mở chi tiết đúng ID | PASS | — |
| S03 | 08, 11 | Quan sát cơ quan và đánh dấu đã thuộc | `student_organ` lưu và tải lại dấu ghi nhớ. Thử mở Canvas trên S03, chọn bộ phận và đọc vị trí/vai trò | PASS | Chọn trực tiếp mesh và tab video cần ca riêng |
| S04 | 08, 11 | Trắc nghiệm vị trí/chức năng | `student_quiz` lưu câu trả lời và nộp. `quiz_model` tải mô hình, phóng to, chọn phương án | PASS | Click chọn mesh để trả lời chưa được tự động hóa |
| S05 | 08, 11 | Ôn thẻ lật và đánh giá | `student_flashcards` lật, đánh giá và đến kết quả | PASS | — |
| S06 | Kiểm kê | Điểm và giải thích từng câu | `student_quiz` nộp và mở kết quả. Ca bổ sung quan sát điểm, đáp án và lọc câu sai | PASS | Vùng đúng trên 3D cần ca riêng |
| T01 | 08, 09 | Tổng quan giảng dạy | Đăng nhập giảng viên mở dashboard qua điều hướng chuẩn | PARTIAL | Đối chiếu các số liệu và cảnh báo với dữ liệu mẫu / P1 |
| T02 | 08, 09 | Quản lý cơ quan và gắn hệ | `teacher_authoring` kiểm tra redirect giữ query/hash. `teacher_new_organ` tạo, sửa, gửi duyệt và xác nhận vào danh mục hệ | PARTIAL | Lưu trữ bài và kiểm tra chú thích SVG đầu-cuối / P1 |
| T03 | 08, 09 | Soạn trắc nghiệm C/R/U | `teacher_authoring` kiểm tra validation, tạo, đọc lại và đổi tiêu đề bản nháp | PASS | Duyệt và soạn câu 3D cần ca riêng |
| T04 | 08, 09 | Xem tiến độ sinh viên | Chọn sinh viên Hoàng Phúc, lịch sử trắc nghiệm và tải CSV đúng một sinh viên | PASS | — |
| T05 | 08, 09, 11 | Biên soạn Atlas, sơ đồ và mô hình | `teacher_new_organ` ở 360px, ca bổ sung tạo, mở lại, sửa và lưu trữ chú thích SVG ở 360px | PASS | Tải GLB do giảng viên cung cấp và lưu góc trình chiếu cần ca riêng |
| T06 | Kiểm kê | Đường dẫn cũ tới T05 | Dùng cùng đoạn redirect như T02 trong `role-entry.js` | UNVERIFIED | Mở riêng route T06 với tham số / P2 |
| T07 | Kiểm kê | Quản lý lớp | `teacher_class` tạo, đổi tên, lưu trữ, kiểm tra focus và Escape | PASS | Thêm/gỡ thành viên và xuất CSV cần ca riêng |
| T08 | Kiểm kê | Soạn thẻ | `teacher_authoring` chặn dữ liệu trống và kiểm tra tạo, đọc, sửa | PASS | Duyệt, tải CSV và lưu trữ thẻ cần ca riêng |
| T09 | Kiểm kê | Kho học liệu | Lượt khảo sát mở kho theo loại quiz và flashcard | PARTIAL | Tìm kiếm, nhân bản và lưu trữ / P1 |
| T10 | Kiểm kê | Giao nhiệm vụ | `assignment` giao từ tài khoản giảng viên, kiểm tra nhiệm vụ xuất hiện bên sinh viên | PASS | Đóng/hủy và báo cáo hiện trạng cần ca riêng |
| T11 | Kiểm kê | Xử lý đề xuất và câu hỏi | `teacher-proposals.js`, `lesson-questions.js` | UNVERIFIED | Giao đề xuất, trả lời và xem bên sinh viên / P1 |
| A01 | 08, 09 | Dashboard quản trị | `admin_catalog` đăng nhập và tải dashboard | PARTIAL | Đối chiếu số liệu và liên kết thẻ / P1 |
| A02 | 08, 09 | Người dùng C/R/U/D | `admin_catalog` mở chi tiết, Escape trả focus. `admin_account_lifecycle` thêm, đổi vai trò, vô hiệu hóa và thử đăng nhập | PASS | — |
| A03 | 08, 09 | Cấu hình hệ C/R/U | `admin_system_lifecycle` thêm hệ, sửa mô tả và ẩn công khai | PASS | Tái kiểm tra ảnh hưởng ở P01 theo cấu hình riêng |
| A04 | Kiểm kê | Thư viện mô hình | `admin_catalog` mở giao diện. Ca bổ sung tạo tài nguyên mẫu, sửa metadata, đọc chi tiết và lưu trữ | PASS | Xác nhận giấy phép thật ở REQ-11 |
| A05 | Kiểm kê | Hàng đợi duyệt | `teacher_new_organ` duyệt đề xuất cơ quan và kiểm tra kết quả ở T05 | PARTIAL | Từ chối, đối chiếu phiên bản và đề xuất Khách / P1 |
| A06 | Kiểm kê | Cấu hình hệ thống | Ca bổ sung bỏ chọn hệ Tuần hoàn, lưu cấu hình và thấy hệ đã ẩn trên danh mục công khai | PASS | — |
| REQ-01 | 01–07, 20 | Đề xuất, vai trò, luồng, cấu trúc repo | `project-proposal.md`, `design/user-flow.md`, 36 tệp HTML có trong repo | PASS | — |
| REQ-02 | Quy tắc phạm vi, 08–09 | Màn hình đủ nghiệp vụ, trạng thái tải/rỗng/lỗi/vô hiệu hóa/chờ/từ chối/hoàn thành/lưu trữ | Ca browser kiểm tra lỗi dữ liệu bằng HTTP 503 mô phỏng, thử tải lại, trạng thái rỗng, chờ, vô hiệu hóa và hoàn thành | PARTIAL | Thử từ chối theo từng loại học liệu / P1 |
| REQ-03 | 09, 22 | Semantic HTML, điều hướng, responsive và tiếp cận | Phân tích 36 HTML, 6 CSS, kiểm tra 5 kích thước ở hai trang công khai và 9 trang theo vai trò. axe mẫu 8 trang ở 390px | PARTIAL | Kiểm tra trình đọc màn hình và trình duyệt khác / P1 |
| REQ-04 | 10, 13, 22 | Dữ liệu JSON và CRUD tám nhóm thực thể | `test-services.mjs` 25 PASS, `verify-seed.mjs` sạch, các nhóm câu hỏi/thẻ nằm trong `contentVersions` theo ánh xạ README | PARTIAL | Thử CRUD danh mục/mô hình và đủ dữ liệu minh chứng từng thực thể / P1 |
| REQ-05 | 11, 22 | Ba hình thức học trực quan | Đã chạy SVG, mô hình có phóng to, thẻ lật và trắc nghiệm | PASS | — |
| REQ-06 | 15 | Phân công, mỗi sinh viên tự làm ít nhất một luồng | Đề ghi ba người. Nhóm hiện có hai theo `docs/team-assignment.md` | UNVERIFIED | Nhóm xác nhận quy mô với giảng viên và gắn lát cắt do từng người thực hiện / P0 |
| REQ-07 | 16 | Nhánh, commit, PR, review, hợp nhất | Đã đẩy commit tiếng Việt, đối chiếu diff, mở PR #8 vào `dev` và PR #9 vào `main` | PASS | Minh chứng PR cho từng lát cắt của sinh viên nằm ở REQ-06 |
| REQ-08 | 17, 22 | Board với task, người phụ trách, hạn, nhánh, PR, OBS | Bảng công việc phía dưới đã cập nhật trong repo | UNVERIFIED | Liên kết Trello/Jira/Notion và minh chứng các thẻ / P0 |
| REQ-09 | 18, 22–25 | OBS từng màn hình và làm lại trực tiếp | Đã có mã màn hình và phụ trách trong `design/screen-list.md` | UNVERIFIED | Hai thành viên quay đúng vai trò và gắn video/task/PR / P0 |
| REQ-10 | 19 | Figma/Canva, desktop/mobile, prototype và trạng thái | Mở Figma, xác nhận có trang tổng quan/thành phần và hai trang tên Desktop/Mobile với 32 màn hình mỗi trang | PARTIAL | Đối chiếu frame với toàn bộ màn hình đã duyệt / P1 |
| REQ-11 | 20 | Nguồn, giấy phép tài nguyên | README và `docs/icon-animation-sources.md` ghi nguồn. Nhóm đã xác nhận nguồn và quyền công bố 13 GLB minh họa của Tim trong AnatomAR. PDF giáo trình và SVG toàn thân của nhóm còn chờ xác nhận. | PARTIAL | Nhóm chốt quyền phát hành các tệp còn lại trước nghiệm thu / P0 |
| REQ-12 | 21 | Báo cáo sử dụng AI | Lưu prompt, phần AI thực hiện, phần nhóm và kiểm chứng trong `docs/ai-usage-report.md` | PASS | — |
| REQ-13 | 23, 25 | Chuỗi minh chứng đủ đến sản phẩm | Bảng sót minh chứng ở REQ-06–11 và REL-01 | UNVERIFIED | Giảng viên đối chiếu chuỗi khi có đủ tài liệu / P0 |
| REL-01 | Phát hành | Merge, deploy và smoke trên website thật | GitHub Pages chạy `dev` `1bb74ea`. Đã đối chiếu tài nguyên phục vụ với cây mã và chạy các ca nghiệm thu chính trên HTTPS | PASS | Các yêu cầu bàn giao của học phần ở REQ-06–13 |
| EXT-01 | 12, mở rộng | RAG, ghi chú, thi thử, giãn cách ôn tập, dạy trực tiếp | Có mã nguồn và test dịch vụ cục bộ. Phần mở rộng nằm ngoài kết luận MVP | UNVERIFIED | Chạy test riêng với cấu hình backend/học liệu phù hợp / P2 |

## Bảng công việc chung

| ID | Yêu cầu | Ưu tiên | Người làm | Nhánh | Triển khai | Kiểm thử | Commit | Merge | Deployment | Bằng chứng / bước tiếp |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FIX-01 | X01, X02, X08, P03, REL-01 | P0 | Codex | `fix/nghiem-thu-anatomar` | Local Demo và bỏ nạp nhầm module cấu hình | PASS cục bộ | `2b5218a` | PR #8, #9 | Pages `66f8edfc` | Đăng nhập 3 vai trò, 403, kiểm tra skip link, lỗi JS đã hết |
| FIX-02 | REQ-04, S04 | P1 | Codex | `fix/nghiem-thu-anatomar` | Tạo lại seed theo JSON | PASS cục bộ | `42ba65e` | PR #8, #9 | Chưa áp seed live | 539 bản ghi/26 bảng. 7/7 test đọc Cloud. Seed live cần được cập nhật riêng nếu dùng Supabase trong phát hành sau |
| QA-02 | T02–T10, §08–09 | P1 | Gemini | Review T02/T05, không sửa nhánh | Checklist và nhận xét theo trích đoạn | Codex chạy kiểm thử | Ghi tại AI report | Nội dung đã đối chiếu | — | Vòng 1 không đọc được GitHub, vòng 2 xác định cần thử query/hash và nghiệp vụ trang đích |
| FIX-03 | T02, T05, A05 | P1 | Codex | `fix/nghiem-thu-anatomar` | Mở form đề xuất cơ quan, giữ query/hash, dùng lại duyệt | PASS cục bộ | `7c74e03` | PR #8, #9 | Pages `66f8edfc` | Playwright lưu nháp, sửa, duyệt, tra lại. Chưa bao phủ lưu trữ và tạo hotspot |
| QA-04 | 07–13, 22 | P1 | Codex | `fix/nghiem-thu-anatomar` | Bộ browser QA và bằng chứng | PASS các ca đã chọn | `f082d8a` | PR #8, #9 | Đã chạy trên bản mới | [Kịch bản Playwright](../scripts/qa/acceptance.py) và [kết quả QA](qa-report.md) |
| QA-05 | Các dòng PARTIAL/UNVERIFIED về chức năng | P1 | Codex | `fix/nghiem-thu-anatomar` | Tiếp tục theo dòng của ma trận | Chưa chạy phần còn mở | — | — | — | Bắt đầu X05–X07, các thao tác chưa phủ ở T05/A03–A06, sau đó các luồng mở rộng |
| FIX-04 | REQ-02, REL-01 | P1 | Codex | `fix/tai-du-lieu-demo` | Giới hạn thời gian tải dữ liệu mẫu và tái xác thực cache qua HTTP | 20 ca cục bộ, gồm mô phỏng yêu cầu treo và thử lại | `c60c9f2`, `1f6a12c` | PR #10, #11 | Pages `1bb74ea` | Kết quả và ca kiểm tra sau phát hành trong báo cáo QA |
| REL-01 | §16, yêu cầu phát hành | P0 | Codex | `fix/nghiem-thu-anatomar` → `dev` → `main` | Đã đẩy nhánh sau khi xác thực GitHub CLI | Kiểm thử HTTPS sau triển khai | `1bb74ea` trên site | PR #8–#11 | GitHub Pages nguồn `dev`, run `52307046796` | Đối chiếu mã phục vụ với hai commit triển khai |
| DOC-01 | REQ-06, REQ-08–13 | P0 | Codex + nhóm | `fix/nghiem-thu-anatomar` | Ma trận và bằng chứng cục bộ | Chờ minh chứng do nhóm tạo hoặc xác nhận | Báo cáo nghiệm thu | Đã tích hợp bản kỹ thuật | — | Gắn Trello, video OBS, frame Figma và xác nhận quyền nguồn |

## Phát hành và tiếp tục

- [PR #8](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/8) hợp nhất vào `dev` tại `66f8edfc`. [GitHub Pages run 52305081801](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52305081801) có các job build, deploy và report-build-status thành công. [Website HTTPS](https://vtkh.cloud/cse122-anatomar-team404/) phục vụ đúng phiên bản.
- [PR #9](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/9) đưa `dev` vào `main` tại `9fddcff`. Cây mã sau merge trùng với cây đã triển khai ở `66f8edfc`. [Kết quả QA](qa-report.md).
- [PR #10](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/10) phát hành bản phục hồi tải dữ liệu ở `1bb74ea`. [GitHub Pages run 52307046796](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52307046796). [PR #11](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/11) đồng bộ bản này vào `main` tại `cacd3f0`. Cây ứng dụng trùng bản GitHub Pages. Đợt sau bổ sung kết quả QA vào `main`.
- Checkout gốc ở `dev` tại `4420994` còn thay đổi cục bộ của nhóm. Worktree phát hành dùng nhánh riêng tách từ `origin/dev`. Các nhánh cục bộ của nhóm được giữ nguyên trong phiên này.
- [Bảng kiểm kê](../design/screen-list.md) là căn cứ ghi OBS. Mỗi dòng đã được giảng viên duyệt cần mã task, người quay, PR/commit, frame Figma và URL video. Dùng tên `{SV}-{mã-màn-hình}-{tên-trang}.mp4`; xác minh video có phần sửa và chạy lại trực tiếp.

## Cập nhật nghiệm thu ngày 29-12-2026

| Yêu cầu | Phạm vi đã xác minh trên website | Còn mở |
| --- | --- | --- |
| S01, S04, T07, T10 · Lớp và trắc nghiệm Cloud | Hai tài khoản Supabase độc lập tạo lớp, tham gia, giao bài, nhận điểm và kiểm tra lại sau tải trang. RPC giới hạn theo vai trò, lớp và phiên. | Quản lý thành viên, đọc/thẻ theo bài giao và báo cáo chi tiết cấp lớp. |
| S01, S03 · Ghi nhớ theo hệ; S03, T09 · Học liệu R2 | Sinh viên đánh dấu Tụy và thấy số tiến độ cập nhật ở phiên riêng. Tim và Tụy dựng WebGL từ R2, có kiểm tra SHA-256, chữ ký và CORS. | Tích hợp nguồn R2 cho Atlas, mô hình nhiều phần, quiz định vị và AR. |
| REQ-11, EXT-01 · Quyền học liệu và RAG | Tệp giáo trình và chỉ mục trả HTTP 404 trên bản phát hành. Trích dẫn còn hiển thị; tệp gốc được giữ trên máy. Backend RAG chạy 50 ca offline. | Nhóm xác nhận quyền với giáo trình và tài nguyên chưa rõ nguồn, đồng thời xác nhận môi trường phù hợp nếu đưa RAG lên Cloud. |
| REL-01 · Phát hành | Bản `f6ea7cd` đã deploy, hai vai trò và 20 ca hồi quy mô phỏng qua HTTPS đạt. | Xác nhận tài khoản và thiết bị trình diễn của giảng viên theo kịch bản demo. |

Các minh chứng nhóm cần cung cấp ở REQ-06, REQ-08, REQ-09, REQ-10 và REQ-13 tiếp tục theo ma trận ngày 28-12. [Bảng di trú Cloud](cloud-migration-board.md) · [Kết quả QA](qa-report.md) · [Phát hành](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52445022412)

## Đối chiếu minh chứng ngày 01-01-2027

| Yêu cầu | Bằng chứng đã xem | Còn cần để nghiệm thu |
| --- | --- | --- |
| REQ-08 · Phân công và theo dõi | Bảng công việc chính thức trong LMS hiển thị 27/27 thẻ hoàn thành. Đã thấy người phụ trách, hạn và liên kết GitHub trên các thẻ chức năng của nhóm. | Gắn từng thẻ với video hoặc minh chứng phù hợp sau khi nhóm quay. |
| REQ-09 · Minh chứng cá nhân | LMS hiển thị hai thành viên chưa khai báo video cá nhân. Mốc 4 đang ở trạng thái chưa nộp. Hạn hiển thị là 23:59 ngày 03-01-2027. | Từng thành viên quay và khai báo video theo hướng dẫn của giảng viên. |
| REQ-10 · Thiết kế | Đã mở Figma và xác minh trang tổng quan, trang Desktop và trang Mobile. Đã thấy khung Atlas/SVG, câu hỏi, kết quả duyệt, chi tiết tài khoản, khóa và kích hoạt tài khoản. | Dùng danh sách màn hình đã được giảng viên duyệt để đối chiếu đầy đủ mã màn hình, khung và video. |
| AR trên thiết bị | Kiểm thử web đã chạy qua trình xem 3D và đường dẫn tài nguyên cho AR. | Kiểm tra camera và đặt mô hình bằng thiết bị hỗ trợ AR. |

[LMS bài tập lớn](https://vietcodedi.id.vn/student/projects/44) · [Thiết kế Figma](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=0-1) · [Danh sách màn hình](../design/screen-list.md)

### Đợt Cloud cho Atlas, AR, thẻ và quản trị

| Mã | Bằng chứng mới trên HTTPS | Còn mở |
| --- | --- | --- |
| X01, S02, S03 | Đổi mẫu Atlas nam/nữ theo GLB ký từ R2, mở SVG và bảng so sánh trên viewport di động, đọc mô hình và video từ R2. | Bộ GLB phân tách và quiz định vị nhiều mesh. |
| S03, T09 · AR | Khởi tạo trình xem với GLB ký và công bố khả năng xem 3D khi trình duyệt không hỗ trợ AR. | Ca camera và đặt mô hình trên phần cứng tương thích. |
| S05, T08, A05 | Giảng viên tạo nháp, gửi duyệt, quản trị xuất bản. Sinh viên lật thẻ, lưu đánh giá và thấy lại kết quả sau tải trang. Hai lần đánh giá đồng thời giữ đủ dữ liệu. | Thẻ theo nhiệm vụ ghim phiên bản và nhập hàng loạt qua giao diện Cloud. |
| A01–A06 | Thống kê, tạo tài khoản, đổi vai trò, chặn tài khoản đã vô hiệu hóa, tạo/lưu trữ hệ, đề mục, thư viện R2, duyệt và lưu cấu hình. | Tài khoản quản trị dùng ở buổi demo cần vai trò phù hợp. |
| REL-01 | [PR 20](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/20) triển khai `e870fda`. [Lần chạy GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52448756625) và [báo cáo QA](qa-report.md#atlas-ar-thẻ-và-quản-trị-cloud) đối chiếu thay đổi này. | PDF và artefact giáo trình giữ trên máy theo quyết định của nhóm. |


## Cập nhật nghiệm thu ngày 01-01-2027

Bản tham chiếu dùng snapshot `0390037` đã chạy trên trình duyệt và đối chiếu với checkout của nhóm. [Ma trận bản demo 31/12](feature-parity-matrix.md).

| Yêu cầu | Minh chứng cập nhật | Còn mở |
| --- | --- | --- |
| S02, S03, T10 | SVG Tim mở ảnh và mô hình, đọc đúng trang 214 của Bài 20. Giảng viên giao bản đọc, sinh viên xác nhận và hai phiên thấy 1/1. | Trình diễn AR trên thiết bị thật. |
| T11, A05 | Đề xuất đi từ sinh viên sang giảng viên, liên kết bài, quản trị duyệt và sinh viên mở đúng nội dung. Đề xuất khác chuyển được tới hàng đợi quản trị. | — |
| X02–X05 | Email ngoài nhóm nhận xác minh và đặt lại mật khẩu qua Resend. Hai callback production đúng đích. Supabase tạo vai trò sinh viên và giới hạn thao tác sai quyền. | — |
| REQ-11 | Nhóm đã xác nhận quyền dùng PDF trong AnatomAR. Tệp R2 đã đối chiếu byte và phục vụ qua phiên đã đăng nhập. Bộ 13 GLB minh họa Tim có xác nhận nguồn và SHA-256. | Kiểm tra riêng các nguồn khác chưa có quyết định phân phối trong bảng quyền. |
| REQ-06, REQ-08–10, REQ-13 | Đã có nhánh, PR, sổ công việc và hồ sơ QA để nối minh chứng. | Nhóm cung cấp video OBS tự giải thích và làm lại, liên kết từng thẻ Trello và frame Figma được duyệt, cùng xác nhận lát cắt của từng thành viên. |

[Kiểm thử thực tế](qa-report.md) · [Bảng công việc Cloud](cloud-migration-board.md) · [Website AnatomAR](https://vtkh.cloud/cse122-anatomar-team404/).

### Bổ sung minh chứng quản trị

A03 đã kiểm thử chi tiết hệ, tạo hệ và đề mục, thêm hoặc gỡ cơ quan, chặn lưu trữ mục đang được sử dụng và khôi phục trên website. A04 đã kiểm thử lưu trữ và khôi phục tệp R2, phân quyền qua hai phiên và đối chiếu thư viện với 29 mục Supabase. [Báo cáo QA A03](qa-report.md#website-thực--chi-tiết-hệ-cơ-quan) · [Báo cáo QA A04](qa-report.md#website-thực--danh-mục-và-metadata-a04).

REQ-08 và REQ-09 tiếp tục chờ minh chứng do nhóm thực hiện. Rà repository và tìm theo tên dự án, mã môn và từ khóa OBS trên Google Drive đã kết nối chưa xác định được bộ video. Cần đối chiếu video từng màn hình với thẻ Trello và frame Figma được duyệt. Ca AR đặt mô hình bằng camera chờ thiết bị tương thích.

### Đối chiếu ngày 02-01-2027

Đã xác minh T05, tài liệu HTTPS theo lớp và đường chi tiết của 11 hệ công khai trên vtkh.cloud. Bản PDF giáo trình vẫn đọc được từ R2. [Kiểm thử website](qa-report.md#website-thực--trình-soạn-cạnh-sơ-đồ-atlas).

Tìm lại video theo tên AnatomAR, CSE122 và OBS trên Google Drive đã kết nối chưa thấy kết quả phù hợp. Máy kiểm thử không nhận điện thoại AR qua USB. Ca AR đặt mô hình bằng camera và video giải thích của từng sinh viên vẫn chờ minh chứng của nhóm.

### Kiểm thử trình chiếu và đường dẫn cũ

T02 và T06 đã qua kiểm thử trên vtkh.cloud. Cả hai đường dẫn giữ hệ tuần hoàn, cơ quan Tim và vị trí trình soạn. Tài khoản sinh viên vào hai đường dẫn nhận trang 403. T05 mở được trình soạn từ SVG và Atlas 3D. Hai nhiệm vụ đọc mẫu mở đúng trang PDF 214 và 248. [QA trên website](qa-report.md#website-thực--mở-bài-cơ-quan-từ-trình-chiếu).

### Chốt hồ sơ demo ngày 02-01-2027

| Hạng mục | Bằng chứng hiện tại | Việc còn mở |
| --- | --- | --- |
| Phát hành demo | Bản Pages `27ff1697` đã qua sáu tuyến công khai và kiểm tra quyền vào S01 trên hai kích thước. Edge, Firefox và WebKit mở đúng SVG Tim, ảnh 2D và PDF R2. Các ca giao, đọc và lưu tiến độ có bằng chứng trong báo cáo QA. | Đạt phạm vi đã thử. |
| REQ-08, REQ-09, REQ-13 · Minh chứng cá nhân | LMS có thẻ công việc, kho mã, demo và thiết kế. Lần đối chiếu trước ghi nhận 27/27 thẻ và hai thành viên chưa khai báo video cá nhân. | SV1 và SV2 khai báo video OBS thật. Gắn từng video với mã màn hình đã duyệt, thẻ, PR và frame Figma. Kiểm tra lại trạng thái nộp và hạn trên LMS. |
| REQ-06, REQ-10 · Phân công và thiết kế | Danh sách màn hình phân công cho SV1 và SV2. Figma có khung desktop và mobile. | Nhóm xác nhận quy mô với giảng viên và nối bằng chứng lát cắt do từng người thực hiện với khung đã duyệt. |
| REQ-11 · Quyền tài nguyên | Nhóm đã xác nhận quyền dùng PDF trong AnatomAR. PDF giữ riêng trên R2 và mở qua URL ký. Nhóm xác nhận `body_atlas.svg` do nhóm tạo bằng ChatGPT, không dùng nguồn tham khảo bên ngoài. Commit `2770930` đưa tệp vào Git. | Nguồn đã ghi trong README. |

[Kiểm tra website](qa-report.md#website-thực--kiểm-tra-nhanh-bản-demo-ngày-02-01-2027) · [LMS](https://vietcodedi.id.vn/student/projects/44) · [Bảng màn hình](../design/screen-list.md).

### Đối chiếu hồ sơ LMS và Figma

Ngày 02/01/2027, LMS hiển thị «Đã duyệt · 2 / 3 thành viên» và xác nhận giảng viên đã khóa thành viên, đề tài. Phần xác nhận quy mô tại REQ-06 đã có bằng chứng chính thức. Board có 27/27 thẻ hoàn thành, gồm 18 thẻ và 9 thẻ theo hai thành viên. Kho mã, thiết kế và demo đã có URL trong hồ sơ. [Nhóm và đề tài](https://vietcodedi.id.vn/student/projects/44) · [Bảng công việc](https://vietcodedi.id.vn/student/projects/44#bang-cong-viec).

Đã mở bốn frame P02 và A02 trên Figma, đối chiếu thẻ, nhánh, PR và URL demo cho hai màn hình cá nhân. Figma hiển thị chế độ «Anyone can view». Nhóm xác nhận hai thành viên chưa quay OBS. Còn chờ mỗi sinh viên nộp video tự thực hiện và minh chứng sửa trực tiếp. Hai mục khai báo cá nhân và báo cáo Mốc 4 vẫn chưa nộp tại lần kiểm tra. Hạn LMS hiển thị 23:59 ngày 03/01/2027. [Liên kết từng màn hình](team-assignment.md#liên-kết-minh-chứng-cá-nhân) · [Khai báo cá nhân](https://vietcodedi.id.vn/student/projects/44#khai-bao) · [Mốc tiến độ](https://vietcodedi.id.vn/student/projects/44#moc-tien-do).
