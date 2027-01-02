# Kết quả kiểm thử AnatomAR

Ngày 28-12-2026, Edge 159 với Playwright 1.66.1. Dùng ngữ cảnh trình duyệt mới cho mỗi ca và chỉ dùng dữ liệu mẫu. [Kịch bản Playwright](../scripts/qa/acceptance.py) và [ma trận CSE122](nghiem-thu-cse122.md).

## Chạy lại

Khởi động `python -m http.server 8765 --bind 127.0.0.1` tại gốc repo. Cài Playwright vào môi trường Python riêng. Dùng `python -m playwright install chromium` hoặc đặt `ANATOMAR_BROWSER` tới trình duyệt Edge/Chromium đã có.

```sh
python scripts/qa/acceptance.py http://127.0.0.1:8765/ qa-artifacts/local/results.json --include-3d
node scripts/db/test-services.mjs
node scripts/db/verify-seed.mjs
node scripts/db/test-cloud-integration.mjs
python scripts/qa/acceptance.py https://vtkh.cloud/cse122-anatomar-team404/ qa-artifacts/live-release/results.json --include-3d
```

Chế độ `--smoke` đọc dữ liệu và dùng tài khoản mẫu. Chế độ mặc định còn thực hiện thao tác ghi vào dữ liệu mẫu trong ngữ cảnh trình duyệt mới. Ca browser dùng giới hạn chờ 12 giây cho thao tác thông thường, tùy chỉnh qua `--timeout-ms`. `--include-3d` cần tải Three.js và tài nguyên 3D công khai.

## Kết quả cục bộ

Lần phát hành đầu có 19 ca Playwright PASS ở bản cục bộ, không ghi nhận lỗi JavaScript hoặc request thất bại. Lần thứ hai có 20 ca PASS cục bộ, gồm một ca giữ yêu cầu dữ liệu treo, xác nhận thông báo và thử lại sau giới hạn chờ.

| Nhóm | Ca thực thi | Kết quả |
| --- | --- | --- |
| Khách và dùng chung | `public_catalog`, `suggestion`, `access_control`, `registration_and_recovery`, `shared_settings` | 5 PASS |
| Sinh viên | `student_quiz`, `student_flashcards`, `student_organ` | 3 PASS |
| Giảng viên | `teacher_class`, `teacher_authoring`, `teacher_new_organ`, `assignment` | 4 PASS |
| Quản trị viên | `admin_catalog`, `admin_account_lifecycle`, `admin_system_lifecycle` | 3 PASS |
| Bố cục và 3D | `responsive`, `heart_model`, `full_body_atlas`, `quiz_model` | 4 PASS |

## Phạm vi và bằng chứng

- **Dịch vụ**. `test-services.mjs` đạt 25/25 và test live Supabase đạt 7/7 đối với đọc danh mục, RLS từ tài khoản công khai và trạng thái chế độ. `verify-seed.mjs` đối chiếu 539 bản ghi trên 26 bảng. Đây là xác minh seed trong repo, chưa nạp seed mới lên Supabase.
- **Kiểm tra tĩnh**. `node --check` đạt 57/57 tệp JS/MJS. `html5lib` phân tích 36 HTML không báo lỗi cú pháp. `tinycss2` phân tích 6 CSS không báo lỗi token. Không có đường dẫn tài nguyên tĩnh hoặc import tương đối bị thiếu trong phạm vi quét. `git diff --check` sạch. Quét các mẫu credential phổ biến trên cây phát hành ngoài tài nguyên tĩnh không trả kết quả. Chưa quét toàn bộ lịch sử Git.
- **Tiếp cận**. axe-core 4.10.3 ở 390px không báo vi phạm ở 8 trang mẫu (trang chủ, đăng nhập, danh mục công khai, gửi đề xuất, dashboard sinh viên, danh sách thẻ, lớp giảng viên và Biên soạn Atlas). Thiết lập dùng nhóm quy tắc WCAG 2/2.1 A và AA. Đã thử focus khi dùng skip link và khi đóng hộp thoại. Chưa chạy trình đọc màn hình.
- **Responsive**. Đăng nhập và danh mục công khai có kiểm tra ở 360, 390, 768, 1280 và 1920 CSS px. Kiểm tra cục bộ bổ sung 9 trang theo vai trò × 5 kích thước không thấy tràn ngang, kết quả trong `role-responsive.json`. Biểu mẫu đề xuất cơ quan và chú thích SVG đã thao tác ở 360px. Chưa thử thiết bị vật lý, Firefox hoặc WebKit.
- **3D**. Đã thấy Canvas WebGL cho mẫu Tim, Atlas toàn thân và quiz định vị 3D. Thử nút phóng to, chuyển Nam/Nữ và trả lời câu 3D bằng radio. Đã chọn bộ phận từ danh sách ở S03 với vị trí và chức năng hiển thị. Chưa kiểm thử picking trực tiếp trên lưới và luồng giảng viên tải GLB.
- **Ca bổ sung cục bộ**. Mô phỏng `db.json` trả 503, quan sát thông báo và thử lại thành công. Dùng Enter trên hotspot Tim và mở đúng chi tiết, thử ID không có dẫn đến 404. Tạo, sửa và lưu trữ bản nháp SVG ở 360px. Mở tiến độ Hoàng Phúc, tải CSV đúng một sinh viên. Mở kết quả trắc nghiệm và lọc câu sai. Ẩn hệ khỏi cấu hình công khai và xác nhận danh mục đã cập nhật. Tạo tài nguyên mẫu, sửa metadata, xem chi tiết và lưu trữ.

## Nghiệm thu trên website

