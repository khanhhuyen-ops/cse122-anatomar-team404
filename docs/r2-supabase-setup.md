# Thiết lập tài nguyên Cloud cho AnatomAR

## Phạm vi

T05 **Biên soạn Atlas**, T09 **Kho học liệu** và A04 **Thư viện mô hình** có đường vào **Tài nguyên trên Cloud**. S03 có đường vào để đọc tài nguyên Cloud của cơ quan. Các đường này dùng Supabase Auth, metadata Postgres và một bucket R2 riêng tư. Chế độ demo mặc định vẫn dùng tài nguyên `assets/` và bộ học liệu mẫu hiện có. Dữ liệu lớp, bài học và bộ GLB nhiều mesh của demo tiếp tục theo luồng cũ. Thư viện Cloud quản lý từng tệp và ảnh thu nhỏ theo cơ quan/hệ, độc lập với phiên bản bài học demo.

Migration `0006_secure_resources.sql` tạo bảng `resources` và nhập metadata tệp mẫu phù hợp từ `organ_models` hiện có. Các bản ghi mẫu lưu đường dẫn `assets/`. Dùng seed trước migration này nếu dựng thử một cơ sở dữ liệu mới và muốn kiểm tra nhập mẫu. Với quy trình `supabase db reset` chạy seed sau migrations, có thể chạy lại riêng câu `INSERT INTO public.resources … FROM public.organ_models` trong migration sau khi seed. Câu lệnh dùng `ON CONFLICT` để tránh nhập đúp.

## 1. Supabase

Dùng một dự án thử nghiệm trước. Tạo tài khoản Supabase Auth và đồng bộ `profiles.auth_user_id` với UUID thật. Tài khoản thử nghiệm vai trò `teacher`, `admin` hoặc `student` phải có hồ sơ đang hoạt động. Nhóm có quyền quản trị gán vai trò trong bảng `profiles`. Cơ chế cấp quyền lấy vai trò từ hồ sơ, còn tài khoản bấm «Điền nhanh» thuộc bản Local Demo.

```sh
supabase login
supabase db push --remote="$ANATOMAR_SUPABASE_REF" --skip-vault --dry-run
supabase db push --remote="$ANATOMAR_SUPABASE_REF" --skip-vault --yes
```

Dự án AnatomAR đang dùng lịch sử migration theo timestamp trên Supabase. Khi triển khai một schema đã có dữ liệu, đối chiếu lịch sử hosted trước và chỉ áp dụng migration mới được liệt kê trong dry run. Migration tài nguyên đã được áp dụng lên dự án AnatomAR với phiên bản `20261228152327_0006_secure_resources.sql`. Không chạy lại migration này hoặc seed mẫu trên dự án đó.

RLS cho tài khoản đang hoạt động đọc tài nguyên đã xuất bản. Giảng viên và quản trị viên có thể xem cả nháp và lưu trữ. Giảng viên chỉ sửa hoặc xóa tài nguyên của mình, quản trị viên có quyền trong toàn thư viện. PostgREST cung cấp lượt đọc theo session. Các thao tác ghi đi qua Edge Function, nơi kiểm tra danh tính, vai trò, quyền sở hữu và phiên bản. Các RPC và bảng vé tải chỉ cấp cho server. Quy trình này bảo vệ metadata và đường dẫn kể cả khi người dùng gọi API trực tiếp.

## 2. R2 riêng tư

Tạo bucket R2 với truy cập công khai bị tắt. Cấp khóa S3 quyền **Object Read & Write** với phạm vi riêng bucket. Edge dùng khóa này để ký URL S3 cho một đối tượng và một thao tác PUT hoặc GET. URL chỉ có hiệu lực trong 5 phút. Mã định danh Access Key xuất hiện trong chữ ký S3. Khóa bí mật được lưu trong Edge Function Secrets. [URL ký Cloudflare R2](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)

Bucket đang dùng trên dự án là `anatomar-resources` tại Asia Pacific. Trong **Settings → CORS**, dùng các origin đầy đủ theo scheme, host và port. Thêm từng port localhost dùng trong nhóm vào cả chính sách R2 và biến `R2_ALLOWED_ORIGINS`. Cloudflare nhận origin cụ thể như `http://localhost:8000`. [Cloudflare R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/)

