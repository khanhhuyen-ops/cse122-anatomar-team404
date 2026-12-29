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
| Tệp HTML, JS, SVG hoặc tệp vượt 150 MiB | Edge trả 422 trước lúc cấp URL tải lên |
| Quản trị hoặc chủ sở hữu xóa bản ghi R2 | Tài nguyên biến mất khỏi danh sách. Object được xóa khi vé PUT hết hạn. Có thể kiểm tra bucket sau khi dọn |
| Thay tệp, cập nhật bằng phiên bản cũ và giữ tệp mẫu bundled | Kho đổi tệp sau khi Postgres xác nhận. Bản cũ nhận 409. Các đường dẫn `assets/` vẫn dùng được |

## 6. Chạy kiểm thử cục bộ

```sh
psql -v ON_ERROR_STOP=1 -f supabase/tests/resources_rls.sql
deno test --allow-env supabase/functions/r2-resource-signer/signer_test.ts
node scripts/db/test-services.mjs
```

Để chạy ca Cloud trong trình duyệt, khởi động `python -m http.server 8769 --bind 127.0.0.1` tại gốc repo. Trong môi trường Python có Playwright, chạy `python scripts/qa/cloud-resources.py`. Có thể đặt `ANATOMAR_BROWSER` tới trình duyệt Chromium hoặc Edge đã cài. Ca dùng Auth, PostgREST và R2 mô phỏng, có trình xem GLB thực. [Kết quả kiểm thử](qa-report.md#thư-viện-tài-nguyên-cloud)