- Bản `26a87a9` trước phát hành trả «Email hoặc mật khẩu chưa chính xác.» với tài khoản sinh viên mẫu. Bộ smoke phát hiện đích skip link không nhận focus và lỗi nạp module `Unexpected token 'export'`.
- [GitHub Pages run 52305081801](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52305081801) phát hành `66f8edfc` từ `dev` qua [PR #8](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/8). Đối chiếu blob phục vụ của `js/config.js`, `pages/login.html` và `js/modules/teacher-pages.js` với commit triển khai, cả ba trùng khớp. HTTPS trả 200. Nguồn Pages vẫn là `dev`.
- Lượt đầu 18/19 ca đạt. `teacher_class` hết giới hạn chờ 5 giây khi trang còn hiển thị «Đang tải…». Ba lần chạy riêng trong context mới đạt. Lần chậm nhất quan sát request `teacher-pages.js` trả HTTP 200 sau khoảng 3,9 giây. Edge có đăng nhập giảng viên và mở Quản lý lớp từ menu trên website. Giữ ảnh và log lần lỗi tại `qa-artifacts/live-release/`. Một lượt chạy lại toàn bộ dừng tại bước chụp ảnh do Playwright hết thời gian chờ thu ảnh. Harness giờ ghi tích lũy từng ca và ghi lỗi ảnh riêng.
- Lượt đầy đủ tiếp theo ở `66f8edfc` đạt 18/19. `assignment` có một lần hết thời gian chờ khi render. Ca giao bài đã qua ở lượt trước và ba lần chạy riêng. Chưa kết luận nguyên nhân của mọi lần tải chậm.
- [PR #9](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/9) hợp nhất `dev` vào `main` tại `9fddcff`. Cây ứng dụng tại merge này trùng cây từ `66f8edfc`.

## Phát hành lần hai

[PR #10](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/10) thêm thời hạn tải `db.json`, cho phép tái xác thực cache và hiển thị trạng thái có thể thử lại. [GitHub Pages run 52307046796](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52307046796) đã triển khai `1bb74ea`. Mã `js/api.js` tải qua HTTPS khớp Git. HTTP GET có điều kiện với ETag phù hợp trả 304. [PR #11](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/11) đã hợp nhất vào `main` tại `cacd3f0`, cây ứng dụng trùng với bản triển khai.

- **5/5 ca trọng tâm đạt trên website mới.** Quản lý lớp, giao nhiệm vụ, lỗi tải rồi thử lại, làm quiz và gửi duyệt cơ quan mới. Ca lỗi tải dùng dữ liệu thử trong context trình duyệt riêng. Đã chạy lại riêng tại cục bộ và HTTPS sau khi cập nhật cách dọn yêu cầu giả lập.
- **8 ca smoke đều đã đạt trên website mới.** Bảy ca qua ở lượt đầu. Một ca Atlas toàn thân hết thời gian điều hướng 12 giây, sau đó qua khi chạy riêng và xác nhận Canvas cùng thao tác đổi mẫu. Ảnh lần chạy lại nằm trong `qa-artifacts/live-second/atlas-retry.png`.
- **Giới hạn phát hành.** Kiểm thử chức năng đã đạt khi chạy riêng các ca chậm. Vẫn quan sát được độ trễ rải rác ở lượt chạy dài. Dữ liệu nghiệp vụ là Local Demo theo riêng từng trình duyệt. Kết luận nghiệm thu môn học còn phụ thuộc các minh chứng trong ma trận.

Bằng chứng cục bộ ở `qa-artifacts/local/` và bằng chứng HTTPS ở `qa-artifacts/live-release/`, `qa-artifacts/live-final/` và `qa-artifacts/live-second/` của worktree. `results.json` lưu các ca, lỗi JS và request thất bại. `axe.json` lưu kết quả quét 8 trang, `3d.json` lưu kết quả kiểm tra viewer. Các PNG đi kèm được thu bằng Playwright. Thư mục QA được `.gitignore` để ảnh và log không đi vào cây mã nguồn phát hành.

## Thư viện tài nguyên Cloud

Ngày 28-12-2026, nhánh `feat/secure-resource-management-r2-supabase`. Chạy migration trên PostgreSQL cục bộ với schema Auth thử và seed của dự án. Edge được chạy bằng Deno. Trình duyệt Edge dùng các endpoint Supabase và R2 mô phỏng. [Thiết lập và nghiệm thu live](r2-supabase-setup.md#5-nghiệm-thu-trên-dự-án-thử-nghiệm)

| Ca | Bằng chứng | Kết quả |
| --- | --- | --- |
| Giảng viên tải GLB, mở lại ở phiên riêng | Trình duyệt xác nhận thứ tự ký URL, PUT, ghi metadata. Tải lại vẫn thấy bản ghi. Sinh viên mở GLB thành Canvas WebGL và Admin thấy cùng tài nguyên ở phiên riêng | PASS với dịch vụ mô phỏng |
| Sinh viên gọi API ghi/xóa hoặc xin URL PUT | SQL kiểm tra quyền và thao tác trực tiếp bị từ chối. Handler thử role sinh viên nhận 403. Trình duyệt chặn ở trang quản lý | PASS cục bộ |
| Sai định dạng hoặc vượt giới hạn | Handler trả 422 trước khi gọi Cloudflare với HTML, SVG hoặc tệp vượt 150 MiB. Kiểm tra tệp có thông tin GLB nhưng byte đầu sai. Biểu mẫu chặn HTML | PASS cục bộ |
| Xóa bản ghi R2 | SQL xác nhận gỡ bản ghi và tạo mục dọn. Handler kiểm tra thứ tự commit, hết hạn PUT, DELETE R2 và xóa mục dọn. Trình duyệt thấy tài nguyên biến mất cả khi giảng viên tải lại | PASS với R2 mô phỏng |
| Thay file và lỗi ghi database | SQL xác nhận thay thế, phiên bản cũ nhận 409 và tệp cũ chờ dọn. Trình duyệt mô phỏng lỗi ghi DB, xác nhận gọi dọn object và hiển thị thông báo thất bại trước khi lưu lại | PASS cục bộ |
| Tương thích dữ liệu cũ | Migration nhập 10 metadata `assets/` từ seed. Bộ Playwright hồi quy Local Demo đạt 20/20, gồm ba ca WebGL. Kiểm thử dịch vụ 25/25 | PASS cục bộ |

Playwright lưu ảnh trang giảng viên ở 390px tại `qa-artifacts/cloud-resources/teacher-mobile.png` và báo cáo hồi quy tại `qa-artifacts/r2-local-regression/results.json`. Kiểm tra tĩnh các module Cloud không phát hiện tham chiếu đến khóa dài hạn hoặc lệnh ghi metadata/tệp tài nguyên vào Local Storage hay IndexedDB. Mô-đun Auth dùng Session Storage cho phiên đăng nhập.

Truy vấn chỉ đọc trên Supabase cấu hình của dự án cho kết quả `body_systems` HTTP 200, `resources` HTTP 404 (`PGRST205`) và `r2-resource-signer` HTTP 404 (`NOT_FOUND`). Chưa có quyền áp dụng migration hoặc triển khai Edge Function trong phiên này, chưa có thông tin bucket R2 và tài khoản Auth thử theo vai trò. Bốn ca nghiệp vụ cần chạy lại với Supabase và R2 thật.

### Tệp thay đổi trong nhánh Cloud

| Nhóm | Tạo mới | Chỉnh sửa |
| --- | --- | --- |
| Supabase và R2 | `supabase/migrations/0006_secure_resources.sql`, `supabase/functions/r2-resource-signer/{index,handler,validation}.ts` | `.env.example`, `supabase/config.toml` |
| Giao diện và API trình duyệt | `js/modules/cloud-resources.js`, `js/services/resource-service.js` | `css/role-pages.css`, `js/modules/{role-entry,teacher-pages,teacher-library,admin-pages,student-pages}.js`, `js/services/{auth-service,http-client}.js` |
| Kiểm thử | `supabase/tests/resources_rls.sql`, `supabase/functions/r2-resource-signer/signer_test.ts`, `scripts/qa/cloud-resources.py` | |
| Tài liệu | `docs/r2-supabase-setup.md` | `README.md`, `design/{screen-list,user-flow}.md`, `docs/{qa-report,ai-usage-report}.md` |

### Kiểm tra trên Supabase của dự án

Ngày 28-12-2026, Supabase CLI 3.8.0 chạy dry run rồi áp dụng đúng migration `20261228152327_0006_secure_resources.sql`. Edge Function `r2-resource-signer` phiên bản 1 ở trạng thái hoạt động. Truy vấn xác nhận 10 tài nguyên mẫu công bố, RLS bật, vai trò công khai không đọc được bảng và vai trò trình duyệt không được ghi trực tiếp.

- Hai tài khoản thử nghiệm giảng viên và sinh viên đăng nhập Supabase Auth thành công. Giảng viên mở phiên Edge được. Sinh viên đọc được tài nguyên đã xuất bản.
- Edge trả HTTP 401 khi thiếu phiên, HTTP 403 khi sinh viên xin URL PUT hoặc yêu cầu xóa, và HTTP 422 khi giảng viên gửi tệp HTML hoặc tệp quá 150 MiB. PostgREST trả HTTP 403 khi sinh viên thử cập nhật trực tiếp.
- Tài khoản Cloudflare quản lý `vtkh.cloud` đang chờ kích hoạt R2. Bước kích hoạt yêu cầu chủ tài khoản xác nhận phương thức thanh toán. Phép thử ký PUT hợp lệ trả HTTP 503 vì Edge chưa có cấu hình R2. Chờ tạo bucket, đặt secrets, bật lịch dọn và chạy lưu/đọc/xóa tệp thật trước khi nghiệm thu Cloud.

### Kiểm tra trực tiếp Cloudflare R2

Ngày 28-12-2026, bucket `anatomar-resources` đã bật và ở chế độ riêng tư. CORS cho website demo và cổng phát triển 8000 đã được lưu. Edge dùng khóa S3 giới hạn theo bucket để ký URL đơn đối tượng, có hiệu lực 5 phút. Các lần gọi Cloudflare REST bị từ chối trong lúc thiết lập; cấu hình cuối sử dụng URL ký S3.

- Chạy luồng với hai phiên Auth thật. Giảng viên tải GLB, lưu bản ghi, thay tệp và xóa tài nguyên. Sinh viên đọc và tải đúng nội dung GLB ở cả hai phiên bản.
- R2 trả HTTP 412 khi gửi lại PUT cho object đã tồn tại. R2 từ chối yêu cầu GET thiếu chữ ký. Preflight PUT chấp nhận origin `https://vtkh.cloud`.
- Edge trả HTTP 403 khi sinh viên yêu cầu xóa. Bản ghi đã xóa biến mất ở phiên sinh viên. Hai object của bài kiểm tra được đưa vào hàng dọn sau khi URL PUT hết hạn.
- Lịch `anatomar-r2-resource-cleanup` chạy mỗi hai phút. Cron báo `succeeded` và pg_net nhận HTTP 200. Tác vụ dùng token chỉ dành cho dọn tệp.
- Kiểm thử dịch vụ dữ liệu đạt 25/25 ca. Bộ kiểm thử Deno cho Edge đạt 2/2 ca.

## Lớp học Cloud và giáo trình cục bộ

Ngày 29-12-2026, Supabase production áp dụng `20261229035500_0007_managed_classroom.sql` và `20261229035501_0008_local_textbook_references.sql` sau dry run. Bản sao trước thay đổi bao gồm 34 bảng public và 549 hàng.

- Playwright với hai hồ sơ trình duyệt và hai tài khoản Supabase xác nhận tạo lớp, cấp mã, tham gia, giao bài, nộp bài, chấm 1/1 và thấy lại điểm sau tải lại. Kịch bản chạy từ frontend cục bộ gọi Supabase production.
- Sinh viên ngoài lớp nhận HTTP 404, tài khoản sinh viên tạo lớp bị HTTP 403, người chưa đăng nhập bị từ chối và PostgREST không trả hàng Cloud khi đọc bảng trực tiếp. Tải bài qua RPC không gửi đáp án; nộp lặp với lựa chọn khác giữ nguyên điểm đã lưu.
- PostgreSQL cục bộ chạy seed và ca kiểm thử SQL cho lớp học mới và tài nguyên R2. Kiểm thử dịch vụ Node.js 25/25, Playwright Local Demo 20/20 gồm Atlas/Tim/quiz 3D, hai kịch bản giao diện Cloud mô phỏng và RAG offline 50/50. Kiểm tra seed sinh từ `db.json` đạt 26 bảng, 539 hàng.
- Supabase giữ trích dẫn trong 9 phiên bản quiz và 9 phiên bản bộ thẻ. Truy vấn xác nhận không còn URL Drive cũ trong hai cột liên quan. PDF, chỉ mục FAISS, trích đoạn và báo cáo ingest được giữ trên máy. Bản offline tiếp tục hỗ trợ mở PDF khi tệp đã được đặt cục bộ.

## Nghiệm thu website và học liệu R2

- GitHub Pages phát hành commit `488f44b` từ `dev`. S01/S04 và T07/T10 trên tên miền demo vượt qua luồng lớp học hai vai trò, các ca từ chối và việc nộp lại. Hồi quy Local Demo qua HTTPS đạt 20/20, gồm Atlas, mô hình Tim và quiz 3D. Các lớp kiểm thử được dọn sau bài chạy. Bảy lớp dữ liệu mẫu trước đó vẫn còn. [Lần phát hành](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52444269017)
- Tài nguyên Tim `3af1d359-5979-4397-ad22-400ffbeb4389` và Tụy `12594fe4-4a64-4657-bae8-e6e40ca44eb8` chuyển từ `local_asset` sang `r2` qua Edge. Tài nguyên giữ nguyên tên, ID, organ, system, tác giả, nguồn và giấy phép. Tệp Tim 13.307.496 byte, SHA-256 `1c938bc772143a05f1ce69d34016c4bdf4d303960fa6f26d414c1d3f478f6e56`. Tệp Tụy 26.791.260 byte, SHA-256 `9d2c8e2f58437a716ad3fa8590e524a808da1604a07170a6bd6519d6fdbbc0e7`. [Nguồn Tim, CC BY 4.0](https://aizity.com/assets/free-3d-model-download/human-heart-cross-section-3d-model) · [Nguồn Tụy, CC0](https://grab3d.com/models/anatomy/pancreas/)
- Trình duyệt nhận đúng số byte qua GET R2 và dựng WebGL trong cả hai phiên S03/T09. CORS chấp nhận `https://vtkh.cloud`. R2 từ chối GET thiếu chữ ký và Edge từ chối đọc khi thiếu phiên. URL ký của mô hình Tim trả HTTP 403 sau 300 giây. URL mới cấp cho cùng người dùng trả HTTP 206 và đúng header GLB. Tài khoản di trú tạm được thu hồi. Supabase xác nhận hai tài nguyên R2, không còn tài khoản di trú hoặc lượt tải đang chờ.
- Trên website, HEAD cho PDF giáo trình, chỉ mục FAISS, metadata trích đoạn và báo cáo ingest trả HTTP 404. Tệp cục bộ giữ tại bản sao của nhóm. Lịch sử Git trước bản phát hành này vẫn còn.

## Ghi nhớ và tiến độ Cloud

- Áp dụng migration `20261229035502_0009_cloud_memory_progress.sql` sau khi SQL cục bộ qua kiểm thử sinh viên A/B, giảng viên và khách chưa đăng nhập.
- Playwright với frontend cục bộ và Supabase production xác nhận thao tác đánh dấu Tụy tồn tại khi tải lại, số cơ quan đã thuộc trong hệ Tiêu hóa đổi đúng trên hồ sơ trình duyệt thứ hai, rồi trả về giá trị ban đầu sau khi bỏ đánh dấu.
- Các kịch bản giao diện Cloud với API mô phỏng kiểm tra việc lưu/bỏ đánh dấu, xác nhận lại sau tải trang, điểm tự chấm và cách ly theo vai trò.
- GitHub Pages phát hành `f6ea7cd` từ `dev`. Kiểm thử lại trên tên miền demo đạt luồng đánh dấu Tụy và thay đổi chính xác bộ đếm qua hai hồ sơ. Lớp học hai vai trò, tệp Tim/Tụy ở hai vai trò, trích dẫn giáo trình và 20/20 ca Local Demo qua HTTPS đều đạt. RPC ghi nhớ từ chối ghi bằng tài khoản giảng viên và từ chối đọc khi chưa đăng nhập. Các bản ghi kiểm thử được dọn theo định danh đã tạo. [Phát hành](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52445022412) · [Hợp nhất main](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/17)
- Hai phiên Supabase gửi yêu cầu đánh dấu Tụy đồng thời cho cùng tài khoản thử nghiệm. Cả hai nhận trạng thái đã thuộc, bảng chỉ có một bản ghi. Lần đánh dấu lặp giữ nguyên thời điểm ghi, rồi bản ghi kiểm thử được dọn.

## Atlas, AR, thẻ và quản trị Cloud

Bản phát hành `e870fda` từ [PR 20](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/20) và [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52448756625). Sao lưu riêng trước thay đổi gồm 17 bảng nghiệp vụ, 406 hàng. Supabase áp dụng ba migration `20261229041910`, `20261229041911`, `20261229041912` và cập nhật hai Edge Function.

| Tệp chuyển mới | Byte | SHA-256 đối chiếu sau tải |
| --- | ---: | --- |
| Atlas nam | 7.614.076 | `25248bef02f0ca43eedbd25231f8b6f9681865a57016f9d5e352d407407336c7` |
| Atlas nữ | 8.134.732 | `2eee011f8cb7a189af0757f5e287754e84276dd084faeb2daca45572942f4ce2` |
| Não có hoạt ảnh | 28.030.004 | `b5864ea9e2c392889bd669f8037d8625d93160c3ff9d8aaca315904efb77e017` |
| Phổi có hoạt ảnh | 18.258.412 | `b71a4cc7cadf4ad46d6df90fff4988c5a9303b77e710f43ccf758eea82b81c7e` |
| Thận có hoạt ảnh | 19.907.428 | `7dc8e067e614f0c1b3cfd1970d0621c4422253c7a5d35119668680a50bc7c829` |
| Dạ dày có hoạt ảnh | 57.606.068 | `7963fac249910b9f96eff9e01be51239df3f3ea50c49d1532d3b3cd76c2fba66` |
| Hạ cơ hoành | 170.033 | `8045722cb6af048c03ced98ce2045d4aca778fe3eefd5a25e4e851a3982f71a3` |
| Nhu động | 47.893 | `d83bca99bfc0076ea389e72b9cac82828e4b98a402472afb6c044bb3893c5358` |
| Điện thế hoạt động | 2.082.962 | `d2ddf5008dbee926577f004eae99b2f5ee1f54c3e104ca056eab609cf9e78c30` |

Nguồn mô hình toàn thân ghi công DBCLS, HuBMAP, MakeHuman và Open Anatomy 3D. Các mô hình cơ quan giữ ghi công Grab3D; ba video chuyển định dạng giữ giấy phép và tác giả của tệp gốc, không có luồng âm thanh theo `ffprobe`. Tổng 11 học liệu đang công bố trên R2 gồm chín tệp mới và Tim/Tụy đã chuyển trước đó. [Nguồn Open Anatomy 3D](https://github.com/MervinR07/open-anatomy-3d/tree/c050aa7b1bc56ceed668199b01ea017341928d7b) · [Nguồn mô hình cơ quan](../README.md#mô-hình-cơ-quan-và-nguồn-tài-nguyên) · [Nguồn video](icon-animation-sources.md)

- PostgreSQL kiểm tra quyền của khách, sinh viên, giảng viên và quản trị viên. Policy sửa hồ sơ cũ gây lỗi đệ quy khi kiểm tra quyền quản trị đã được thay thế bằng điều kiện dựa trên ID hiện tại và quyền sửa riêng cột tên. Ca sinh viên tự nâng vai trò bị từ chối.
- Kịch bản Cloud trước triển khai giao diện chạy từ cục bộ với Supabase/R2 thật. Hai phiên đánh giá hai thẻ đồng thời giữ đủ cả hai kết quả. Phiên gửi ID thẻ không tồn tại bị từ chối. Bản nháp và bộ thẻ chờ duyệt được giữ ngoài danh mục sinh viên.
- Đối chứng không đăng nhập với Edge đã xác nhận đúng hai biến thể Atlas được ký, tham số mô hình bất kỳ bị chặn, quyền đọc kho học liệu thông thường và quyền gọi Edge quản trị vẫn yêu cầu đăng nhập.
- Bộ kiểm thử UI phát hiện thao tác thẻ thứ hai bị khóa sau lần lưu đầu. Sau bản sửa, `scripts/qa/cloud-flashcards.py` xác nhận lật, ghi hai lần liên tục và đọc lại sau tải trang.
- Nghiệm thu qua HTTPS xác nhận hai mẫu Atlas từ R2 có WebGL, chuyển mẫu, ghi công, Sơ đồ SVG và so sánh ở viewport 390 px. Trình xem AR nhận đúng URL ký và cung cấp xem 3D khi thiết bị không hỗ trợ AR. Cần kiểm tra camera và đặt mô hình trên thiết bị AR thật.
- Chromium trên website dựng WebGL cho Não, Phổi, Thận và Dạ dày từ R2 và tải metadata sau GET có Range của cả ba video. Giữ tên, ID hiện có và giấy phép. Các phần rời chưa rõ quyền tiếp tục nằm trong phạm vi bản mô phỏng.
- Website vượt qua luồng soạn nháp, gửi duyệt, quản trị duyệt, sinh viên lật/đánh giá hai thẻ, tải lại và kiểm tra hai lần ghi đồng thời. Sáu màn quản trị được mở bằng tài khoản thử, với thêm tài khoản Auth, đổi vai trò/vô hiệu hóa, danh mục, thư viện R2 và cấu hình công khai. Dữ liệu kiểm thử được dọn theo định danh riêng.
- HTTP HEAD trả 404 cho giáo trình, FAISS, metadata trích đoạn và báo cáo ingest trên bản phát hành. Tài liệu dẫn nguồn còn trong giao diện.
- Hồi quy đầy đủ trên bản HTTPS đạt 20/20 ca, gồm Atlas toàn thân, Tim và quiz dùng mô hình 3D. Bộ kiểm thử dịch vụ đạt 25/25.

## Bàn giao quiz Cloud · Kiểm thử cục bộ

Windows, Chrome `159.0.8154.113`, frontend phục vụ trên loopback. Bản kiểm thử gồm các thay đổi cục bộ trên `dev` sau `8c09de0`. PostgreSQL chạy trong PGlite với bảng và vai trò Auth thử nghiệm. Chromium dùng HTTP fixture cho Supabase và R2.

| Phạm vi | Kết quả | Bằng chứng |
| --- | --- | --- |
| Migration và seed PostgreSQL | 14 migration qua. Chạy lô seed bổ sung hai lần cho cùng số bản ghi. 5 bộ SQL qua, gồm ACL, phiên bản ghim, chấm điểm, lưu tiến độ, thẻ, quản trị và thư viện | [Ca SQL ngân hàng quiz](../supabase/tests/cloud_quiz_bank.sql) |
| Local Demo | 17/17 ca hồi quy và 3/3 ca 3D bổ sung. Cấu hình mặc định và nguồn `db.json` giữ nguyên | [Hồi quy local](../qa-artifacts/cloud-handover-acceptance-20261229-181413/report.json) · [3 ca 3D](../qa-artifacts/cloud-handover-local-3d-20261229-181624/report.json) |
| Cloud 360 px | 7/7 với WebGL phần mềm và 7/7 khi tắt WebGL. Đăng nhập, CRUD quiz, lựa chọn vùng SVG, kết quả và đổi nguồn hoạt động. Ở ca WebGL, trình xem nạp phần rời và nhận mã `aorta` từ phương án | [WebGL](../qa-artifacts/cloud-quiz-20261229-181744/report.json) · [Fallback](../qa-artifacts/cloud-quiz-20261229-181801/report.json) |
| Lớp, thẻ và thư viện | 3 kịch bản browser fixture qua, gồm tạo lớp/giao bài/nộp, ghi hai đánh giá thẻ và tải GLB riêng theo phiên | [Kịch bản lớp](../scripts/qa/cloud-classroom.py) · [Kịch bản thẻ](../scripts/qa/cloud-flashcards.py) · [Kịch bản tài nguyên](../scripts/qa/cloud-resources.py) |
| Dịch vụ và Edge | 25/25 ca Node. Hai ca Deno qua, gồm từ chối token không có quyền, từ chối SVG sai checksum và ký đọc sau khi xác minh. Dry run 10/10 tệp khớp SHA-256 | [Kiểm thử Edge](../supabase/functions/r2-resource-signer/signer_test.ts) · [Lệnh dry run](r2-supabase-setup.md#73-phát-hành-svg-và-kiểm-tra-nguồn-cloud) |
| Hosted Supabase và R2 | Chưa chạy cho lô này theo phạm vi kiểm thử cục bộ | [Trình tự phát hành](r2-supabase-setup.md#7-bàn-giao-ngân-hàng-quiz-và-seed-cloud) |

Lần chạy browser đồng thời đầu tiên gặp lỗi máy chủ loopback. Một lượt khác hết thời gian chờ sự kiện tải toàn trang. Chạy tuần tự với hàng đợi kết nối lớn hơn và chờ DOM cùng trạng thái giao diện đã xử lý các lỗi đó. Báo cáo JSON và ảnh trong `qa-artifacts/` được lưu cục bộ.

## Mở rộng dữ liệu lớp Cloud mẫu

Ngày 29-12-2026, kiểm tra trên PostgreSQL cục bộ qua PGlite. Đã áp dụng đủ 14 migration, nạp seed cũ hai tài khoản, sau đó nạp seed mới hai lần. Hai bài giao cũ giữ ngày bắt đầu và hạn nộp. Dấu ghi nhớ mà người học đã bỏ vẫn ở trạng thái bỏ dấu sau lần nạp lại. Gọi API Auth mô phỏng xác nhận tạo thêm 25 tài khoản, tái sử dụng khi chạy lặp và dừng nếu email đã thuộc tài khoản ngoài lô seed. [Ca SQL phân quyền và tiến độ](../supabase/tests/cloud_demo_roster.sql)

| Vai trò | Bằng chứng trên Chromium ở 360 px |
| --- | --- |
| Giảng viên 1 | 2 lớp phụ trách và 20 lượt đã nộp |
| Giảng viên 2 | 2 lớp phụ trách và 15 lượt đã nộp |
| Giảng viên 3 | 1 lớp phụ trách và 10 lượt đã nộp |
| Sinh viên mẫu 1 | Đã nộp 4/6 bài và thuộc 9/11 thẻ tổng hợp |
| Sinh viên mẫu 2 | Đã nộp 2/6 bài và thuộc 2/11 thẻ tổng hợp |
| Sinh viên mẫu 3 | Đã nộp 0/3 bài, tiến độ ghi nhớ và ôn thẻ đều bằng 0 |

Các phiên trình duyệt đọc RPC của cơ sở dữ liệu cục bộ đã nạp seed. Đăng nhập của bản xem trước dùng Auth mô phỏng. Sáu ca trình duyệt qua và không tràn chiều ngang ở 360 px. Chưa áp dụng lô này lên Supabase hosted. [Báo cáo và ảnh cục bộ](../qa-artifacts/cloud-demo-roster-20261229-210151/report.json)

## Chỉ mục RAG trên R2 · Kiểm thử cục bộ

Ngày 29-12-2026, mã thay đổi cục bộ trên nhánh `dev` sau `7eee89a`. Dùng hai PDF kiểm thử tự tạo, model `multilingual-e5-base` chạy CPU và FAISS thật. R2, Supabase Auth và phản hồi Gemini dùng fixture.

| Phạm vi | Kết quả | Bằng chứng |
| --- | --- | --- |
| Backend | 55/55 ca. Kiểm tra SHA-256 trước khi mở FAISS, từ chối chỉ mục hỏng, phát hành lại với PUT có điều kiện, chặn chỉ mục giáo trình mặc định và từ chối cấu hình đồng thời hai kho | [Bộ kiểm tra artifact](../rag/tests/test_artifacts.py) |
| Nâng cấp và quay về bản cũ | Ba lượt v1 → v2 → v1 qua. Mỗi lượt đọc đúng mã bản, trả nguồn đúng tài liệu và trang PDF 1. Tiền kiểm CORS trả 200. Hỏi thiếu phiên trả 401 | [Kết quả API](../qa-artifacts/rag-r2-20261229/api-results.json) |
| Gói Docker | Giải được bộ dependency cho Linux x86-64 và Python 3.12 với Torch CPU. Khởi chạy Uvicorn cục bộ từ các tệp trong gói, `/api/rag/ready` trả 200. Máy Windows chưa có Docker để build ảnh | [Kết quả khởi chạy](../qa-artifacts/rag-r2-20261229/bundle-results.json) |
| S01 Bản Cloud | 6 ca kiểm tra bằng Edge Chromium ở 360 × 800 px. Đăng nhập, mở bằng bàn phím, gửi câu hỏi và xem trích dẫn. URL QA do localStorage chỉnh không nhận token. Đăng xuất dọn phiên và nút hỏi đáp | [Báo cáo trình duyệt](../qa-artifacts/rag-r2-20261229/browser-results.json) · [Ảnh](../qa-artifacts/rag-r2-20261229/student-cloud-rag.png) |
| Dịch vụ web | 25/25 ca Node qua. Bốn module JavaScript thay đổi qua kiểm tra cú pháp | [Kiểm thử dịch vụ](../scripts/db/test-services.mjs) |

Tiến trình Windows đạt đỉnh 2.270 MiB RAM trong lượt thử nhỏ. Số đo này dùng để chọn cấu hình thử ban đầu. Kiểm thử tải theo quy mô lớp, build và deploy Docker, ghi bucket thật và hỏi đáp Gemini thật vẫn chờ môi trường hosted.

## RAG website · Nghiệm thu API hosted

Ngày 29-12-2026, Edge Function `rag-api` đã nạp 221 mục danh mục công khai và kiểm tra sẵn sàng trả HTTP 200. Gemini thật trả lời câu hỏi về vị trí của Tim trong Bản Demo, câu hỏi tiếp nối về chức năng của Tim và câu hỏi vị trí Thận từ phiên sinh viên Cloud thật. Câu hỏi thể thao nhận phản hồi thiếu căn cứ. [Kết quả API](../qa-artifacts/rag-live-20261229/api.json)

API từ chối origin khác và yêu cầu Cloud thiếu phiên. Hạn mức hai chế độ được kiểm thử cục bộ với PostgreSQL qua PGlite. Trên dự án hosted, quyền thực thi RPC hạn mức chỉ cấp cho service role. Hồ sơ và tài khoản kiểm thử tạm đã được dọn sau lượt gọi API. [Bộ kiểm thử Edge](../supabase/functions/rag-api/handler_test.ts)

## Supabase Auth và lưu dữ liệu theo tài khoản

Ngày 31-12-2026, kiểm thử trên bản ứng viên kết nối Supabase production. Site URL là `https://vtkh.cloud/cse122-anatomar-team404/`. Hai đích trong email đã được đối chiếu là `pages/login.html` và `pages/forgot-password.html`. Supabase bật xác minh email và đặt khoảng chờ gửi tối thiểu 60 giây.

| Ca kiểm tra | Kết quả trên bản ứng viên |
| --- | --- |
| X03 → xác minh → X02 | Hộp Gmail thử nghiệm ngoài nhóm Supabase nhận thư qua miền gửi `anatomar.vtkh.cloud`. Trước xác minh, đăng nhập bị từ chối. Liên kết mở X02, giao diện thông báo đã xác minh và dọn thông tin xác thực khỏi URL. Đăng nhập thành công với vai trò Sinh viên. |
| Gửi lại xác minh | Gửi ngay trong khoảng chờ nhận HTTP 429 và thông báo tiếng Việt. Supabase chấp nhận yêu cầu sau khoảng chờ. |
| X04 → đặt lại → X02 | Email mở X04. Mật khẩu cũ bị từ chối, mật khẩu mới đăng nhập được. Mở lại liên kết đã dùng hiển thị lỗi và biểu mẫu yêu cầu email mới. |
| Vai trò | Hồ sơ tạo từ Auth nhận Sinh viên kể cả khi metadata có vai trò khác. Sinh viên bị từ chối khi mở trang giảng viên hoặc quản trị. Giảng viên mở đúng khu vực lớp học và bị từ chối ở trang quản trị. Tài khoản quản trị tạm đã mở được A01 và được dọn sau khi kiểm tra. |
| Ghi bền | Hồ sơ và tùy chọn giảm chuyển động tải lại từ Supabase khi đăng nhập trong phiên trình duyệt mới. Ghi chú qua S03 tạo, sửa, đọc lại trong phiên mới và xóa được. Thi thử qua S04 lưu đáp án giữa hai phiên, nộp và hiển thị kết quả. |
| Lớp và hỏi đáp | Giảng viên tạo lớp và cập nhật mô tả. Sinh viên dùng mã tham gia, gửi câu hỏi về cơ quan. Giảng viên xem tiến độ lớp, trả lời và ghim FAQ. Sinh viên thấy câu trả lời và thông báo. |

Chế độ Demo dùng dữ liệu trình duyệt khi người dùng chọn `?source=demo`. Tiến độ đã lưu trong Supabase đi theo hồ sơ đã liên kết Auth. Dữ liệu Demo từng lưu trong trình duyệt cần quy trình nhập riêng nếu nhóm muốn chuyển. Thi thử Cloud dùng câu hỏi chữ đã xuất bản. Giáo trình và chỉ mục riêng tư tiếp tục lưu trên máy.

### Kiểm thử sau phát hành trên vtkh.cloud

Ngày 31-12-2026, GitHub Pages đã phục vụ mã frontend tại `4711dd1`. Playwright Chromium chạy trực tiếp trên website với kết nối Supabase production và không thay nội dung frontend. [Lần triển khai](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52991333859).

- Một địa chỉ Gmail thử nghiệm ngoài nhóm nhận email xác minh và đặt lại mật khẩu. Hai liên kết mở đúng trang, xóa thông tin xác thực khỏi thanh địa chỉ và hoàn tất luồng. Mật khẩu cũ bị từ chối. Liên kết đã dùng mở biểu mẫu xin email mới.
- Xác minh cả ba vai trò qua đăng nhập. Sinh viên và giảng viên bị từ chối ở các trang ngoài phạm vi quyền. Kiểm tra quản trị bằng tài khoản được cấp quyền riêng cho QA.
- Trên phiên trình duyệt mới, tên hiển thị, cài đặt giảm chuyển động, ghi chú, dấu ôn lại và đáp án thi thử được tải lại. Xóa ghi chú, nộp thi thử, sửa mô tả lớp, nhận câu trả lời và lưu trạng thái đã đọc đều được kiểm tra.
- Sau khi dọn dữ liệu thử, đối chiếu số dòng và dấu kiểm dữ liệu trước/sau cho sáu tập dữ liệu hiện có. Hồ sơ và liên kết Auth 21, thành viên lớp 12, tiến độ nhiệm vụ 15, dấu ghi nhớ 7, lượt làm quiz 12 và lịch sử ôn thẻ 11 đều khớp.

## AnatomAR v1.0 · Nghiệm thu giao diện và Cloud

### So sánh giao diện

- Demo tham chiếu 0390037, bản production trước thay đổi 3d0974b. Chromium chạy ở 1440 × 920 và 390 × 844. Demo và bản ứng viên có sidebar. Production trước thay đổi thiếu sidebar và nút thu gọn ở dashboard Sinh viên.
- Đã kiểm tra thu gọn và mở lại bằng nút trên desktop. Menu ở 390 px mở được và đóng bằng Escape. Hai kích thước không bị tràn ngang ở dashboard đã kiểm tra. Ảnh chụp so sánh ở thư mục QA cục bộ.
- Giao diện Atlas 3D, trình chiếu và biểu mẫu dùng lại thành phần hiện có. Mô hình Tim nguyên vẹn tiếp tục được dùng theo giấy phép đã ghi. Các GLB bộ phận Tim chưa xác nhận quyền ở ngoài phạm vi phát hành.

### Kiểm thử tích hợp

- Đã áp dụng schema trên PostgreSQL 18 cô lập. Playwright chạy qua PostgREST 18 với cùng hợp đồng REST và JWT thử nghiệm. Phiên JWT ở staging chỉ dùng cho fixture. Supabase Auth hosted được kiểm tra riêng.
- Giảng viên tạo lớp, sinh viên vào bằng mã, giảng viên thêm và gỡ thành viên, dữ liệu hiển thị đúng sau tải lại.
- Giảng viên soạn bài cơ quan, quiz và thẻ. Quản trị viên mở thống kê, duyệt từng phiên bản và từ chối khu vực quản trị đối với sinh viên.
- Giảng viên tạo nhiệm vụ có bài đọc Atlas, quiz và thẻ theo phiên bản. Sinh viên xác nhận đọc, chọn đáp án và đăng nhập lại trong một phiên trình duyệt mới. Đáp án còn nguyên. Sinh viên nộp bài, đánh giá thẻ và giảng viên thấy tiến độ 3/3.
- Giảng viên lưu góc nhìn trình chiếu vào PostgreSQL và mở lại sau khi tải trang. Luồng làm mới phiên thử bằng Supabase thật thực hiện đúng một yêu cầu cấp token mới.
- Kiểm tra RLS khi đang đăng nhập qua vai trò kiểm thử. Sinh viên B không đọc hoặc ghi được ghi chú riêng của A. Sinh viên không đổi được vai trò hoặc ghi trực tiếp vào lượt làm bài. Giảng viên ngoài lớp không đọc được danh sách thành viên. Fixture được rollback.
- Chạy bộ kiểm thử dịch vụ 26/26 và kiểm tra cú pháp JavaScript. Bản sao công khai PostgreSQL trước migration lưu ngoài Git, quyền truy cập tệp 600.

Chưa dùng minh chứng staging để đánh dấu kiểm thử production. Kiểm thử Firefox, WebKit và AR trên thiết bị vật lý cần ghi riêng theo môi trường.

### Nghiệm thu production v1.0

GitHub Pages đã phục vụ commit `a7b2f46` trên vtkh.cloud. Nội dung JavaScript kiểm tra được khớp với commit. Dữ liệu seed thô và GLB bộ phận Tim ngoài phạm vi cấp phép trả HTTP 404. [Lần triển khai](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52997623494).

| Ca | Môi trường | Kết quả |
| --- | --- | --- |
| Đăng ký và khôi phục | vtkh.cloud, Supabase Auth, Resend | Gmail ngoài nhóm nhận thư thật. Liên kết xác minh và khôi phục mở đúng hai callback. Mật khẩu mới đăng nhập thành công. Mật khẩu cũ và liên kết đã dùng bị từ chối. |
| Sinh viên và giảng viên | vtkh.cloud, PostgreSQL hosted | Giảng viên tạo lớp và giao quiz. Sinh viên mới tham gia, lưu đáp án và ghi chú, đăng nhập lại ở context khác, nộp bài. Giảng viên đọc được tiến độ. Đã thu hồi tài khoản và lớp chỉ dùng cho kiểm thử. |
| Quản trị | vtkh.cloud, Supabase Auth | Tài khoản được cấp riêng mở được sáu trang quản trị. Sinh viên không mở được trang quản trị. Metadata đăng ký không thay đổi vai trò mặc định. Đã dọn tài khoản quản trị thử. |
| Đường dẫn và giao diện | Chromium, desktop và giả lập mobile | 8 đường vào khách/tài khoản, 10 trang Sinh viên, 9 trang Giảng viên và 6 trang Quản trị đã được mở. Đã kiểm tra sidebar trên desktop và menu điều hướng ở 390 px. |
| Atlas và trợ lý | R2 và Edge Function hosted | Hai URL ký trả byte GLB và Chromium mở được điều khiển WebGL khi đổi mẫu. Trợ lý trả lời qua phiên Supabase và trả nguồn danh mục. |
| Dữ liệu | PostgreSQL hosted và bản sao lưu đã phục hồi cục bộ | Đã kiểm tra 21 hồ sơ cũ, 12 thành viên lớp, 15 bản ghi tiến độ, 12 lượt quiz, 7 dấu ghi nhớ và 11 lượt ôn thẻ. Dữ liệu đối chiếu khớp. Đã nạp 27 tài khoản mẫu có liên kết Auth, gồm 3 giảng viên và 24 sinh viên. |

Chưa kiểm tra AR trên thiết bị vật lý, Firefox hoặc WebKit. Các tệp bộ phận Tim chờ xác nhận quyền, và giáo trình được mở từ tệp trên thiết bị người dùng. Các video OBS và minh chứng phân công là phần thành viên nhóm cần tự thực hiện theo yêu cầu học phần.

## Phát hành 13 mesh minh họa Tim

Nhóm xác nhận tạo bộ mesh minh họa với ChatGPT và cho phép công bố trong AnatomAR. Áp dụng migration `20261231160031_0031_curated_heart_meshes.sql` trên Supabase và phát hành manifest mới của `r2-resource-signer`. Bộ dữ liệu có 13 bản ghi `asset.heart-part.*` với `r2_key` và `r2_sha256`.

| Ca | Môi trường | Kết quả |
| --- | --- | --- |
| 13 GLB với HTTP, định dạng, byte và SHA-256 | R2 thật, origin `vtkh.cloud` | Đạt 13/13. Tổng dung lượng 14.355.620 byte. Yêu cầu trực tiếp thiếu chữ ký bị từ chối. |
| Chọn Van ba lá, trở về 0%, tải lại khi signer lỗi | Chromium với frontend ứng viên và Supabase/R2 thật. Mô phỏng một lỗi signer | Đạt. Tăng lại mức phân tách tải đủ 13 GLB. |
| Hồi quy dịch vụ, seed, quyền ký và xác minh tệp | Node và Deno | Đạt 26/26 ca Node, 2/2 ca Deno, kiểm tra seed và RLS đạt. |

GitHub Pages đã phát hành `24bd7d8` từ `dev`. Sáu mô-đun JavaScript phục vụ trên vtkh.cloud khớp từng byte với Git. Đường dẫn tĩnh của mesh Van ba lá, PDF giáo trình và `db.json` trả HTTP 404. [Bản triển khai GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53000285360).

- P02, Edge Chromium 1440 × 1024 trên vtkh.cloud. Mức 0% hiển thị Tim nguyên vẹn và quan sát được chuyển động khi bật hoạt ảnh. Mức 55% gửi 13 yêu cầu ký và tải 13 GLB thực tế từ R2. Chọn Van ba lá hiện vị trí và vai trò, sau đó trở về 0%. [Ảnh chụp QA cục bộ](../qa-artifacts/heart-mesh-20261231/heart-public.png).
- S03, Edge Chromium 412 × 915 trên vtkh.cloud. Sinh viên đăng nhập Supabase, mở «Mặt cắt tim có hoạt ảnh», tải đủ 13 GLB khi phân tách, chọn Van ba lá rồi trở về 0%.
- T08, Edge Chromium trên vtkh.cloud. Giảng viên mở trình soạn câu hỏi, chọn dạng Định vị 3D, chọn Tim và thấy đủ 13 bộ phận. Chọn Van động mạch chủ điền đúng nhãn đáp án. Đóng biểu mẫu sau khi thử.
- Lượt đầu sau phát hành chưa hiện canvas trong thời hạn kiểm thử 45 giây. Lượt chạy lại trên website dùng tài nguyên thật và đạt đủ ba ca trên. AR và trình duyệt trên thiết bị vật lý nằm ngoài lượt kiểm thử này.

## Nghiệm thu khôi phục Atlas và giáo trình

Tham chiếu `0390037` với snapshot đã dùng cho demo 31/12. Baseline được chạy qua Edge Chromium trên máy. Đã đối chiếu Tim trên SVG, các liên kết học liệu, Bài 20 tại PDF 214 và mục lục. Dữ liệu Supabase production được sao lưu ngoài Git trước thay đổi. [Ma trận chức năng](feature-parity-matrix.md).

| Kịch bản | Kết quả trước triển khai |
| --- | --- |
| A · Atlas và học liệu Tim | Thao tác chọn Tim trên SVG, hiện mô tả, ảnh 2D và bộ phân tách GLB trên staging. PDF TA2 trả nội dung PDF hợp lệ và mở tại trang nguồn do nguồn chặn nhúng. |
| B · Trình đọc | Kiểm tra bản PDF 516 trang, nhảy tới 214, chuyển trang, tìm mục lục và đọc lại ghi chú qua phiên mới. Tệp thử phục vụ qua fixture trên máy. |
| C · Nhiệm vụ giáo trình | Tạo nhiệm vụ Bài 20, mở đúng trang PDF, ghi nhận đã mở, xác nhận đã đọc và giảng viên thấy 1/1. |
| D · Các đích nhiệm vụ | Đã mở trực tiếp các mục Atlas, lý thuyết, ảnh, PDF, mô hình, quiz và thẻ. |
| E · Giảng dạy | Đã tải thử hai GLB qua vé staging, lưu metadata mesh, xem trước và duyệt, tải mô hình từ R2, phát hoạt ảnh, phân tách, đố nhanh, công bố đáp án và lưu góc nhìn. |
| F · Học tập | Quiz 3D Tim và thi thử đã chạy. Kiểm tra lưu đáp án, chấm điểm, ghi chú theo tài khoản, đánh giá thẻ và chế độ chỉ thẻ đến hạn. |
| G · Nhiều tài khoản | Giảng viên tạo lớp, sinh viên gia nhập, giảng viên quản lý thành viên, giao phiên bản và thấy tiến độ. Hồ sơ ôn và ghi chú được đọc lại từ phiên trình duyệt khác. |
| H · Auth | Dùng Gmail thử nghiệm nhận thư qua Resend trên vtkh.cloud, đối chiếu đúng hai callback, chặn đăng nhập trước xác minh, thử giới hạn gửi, đặt lại mật khẩu thành công. Dọn tài khoản thử sau khi xác minh. |
| I · Quyền | Đã thử khách, sinh viên trong/ngoài lớp, giảng viên và quản trị. Ghi chú riêng, giáo trình và mesh theo lớp có bài kiểm thử quyền. |
| J · Giao diện | 72 lượt mở trang desktop/mobile, không có lỗi JavaScript trong lượt đo. Tùy chọn tối/sáng được kiểm tra qua hai phiên đăng nhập. |

Kiểm tra tự động 26/26 ca Node và 2/2 ca Deno. Hai bộ kịch bản RLS SQL qua trên PostgreSQL cô lập. Ảnh chụp nằm trong [thư mục QA cục bộ](../qa-artifacts/parity-20270101/). Lượt kiểm thử 3D dùng Edge Chromium 159 ở chế độ giả lập viewport, không dùng thiết bị AR vật lý.


### Website thực · Bản khôi phục chính

Lượt phát hành `e22f1f1` đã phục vụ đúng 8/8 tệp so với Git. Đường dẫn tĩnh cũ của giáo trình trả 404. Trình đọc sau đăng nhập nhận bản PDF R2 đúng 516 trang, byte khớp bản nhóm xác nhận. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53066222844).

- Dùng Edge Chromium điều hướng SVG hệ tuần hoàn, chọn Tim, mở ảnh 2D, tách bộ phận mô hình R2 và chọn Van động mạch chủ. Đọc Bài 20 từ trang 214, chuyển 215 và thấy liên kết quiz của bài.
- Giảng viên tạo lớp và giao Bài 20. Sinh viên tham gia, mở PDF và xác nhận. Giảng viên và phiên sinh viên mới đều thấy 1/1. Lớp và nhiệm vụ kiểm thử đã được dọn, đối chiếu còn 0 bản ghi theo ID dùng riêng cho ca này.
- Đăng ký và đặt lại mật khẩu nhận email ở hộp thư ngoài nhóm. Đã kiểm tra hạn mức, vai trò sinh viên, mật khẩu cũ và mới. Tài khoản kiểm thử đã được dọn. Chatbot trên website nhận phản hồi HTTP 200.

### Kiểm thử bổ sung đề xuất và sổ tay

- Staging PostgreSQL/PostgREST kiểm tra gửi yêu cầu từ S03, mở lại ở S01, điền trước cơ quan từ SVG, người khác không đọc được yêu cầu, giảng viên phụ trách gửi phản hồi và sinh viên thấy phản hồi qua phiên mới. API từ chối hệ và cơ quan sai, chặn người khác vai trò và trả yêu cầu đang xử lý khi gửi trùng. Luồng đề xuất của khách vẫn chạy.
- Sổ tay mở từ trình đọc PDF ở đúng mục. Ghi chú có cờ xuất hiện trong bộ lọc cần ôn và nhóm giáo trình. Bỏ cờ rồi mở phiên mới vẫn thấy ghi chú. Xóa có xác nhận, tải lại thấy bản ghi đã được xóa.


### Website thực · Đề xuất và sổ tay

[GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53067261882) đã phát hành `3bc6389` từ [PR 38](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/38). Xác minh 7/7 tệp JavaScript đúng bản phát hành. Migration hosted `20270101010036_0036_student_topic_suggestions.sql` đã áp dụng.

| Phạm vi | Kết quả |
| --- | --- |
| Đề xuất Atlas · Edge Chromium | Tạo từ bài Tim. Bảng `topic_suggestions` có đúng dòng, đúng cơ quan và trạng thái chờ. Phiên sinh viên mới mở dashboard và thấy đề xuất. Đã dọn đề xuất và thông báo kiểm thử, còn 0 dòng theo ID thử. |
| Sổ tay · Edge Chromium | Ghi chú từ PDF, lọc mục cần ôn, bỏ cờ, mở lại ở phiên khác và xóa. Truy vấn bằng phiên sinh viên xác nhận bản ghi thử đã được xóa. |
| Firefox | Đăng nhập, chọn Tim trên SVG, tải ảnh Tim, điều khiển trang PDF 214–215 và mở sổ tay đạt. |
| Hồi quy sau cập nhật · Staging | 72/72 lượt mở 36 tuyến ở desktop/mobile, 0 lỗi JavaScript. Hai kịch bản SQL RLS/giáo trình qua. Node 26/26. |
| Nội dung sẵn trên hosted | 45 mục giáo trình, 11 hệ công khai, 13 GLB bộ phận Tim, 17 nhiệm vụ, 15 bộ thẻ và 41 quiz đã công bố tại thời điểm đối chiếu. |

Bản phát hành được kiểm thử qua URL công khai sau từng lượt triển khai. Thao tác AR vật lý, tài liệu minh chứng Figma/Trello và OBS sinh viên tự giải thích, làm lại cần kiểm chứng trực tiếp. Phạm vi T11 trong lượt này gồm nhận đề xuất, trả lời và sinh viên đọc lại.


### Đề xuất học liệu · Liên kết và bàn giao

Staging kiểm tra T11 và A05 trên PostgreSQL qua PostgREST. Giảng viên tiếp nhận, liên kết bản nháp, quản trị duyệt và sinh viên mở đúng bài từ yêu cầu đã hoàn thành. Kiểm tra sinh viên tự chuyển đề xuất bị từ chối, giảng viên không liên kết được học liệu người khác. Một đề xuất riêng được chuyển khỏi hàng đợi giảng viên và xuất hiện trong A05.


### Website thực · Luồng T11 và A05

Bản `c235578` từ [PR 39](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/39) đã phục vụ 5/5 tệp đối chiếu. Migration hosted `20270101010037_0037_suggestion_material_handoff.sql` đã áp dụng. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53068125756).

- Giảng viên dùng màn T11 tiếp nhận và liên kết bản nháp. Quản trị phê duyệt phiên bản. Sinh viên thấy hoàn thành và dùng liên kết mở đúng bài đã duyệt. Đề xuất khác được chuyển qua T11 và xuất hiện trong hàng đợi A05.
- Dữ liệu kiểm thử đã dọn xong. Đối chiếu còn 0 đề xuất, 0 thông báo, 0 bài, 0 phiên bản và 0 tài khoản quản trị thử theo các ID của lượt này.
- Firefox và WebKit trên bản phát hành đạt đăng nhập, SVG Tim, ảnh 2D, Bài 20 từ trang 214 sang 215 và lối mở sổ tay. Hồi quy staging của bản cuối đạt 72/72 lượt mở trang, 0 ngoại lệ JavaScript. Kiểm thử 3D và giao Bài 20 có bằng chứng Edge Chromium ở lượt khôi phục.


### S01 · Học liệu của lớp

Staging kiểm tra giảng viên tạo lớp và gửi duyệt bài theo lớp, quản trị công bố, sinh viên tham gia và mở kho của lớp. Bộ kiểm thử xác nhận bài được chọn mở đúng phiên bản, bảng nhiệm vụ lọc theo lớp, tài khoản ngoài lớp bị chặn ở cả API lẫn màn hình, lớp lưu trữ ẩn danh mục học liệu. Kho học liệu loại quiz được sinh từ bài giao để giữ bài làm của lớp trong mục nhiệm vụ.


### Website thực · Học liệu cấp theo lớp

Bản `04c0114` từ [PR 41](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/41) phục vụ 2/2 tệp JavaScript đã đối chiếu. Supabase hosted đã áp dụng migration `20270101010038_0038_student_class_library.sql`. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53068882186).

- Trên website thực qua Edge Chromium, giảng viên tạo lớp và soạn bài với phạm vi lớp. Quản trị duyệt. Sinh viên tham gia, dùng “Học liệu của lớp” trên S01 và mở đúng bài Tim. Khi giảng viên gỡ thành viên, cả API danh mục theo lớp và danh mục bài cơ quan đều không cấp bài này. Lớp, học liệu và tài khoản quản trị thử đã được dọn.
- Hồi quy staging 72/72 lượt với 36 tuyến ở hai viewport, không có ngoại lệ JavaScript. Bộ dịch vụ Node 26/26. Quyền thực tế và ca ngoài lớp được thử bằng phiên và bài riêng.


### T01, T04, T07 · Tổng quan, cảnh báo và báo cáo tiến độ

Đã thao tác trực tiếp trên snapshot `0390037` và website `04c0114` trước thay đổi. Bản demo có bộ lọc lớp, sinh viên, hệ và nhiệm vụ, trang chi tiết, mục câu thường sai và CSV có cột xác nhận bài đọc. Ở bản Cloud trước thay đổi, trang chỉ còn tổng hợp theo lớp và CSV ngắn.

Staging PostgreSQL/PostgREST xác nhận ba ca tích hợp. Giảng viên nhận cảnh báo khi quiz được 0 điểm hoặc nhiệm vụ tới hạn, gửi lời nhắc đúng người và lượt gửi trùng bị bỏ qua. Báo cáo và CSV áp dụng đúng bộ lọc, gồm trạng thái đã mở bài, đã xác nhận và kết quả quiz. Lớp lưu trữ giữ bản chốt. Bộ kiểm tra SQL xác nhận sinh viên và giảng viên ngoài lớp bị từ chối, đồng thời đánh dấu ghi nhớ thay đổi sau lưu trữ không làm đổi bản chốt. Hồi quy 72/72 lượt mở trang, 0 lỗi JavaScript. Node 26/26.

### Website thực · Báo cáo giảng viên

Bản `d189e27` từ [PR 43](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/43) phục vụ 5/5 tệp đối chiếu. Supabase đã áp dụng migration `20270101010039_0039_teacher_learning_report.sql`. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53070404751).

Trên website, giảng viên và sinh viên kiểm thử đã tạo và tham gia lớp, giao bài, nộp quiz với một câu sai, mở Bài 20 và xác nhận đã đọc. T01 hiển thị tiến độ lớp và cảnh báo. T04 hiển thị câu sai, cho xuất CSV theo hệ, nhiệm vụ và sinh viên, gửi lời nhắc trong ứng dụng và bỏ qua lần gửi lặp trong ngày. Sau lưu trữ, báo cáo của lớp giữ xác nhận 1/1 và có mốc chốt. Phiên sinh viên bị từ chối xem API báo cáo giảng viên. Đã xác nhận 0 lớp, bài giao, quiz, bản quiz, thông báo và báo cáo tạm của lượt kiểm thử.

Bản chốt được lưu từ thời điểm tính năng triển khai. Các lớp lưu trữ từ trước hiển thị dữ liệu còn trong hệ thống và có nhãn tương ứng. Ảnh đối chiếu ở [thư mục QA cục bộ](../qa-artifacts/parity-20270101/).


### T07 · Danh sách và năm tab chi tiết lớp

Trên snapshot `0390037`, đã mở bộ lọc lớp và năm tab Tổng quan, Thành viên, Nhiệm vụ, Học liệu, Tiến độ. Trên website trước thay đổi, URL `?class=…&tab=materials` quay lại danh sách và thiếu các tab.

Bản ứng viên trên staging đã tạo và sửa mô tả lớp, thêm/tìm/gỡ thành viên, theo dõi quyền ngoài lớp, mở bản xem trước học liệu được quản trị duyệt, hiển thị nhiệm vụ của đúng lớp, tải CSV và xem trạng thái lưu trữ ở phiên mobile độc lập. Hồi quy 72/72 lượt mở trang, 0 lỗi JavaScript. SQL xác nhận giảng viên ngoài lớp không đọc được metadata hoặc học liệu của lớp.

### Website thực · Quản lý lớp T07

Bản `d89fab4` từ [PR 45](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/45) phục vụ 5/5 tệp đối chiếu. Supabase đã áp dụng migration `20270101010040_0040_teacher_class_management.sql`. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53071230152).

Edge Chromium đã kiểm tra tạo và sửa mô tả lớp, mã tham gia, gỡ quyền sinh viên, mở đủ năm tab, xem trước học liệu được duyệt, xuất CSV và lọc lớp đã lưu trữ. Sau lưu trữ, sinh viên không còn nhận bài dành riêng cho lớp từ danh mục. Đã dọn lớp, học liệu, bản chốt và tài khoản quản trị kiểm thử. Kiểm tra staging ở 390 px qua phiên riêng, không tràn ngang ở chi tiết lớp.

### Đối chiếu tiếp theo · A01

Mở bảng điều khiển quản trị trên snapshot `0390037` và staging Cloud. Đã xác nhận hai vùng “Hoạt động gần đây” và “Độ phủ học liệu theo hệ” có trên baseline và thiếu ở bản Cloud trước thay đổi. Ảnh kiểm chứng lưu trong [thư mục QA cục bộ](../qa-artifacts/parity-20270101/).


### A01/A05 · Hoạt động quản trị, metadata và độ phủ

Đối chiếu Playwright xác nhận baseline có hoạt động gần đây và độ phủ theo hệ, còn bản Cloud trước thay đổi thiếu hai vùng này. Bản ứng viên dùng dữ liệu PostgreSQL/PostgREST để hiện hàng đợi, hoạt động đã xử lý, metadata thiếu và học liệu theo hệ.

Đã duyệt và từ chối hai bài ngay từ A01, mở lại phản hồi và vào độ phủ hệ tuần hoàn để mở phiên bản đã xuất bản. Đã kiểm tra mục metadata thiếu và API từ chối tài khoản sinh viên, giảng viên. Hồi quy 72/72 lượt mở trang, 0 lỗi JavaScript. Bộ dịch vụ Node và ca SQL quyền đã qua.

### Website thực · Bảng điều khiển quản trị

Bản `1e5a58c` từ [PR 47](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/47) phục vụ hai tệp JavaScript đối chiếu. Migration `20270101010041_0041_admin_dashboard_overview.sql` đã áp dụng. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53071908534).

Trên website, giảng viên gửi hai bài riêng và quản trị xử lý trực tiếp từ A01. Một bài được công bố, một bài bị từ chối. Cả hai xuất hiện ở Hoạt động gần đây. Bảng độ phủ hệ tuần hoàn mở được bản đã công bố và không liệt kê bản bị từ chối. Phiên sinh viên và giảng viên bị chặn ở các API quản trị. Đã xác nhận còn 0 tài khoản, bài, phiên bản và bản ghi duyệt theo ID kiểm thử.

### Đối chiếu tiếp theo · A04

Đã mở bản demo và Cloud staging bằng vai trò quản trị. Bản demo có nút Lưu trữ hoặc Khôi phục trên bản ghi, kèm cảnh báo tham chiếu khi lưu trữ. Cloud có trạng thái Lưu trữ trong biểu mẫu Sửa, nhưng hành động trực tiếp trên thẻ tài nguyên là Xóa. Đã mở rồi hủy hộp thoại, chưa thực hiện ghi. Cần khôi phục luồng lưu trữ/khôi phục có kiểm tra tham chiếu và xác minh tệp R2 còn nguyên. [Ảnh QA cục bộ](../qa-artifacts/parity-20270101/).

### Hồi quy ưu tiên sau phát hành 1e5a58c

Đã chạy lại trên Edge Chromium với hai phiên Supabase thật. SVG Tim mở ảnh và mô hình R2 phân tách, trình đọc mở Bài 20 tại trang PDF 214. Giảng viên dùng luồng T07 mới tạo lớp rồi giao bài. Sinh viên tham gia, mở PDF và xác nhận đã đọc. Giảng viên và một phiên sinh viên mới đều thấy 1/1. Đã dọn lớp và nhiệm vụ kiểm thử, còn 0 bản ghi theo ID của lượt này.
### A04 · Lưu trữ và khôi phục tài nguyên

Bản demo `0390037` cho phép lưu trữ và khôi phục tài nguyên, đồng thời chặn lưu trữ khi tài nguyên còn được tham chiếu. Trên bản Cloud `1e5a58c`, thẻ quản trị gọi thao tác xóa và đưa tệp vào hàng đợi dọn R2.

Staging đã kiểm tra hộp thoại xác nhận, thông báo khi học liệu còn tham chiếu, bộ lọc trạng thái và khôi phục từ URL của tài nguyên. Sinh viên bị từ chối ghi và mất quyền xem bản ghi lưu trữ. Ca SQL kiểm tra quyền giảng viên, liên kết qua mã Cloud hoặc mã danh mục, bộ mô hình, cấu hình công khai, phiên bản cũ và khôi phục đúng bản nháp hoặc trạng thái đã xuất bản. Thử hai thứ tự giao dịch đồng thời giữa tạo tham chiếu và lưu trữ đều giữ nguyên ràng buộc. Tệp vẫn ở trạng thái gắn với tài nguyên. Hồi quy 72/72 lượt mở trang, 0 lỗi JavaScript và 26/26 ca dịch vụ. Supabase chạy thử xác nhận chỉ có migration 0042 chờ áp dụng.

### Website thực · Lưu trữ và khôi phục tài nguyên

[PR 49](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/49) đã đưa `fc49186` lên vtkh.cloud. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53073058127) báo triển khai thành công và 2/2 tệp JavaScript trên website khớp Git. Supabase hosted áp dụng migration `20270101010042_0042_resource_archive.sql`.

Quản trị tải một ảnh QA qua giao diện, thử lưu trữ khi bài nháp đang tham chiếu và thấy lỗi. Sau khi gỡ bài thử, lưu trữ chuyển đúng trạng thái Supabase. Sinh viên bị chặn cấp URL ký, quản trị vẫn đọc được tệp R2. Phiên mobile độc lập thấy trạng thái lưu trữ và khôi phục được, sinh viên đọc lại được. SHA-256 của ảnh khớp tại cả ba lần đọc. Phiên bản cũ bị từ chối khi thử thay đổi. Ảnh QA và chứng cứ trình duyệt lưu ngoài Git.

Hồi quy trực tiếp đạt Atlas Tim, ảnh 2D, GLB tách bộ phận, PDF Bài 20 mở ở trang 214 và chuyển trang. Giảng viên tạo lớp và giao Bài 20, sinh viên xác nhận đọc. Cả giảng viên và phiên sinh viên mới thấy 1/1. Đã dọn lớp và nhiệm vụ thử.

### Đối chiếu tiếp theo · A03 và danh mục A04

Playwright mở chi tiết Hệ tuần hoàn trên baseline `0390037`, xem mục Đề mục và chủ đề, cơ quan Tim cùng tài nguyên. Trong Sửa hệ, baseline cho thêm cơ quan. Bản Cloud hiện có danh sách hệ, đề mục và biểu mẫu sửa cơ quan. Không tìm thấy hộp thoại chi tiết hoặc chỗ thêm cơ quan vào hệ.

Kiểm kê hosted cho thấy A04 còn 16 danh mục chưa xuất hiện qua bảng `resources`. Có 13 bộ phận Tim đã đưa lên R2, một SVG R2, một SVG cũ đã lưu trữ và một PDF TA2 liên kết nguồn với quyền theo lớp. Các đối tượng này vẫn thuộc danh mục Supabase. Cần bổ sung cách xem trong A04 mà vẫn giữ đúng quyền của từng mục.
### A03 · Chi tiết hệ, đề mục và cơ quan

Trên baseline `0390037`, quản trị mở chi tiết hệ tuần hoàn để xem đề mục, các cơ quan và học liệu của Tim. Bản Cloud trước thay đổi chỉ có danh sách và một biểu mẫu sửa cơ quan.

Staging khôi phục hộp thoại chi tiết với số liệu và bản xem tài nguyên. Ca tạo hệ riêng tư, thêm đề mục, thêm cơ quan, gắn đề mục, gỡ cơ quan khỏi hệ, lưu trữ và khôi phục đã đạt. Khi còn liên kết, hệ thống chặn lưu trữ cả hệ và đề mục. SQL xác minh không thể nối tài nguyên danh mục đang lưu trữ và lưu trữ một hệ sẽ ẩn hệ khỏi công khai. Đã chạy lại kiểm thử SQL A04 và phân quyền v1, 72/72 lượt mở trang và 26/26 ca dịch vụ.

### Website thực · Chi tiết hệ cơ quan

[PR 51](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/51) phát hành `7da0060`. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53074097590) báo thành công và tệp JavaScript trên vtkh.cloud khớp Git. Supabase hosted đã áp dụng migration `20270101010043_0043_taxonomy_archive.sql`.