```json
[
  {
    "AllowedOrigins": ["https://vtkh.cloud", "http://localhost:8000", "http://127.0.0.1:8000"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type", "If-None-Match"],
    "MaxAgeSeconds": 3600
  },
  {
    "AllowedOrigins": ["https://vtkh.cloud", "http://localhost:8000", "http://127.0.0.1:8000"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["Range"],
    "ExposeHeaders": ["Content-Length", "Content-Range", "ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Trình duyệt nhận URL ký PUT/GET trong 5 phút. Xóa vật lý dùng Edge Function. `R2_PUBLIC_BASE_URL` có thể để trống. Nếu dùng proxy riêng trỏ tới cùng bộ phân giải tài nguyên có xác thực, đặt URL của proxy đó vào biến này. `file_url` của R2 là tham chiếu ổn định tới bộ phân giải. Khi người dùng xem tài nguyên, thư viện dùng session để lấy URL GET có hạn.

## 3. Edge Function

Điền các biến R2 và Cloudflare trong một tệp `supabase/functions/.env` được Git bỏ qua, theo mẫu `.env.example`. Supabase cung cấp sẵn URL, khóa công khai và khóa server trong môi trường Edge. Frontend tiếp tục dùng URL và publishable key trong cấu hình trình duyệt.

```sh
supabase secrets set --remote="$ANATOMAR_SUPABASE_REF" --env-file supabase/functions/.env --yes
supabase functions deploy r2-resource-signer --remote="$ANATOMAR_SUPABASE_REF" --use-api --no-verify-jwt --yes
```

Ví dụ mở giao diện trực tiếp sau khi triển khai frontend:

- Giảng viên dùng `pages/teacher-visual-builder.html?source=cloud` hoặc `pages/teacher-library.html?source=cloud`.
- Quản trị viên dùng `pages/admin-model-library.html?source=cloud`.
- Sinh viên dùng `pages/student-organ-model.html?source=cloud&organ=organ.heart` để xem bản đã xuất bản.

Server ký dung lượng và MIME cho chiều tải lên, kiểm tra lại metadata và phần đầu tệp trên R2 trước khi ghi Postgres. GLB, USDZ, PDF, PNG, JPEG, WebP và MP4 được chấp nhận theo định dạng. Giới hạn tệp chính 150 MiB và ảnh thu nhỏ 10 MiB. Ghi chú nguồn và điều kiện sử dụng nằm cùng metadata. Tài nguyên còn chờ xác nhận giấy phép nên để bản nháp.

## 4. Dọn tệp tự động

Thay tệp chỉ đổi tham chiếu sau khi tải và xác minh tệp mới. Thao tác xóa gỡ bản ghi và đưa object vào hàng đợi dọn dẹp trong cùng giao dịch. Object được dọn sau khi URL PUT hết hạn. Bản upload gián đoạn còn ở trạng thái chờ sẽ đủ điều kiện dọn sau một giờ.

Trong Supabase thử nghiệm, bật Cron và `pg_net`. Lưu URL endpoint đầy đủ trong Vault với tên `anatomar_resource_signer_url`. Tạo token ngẫu nhiên với ít nhất 32 byte entropy và dùng cùng giá trị cho secret Edge `R2_CLEANUP_TOKEN` và secret Vault `anatomar_resource_scheduler_key`. Token này chỉ cho phép gọi thao tác dọn tệp. Thiết lập lịch hai phút qua SQL editor. [Gọi Edge Function theo lịch](https://supabase.com/docs/guides/functions/schedule-functions)

```sql
select cron.schedule(
  'anatomar-r2-resource-cleanup',
  '*/2 * * * *',
  $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'anatomar_resource_signer_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets
        where name = 'anatomar_resource_scheduler_key')
    ),
    body := '{"action":"cleanup"}'::jsonb,
    timeout_milliseconds := 12000
  );
  $job$
);
```

Xem lượt gọi trong Cron và dữ liệu phản hồi HTTP của `pg_net`. Phản hồi `removed` cho biết số object đã dọn, `pending` cho biết số object trong đợt chưa dọn được. Giảng viên hoặc quản trị viên có thể bấm **Thử dọn tệp chờ** để chạy riêng một lượt theo quyền tài khoản.

## 5. Nghiệm thu trên dự án thử nghiệm

| Ca | Kỳ vọng |
| --- | --- |
| Giảng viên tải GLB, chọn xuất bản, đăng nhập trên máy hoặc cửa sổ riêng | Supabase hiển thị metadata, trình xem tải được tệp từ R2 và chỉ báo lưu sau khi cả hai bước hoàn tất |
| Sinh viên mở thư viện quản lý hoặc thử thao tác ghi | Edge trả 403 cho session sinh viên. Data API không cấp thao tác ghi trực tiếp trên bảng tài nguyên |
| Tải tùy ý HTML, JS, SVG hoặc tệp vượt 150 MiB | Edge trả 422 trước lúc cấp URL tải lên. SVG có danh sách duyệt riêng ở mục 7 |
| Quản trị hoặc chủ sở hữu xóa bản ghi R2 | Tài nguyên biến mất khỏi danh sách. Object được xóa khi vé PUT hết hạn. Có thể kiểm tra bucket sau khi dọn |
| Thay tệp, cập nhật bằng phiên bản cũ và giữ tệp mẫu bundled | Kho đổi tệp sau khi Postgres xác nhận. Bản cũ nhận 409. Các đường dẫn `assets/` vẫn dùng được |

## 6. Chạy kiểm thử cục bộ

```sh
psql -v ON_ERROR_STOP=1 -f supabase/tests/resources_rls.sql
deno test --allow-env --allow-read=assets/organ-svg/thorax.svg supabase/functions/r2-resource-signer/signer_test.ts
node scripts/db/test-services.mjs
```

Để chạy ca Cloud trong trình duyệt, khởi động `python -m http.server 8769 --bind 127.0.0.1` tại gốc repo. Trong môi trường Python có Playwright, chạy `python scripts/qa/cloud-resources.py`. Có thể đặt `ANATOMAR_BROWSER` tới trình duyệt Chromium hoặc Edge đã cài. Ca dùng Auth, PostgREST và R2 mô phỏng, có trình xem GLB thực. [Kết quả kiểm thử](qa-report.md#thư-viện-tài-nguyên-cloud)

## 7. Bàn giao ngân hàng quiz và seed Cloud

Hai migration trong lượt này đã chạy trên PostgreSQL cục bộ với schema Auth và các vai trò thử nghiệm. Giao diện đã thử bằng Chromium với phản hồi HTTP mô phỏng. Bước áp dụng lên Supabase hosted, đăng nhập GoTrue thật và tải sơ đồ lên R2 còn chờ nhóm triển khai.

| Dữ liệu | Nơi lưu | Lô seed |
| --- | --- | --- |
| Tài khoản và quyền | `auth.users`, `profiles`, `classes`, `class_members` | 3 giảng viên, 24 sinh viên, 5 lớp Cloud và 35 lượt tham gia lớp |
| Ngân hàng và đáp án | `quizzes`, `content_versions.questions`, `moderation_requests` | 16 bộ với 56 câu từ `db.json`, thêm 11 bộ tự luyện và 13 bộ theo lớp với 64 câu |
| Thẻ | `flashcard_groups`, `content_versions.cards` | 14 bộ với 48 thẻ từ `db.json`, thêm 1 bộ với 11 thẻ |
| Bài giao và điểm | `assignments`, `assignment_items`, `quiz_attempts`, `assignment_progress` | 2 bài gốc với 6 mục, thêm 15 bài giao Cloud, 45 lượt nộp đã chấm và 77 lượt tự luyện |
| Tiến độ cá nhân | `memorized_markers`, `flashcard_reviews` | 234 dấu ghi nhớ và 21 hồ sơ ôn thẻ với trạng thái đang ôn và đã ôn hết |
| Sơ đồ và media | `organ_models` lưu nguồn, giấy phép, `r2_key` và SHA-256. R2 giữ tệp | 1 SVG lồng ngực, 6 GLB và 3 video trong danh sách có nguồn |

Quiz giữ mã câu hỏi, `regionId`, `structureId` và `modelId` khi bản gốc có trường này. Supabase trả phương án trước khi nộp và đáp án/giải thích sau chấm. T10 và S01 dùng phiên bản quiz ghim. Các mục đọc giáo trình và thẻ trong hai bài giao gốc có metadata ngay trong Supabase, còn luồng làm theo bài giao Cloud hiện hỗ trợ quiz. S05 ôn thẻ Cloud độc lập. SVG toàn thân giữ tệp hiện có và các vùng tương tác. Sơ đồ lồng ngực là bản có ghi công riêng để phân phối qua R2. Các phần GLB nhiều mesh chưa đủ giấy phép và PDF giữ ngoài lô đồng bộ.

### 7.1 Đối chiếu và áp dụng migration

Từ thư mục gốc repo, cấu hình CLI có quyền trên dự án thử nghiệm và sao lưu dữ liệu trước khi áp dụng. Với dự án có lịch sử migration khớp repo, chỉ chạy lệnh ghi sau khi dry run liệt kê đúng migration mới.

```powershell
$env:ANATOMAR_SUPABASE_REF = 'your-project-ref'
supabase login
supabase migration list --remote="$env:ANATOMAR_SUPABASE_REF"
supabase db push --remote="$env:ANATOMAR_SUPABASE_REF" --dry-run
supabase db push --remote="$env:ANATOMAR_SUPABASE_REF"
```

Dự án AnatomAR hosted đã ghi các migration cũ theo timestamp. Nếu CLI báo lệch lịch sử, dùng kết nối PostgreSQL của đúng dự án trong phiên PowerShell (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` và `PGSSLMODE=require`). Xác nhận `cloud_admin_overview()` đã có và hai migration mới chưa được áp dụng. Sau đó sao lưu vào thư mục riêng và áp dụng hai tệp mới theo thứ tự.

