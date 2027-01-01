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

## AnatomAR v1.0

Baseline giao diện là `0390037` trong worktree tham chiếu. Bản này giữ UI Local sau lần khôi phục, gồm Sidebar theo vai trò, trình chiếu và các màn trắc nghiệm định vị 3D từ `36290a8`. Baseline triển khai Cloud là `3d0974b`, commit GitHub Pages đã phục vụ trên vtkh.cloud trước đợt v1.0. Lần so sánh đầu tiên xác nhận có Sidebar và nút thu gọn ở demo, thiếu hai thành phần này ở dashboard Cloud. Bản ứng viên giữ lịch sử Cloud và không ghi lên checkout ban đầu đang có thay đổi cục bộ.

| ID | Ưu tiên | Màn hình hoặc nghiệp vụ | Demo và sản xuất trước v1.0 | Thay đổi và kiểm thử |
| --- | --- | --- | --- | --- |
| V1-01 | P0 | X01–X07 · Điều hướng và Auth | Demo đăng nhập từ dữ liệu trình duyệt. Bản production còn lựa chọn Demo và biểu mẫu đăng nhập lặp. Phiên Supabase hết hạn khi token cũ hết hạn. | Dùng Supabase Auth, một trang đăng nhập và cùng bộ trang nghiệp vụ. Đường dẫn cũ giữ đích cũng như tham số hợp lệ. Đã kiểm thử làm mới phiên qua Supabase hosted. |
| V1-02 | P1 | S01, T01, A01 · Sidebar và dashboard | Demo có Sidebar, menu tài khoản và thu gọn. Những nhánh Cloud render nội dung riêng thiếu thanh điều hướng. | Khôi phục bố cục theo vai trò, nút thu gọn và menu mobile. Số liệu đọc từ RPC. Đã đối chiếu ở 1440 px và 390 px. |
| V1-03 | P1 | S02, S03, T05, T09 · Atlas và trình chiếu | Demo có dụng cụ trình chiếu, lưu góc nhìn cục bộ, đố và công bố đáp án. Cloud chủ yếu có danh sách tài nguyên. | Dùng lại trình chiếu và trình xem. Bộ biên soạn Atlas ghi bản nháp, gửi duyệt và lưu góc nhìn theo tài khoản trên PostgreSQL. Đã tạo học liệu, duyệt và mở lại cấu hình trong staging. |
| V1-04 | P0 | T07, T10, S01 · Lớp và nhiệm vụ | Hoạt động đọc, quản lý thành viên và giao bộ thẻ theo phiên bản thiếu ở Cloud. | RPC mới quản lý thành viên, giao bản đã duyệt, lưu xác nhận đọc, quiz và thẻ. Đã chạy Playwright kèm PostgreSQL/PostgREST, giảng viên thấy 3/3 mục hoàn thành. |
| V1-05 | P1 | S04, S05, S06 · Quiz và thi thử | Tự luyện chỉ lưu câu trả lời khi nộp. Thi thử Cloud chỉ dùng câu chữ. | Lưu từng đáp án và vị trí, mở lại bài đang làm. Thi thử chọn hệ, thời gian và có cùng trình xem SVG/3D với quiz. Model Tim nguyên vẹn tiếp tục dùng được. Các phần Tim chưa có căn cứ cấp phép ở ngoài bản phát hành. |
| V1-06 | P0 | Tài nguyên và dữ liệu | Tệp seed và GLB chưa rõ giấy phép còn là tệp dưới cây website. | Đã tạo bản sao lưu schema public riêng trước migration. Bản build không đưa seed, tệp backend hoặc tài nguyên đang chờ quyền phân phối lên website. RLS và RPC chặn ghi điểm trực tiếp và truy cập riêng tư sai quyền. |
| V1-07 | P1 | Báo cáo, Git và triển khai | Bản Cloud trước v1 đã phát hành từ `dev`. | Nhánh ứng viên `feat/anatomar-v1-cloud-unification`, người thực hiện Codex. Trạng thái kiểm thử và phát hành ghi trong [báo cáo QA](qa-report.md#anatomar-v10--nghiệm-thu-giao-diện-và-cloud). |

Giáo trình PDF tiếp tục nằm trên thiết bị người dùng. Giao bài đọc Atlas lấy danh mục từ Supabase. Tài khoản mẫu dùng dấu nhận diện riêng và được cấp mật khẩu qua kênh riêng. Các mục cần thiết bị AR, quyền phân phối và minh chứng OBS/Trello được kiểm tra theo bằng chứng thực tế của nhóm.

### Phát hành và trạng thái

- [PR 32 vào dev](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/32) phát hành commit `a7b2f46` và [triển khai hoàn tất](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52997623494). [PR 33 đồng bộ main](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/33).
- Supabase hosted đã áp dụng mười migration `20261231160021`–`20261231160030`, tương ứng 0021–0030. Migrations bổ sung được áp dụng trước khi GitHub Pages tự triển khai frontend. Dữ liệu public đã được sao lưu riêng và phục hồi thử vào PostgreSQL cục bộ.
- Lô seed đã cấp 27 tài khoản giả lập liên kết Auth. Quản trị dùng tài khoản hiện có được cấp quyền riêng. Thông tin đăng nhập trình diễn nằm ngoài Git.
- Đã chạy lại luồng xác minh, đặt lại mật khẩu, tham gia lớp, giữ ghi chú và điểm quiz qua hai phiên trên website. [Bằng chứng](qa-report.md#nghiệm-thu-production-v10).

## CLOUD-17 · Phát hành bộ phận Tim

| ID | Yêu cầu | Ưu tiên | Người thực hiện | Nhánh | Triển khai | Kiểm thử | Commit, merge và deployment | Minh chứng |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CLOUD-17 | §11, §20, §22 · Mô hình 3D, quyền công bố và lưu trữ | P1 | Codex | `feat/anatomar-heart-mesh-r2` | Đăng ký 13 mesh nhóm xác nhận, tích hợp tải từ URL ký khi phân tách, lưu SHA-256 trong Supabase | 13/13 tệp R2 đọc lại khớp bản gốc. P02, S03 và T08 qua kiểm thử website. Tải lại thành công sau lỗi signer mô phỏng. | Migration hosted `20261231160031_0031_curated_heart_meshes.sql`, commit `74a8196`, hợp nhất [PR 34](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/34) vào `dev` và triển khai `24bd7d8`. [PR 35 vào main](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/35). | [Kết quả QA](qa-report.md#phát-hành-13-mesh-minh-họa-tim) |


## Đợt khôi phục bản demo chiều 31/12

| ID | Yêu cầu · Ưu tiên | Người thực hiện · Nhánh | Triển khai và kiểm thử | Git và phát hành | Bằng chứng |
| --- | --- | --- | --- | --- | --- |
| PARITY-01 | Atlas, giáo trình, nhiệm vụ đọc · P0 | Codex · `fix/anatomar-full-feature-parity` | Đạt staging và kiểm tra trực tiếp Tim, PDF Bài 20, tạo lớp, giao bài, xác nhận và tiến độ 1/1 | `db33ae7`, `ad66627`; [PR 36](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/36) vào `dev`, Pages `e22f1f1`; Supabase 0032–0035 và signer đã chạy | [QA website](qa-report.md#website-thực--bản-khôi-phục-chính) |
| PARITY-02 | Yêu cầu của tôi, phản hồi và sổ tay · P1 | Codex · `fix/anatomar-suggestion-parity` | Đạt staging, gửi đề xuất và thao tác sổ tay đã kiểm tra qua nhiều phiên trên website | `3bad7c4`; [PR 38](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/38) vào `dev`, Pages `3bc6389`; Supabase 0036 đã áp dụng | [QA đề xuất và sổ tay](qa-report.md#kiểm-thử-bổ-sung-đề-xuất-và-sổ-tay) |
| PARITY-03 | Minh chứng triển khai và bài tập lớn · P2 | Codex · `fix/anatomar-full-parity-main` | Đối chiếu baseline, 72 lượt trình duyệt và bộ kiểm thử dịch vụ. OBS sinh viên và AR vật lý chờ nhóm cung cấp thiết bị hoặc video | [PR 37](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/37) | [Ma trận](feature-parity-matrix.md) |
| PARITY-04 | Chuyển đề xuất và liên kết học liệu tại T11/A05 · P2 | Codex · `fix/anatomar-proposal-handoff` | Hai luồng đã đạt trên staging và production, dọn sạch dữ liệu thử | `2e9524a`; [PR 39](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/39) vào `dev`, Pages `c235578`; [PR 40 vào main](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/40) | [QA](qa-report.md#website-thực--luồng-t11-và-a05) |
| PARITY-05 | Kho học liệu lớp và quyền thành viên S01 · P1 | Codex · `fix/anatomar-class-library` | Đạt staging và production cho công bố học liệu, mở bài, gỡ quyền. 72 lượt kiểm tra trang đạt | `7ae727e`; [PR 41](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/41) vào `dev`, Pages `04c0114`; [PR 42 vào main](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/42) | [QA](qa-report.md#website-thực--học-liệu-cấp-theo-lớp) |
| PARITY-06 | Tổng quan, tiến độ, nhắc và CSV · T01/T04/T07 · P1 | Codex · `fix/anatomar-progress-parity` | Đạt staging và production. Sinh viên không mở được báo cáo giảng viên. Có bản chốt sau lưu trữ | `64293a7`; [PR 43](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/43) vào `dev`, Pages `d189e27`; [PR 44 vào main](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/44) | [QA](qa-report.md#website-thực--báo-cáo-giảng-viên) |
| PARITY-07 | Chi tiết quản lý lớp và học liệu T07 · P1 | Codex · `fix/anatomar-class-management-parity` | Đã kiểm tra 5 tab, quản lý thành viên và xem trước trên staging lẫn production | `df7d927`; [PR 45](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/45) vào `dev`, Pages `d89fab4`; [PR 46 vào main](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/46) | [QA](qa-report.md#website-thực--quản-lý-lớp-t07) |
| PARITY-08 | Hoạt động gần đây và độ phủ học liệu A01 · P1 | Codex · `fix/anatomar-admin-overview-parity` | Đạt thao tác duyệt, từ chối, hoạt động và độ phủ trên website | `342f2a5`; [PR 47](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/47) vào `dev`, Pages `1e5a58c`; [PR 48 vào main](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/48) | [QA](qa-report.md#website-thực--bảng-điều-khiển-quản-trị) |
| PARITY-09 | Lưu trữ và khôi phục tài nguyên A04 · P1 | Codex · `fix/anatomar-resource-lifecycle` | Đạt staging và production, gồm phân quyền, tham chiếu và đối chiếu tệp R2 qua hai phiên | `1f5475d`; [PR 49 vào dev](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/49), Pages `fc49186`, migration 0042 | [QA A04](qa-report.md#website-thực--lưu-trữ-và-khôi-phục-tài-nguyên) |
| PARITY-10 | Chi tiết hệ, đề mục và quản lý cơ quan A03 · P1 | Codex · `fix/anatomar-taxonomy-parity` | Đạt thao tác danh mục trên staging và website, kiểm tra desktop/mobile và quyền | `d436b31`; [PR 51 vào dev](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/51), Pages `7da0060`, migration 0043 | [QA A03](qa-report.md#website-thực--chi-tiết-hệ-cơ-quan) |
| PARITY-11 | Bổ sung 16 tài nguyên danh mục và metadata A04 · P1 | Codex · `fix/anatomar-resource-catalog` | Đạt kiểm kê 29 mục, xem metadata, lọc quyền và xem GLB từ R2 trên website | `9ae77ae`; [PR 53 vào dev](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/53), Pages `6b313c7`; [PR 54 vào main](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/54) | [QA A04](qa-report.md#website-thực--danh-mục-và-metadata-a04) |
| PARITY-12 | Sửa metadata, xác nhận quyền và quản lý trạng thái danh mục A04 · P1 | Codex · `fix/anatomar-resource-rights` | Đạt staging và production. Hai phiên quản trị thấy cùng metadata. R2 và phiên bản phát hành giữ nguyên | `2af1fd1`; [PR 55 vào dev](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/55), Pages `0cd76e9`, migration 0044 | [QA](qa-report.md#website-thực--cập-nhật-quyền-và-metadata-a04) |
| PARITY-13 | Khôi phục thứ tự và trạng thái cấu hình công khai A06 · P1 | Codex · `fix/anatomar-public-settings` | Đã đối chiếu mã nguồn. Cloud thiếu điều khiển thứ tự, thông tin thay đổi chưa lưu và đặt lại | Đang khôi phục | [Ma trận](feature-parity-matrix.md) |