Quản trị mở chi tiết Hệ tuần hoàn gồm các đề mục và tài nguyên Tim, sau đó tạo hệ riêng tư, đề mục và cơ quan thử. Kiểm tra gắn đề mục, chặn lưu trữ hai mục còn tham chiếu, gỡ cơ quan khỏi hệ, lưu trữ và khôi phục. Hộp thoại mở ở phiên mobile độc lập và không tràn ngang. Phiên sinh viên nhận trang 403 khi mở A03. Đã dọn danh mục và tài khoản thử. Tệp và tài khoản thử A04 cũng đã được xác minh đã dọn sau khi liên kết tải hết hạn.

### A04 · Danh mục mô hình và metadata

A04 ghép các dòng tài nguyên và danh mục từ Supabase theo mã liên kết. Kiểm kê trước thay đổi có 16 mục danh mục chưa xuất hiện trong thư viện. Tệp R2 tiếp tục mở qua signer, SVG đã lưu trữ vẫn hiện metadata, PDF TA2 hiện liên kết đến nguồn gốc và thông tin quyền. Bộ lọc quyền và liên kết trực tiếp từ A01 giữ đúng mục đang xem.

Staging kiểm tra GLB van động mạch chủ đã kết xuất từ R2, metadata tác giả và liên kết nguồn TA2, mã SVG đã lưu trữ, bộ lọc quyền và đường dẫn mở thư viện theo mã. Đã chạy lại luồng lưu trữ, từ chối khi còn tham chiếu và khôi phục tài nguyên đã đăng ký. Hồi quy đạt 72/72 lượt mở trang và 26/26 ca dịch vụ. Các mục chỉ có mã danh mục hiện có chế độ xem. Các thao tác ghi tiếp tục áp dụng cho tài nguyên đã đăng ký riêng trong bảng `resources`.

