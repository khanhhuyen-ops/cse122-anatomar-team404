# Bảng công việc Cloud của AnatomAR

Cập nhật ngày 31-12-2026, giờ Việt Nam. Xác thực email và lưu thao tác theo tài khoản đã phát hành tại `4711dd1`. [Lần phát hành có thay đổi ứng dụng](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52991333859). Đối chiếu với mục 10, 13, 21, 22 và 25 của [yêu cầu CSE122](../.agents/skills/AnatomAR-project-requirements.md) và [bảng kiểm kê giao diện](../design/screen-list.md).

| ID | Yêu cầu liên quan | Ưu tiên | Người thực hiện | Branch | Triển khai và kiểm thử | Commit, merge và deployment | Bằng chứng |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CLOUD-01 | §10, §13 · Bảo toàn dữ liệu và tài khoản | P0 | Codex | `codex/supabase-data-completion` | Sao lưu 34 bảng public, 549 hàng trong một snapshot. Đối chiếu lịch sử migration phía hosted và dry run trước từng lần áp dụng. | Migrations `20261229035500` và `20261229035501` đã áp dụng trên Supabase. | [Kiểm thử Cloud](qa-report.md#lớp-học-cloud-và-giáo-trình-cục-bộ) |
| CLOUD-02 | §8, §10, §22 · Lớp, bài tập, nộp và xem điểm | P0 | Codex | `codex/supabase-data-completion` | T07/T10 và S01/S04 đã chạy Playwright với PostgreSQL/Supabase hosted. Hai phiên độc lập xác nhận lưu và chấm điểm trên tên miền demo. | `67934bc`, `2293687` · [PR 14](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/14) vào `dev` và [PR 15](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/15) vào `main`. | [Kịch bản chạy lại](#chạy-lại-lớp-học-cloud) |
| CLOUD-03 | §11, §22 · Học liệu 3D có nguồn và quyền | P1 | Codex, Gemini review | `codex/r2-asset-inventory` và `codex/supabase-data-completion` | Tim và Tụy đã chuyển sang bucket riêng tư, giữ ID và metadata. Kiểm tra GLB 2.0, SHA-256, URL ký, CORS và WebGL từ tài khoản sinh viên và giảng viên. Gemini review phương án kiểm thử. Codex vận hành. | Edge và hai tệp đang dùng trên website. R2 giữ nguyên ID, Supabase ghi nhận revision 2. | [QA tài nguyên](qa-report.md#nghiệm-thu-website-và-học-liệu-r2) |
| CLOUD-04 | §11, §21 · Quyền phát hành giáo trình | P0 | Codex | `codex/protect-textbook-assets` | Bản sao PDF, chỉ mục FAISS, trích đoạn và báo cáo ingest giữ trên máy. Bản phát hành bỏ tệp và liên kết Drive đang dùng, giữ thông tin trích dẫn. | `84fc7f4`, `f6ba0e1` · Supabase đã xác nhận 0 liên kết cũ, còn trích dẫn trong 9 phiên bản quiz và 9 phiên bản thẻ. | [QA giáo trình](qa-report.md#lớp-học-cloud-và-giáo-trình-cục-bộ) |
| CLOUD-05 | §12 · Chatbot RAG tùy chọn | P2 | Codex | `dev` | Edge Function `rag-api` truy xuất danh mục đã công bố và gọi Gemini. Hạn mức Demo và Cloud lưu riêng trong PostgreSQL. Cloud xác minh phiên Supabase. | Đã triển khai backend hosted. Gói Docker CPU và FAISS/R2 tiếp tục hỗ trợ phương án chạy riêng. | [Triển khai](../rag/README.md#9-triển-khai-production) · [QA cục bộ](qa-report.md#chỉ-mục-rag-trên-r2--kiểm-thử-cục-bộ) |
| CLOUD-06 | §8, §10, §22 · Toàn bộ luồng dùng dữ liệu Cloud | P1 | Codex | Backlog | Đợt CLOUD-16 đã chuyển hồ sơ, thông báo, chỉnh sửa và lưu trữ lớp, phản hồi đề xuất và FAQ. Quản lý thành viên, hoạt động đọc và giao thẻ theo phiên bản ghim vẫn ở backlog. | Bản Demo cung cấp các luồng chưa chuyển. | [Bảng màn hình](../design/screen-list.md) |
| CLOUD-07 | §11, §22 · Atlas, quiz định vị, AR và so sánh sử dụng CDN | P1 | Codex | Backlog | Atlas toàn thân và mô hình đơn đã dùng R2. Còn mô hình nhiều phần, quiz định vị và kiểm thử AR trên thiết bị vật lý. | Bản tĩnh được giữ cho Local Demo, Atlas và các bài định vị chưa chuyển nguồn. | [Nguồn và điều kiện sử dụng](../README.md#mô-hình-cơ-quan-và-nguồn-tài-nguyên) |
| CLOUD-08 | §8, §10, §22 · Sinh viên lưu tiến độ ghi nhớ | P1 | Codex | `codex/cloud-memory-progress` | S03 đánh dấu hoặc bỏ dấu trên Supabase. S01 hiển thị số đã thuộc theo hệ. PostgreSQL và hai phiên trên website đã kiểm tra đúng quyền và lưu bền. | Migration `20261229035502`, commit `f2d570c`, [PR 16](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/16), [PR 17](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/17). | [QA ghi nhớ](qa-report.md#ghi-nhớ-và-tiến-độ-cloud) |

## Chạy lại lớp học Cloud

1. Giảng viên mở [Lớp học Cloud](https://vtkh.cloud/cse122-anatomar-team404/pages/teacher-class-management.html?source=cloud), đăng nhập tài khoản Supabase được nhóm cấp, tạo lớp và lưu mã tham gia.
2. Giảng viên soạn bài trắc nghiệm, chọn lớp và hạn trong tương lai rồi bấm giao bài.
3. Sinh viên dùng một hồ sơ trình duyệt khác, vào [Lớp học Cloud](https://vtkh.cloud/cse122-anatomar-team404/pages/student-dashboard.html?source=cloud), đăng nhập rồi dùng mã lớp, làm bài và nộp.
4. Tải lại ở cả hai phiên và kiểm tra điểm, trạng thái nộp và danh sách kết quả. Người chấm có thể lặp lại luồng bằng tài khoản riêng được cấp đúng vai trò.

## Bảo toàn và phục hồi

Bản sao dữ liệu chứa các bảng public và nằm trong thư mục backup riêng của máy triển khai. Supabase Auth giữ các tài khoản hiện có. Rollback giao diện có thể phát hành lại bản ổn định, đồng thời giữ chế độ lớp học Cloud hoặc cho phép vào bản mô phỏng bằng `?source=demo`. Rollback tính năng lớp học không cần xóa các bản ghi đã phát sinh. Bản phát hành lại cần giữ biện pháp loại giáo trình riêng tư.

Bản PDF và chỉ mục từng xuất hiện trong các commit cũ. Nhóm cần quyết định riêng nếu muốn xử lý lịch sử repository hoặc bản lưu ở dịch vụ khác.

## Đợt Atlas, AR, thẻ và quản trị

| ID | Yêu cầu | Người thực hiện | Nhánh | Bằng chứng và trạng thái |
| --- | --- | --- | --- | --- |
| CLOUD-09 | X01, S02 · Atlas, danh mục, sơ đồ và so sánh | Codex | `codex/cloud-atlas-admin` | Hai GLB Nam/Nữ CC BY 4.0 đã được đưa lên R2, giữ nguyên byte và xác minh SHA-256. Danh mục mesh, hệ, cơ quan và cấu hình hiển thị đọc từ Supabase. Edge chỉ ký URL khách cho đúng biến thể, tài nguyên và revision đã duyệt. |
| CLOUD-10 | S03, T09 · AR trên học liệu xuất bản | Codex | `codex/cloud-atlas-admin` | Nút AR dùng GLB có URL ký từ R2. Chromium kiểm tra tải mô hình và chế độ xem 3D khi thiết bị không hỗ trợ AR. Còn chờ thử đặt mô hình bằng camera trên điện thoại hỗ trợ WebXR hoặc Quick Look. |
| CLOUD-11 | S05, T08, A05 · Soạn, duyệt và ôn thẻ | Codex, Gemini review | `codex/cloud-flashcards` → `codex/cloud-atlas-admin` | PostgreSQL dùng bộ thẻ xuất bản và quyền lớp. Đánh giá lưu theo sinh viên, phiên bản và thẻ. Gemini đề xuất ca ghi đồng thời và đối chứng sai phiên bản. Codex thực hiện mã và kiểm thử. |
| CLOUD-12 | A01–A06 · Quản trị Cloud | Codex | `codex/cloud-atlas-admin` | Số liệu, tài khoản Supabase Auth, danh mục, tài nguyên R2, duyệt nội dung và cấu hình công khai đọc hoặc ghi từ dịch vụ thật. Kiểm thử hồ sơ quản trị tạm thời và dữ liệu dùng riêng để nghiệm thu. Luồng quản trị cần tài khoản Supabase đã được cấp vai trò quản trị viên. |

Phạm vi giữ bản mô phỏng ở các luồng chưa di trú gồm bài giao thẻ theo phiên bản ghim, hoạt động đọc và trình soạn bộ GLB nhiều phần. AR trên thiết bị vật lý còn chờ kiểm thử. Sơ đồ SVG đang dùng tệp hiện có do nhóm cung cấp và lấy danh mục từ Supabase. Việc chuyển riêng tệp SVG lên R2 cần xác nhận giấy phép. Quiz định vị nhiều mesh tiếp tục dùng hình học của bản demo. PDF giáo trình và chỉ mục giữ trên máy.

## CLOUD-13 · Bàn giao ngân hàng quiz, seed và sơ đồ

Migration 0013–0014 bổ sung ngân hàng quiz, chấm điểm theo phiên bản, kiểm tra quyền trên kết quả và tham chiếu R2 cho tệp đã duyệt. Bản bàn giao gồm 16 bộ quiz, 56 câu gốc, 14 bộ thẻ, 48 thẻ gốc và metadata 2 bài giao mẫu. Seed bổ sung 11 quiz với 12 câu, 11 thẻ, 8 lượt tự luyện và 2 bài giao cho lớp Cloud mẫu. Cả hai seed được kiểm tra lặp lại trong cơ sở dữ liệu kiểm thử cục bộ. Ở bản hosted đang dùng, 9 tệp media trong manifest đã có lịch sử phát hành R2, còn mục tiêu mới của lô này là sơ đồ lồng ngực `asset.cloud.thorax`. Giữ nguyên toàn thân SVG và bộ GLB nhiều mesh đang có. [Hướng dẫn và hạn chế](r2-supabase-setup.md#7-bàn-giao-ngân-hàng-quiz-và-seed-cloud)

## CLOUD-14 · Mở rộng dữ liệu lớp học mẫu

Seed Cloud có 3 giảng viên, 5 lớp, 24 sinh viên và 35 lượt vào lớp. Các lớp có 6–8 sinh viên và 3 bài giao mỗi lớp. Dữ liệu gồm 45 lượt nộp với điểm 0, 25, 50, 75 hoặc 100, 77 lượt tự luyện, 234 dấu ghi nhớ và 21 hồ sơ ôn thẻ. Đã kiểm tra nâng cấp từ seed hai tài khoản, chạy lặp và mở giao diện theo từng vai trò trên bản xem trước cục bộ. [QA dữ liệu lớp mẫu](qa-report.md#mở-rộng-dữ-liệu-lớp-cloud-mẫu) · [Cách nạp seed](r2-supabase-setup.md#72-tạo-tài-khoản-demo-và-nạp-dữ-liệu)

## Đợt xác thực email và thao tác Cloud

| ID | Yêu cầu liên quan | Ưu tiên | Người thực hiện | Nhánh | Triển khai và kiểm thử | Commit, merge và deployment | Bằng chứng |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CLOUD-15 | §10, §13 · Auth và vai trò | P0 | Codex | `codex/cloud-account-crud` | Đăng ký, xác minh, gửi lại, đăng nhập, quên và đặt lại mật khẩu. Kiểm thử email ngoài nhóm và phân quyền qua Supabase production. | [PR 28](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/28) vào `dev`, [PR 29](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/29) vào `main`. GitHub Pages đã phát hành `4711dd1`. | [QA xác thực](qa-report.md#supabase-auth-và-lưu-dữ-liệu-theo-tài-khoản) |
| CLOUD-16 | §8, §10, §22 · Lưu thao tác theo tài khoản | P1 | Codex | `codex/cloud-account-crud` | Hồ sơ, cài đặt, thông báo, ghi chú, đề xuất, hỏi đáp, quản lý lớp và thi thử. Đọc lại trong phiên độc lập. | Supabase production đã nhận các migration `20261231151617`, `20261231152900`, `20261231154100` và `20261231155000` tương ứng tệp 0017–0020. Frontend đã phát hành cùng CLOUD-15. | [QA ghi bền](qa-report.md#supabase-auth-và-lưu-dữ-liệu-theo-tài-khoản) |