```powershell
psql -X -v ON_ERROR_STOP=1 -c "select to_regprocedure('public.cloud_admin_overview()'), to_regprocedure('public.cloud_quiz_bank()');"
$backupFile = Join-Path $env:TEMP ("anatomar-public-" + (Get-Date -Format yyyyMMdd-HHmmss) + ".dump")
pg_dump --schema=public --format=custom --file=$backupFile
psql -X -v ON_ERROR_STOP=1 -f supabase/migrations/0013_cloud_quiz_bank.sql
psql -X -v ON_ERROR_STOP=1 -f supabase/migrations/0014_curated_r2_media.sql
```

Ghi hai tệp mới vào lịch sử triển khai theo quy trình dự án sau khi xác minh. Với Supabase local mới, dùng `supabase start` để dựng schema và seed nền trước các bước bổ sung. [Tài liệu Supabase CLI](https://supabase.com/docs/reference/cli/supabase-db-push)

### 7.2 Tạo tài khoản demo và nạp dữ liệu

Điền `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANATOMAR_DEMO_TEACHER_PASSWORD` và `ANATOMAR_DEMO_STUDENT_PASSWORD` vào bản `.env` cục bộ bỏ qua Git của dự án trình diễn. Dùng hai mật khẩu khác nhau. Lệnh cấp tài khoản tạo hoặc dùng lại 27 người có dấu nhận diện demo trong Auth và dừng nếu email trùng tài khoản ngoài lô. SQL cấp quyền qua `profiles`. Khi nâng cấp lô cũ, các lớp, thời hạn giao bài, kết quả và tiến độ hiện có được giữ theo ID.

```powershell
node scripts/db/cloud-demo-seed.mjs --dry-run
node --env-file=.env scripts/db/cloud-demo-seed.mjs --provision-auth
$seedFile = Join-Path $env:TEMP 'anatomar-cloud-demo.sql'
node scripts/db/cloud-demo-seed.mjs --sql $seedFile
psql -X -v ON_ERROR_STOP=1 -f $seedFile
```

Ba email giảng viên là `cloud.teacher@anatomar.test`, `cloud.teacher.02@anatomar.test` và `cloud.teacher.03@anatomar.test`. Các email sinh viên trình diễn là `cloud.student@anatomar.test`, `cloud.student.02@anatomar.test` và `cloud.student.03@anatomar.test`. Mỗi nhóm dùng mật khẩu vai trò đã cấu hình. 21 hồ sơ sinh viên bổ sung dùng mật khẩu sinh ngẫu nhiên. Tài khoản quản trị được cấp riêng cho luồng duyệt. [Thông tin Auth Admin](https://supabase.com/docs/reference/javascript/auth-admin-createuser)

### Giáo trình

S02 dùng PDF 516 trang của Bộ môn Giải phẫu, Trường Đại học Y Hà Nội, NXB Y học 2006. Nhóm xác nhận quyền sử dụng trong AnatomAR. Trình đọc dùng tài nguyên `0e26a8c9-51f0-4656-af33-2aea59d05032` đã lưu trên R2. Edge kiểm tra phiên, quyền đọc, kích thước và MIME rồi cấp URL có thời hạn. Mục lục dùng `textbook_sections`. Nhiệm vụ lưu chương và phiên bản. Ghi chú dùng `study_notes`. PDF được Git bỏ qua.

Giảng viên có thể đăng ký bộ GLB trong bài cơ quan và lưu tên, vị trí, chức năng từng mesh. Tệp bộ phận là tài nguyên R2 dạng nháp do giảng viên sở hữu. Edge kiểm tra quyền trên phiên bản học liệu hoặc bài đã giao trước khi ký tải tệp. Những tệp đang được tham chiếu được giữ để bảo toàn phiên bản đã xuất bản và đã giao.

### 7.3 Phát hành SVG và kiểm tra nguồn Cloud

Trên dự án AnatomAR đã có các GLB/video trong R2, triển khai Edge mới rồi đồng bộ riêng sơ đồ lồng ngực. Nếu dựng kho mới, bỏ tham số `--asset` để duyệt cả danh sách. Tiến trình phát hành có thể dùng `R2_CURATED_PUBLISH_TOKEN` riêng, đặt cùng giá trị trong Supabase Edge Secrets và môi trường máy phát hành. Token này cấp quyền cho thao tác đồng bộ tệp trong danh sách đã duyệt. Lệnh dry run kiểm tra byte và giấy phép đã ghi trong repo. Edge ký PUT có điều kiện, đọc lại object và kiểm tra SHA-256 trước khi ghi địa chỉ vào Postgres.

```powershell
node scripts/db/cloud-r2-seed.mjs
supabase functions deploy r2-resource-signer --remote="$env:ANATOMAR_SUPABASE_REF" --use-api --no-verify-jwt
node --env-file=.env scripts/db/cloud-r2-seed.mjs --apply --asset asset.cloud.thorax
```

Bucket riêng tư cần CORS cho GET/HEAD từ origin website và origin localhost được chọn trong mục 2. Edge xác thực tài khoản ở luồng quản lý tệp và chỉ ký đọc công khai với tài nguyên nằm trong danh sách và trạng thái công bố. Sơ đồ lồng ngực dùng `Content-Type: image/svg+xml`; vùng thao tác của S02/S04 lấy từ Atlas SVG của repo. Khi triển khai lần đầu, kiểm tra bằng hai phiên độc lập trên S02, T03, T10, S01, S04, S06 và A05 trước khi phát hành giao diện. [CORS của R2](https://developers.cloudflare.com/r2/buckets/cors/) · [Triển khai Edge Function](https://supabase.com/docs/guides/functions/deploy)

Migration `0031_curated_heart_meshes.sql` đăng ký 13 mesh Tim do nhóm xác nhận phát hành. Sau khi áp dụng migration và triển khai signer với manifest hiện tại, dùng `cloud-r2-seed.mjs --apply` với các tham số `--asset` khớp từng ID `asset.heart-part.*` trong manifest. Đọc lại `organ_models.r2_key` và `organ_models.r2_sha256` để kiểm tra phiên bản phục vụ. Trình xem dùng 13 ID này khi phân tách Tim trong P02/S03.

### 7.4 Kiểm thử lại trên môi trường dùng một lần

```powershell
node scripts/db/test-services.mjs
psql -X -v ON_ERROR_STOP=1 -f supabase/tests/cloud_quiz_bank.sql
psql -X -v ON_ERROR_STOP=1 -f supabase/tests/cloud_demo_roster.sql
deno test --allow-env --allow-read=assets/organ-svg/thorax.svg supabase/functions/r2-resource-signer/signer_test.ts
python -m http.server 8769 --bind 127.0.0.1
```

Trong terminal thứ hai có Playwright, chạy `python -X utf8 scripts/qa/cloud-quiz.py`. Ca mô phỏng Auth/PostgREST/R2 và kiểm tra giao diện thật ở 360 px. Mã triển khai Cloud có thể được thử với endpoint Supabase khác bằng cấu hình công khai ở `anatomar.dataConfig.v1`. Chỉ nhập URL và khóa publishable ở trình duyệt.