### Website thực · Danh mục và metadata A04

[PR 53](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/53) phát hành `6b313c7`. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53074765206) báo thành công. Đã đối chiếu 3/3 tệp JavaScript triển khai với Git.

A04 hiển thị 29 mục đúng theo phép kiểm kê hai bảng Supabase. Đã thao tác xem TA2 và thông tin quyền, lọc SVG lưu trữ, mở đúng mục qua mã danh mục, kết xuất mô hình van động mạch chủ từ R2 và ngăn tài khoản sinh viên mở A04. Tài khoản thử đã được dọn.

Trên cùng bản triển khai đã thử lại khám phá Tim từ Atlas, ảnh 2D, mô hình phân tách, PDF Bài 20 mở ở trang 214 và chuyển trang. Sau khi giao bài và xác nhận đọc, giảng viên và phiên sinh viên mới đều thấy 1/1. Đã xóa lớp và nhiệm vụ thử.

### A04 · Sửa metadata và xác nhận quyền

Đối chiếu biểu mẫu của snapshot `0390037` với bản ứng viên staging bằng Playwright. Đã mở biểu mẫu ở viewport 390 px, thử xác nhận khi thiếu nguồn, cập nhật nguồn và giấy phép, lọc lại trạng thái, lưu trữ và khôi phục danh mục, rồi đối chiếu metadata sau tải lại với PostgreSQL. Quản trị viên cập nhật metadata của dòng trong bảng đăng ký tài nguyên mà vẫn giữ vị trí tệp.

SQL kiểm tra quyền quản trị, từ chối sinh viên và giảng viên, URL có thông tin đăng nhập, thao tác sửa từ phiên bản cũ, an toàn của tệp đã ghim phiên bản và trạng thái chờ xác nhận khi thay tệp. Hồi quy đạt 72/72 lượt mở trang, 0 lỗi JavaScript và 26/26 ca dịch vụ. Chạy thử Supabase hosted chỉ liệt kê migration 0044. Đã lưu riêng ảnh đối chiếu, dữ liệu danh mục và định nghĩa ràng buộc trước migration.

### Website thực · Cập nhật quyền và metadata A04

[PR 55](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/55) phát hành `0cd76e9`. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53105884452) cung cấp 3/3 tệp JavaScript khớp Git. Migration Supabase `20270101010044_0044_library_metadata.sql` đã áp dụng. Đối chiếu snapshot trước và sau giữ nguyên ánh xạ Atlas, mã tệp R2, phiên bản, trạng thái và quyền công khai đang sử dụng.

Quản trị viên sửa metadata trong mục danh mục và tệp đăng ký thử. Ca thiếu nguồn bị từ chối. Sau khi sửa, hai phiên quản trị cùng xem được kết quả xác nhận. Lưu trữ và khôi phục danh mục hoạt động. Sinh viên bị chặn tại A04 và RPC. Đã xác nhận phần đầu GLB của Atlas nam, Atlas nữ, mẫu Tim và van động mạch chủ thực sự đọc được từ R2. Luồng học mở Tim và Bài 20 tại trang PDF 214, chuyển đến 215. Đã dọn bản ghi và tài khoản thử.

### A06 · Thứ tự và trạng thái cấu hình công khai

Đối chiếu trên trình duyệt với snapshot `0390037`. Bản demo có thứ tự, tóm tắt, đặt lại và xem chi tiết mẫu. Bản Cloud trước đợt này hiển thị danh sách chọn và nút lưu.

Staging đã xác minh thứ tự hai hệ mới trên trang chủ và trang Khách, trạng thái chưa lưu, đặt lại, xác nhận trước khi ghi và tài nguyên mẫu. Đã kiểm tra bỏ một hệ khỏi danh sách Khách trong khi danh mục học vẫn mở được hệ đó. SQL kiểm tra quyền quản trị, mục lưu trữ, phiên bản cũ, thứ tự lưu và dữ liệu công khai sau thay đổi. Hồi quy đạt 72/72 lượt mở trang và 26/26 ca dịch vụ.

### Website thực · Cấu hình công khai A06

[PR 57](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/57) phát hành `dcc7152`. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53106767242) báo thành công và 6/6 tệp frontend khớp Git. Supabase đã áp dụng migration `20270101010045_0045_public_settings_order.sql`.

Trên website, đã chọn thay đổi trong biểu mẫu mobile, hủy xác nhận, đặt lại và xem chi tiết tài nguyên. Gửi cấu hình đang dùng qua hộp thoại xác nhận đã cập nhật dấu thời gian Supabase. Danh sách hệ, cơ quan, tài nguyên và cờ hiển thị giữ nguyên giá trị trước thử nghiệm. Phiên Khách đọc đúng thứ tự sáu hệ đã lưu. Sinh viên vẫn mở được danh mục học đầy đủ và bị chặn khi vào A06. Tài khoản quản trị thử đã được dọn.

### Website thực · Quiz 3D và thi thử

Đã bắt đầu bộ Định vị cấu trúc Tim trên mô hình 3D bằng tài khoản sinh viên thử, xác nhận viewer kết xuất, lưu đáp án, tải lại trang và nộp đủ năm câu. Trang kết quả hiện từng câu và bản ghi Supabase có trạng thái đã nộp. Đã mở thi thử hệ tuần hoàn, chọn đáp án, đăng nhập phiên mobile độc lập, xem lại đáp án và đồng hồ, rồi nộp và mở kết quả. Đã dọn tài khoản và lượt làm thử.

### Đối chiếu tiếp theo · Lịch sử duyệt A05

Trình duyệt mở mục Lịch sử duyệt học liệu của snapshot `0390037`, gồm bộ lọc theo hệ, loại học liệu và quyết định. Trang Cloud hiện có bộ lọc trạng thái và chi tiết từng yêu cầu. Hai ảnh đối chiếu lưu ngoài Git. Luồng duyệt hoặc từ chối học liệu đã có bằng chứng ở các đợt trước. Cần khôi phục bộ lọc lịch sử và đối chiếu phiên bản ở A05.
### A05 · Lịch sử duyệt và đối chiếu phiên bản

Trên snapshot `0390037`, lịch sử duyệt có bộ lọc hệ, loại học liệu và quyết định. Bản Cloud trước thay đổi chỉ có lọc trạng thái. A05 lấy lịch sử, người xử lý, ngày quyết định, phản hồi và phiên bản đối chiếu từ Supabase. A01 dùng cùng dữ liệu khi mở một yêu cầu. Học liệu đang phát hành có mục xem riêng theo bộ lọc.

Staging đã kiểm tra bản bị từ chối đối chiếu bản 1 trong khi bản 3 đang xuất bản, nhiệm vụ còn mở dùng bản 1, loại trừ nhiệm vụ đã đóng, bản đã rút và lưu quyết định từ A01. Phiên quản trị trên điện thoại mở được lịch sử. Giảng viên và sinh viên bị chặn ở trang A05. Trình xem câu hỏi định vị 3D đã tải mô hình thật và hiển thị đáp án. SQL kiểm tra quyền của khách, sinh viên và giảng viên, bộ lọc loại học liệu, bản phát hành đầu tiên và thao tác xuất bản. Hồi quy đạt 72/72 lượt mở trang và 26/26 ca dịch vụ.

### Website thực · Lịch sử duyệt A05

Supabase hosted đã áp dụng migration 0046 sau bước chạy thử và sao lưu riêng định nghĩa RPC. Cả ba tệp JavaScript đã khớp commit triển khai `d7af948`. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53108069797).

Trên vtkh.cloud, quản trị viên mở lịch sử đã lọc, xem chênh lệch bản 1 và 2, thấy đúng một nhiệm vụ đang dùng bản đầu, xuất bản một bản thử từ A01 và mở lại được từ A05 trong phiên riêng. Đã kiểm tra màn hình hẹp, giảng viên và sinh viên bị chuyển sang trang 403, câu hỏi định vị 3D tải canvas và giữ đáp án đúng. Dữ liệu kiểm thử được dọn, truy vấn xác nhận không còn tài khoản, lớp, phiên bản hoặc yêu cầu thuộc fixture. Atlas Tim mở giáo trình R2 ở trang 214, tài liệu trả về định dạng PDF và chuyển được sang trang 215.

### Đối chiếu tiếp theo · Quản lý tài khoản A02

Đã mở snapshot `0390037` và bản Cloud bằng Playwright. Bản demo có bộ lọc vai trò và trạng thái, chi tiết tài khoản kèm lớp phụ trách và biểu mẫu tạo giảng viên. Bản Cloud có tìm kiếm và tạo sinh viên. Ảnh đối chiếu đã lưu trong thư mục QA cục bộ. Phần khôi phục tiếp tục tại nhánh `fix/anatomar-account-parity`.

### A02 · Chi tiết và thao tác với tài khoản

So sánh snapshot `0390037` và bản Cloud trong trình duyệt. Khôi phục bộ lọc, hộp thoại chi tiết, danh sách lớp đang phụ trách, vô hiệu hóa, kích hoạt lại và tạo giảng viên. Quyền của tài khoản được đọc từ hồ sơ Supabase. Biểu mẫu đăng ký công khai tiếp tục cấp vai trò sinh viên qua trigger Auth.

Trên staging, trình duyệt sử dụng Edge Function chạy bằng Deno với dữ liệu Auth thử và PostgreSQL. Đã tạo giảng viên, đăng nhập vào không gian giảng viên, kiểm tra lớp phụ trách, từ chối khóa giảng viên đang quản lý lớp mở, từ chối đăng nhập sau khi vô hiệu hóa, mở lại và đăng nhập lần nữa. Đã kiểm tra bộ lọc, chi tiết trên điện thoại, chặn sinh viên gọi API quản trị, từ chối tạo quản trị viên và email trùng. SQL kiểm tra trigger tạo hồ sơ cùng giao dịch, quyền từ metadata do người dùng gửi và việc tách hồ sơ mẫu khỏi tài khoản tự đăng ký. Hồi quy đạt 72/72 lượt mở trang và 26/26 ca dịch vụ.

Lượt chạy đầu trên vtkh.cloud trả trạng thái tạo thành công, nhưng hồ sơ mới vẫn mang vai trò sinh viên. Supabase Auth ghi metadata quản trị sau lệnh tạo người dùng trong cùng giao dịch. Staging ban đầu ghi cả hai trong một lệnh. Migration 0048 xử lý lần cập nhật metadata trong giao dịch khởi tạo. Edge Function đọc lại vai trò hồ sơ trước khi báo thành công. Staging đã chạy lại toàn bộ luồng với thứ tự hai lệnh như Auth thật. Test SQL bổ sung xác nhận cập nhật metadata ở giao dịch sau giữ quyền đang có. [Mã Supabase Auth](https://github.com/supabase/auth/blob/master/internal/api/admin.go).

### Website thực · Quản lý tài khoản A02

Đã triển khai Edge Function `anatomar-admin` và áp dụng migration 0047–0048. Qua HTTPS, quản trị viên tạo tài khoản giảng viên, lọc danh sách và xem lớp phụ trách trên điện thoại. Tài khoản mới đăng nhập vào không gian giảng viên. Sau khi lớp thử được gỡ, khóa tài khoản làm lượt đăng nhập bị từ chối. Kích hoạt lại cho phép đăng nhập ở phiên khác. Đã thử email trùng, chặn vai trò quản trị ở biểu mẫu tạo và chặn sinh viên gọi API quản trị. Đọc lại Supabase xác nhận hồ sơ và Auth của tài khoản thử đều nhận đúng quyền đã cấp. Đã dọn tài khoản và lớp thử. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53108868202).

### Website thực · Đọc giáo trình theo nhiệm vụ

Đã chạy lại trọn luồng trên vtkh.cloud bằng hai tài khoản Supabase riêng. Giảng viên tạo lớp, sinh viên vào lớp bằng mã, giảng viên giao Bài 20. Nhiệm vụ mở trình đọc giáo trình ở trang PDF 214. Yêu cầu từng phần đến R2 trả HTTP 206 và dữ liệu PDF đúng định dạng. Sau khi sinh viên xác nhận đã đọc, phiên đăng nhập sinh viên thứ hai và trang giảng viên cùng hiển thị hoàn thành 1/1. Đã dọn lớp, nhiệm vụ và hai tài khoản thử.

### T05, T09 · Xem trước bản nháp và giao từng tài nguyên

Trình duyệt xác nhận snapshot `0390037` có xem trước trước khi lưu và bộ lọc mô hình/tài nguyên bổ trợ trong kho. Bản Cloud trước thay đổi mở được trình chiếu của bản đã lưu và chỉ liệt kê bài, sơ đồ, quiz hoặc thẻ trong kho.

Staging PostgreSQL/PostgREST và Edge Chromium đã kiểm tra nhãn SVG chưa lưu, mở tệp GLB đang chọn, hiển thị mô tả mới của mesh và trả focus về nút xem trước. Yêu cầu xem trước không ghi bản nháp hoặc tải tệp lên R2. Kho lọc và mở từng tài nguyên, phân biệt tệp chỉ có trên bản nháp với tệp có thể giao. Khi chọn giao ảnh từ bản đã duyệt, biểu mẫu tự chọn lớp đủ quyền. Đổi sang lớp ngoài phạm vi bỏ lựa chọn này. Sinh viên mở đúng ảnh được giao.

SQL xác nhận kho chỉ hiện bài của giảng viên đang đăng nhập và từ chối sinh viên. Danh sách tài nguyên có thể giao dựa trên lựa chọn nhiệm vụ của bản đã xuất bản và lớp đang mở. Hồi quy đạt 72/72 lượt mở trang, 0 lỗi JavaScript và 26/26 ca dịch vụ. Supabase hosted chạy thử chỉ liệt kê migration 0049. Định nghĩa trước thay đổi đã được sao lưu riêng.

### Website thực · Xem trước Atlas và kho giảng viên

Bản `6bc5652` phục vụ đúng bốn tệp JavaScript thay đổi. Trên Edge Chromium ở 390 px, giảng viên mở nhãn SVG chưa lưu, xem mô hình GLB từ tệp đang chọn và đọc tên mesh vừa sửa. Sau khi đóng xem trước, bàn phím quay về nút mở. Supabase xác nhận chưa có bản nháp từ các lượt xem này.

T09 lọc được ảnh đính kèm và mở ảnh cụ thể. Tệp chỉ có trong bản nháp không hiện thao tác giao. Ảnh đã duyệt tự chọn lớp có quyền. Đổi sang lớp khác bỏ ảnh khỏi lựa chọn. Sau khi giao, PostgreSQL ghi đúng lớp, ID ảnh và ID bản xuất bản. Phiên sinh viên độc lập mở được ảnh từ nhiệm vụ. Đã dọn hai lớp, tài khoản và các bản ghi thử. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53110738325).

### T03, T08 · Gán cấu trúc và xem trước quiz, thẻ

Trình duyệt xác nhận hai trình soạn trong snapshot `0390037` có nút xem trước. T03 của bản demo cũng cho gán phương án trên mô hình. Bản Cloud trước thay đổi chỉ cho sửa biểu mẫu, chọn cấu trúc từ ô chọn và lưu hoặc gửi duyệt.

Staging Edge Chromium đã chọn trực tiếp một cấu trúc Tim trên canvas, gán đủ bốn cấu trúc khác nhau, xem mô hình và đáp án B trong bản xem trước, sau đó mới lưu quiz. Khi tắt WebGL, danh sách cấu trúc vẫn gán được vào phương án A. T08 xem được nội dung đang nhập ở cả hai mặt thẻ và chỉ ghi khi bấm lưu. Mô hình Tim dùng tệp từ R2. Harness staging đặt header CORS cho origin loopback để kiểm thử kết xuất. Hồi quy đạt 72/72 lượt mở trang và 26/26 ca dịch vụ.

### Website thực · Hồi quy quiz và thi thử của sinh viên

Sau khi bản `4f8937e` phát hành từ `dev`, một tài khoản Supabase thử đã làm lại quiz Tim 3D, tải lại giữ đáp án, nộp đủ câu và mở điểm. Thi thử khôi phục đáp án và đồng hồ qua một phiên mobile khác rồi nộp thành công. Các lượt làm và tài khoản thử đã được dọn. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53111535867).

### Website thực · Soạn quiz và thẻ

Ở lần chạy hai lượt kiểm thử Tim 3D song song, phiên Chromium của giảng viên bị sập trong lúc tải mô hình. Đã chạy lại tuần tự. Trên website chính thức, giảng viên bấm vào mô hình Tim, gán đủ bốn cấu trúc khác nhau, xem bộ câu hỏi cùng đáp án B và xem hai mặt thẻ trước khi lưu. Truy vấn Supabase xác nhận đúng bốn mã cấu trúc, đáp án B và nội dung cả hai mặt thẻ. Đã dọn bộ câu hỏi, bộ thẻ và tài khoản thử.

### Đối chiếu tiếp theo · Nhân bản bài cơ quan

Trên snapshot `0390037`, hộp thoại nhân bản bài cơ quan có ô chọn cơ quan đích trong cùng hệ và yêu cầu đích chưa có bài đang hoạt động. Hộp thoại Cloud chỉ có nút xác nhận. RPC hiện sao chép ID cơ quan nguồn. Khi khôi phục, cần kiểm tra thêm cách giữ tệp đính kèm và đặt lại mã cấu trúc theo cơ quan đích. Đã lưu ảnh hai hộp thoại sau khi mở trên trình duyệt. Bản ghi thử ở staging đã được dọn.

Truy vấn chỉ đọc trên Supabase hosted ghi nhận 5 bài cơ quan đang hoạt động, mỗi bài thuộc một cơ quan khác nhau. Quy tắc kiểm tra cơ quan đích cần giữ dữ liệu đã có và kiểm tra giao dịch đồng thời. Bộ kiểm tra GLB hiện ràng buộc tệp với cơ quan gốc và tài khoản tải lên. Các tệp được kế thừa cần được kiểm tra theo bài nguồn trước khi cho lưu lại bản sao.

### T09 · Nhân bản bài cơ quan

Snapshot `0390037` yêu cầu chọn cơ quan còn trống trong cùng hệ. Trên staging PostgreSQL/PostgREST, Edge Chromium ở 390 px hiển thị đúng các cơ quan có thể chọn, yêu cầu chọn đích và trả focus về nút mở khi hủy. Luồng nhân bản mở ngay bài mới trong trình soạn Atlas. Bản nháp giữ phạm vi lớp, ảnh đã gắn và các tệp GLB nguyên vẹn, bộ phận. Giảng viên chọn lại cấu trúc cho mesh, sửa tên bài, đăng nhập phiên độc lập để đọc lại, rồi gỡ riêng ảnh khỏi bản sao.

SQL kiểm tra cơ quan khác hệ, đích đã có bài, phiên bản cũ, yêu cầu lặp lại, tài khoản sai quyền, tệp GLB không thuộc bài nguồn và từ chối mã cấu trúc thuộc cơ quan gốc khi sửa bản sao. Hai giao dịch song song chỉ tạo được một bài đang hoạt động trên cùng cơ quan. Hồi quy đạt 72/72 lượt mở trang, 0 lỗi JavaScript và 26/26 ca dịch vụ. Kiểm tra Supabase hosted trước khi áp dụng ghi nhận không có cơ quan trùng bài đang hoạt động. Lệnh chạy thử liệt kê migration 0050.

Sau review Gemini, staging giả lập một lượt ghi thành công nhưng mất phản hồi. Gửi lại tới cùng cơ quan trả đúng ID đã tạo. Đổi sang cơ quan thứ hai trong hộp thoại dùng mã mới. SQL kiểm tra từ chối lệnh nhân bản cơ quan qua API cũ, kiểu JSON sai, tệp đính kèm trực tiếp chưa xuất bản và giữ dữ liệu nguồn. Đã dọn dữ liệu thử trên staging.

### Website thực · Nhân bản bài cơ quan

Sau migration `20270101010050`, bản Pages `072ffd9` từ [PR 68](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/68) phục vụ đúng ba tệp JavaScript đã thay đổi. Giảng viên dùng Edge Chromium 390 px tải một GLB thử lên R2, lập bản nháp, chọn cơ quan đích từ Kho học liệu rồi mở bản sao trong trình soạn Atlas. Trình duyệt đọc đúng nội dung nhị phân GLB qua URL ký cho phiên bản mới. Cấu trúc nguồn bị xóa trên bản sao. Sau khi gán cấu trúc đích và lưu, phiên đăng nhập độc lập đọc lại đúng tên, cơ quan đích và cấu trúc mới. Supabase xác nhận bản gốc giữ nguyên tệp và mã cấu trúc ban đầu. [GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53143393220).

Đã xóa các bản nháp, bản ghi đăng ký tài nguyên và tài khoản thử. Signer giữ yêu cầu dọn tệp đến khi URL tải lên hết hiệu lực. Quản trị viên chạy lại dọn dẹp, R2 trả thành công và Supabase xác nhận hàng đợi của tệp đã rỗng.

Ca Atlas ban đầu dừng sau 5 giây khi danh mục vẫn đang tải. Lượt chạy lại chờ danh mục hiển thị rồi mở Bài 20 tại trang 214, nhận HTTP 206 với dữ liệu PDF thật từ R2 và chuyển sang trang 215. Giảng viên giao Bài 20 trong lớp thử. Sinh viên mở đúng trình đọc và xác nhận hoàn thành. Phiên sinh viên độc lập và trang tiến độ giảng viên cùng hiển thị 1/1. Đã dọn lớp, nhiệm vụ và tài khoản thử của ca đọc.

### Đối chiếu tiếp theo · Mô tả mesh khi gửi duyệt

Snapshot `0390037` yêu cầu vị trí và chức năng cho từng bộ phận khi gửi duyệt. Edge Chromium xác nhận bản Cloud của T05 trước sửa có thể đưa bản nháp thiếu cả hai mô tả vào hàng đợi duyệt. Bản ứng viên `fix/anatomar-atlas-model-authoring` đã qua ca staging 390 px. Bản nháp lưu và mở lại trong trạng thái đang soạn. Khi gửi, biểu mẫu chỉ rõ tên bộ phận cần bổ sung trước khi ghi. Bản có đủ hai mô tả vào hàng đợi duyệt. SQL kiểm tra thao tác gửi trực tiếp với trường trống. Bản này đang chờ phát hành riêng.

### Website thực · Kiểm tra mô tả bộ phận khi gửi duyệt

Sau hai lượt review Gemini, staging kiểm tra thêm focus khi bộ GLB và tệp con đều thu gọn, từ chối gửi thiếu nội dung giải phẫu hoặc lớp, và từ chối cấu trúc JSON sai kiểu ở PostgreSQL. Giữ được bản nháp đang soạn. Hồi quy đạt 72/72 lượt mở trang và 26/26 ca dịch vụ.

Supabase áp dụng migration `20270101010051`. GitHub Pages phát hành `b66ccee` từ [PR 70](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/70), khớp cả hai tệp JavaScript thay đổi. Edge Chromium 390 px kiểm tra GLB thật ở R2, chặn ngay khi thiếu mô tả, và xác nhận gửi trực tiếp tới Supabase trả 422. Sau khi điền đủ, Supabase ghi trạng thái chờ duyệt với đúng tệp R2. Phiên đăng nhập thứ hai kiểm tra bài trong bộ lọc «Bài cơ quan». Lượt đầu dùng bộ lọc tất cả và bộ chọn khớp hai thẻ. Lượt chạy lại dùng đúng loại học liệu. [Bản phát hành](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53145222459).

### F22 · Hỏi đáp theo lớp và học liệu đính kèm

Edge Chromium xác nhận snapshot `0390037` có ô «Học liệu đính kèm» trong hộp thoại trả lời T11. Bản Cloud trước thay đổi nhận văn bản và cờ FAQ. Trên staging, sinh viên mở bài đã giao, chỉ chọn được lớp nhận nhiệm vụ và Supabase ghi phiên bản ghim. Giảng viên chọn bài cơ quan đã xuất bản dành cho lớp, trả lời, ghim và bỏ ghim. Sinh viên mở đúng bài đính kèm. Khi bỏ ghim, câu trả lời riêng vẫn hiện.

SQL kiểm tra giảng viên sai lớp, người học cùng lớp chỉ thấy FAQ ẩn danh, chuyển phạm vi học liệu sau khi ghim, luồng dành cho danh mục chưa có bài xuất bản và RPC của giao diện cũ. Câu hỏi cũ giữ ID và phiên bản ban đầu. Sau khi sinh viên rời lớp, giảng viên còn bỏ ghim được FAQ đang hiện. Hồi quy đạt 72/72 lượt mở trang và 26/26 ca dịch vụ.

Hai lượt review Gemini yêu cầu giữ FAQ lịch sử, không phụ thuộc vào trạng thái xuất bản bài hiện hành. Ca SQL kiểm tra học liệu bị đổi phạm vi sau khi ghim và ca giảng viên xử lý câu hỏi của người đã rời lớp. Giữ nguyên RPC hỏi cũ và kiểm tra cách trả lời từ phiên giao diện cũ. Hai lượt chạy xác nhận có thể xem câu trả lời riêng sau khi bỏ FAQ.

### Website thực · Hỏi đáp theo lớp và phiên bản

Supabase áp dụng migration `20270101010052`. Bản Pages `9d5200a` từ [PR 72](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/72) khớp năm tệp JavaScript đã thay đổi. Edge Chromium kiểm tra sinh viên gửi câu hỏi khi đang mở bài Tim được giao. Supabase ghi `lesson.heart.v1` đúng lớp. Giảng viên thấy số phiên bản, trả lời và ghim câu hỏi kèm bài cơ quan. Thành viên khác của lớp thấy FAQ ẩn danh và mở được đúng học liệu. Sau khi bỏ ghim, thành viên khác không còn thấy câu hỏi. Người gửi vẫn mở lại được phản hồi riêng. Đã dọn hai lớp, nhiệm vụ, câu hỏi, phiên bản học liệu và ba tài khoản thử. [Bản phát hành](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53146944892).

Hai tệp GLB thử của đợt T05 cũng đã được dọn qua signer sau khi vé tải lên hết hạn. Supabase xác nhận không còn bản ghi hàng đợi của hai tệp.

### Kiểm kê tiếp theo · Dữ liệu mẫu

Truy vấn hosted trước phát hành F22 ghi nhận 12 lớp, 47 thành viên lớp, 17 nhiệm vụ, 41 bộ quiz và 210 cơ quan. Các mục nhiệm vụ đã lưu gồm đọc, quiz và thẻ. Chưa có dòng ghi chú và hỏi đáp tại thời điểm kiểm kê. Nhánh `fix/anatomar-demo-study-seed` thêm một nhiệm vụ dùng bài Tim và sơ đồ lồng ngực đã xuất bản, một ghi chú và một FAQ cho lớp demo. Kiểm thử PostgreSQL trên staging xác nhận mỗi mục xuất hiện đúng một lần và chạy lại không ghi đè chỉnh sửa trong tài khoản.

### Dữ liệu trình diễn Atlas trong lớp mẫu

Kiểm kê hosted trước khi bổ sung dữ liệu ghi nhận bốn thành viên giả lập trong `demo.class.d1`. Bản seed dùng bài Tim và sơ đồ lồng ngực đã xuất bản. Chỉ thêm nhiệm vụ, ghi chú riêng của tài khoản mẫu và FAQ có đánh dấu «Mẫu».

PostgreSQL staging xác nhận hai mục nhiệm vụ, một ghi chú và một FAQ. Khi chạy lại, ghi chú và tiêu đề đã chỉnh sửa được giữ, số bản ghi không tăng. Ca kiểm thử có thành viên ngoài nhóm giả lập xác nhận seed bỏ qua lớp. Trình duyệt Edge Chromium với phiên học viên thử mở đúng hai đích, lưu tiến độ 1/2 qua tải lại và thấy ghi chú cùng FAQ. Đã phục hồi liên kết Auth của fixture và dọn lượt hoàn thành thử trên staging.

Sau review Gemini, bộ sinh seed đổi sang chèn bổ sung và giữ nguyên dòng có xung đột. Thử trên PostgreSQL rỗng xác nhận tạo đủ hai mục nhiệm vụ, một ghi chú và một FAQ. Khi chạy lại toàn bộ seed, tiến độ đã hoàn thành, nội dung ghi chú đã sửa, bài cơ quan lưu trữ và liên kết cha đã bỏ đều giữ nguyên. Đã thử chạy seed ở schema chưa có hàm bổ sung. Bộ kiểm tra xác nhận 552 dòng dữ liệu nguồn và quy tắc giữ dòng hiện có. Nhiệm vụ mẫu dùng hạn 30 ngày kể từ lần tạo đầu.

### Website thực · Dữ liệu trình diễn Atlas

Supabase áp dụng migration `20270101010053`. Edge Chromium đăng nhập bằng tài khoản sinh viên thử trên vtkh.cloud, mở đúng bài Tim và sơ đồ lồng ngực từ nhiệm vụ của lớp mẫu, đọc FAQ ẩn danh và thấy tiến độ 1/2 sau khi tải lại. Thành viên thử không đọc được ghi chú riêng của tài khoản mẫu. Ca kiểm tra ghi chú của chính chủ đạt trên staging. Đã dọn tiến độ, thành viên và tài khoản thử. Nhiệm vụ, ghi chú và FAQ mẫu còn trên Supabase. [PR 74](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/74) · [Pages `2c09aeb`](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53148433374).

### T05 · Nguồn mô hình độc lập với nguồn lý thuyết

Đối chiếu Edge Chromium cho thấy snapshot `0390037` có hai trường nguồn. Trình soạn Cloud trước thay đổi có trường nguồn lý thuyết, tên tác giả và giấy phép mô hình. Trên staging, trình soạn chặn HTTP, đưa focus tới trường nguồn, hiển thị hai liên kết khác nhau trong Xem trước và giữ nguồn mô hình khi ẩn mô tả. Phiên giảng viên thứ hai đọc lại hai trường đã lưu.

PostgreSQL kiểm tra URL sai kiểu, thiếu HTTPS, có thông tin đăng nhập, có cổng sai, có dấu gạch chéo ngược và dạng địa chỉ IP sai. URL IPv6 hợp lệ qua ca kiểm tra. Giao diện cũ bỏ trường nguồn vẫn giữ nguồn đã lưu cho cùng bộ mô hình. Giá trị rỗng xóa nguồn trong bản đang soạn. Bản sao giữ ghi công, màn duyệt trả về nguồn của từng phiên bản. Khi duyệt nguồn mới, nhiệm vụ cũ vẫn mở nguồn của phiên bản đã ghim. Hồi quy đạt 72/72 lượt mở trang và 26/26 ca dịch vụ.

### Website thực · Nguồn mô hình Atlas theo phiên bản

Supabase áp dụng migration `20270101010054`. Bản Pages `8f2c1be` khớp ba tệp JavaScript thay đổi. Edge Chromium dùng ba tài khoản thử để tạo bài, tải GLB qua R2, duyệt hai phiên bản và mở Atlas từ vai trò sinh viên. Tệp GLB giữ đúng URL nguồn khi tải. Điều chỉnh URL của bản mới giữ nguyên tệp và nguồn của phiên bản đã ghim. Atlas mở nguồn mới, nhiệm vụ cũ mở nguồn cũ. Phiên giảng viên mở lại xác nhận hai trường nguồn được lưu riêng. Lần tạo tài khoản thử đầu gặp kết nối Supabase Auth bị ngắt. Lượt chạy lại qua cơ chế kiểm tra tài khoản đã tạo trước khi gửi lại. [Bản phát hành](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53150001180).

### T05 · Phạm vi xem mô hình Atlas theo lớp

Edge Chromium xác nhận baseline `0390037` có trường phạm vi theo lớp riêng cho bộ GLB. Bản Cloud trước thay đổi chỉ có phạm vi toàn bài. Trên staging, giảng viên chọn lớp cho mô hình và mở lại trong phiên mới. Quản trị viên xem đúng phạm vi trước khi duyệt. Sinh viên ngoài lớp vẫn đọc được lý thuyết. Sau khi thêm và gỡ sinh viên khỏi lớp, trình xem phản ánh đúng quyền ở mỗi lần mở.

PostgreSQL kiểm tra quyền trên danh mục, học liệu của lớp, bảng phiên bản, tài nguyên tệp và URL ký R2. Sinh viên tham gia cả hai lớp chỉ mở được mô hình khi dùng liên kết nhiệm vụ của lớp được cấp quyền. Sinh viên và giảng viên khác không mở được tệp trực tiếp của mô hình theo lớp. Chủ bài và quản trị viên xem được. RPC từ giao diện cũ giữ phạm vi đã lưu. Bản sao giữ phạm vi. Kiểm tra lại nguồn riêng của bản xuất bản và bản ghim đều đạt.

### Website thực · Phạm vi mô hình Atlas theo lớp

Hồi quy sau review đạt 72/72 lượt mở trang, 0 lỗi JavaScript và 26/26 ca dịch vụ. Supabase áp dụng migration `20270101010055`. Bản Pages `fb4ab38` khớp hai tệp JavaScript thay đổi. Edge Chromium trên vtkh.cloud dùng bốn tài khoản thử để tải GLB, giới hạn mô hình cho lớp A, duyệt và đọc dưới vai trò sinh viên. Sinh viên chỉ thuộc lớp B vẫn đọc được lý thuyết. Sinh viên thuộc cả hai lớp tải được tệp GLB thật khi mở trực tiếp Atlas và khi dùng nhiệm vụ của lớp A. Nhiệm vụ lớp B và đường đọc tệp không kèm phiên bản trả 404. Sau khi rời lớp A, sinh viên mất quyền lấy URL mới. Đã dọn lớp, nhiệm vụ và bản ghi tệp thử. [Bản phát hành](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53151277953).

Kiểm tra hồi quy của đợt nguồn mô hình T05 mở Atlas Tim và chuyển giáo trình từ trang 214 sang 215. Yêu cầu Range trả HTTP 206 và dữ liệu PDF thật từ R2. Giảng viên giao Bài 20, sinh viên mở đúng trang 214. Hai vai trò thấy tiến độ 1/1. Lượt xác nhận đầu mất hơn 5 giây để mở trang. Lượt chạy lại dùng thời gian chờ 28 giây và đạt. Đã dọn dữ liệu thử. Tệp GLB của đợt kiểm tra nguồn mô hình và dấu vết hàng đợi đã được dọn sau khi vé tải lên hết hạn.

### T05 · Đính kèm tài liệu qua HTTPS

Đối chiếu Edge Chromium xác nhận snapshot `0390037` cho nhập URL, nguồn, tên tác giả, giấy phép và mô tả thay thế ngay trong T05. Bản Cloud trước thay đổi cho chọn các tài nguyên đã xuất bản. T05 bổ sung trình nhập tài liệu PDF, ảnh, sơ đồ hoặc video qua HTTPS và lưu metadata cùng phiên bản Supabase.

Staging kiểm tra từ chối URL HTTP, đưa focus về trường URL, xem trước trước khi lưu, giữ nội dung qua hai phiên giảng viên và duyệt học liệu. Tài liệu theo lớp không xuất hiện cho sinh viên ngoài lớp. Sinh viên trong lớp mở được liên kết PDF ở tab riêng, thấy tác giả, giấy phép và nguồn. Lượt đầu bộ chọn trùng nút mở PDF và liên kết ghi công. Lượt chạy lại chọn đúng liên kết theo nhãn đầy đủ.

PostgreSQL kiểm tra URL sai, mục trùng, nguồn ký R2 tạm và đường dẫn Drive cũ của giáo trình. Giao diện cũ bỏ trường mới vẫn giữ tài liệu. Bản sao, bản duyệt và nhiệm vụ ghim phiên bản đều giữ đúng URL. Khi gỡ tài liệu khỏi bản nháp mới, phiên bản đã công bố vẫn giữ tài liệu. Kiểm tra SQL quyền v1, trình đọc, nguồn bộ GLB và phạm vi mô hình đều đạt. Hồi quy đạt 72/72 lượt mở trang và 26/26 ca dịch vụ.

Sau review Gemini, ca SQL khách ẩn tài liệu theo lớp và vẫn trả về bài công khai cùng tài liệu được phép xem. Danh mục khách lọc tài nguyên trước khi trả kết quả. Bản thay đổi phạm vi qua giao diện cũ vẫn kiểm tra lớp của tài liệu. So sánh duyệt hiển thị các lớp nhận tài liệu. PDF do giảng viên đính kèm mở qua liên kết, kể cả khi cùng tên miền với website.

### Website thực · Tài liệu HTTPS trong Atlas

Supabase áp dụng migration `20270101010056`. Đã lưu định nghĩa của bốn hàm production trước khi sửa. GitHub Pages phát hành `59dfbc3` và đối chiếu năm tệp JavaScript với commit đã qua review. Edge Chromium dùng bốn tài khoản thử. Giảng viên đính kèm SVG với nguồn và lớp, mở lại qua phiên khác rồi đổi URL. Quản trị duyệt hai phiên bản. Khách vẫn thấy bài công khai. Sinh viên ngoài lớp bị chặn mở tài liệu. Sinh viên trong lớp tải được cả SVG mới trong Atlas và SVG cũ trong nhiệm vụ đã ghim. Trình duyệt giải mã được cả hai ảnh. Đã dọn lớp, nhiệm vụ, bài và tài khoản thử. [PR 80](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/80) · [Bản phát hành](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53225998981).

Tệp GLB của đợt kiểm tra phạm vi theo lớp cũng đã được dọn khỏi R2. Truy vấn hậu kiểm xác nhận bản ghi hàng đợi đã được xóa.

### T05 · Trình soạn cạnh sơ đồ Atlas

Edge Chromium đối chiếu snapshot `0390037` và website trước thay đổi. Baseline mở biểu mẫu Tim ngay cạnh SVG và có ô tìm cơ quan theo hệ. Website trước thay đổi mở hộp thoại. Staging khôi phục hai vùng trên desktop và xếp dọc trên mobile. Đã kiểm thử tìm không dấu, xem trước và trả focus, giữ thay đổi khi hủy điều hướng, lưu rồi đọc qua phiên giảng viên thứ hai, mở đường dẫn sửa cũ, trạng thái chờ duyệt và hủy gửi duyệt. Bản lưu trữ mở được xem trước. Đường dẫn kho tài nguyên giữ đúng hệ và cơ quan.

PostgreSQL xác nhận chủ bài thấy nội dung đã lưu, giảng viên khác chỉ thấy cơ quan đã có người phụ trách và sinh viên bị từ chối RPC soạn. Gỡ trạng thái hoạt động bằng lưu trữ trả lại khả năng chọn cơ quan. Hai vòng Gemini được ghi trong báo cáo AI. Hồi quy đạt 72/72 lượt mở trang và 26/26 ca dịch vụ.

### Website thực · Trình soạn cạnh sơ đồ Atlas

Supabase áp dụng migration `20270102000157`. Đã lưu định nghĩa RPC cũ trước khi triển khai. Bản Pages `b7e0519` khớp JavaScript và CSS đã kiểm thử. Edge Chromium dùng hai tài khoản giảng viên. Mở Tim từ SVG bằng bàn phím, tìm tâm nhĩ qua danh mục, xem trước và lưu bản nháp ngay trong trang. Phiên mobile độc lập mở lại bằng liên kết sửa và đọc đúng dữ liệu. Giảng viên khác thấy trạng thái đã có người phụ trách. Chủ bài gửi duyệt, thấy trạng thái chỉ xem, rồi hủy gửi duyệt và tiếp tục soạn. Đã dọn tài khoản và bài thử. [PR 82](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/82) · [Bản phát hành](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53227465546).

Kiểm tra tiếp trên vtkh.cloud mở một cơ quan trong mỗi hệ công khai và đối chiếu ID trên trang chi tiết. 11/11 hệ đạt. 10 hệ mở qua SVG, hệ sinh sản mở qua danh mục. Bài Tim vẫn dẫn tới PDF giáo trình từ R2 ở trang 214 và chuyển được sang 215.

### Website thực · Nhiệm vụ mẫu mô hình và ảnh Tim

Supabase áp dụng migration `20270102000158`. Nhiệm vụ **Mẫu · Mô hình 3D và ảnh Tim** thuộc lớp demo và có thời hạn 30 ngày từ lúc tạo, theo cách đặt hạn của bộ seed trước đó. Hai mục ghim đúng phiên bản bài Tim và tài nguyên đã xuất bản. Lần migration hosted chỉ bổ sung nhiệm vụ mới. Seed từ cơ sở dữ liệu trống vẫn nạp đủ dữ liệu trình diễn.

Kiểm thử PostgreSQL tạo mới và chạy lại xác nhận giữ chỉnh sửa, tiến độ và thời hạn, đồng thời bỏ qua lớp mẫu đã có thành viên thường. Ngân hàng quiz đạt ba lượt với thứ tự câu và đáp án được xáo. Edge mở mô hình GLB có điều khiển và giải mã ảnh trên staging. Trên vtkh.cloud, sinh viên mở mô hình, xác nhận xem, đăng nhập trong phiên độc lập thấy 1/2, mở ảnh rồi xác nhận và tải lại thấy 2/2. Đã dọn dữ liệu thử và giữ nhiệm vụ mẫu. [PR 84](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/84) · [Lượt triển khai](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53229681279).

### Website thực · So sánh cơ quan theo bài giải phẫu

Edge đối chiếu bản `0390037` và bản Cloud trước sửa. Bản demo đánh dấu Tim đã xuất bản và hiển thị cấu tạo từ bài học. Bản Cloud trước sửa hiện dữ liệu danh mục dù phiên sinh viên đọc được bài Supabase. Bản hiện tại chọn bài theo cùng thứ tự với màn S03 và theo quyền của phiên đang mở.

Edge staging kiểm tra khách, sinh viên có quyền lớp, mở từ cả SVG và Atlas 3D, đổi vị trí, chuyển đúng bài Tim, khôi phục sau lỗi 503, báo lỗi 403 bằng tiếng Việt, quay về đăng nhập khi hết phiên và xử lý hai lượt bấm trong cùng yêu cầu. Hồi quy đạt 72/72 lượt mở trang, 0 lỗi JavaScript. Gemini review hai vòng.

Pages `30ff284` phục vụ đúng tệp đã review. Edge trên vtkh.cloud so nội dung cấu tạo Tim trực tiếp với phiên bản Supabase, xác nhận bộ lọc danh mục, đổi hai cơ quan và mở S03 trên mobile. Khi khách chọn S03, hệ thống đưa tới đăng nhập và giữ đúng đường dẫn bài Tim. Lượt kiểm tra đọc Bài 20 mở PDF ở trang 214 và cả hai vai trò thấy 1/1. Lượt dọn tự động gặp lỗi DNS tạm thời. Lượt thử lại xác nhận lớp, nhiệm vụ và tài khoản thử đã được dọn. [PR 86](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/86) · [Lượt triển khai](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53229944433).

### Website thực · Mở bài cơ quan từ trình chiếu

Edge đối chiếu bản demo `0390037` và Cloud trước sửa. Khi chọn Tim trong SVG, bản demo có nút «Mở bài Tim». Bản Cloud cũ vẫn tô vùng Tim nhưng thiếu đường dẫn. Bản hiện tại khôi phục đích soạn từ SVG và các cấu trúc đã ánh xạ trong Atlas 3D. Bài đang mở giữ nội dung khi đóng trình chiếu. Đối với bài khác, trình soạn vẫn hỏi trước khi rời bản nháp.

Staging kiểm tra ẩn và hiện tên, tắt rồi bật lớp, chuyển trình xem, công bố đáp án ở hệ khác, mở lại bài hiện tại và hủy điều hướng khi có nháp. Một ca mô phỏng hệ chính không công khai xác nhận cả liên kết và đáp án dùng cùng hệ phụ được xuất bản. Lượt đầu môi trường staging thiếu danh mục Atlas 3D. Sau khi nạp bản danh mục công khai, Edge tải mô hình thật, thao tác trên hai kích thước màn hình và đạt. Hồi quy đạt 72/72 lượt mở trang và 26/26 ca dịch vụ.

Bản Pages `1bd057b` khớp hai tệp JavaScript đã kiểm thử. Trên vtkh.cloud, giảng viên chọn Tim bằng bàn phím trên SVG, xem Atlas 3D, làm đố nhanh, mở đúng trình soạn và thử lại ở kích thước mobile. Đáp án Tim hiện vị trí và chức năng từ bài Supabase đã xuất bản. T02 và T06 giữ hệ, cơ quan, điểm focus và trả 403 với sinh viên. Kiểm tra cả hai nhiệm vụ đọc mẫu xác nhận PDF thật từ R2 trả HTTP 206 ở trang 214 và 248. Đã dọn tài khoản và dữ liệu thử của ca đọc. [PR 88](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/88) · [Lượt triển khai](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53259576359).

### Website thực · Khôi phục tải mô hình và video công khai P02

Ở bản Cloud trước sửa, Edge staging mô phỏng dịch vụ ký tệp trả 503. Trang mẫu Tim mất toàn bộ phần tổng quan, nguồn và khung mô hình. Sau khi sửa, phần chữ và nguồn xuất hiện trong lúc từng tệp tải. Khi một tệp lỗi, người xem thử lại riêng ở phần đó và nhận URL ký mới.

Kiểm thử staging cho lỗi ký, lỗi tải tệp 403 và lỗi độc lập ở hai chiều. Video Phổi vẫn phát và tua được khi mô hình không tải được. Mô hình vẫn xoay và phóng to được khi lỗi ký video. Lượt thử lại bằng bàn phím giữ focus ở nút thử lại hoặc nút điều khiển khi hồi phục. Một yêu cầu mô hình cũ bị chậm không thay được mô hình đang hiển thị. Sáu mẫu Tim, Phổi, Dạ dày, Não bộ, Thận, Tụy đều kết xuất được GLB. Video Phổi, Dạ dày và Não bộ phát và tua sau khi có khoảng tua. Hồi quy đạt 72/72 lượt mở trang, 0 lỗi JavaScript và 26/26 ca dịch vụ. Gemini review hai lượt.

Pages `a3504d1` phục vụ đúng ba tệp đã review. Trên vtkh.cloud, Edge mở sáu mẫu thật với thiết lập bảo mật trình duyệt mặc định. Ba video Phổi, Dạ dày và Não bộ phát, tua và mở được nguồn. Tim chọn được Van ba lá khi phân tách. Trình đọc từ Atlas vẫn mở tệp PDF R2 tại trang 214, chuyển được sang 215 và trả HTTP 206 khi đọc theo khoảng byte. [PR 90](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/90) · [Bản Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53261701850).

### Website thực · Danh mục khách và phản hồi đề xuất

P01 tìm không dấu, lọc hệ, mở đúng Tim, giữ bộ lọc khi dùng Back và khôi phục danh mục sau trạng thái rỗng. Số hệ kiểm theo cấu hình công khai hiện hành.

P03 gửi hai đề xuất thử với loại cơ quan. A05 tiếp nhận một mục, từ chối mục kia và lưu phản hồi. Khách tra cứu bằng mã trong phiên mới thấy đúng cả trạng thái lẫn phản hồi. Đối chiếu Supabase xác nhận hai quyết định. Hai đề xuất và tài khoản quản trị thử đã được dọn.

### Website thực · Thử lại Cài đặt và Thông báo

Edge staging tái hiện hai trang X06 và X07 bị khóa sau lỗi đọc Supabase. Bản sửa cho tải lại tại chỗ. Cài đặt giữ lựa chọn khi lưu thất bại. Thông báo lưu trạng thái đã đọc và chuyển focus về liên kết nội dung. Khi một lượt đánh dấu đang chờ, nút đánh dấu từng mục và nút toàn bộ đều tạm khóa. Trình duyệt đã thử lượt lưu thất bại rồi thực hiện lại bằng bàn phím.

PostgreSQL staging xác nhận người nhận đọc được thông báo. Một tài khoản khác không đọc hoặc cập nhật được dòng đó. Supabase hosted xác nhận quyền ghi trực tiếp của tài khoản xác thực giới hạn ở is_read và read_at. Đánh dấu từ trình duyệt staging ghi được read_at. Gemini review hai lượt. Hồi quy đạt 72/72 lượt mở trang, 0 lỗi JavaScript và 26/26 ca dịch vụ.

Pages `27ff169` phục vụ đúng bốn tệp được kiểm thử. Trên vtkh.cloud, giảng viên tạo lớp rồi giao Bài 20 và Bài 23. Sinh viên nhận hai thông báo, đánh dấu một mục rồi đánh dấu tất cả và mở đúng nhiệm vụ. Tài khoản ngoài lớp thấy danh sách trống. Sau đăng xuất, đường dẫn thông báo yêu cầu đăng nhập và giữ đích quay lại. Phiên mới đọc lại tên hồ sơ, giao diện Tối, giảm chuyển động và hai trạng thái đã đọc. Đã đối chiếu các giá trị và read_at trong Supabase. Đã dọn lớp, tài khoản, hồ sơ, thông báo và tùy chọn thử. [PR 92](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/pull/92) · [Bản Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53263045590).

### Website thực · Kiểm tra nhanh bản demo ngày 02-01-2027

Bản Pages `27ff1697` trên vtkh.cloud. Antigravity dùng Playwright và Edge 159 ở 1440 × 900 và 390 × 844. Mỗi kích thước đạt sáu tuyến X01, P01, P02, P03, X02 và chuyển hướng S01 khi chưa đăng nhập. Tim có canvas WebGL, thanh phân tách và ba mục tổng quan. Biểu mẫu đề xuất sẵn sàng. Trang sinh viên giữ đích quay lại ở URL đăng nhập. Cả hai kích thước không tràn ngang hay phát sinh lỗi JavaScript. Lượt này chỉ đọc.

Log Antigravity ghi ba yêu cầu P01 bị hủy trên desktop. Codex kiểm tra riêng khi chờ tải ổn định. Cả hai kích thước hiện đủ sáu thẻ và không còn yêu cầu thất bại. X10 hiển thị mục tiêu và cách học, không tràn ngang trên cả hai kích thước.

Edge 159, Firefox 162 và WebKit 27.2 ở 390 × 844 đều chọn Tim trên SVG bằng phím Enter, giải mã ảnh 2D, nhận byte PDF từ R2 qua HTTP 206, chuyển Bài 20 từ trang 214 sang 215 và giữ trang sau khi tải lại. Dùng tài khoản sinh viên mẫu. Kiểm thử lưu tiến độ qua phiên, giao bài và quyền tiếp tục theo bằng chứng riêng của các lượt trước. [Bản Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/53263045590) · [Kiểm thử tài khoản](#website-thực--thử-lại-cài-đặt-và-thông-báo).
