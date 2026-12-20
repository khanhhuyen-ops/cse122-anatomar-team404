# Dữ liệu và trạng thái nghiệp vụ mô phỏng

Thiết kế theo [yêu cầu dữ liệu §§10, 13](../../AnatomAR-project-requirements.md). `db.json` ở gốc là nguồn đọc ban đầu, với ID và thời điểm tạo/cập nhật. Chuẩn bị 5–8 bản ghi mẫu cho mỗi thực thể tối thiểu ở giai đoạn triển khai. Có thể đọc tệp qua một module dữ liệu và lưu thay đổi bản demo trong trình duyệt. JSON Server hoặc MockAPI có thể thay cho adapter nếu nhóm chọn. Dùng dữ liệu giả lập. Kiểm tra vai trò mô phỏng hành vi giao diện. Phiên, địa chỉ email và mật khẩu dùng cho demo trong môi trường học tập.

## Thực thể tối thiểu

| Tập dữ liệu | Trường nghiệp vụ | Người xem hoặc sửa |
| --- | --- | --- |
| `users` | `id`, tên, email mẫu, vai trò, trạng thái hoạt động/vô hiệu hóa, tùy chọn hiển thị | Chủ tài khoản xem và sửa tên/tùy chọn. Quản trị viên tạo và quản lý tài khoản mẫu. |
| `bodySystems` | Tên, tóm tắt, thứ tự, đề mục, SVG minh họa và trạng thái | Khách xem hệ được công khai. Sinh viên xem hệ xuất bản. Quản trị viên tạo, sửa và lưu trữ. |
| `organs` | Hệ, tên và tên gọi khác, vị trí, chức năng, cấu trúc, tọa độ SVG, tài sản và nguồn | Khách xem mẫu trong cấu hình. Sinh viên xem bản đã xuất bản. Giảng viên soạn bản mình phụ trách; quản trị viên duyệt. |
| `organModels` | Mã cơ quan, loại tệp GLB/SVG/ảnh, đường dẫn, nguồn, giấy phép, văn bản thay thế và metadata xem | A04 quản lý thư viện. T05 chọn tài nguyên thư viện hoặc tải GLB. P02/S03 đọc tài nguyên có quyền truy cập. |
| `quizQuestions` | Hệ, bộ câu hỏi, thứ tự, kiểu (`choice` mặc định, `svg`, hoặc `model3d`), nội dung, lựa chọn, đáp án đúng và giải thích. Câu `model3d` lưu `organId`, `modelId`, `structureId` của đáp án đúng và bốn `options[].structureId` thuộc cùng một bộ. `modelId` xác định mẫu đi kèm hoặc tài nguyên GLB đã duyệt. Dữ liệu cũ thiếu trường này được đối chiếu theo ID cấu trúc. `db.json` có sẵn bộ mẫu `quiz.heart-3d` (Tim · Hệ tuần hoàn). | Giảng viên soạn (T03), quản trị viên duyệt (A05). Sinh viên nhận nội dung bài và lựa chọn (S04), xem đáp án và cấu trúc đúng sau khi nộp (S06). |
| `quizAttempts` | Sinh viên, hệ, mã bài, bản câu hỏi cố định, đáp án đã chọn, trạng thái và kết quả | Sinh viên tạo, cập nhật khi nháp, nộp và xem lượt của mình. Giảng viên xem qua báo cáo lớp. |
| `flashcards` | Hệ, cơ quan liên quan nếu có, nhóm, thứ tự, gợi nhớ, đáp án, metadata hình và trạng thái | Giảng viên soạn. Sinh viên đọc thẻ đã xuất bản. |
| `memorizedMarkers` | Mã sinh viên, mã cơ quan, thời điểm đánh dấu và trạng thái hoạt động nếu lưu lịch sử | Sinh viên xem, đánh dấu và bỏ dấu của mình. Giảng viên đọc số liệu qua báo cáo lớp mình. |

Thực thể giải phẫu dùng ID ổn định qua 3D, SVG, danh sách và chi tiết. Nhãn SVG tham chiếu `organId`. Metadata mesh của GLB gồm ID tệp, chỉ số node và `structureId` tùy chọn trỏ tới cơ quan hoặc cấu trúc con. Asset GLB lưu Blob bằng IndexedDB. `location` trong phiên bản học liệu là nội dung mô tả vị trí giải phẫu. [Kiểm tra GLB và ví dụ ánh xạ](viewer-3d.md#ánh-xạ-hình-học-và-kiểm-tra-tài-nguyên).

## Dữ liệu bổ trợ đề xuất

| Tập dữ liệu | Công dụng |
| --- | --- |
| `classes` | Tên lớp, giảng viên phụ trách, danh sách ID sinh viên, trạng thái mở/lưu trữ. |
| `organLessons`, `visualLessons`, `quizzes`, `flashcardGroups` | ID ổn định, `ownerId`, `publishedVersionId`, dấu lưu trữ. T09 là danh sách tổng hợp các bản ghi này. |
| `contentVersions` | ID phiên bản, trạng thái, tác giả qua bản ghi gốc, phạm vi, nội dung và tài nguyên. `students` dùng chung cho sinh viên. `class` cần thành viên lớp đang mở. `public` giữ tương thích với mẫu cũ và cấu hình A06. |
| `assignments` | Lớp, mục tiêu, thời điểm bắt đầu, hạn, trạng thái và các mục có ID riêng. Mỗi mục ghim ID học liệu, phiên bản, tài nguyên nếu có và ngưỡng quiz tùy chọn. |
| `assignmentProgress` | Tối đa một bản ghi cho mỗi nhiệm vụ, mục và sinh viên. Ghi nhận mốc hoàn thành và ID lượt quiz hoặc ôn thẻ nếu có. |
| `quizzes` | Nhóm các câu hỏi theo hệ, phiên bản, tiêu đề và quy trình xuất bản. |
| `flashcardReviews` | Lượt ôn theo sinh viên/hệ, vị trí đang xem, đánh giá từng thẻ và thời điểm hoàn thành. |
| `moderationRequests` | Loại nội dung, người gửi, bản cần duyệt, quyết định, lý do và thời điểm xử lý. |
| `topicSuggestions` | Loại chủ đề, tên, lý do, trạng thái và phản hồi. Đề xuất công khai có mã tra cứu. Đề xuất từ S02 tham chiếu sinh viên, cơ quan, hệ và người nhận theo phạm vi phụ trách hoặc hàng đợi quản trị viên. |
| `notifications` | Người nhận, hành động, bản ghi đích và thời điểm đọc. |
| `publicSettings` | Hệ ưu tiên, thứ tự và danh sách mẫu công khai đang dùng. |

## Chuyển trạng thái và kiểm tra

| Đối tượng | Chuyển trạng thái và điều kiện |
| --- | --- |
| Tài khoản | Hoạt động ↔ Vô hiệu hóa. Tài khoản quản trị mẫu chỉ đọc. Trước khi khóa hoặc đổi vai trò giảng viên cần xử lý các lớp đang mở do họ phụ trách. Phiên của tài khoản vừa vô hiệu hóa mất hiệu lực khi kiểm tra lại. |
| Lớp | Mở → Lưu trữ. Một sinh viên chỉ xuất hiện một lần trong mỗi lớp. Lớp lưu trữ và báo cáo giữ ở chế độ chỉ đọc. |
| Học liệu | Bản nháp → Đang chờ → Đã xuất bản hoặc Bị từ chối. Sửa bản bị từ chối rồi gửi bản mới. Hủy gửi khi đang chờ trả phiên bản về nháp, yêu cầu duyệt ghi «Đã hủy». Phiên bản xuất bản trước tiếp tục xuất hiện đến khi bản mới được duyệt. |
| Danh mục và tài nguyên | Nháp → Đang sử dụng/Đã xuất bản → Đã lưu trữ. Chặn lưu trữ khi còn nội dung xuất bản hoặc mẫu công khai đang tham chiếu. Giữ tham chiếu lịch sử phục vụ kết quả đã lưu. |
| Đề xuất | Giữ `status` gốc cho tra cứu. T11 suy ra `stage` từ học liệu liên kết và bản đang biên tập. Khi bị từ chối duyệt, quay lại biên soạn. Khi đủ phạm vi và đã xuất bản, ghi hoàn thành. |
| Nhiệm vụ | Lưu nháp → giao → đóng hoặc hủy. Khi đến thời điểm bắt đầu và còn trong hạn hiển thị đang hoạt động. Quá hạn tính riêng. Các lượt quiz/thẻ theo nhiệm vụ ghi cả `assignmentId` và `itemId`. |
| Trắc nghiệm | Đang làm → Đã nộp. Chỉ một bản nháp đang mở cho mỗi sinh viên và bài. Sau nộp, giữ bộ câu hỏi và kết quả của lượt. «Làm lại» tạo lượt riêng. |
| Ôn thẻ | Đang ôn → Hoàn thành khi đã đánh giá mọi thẻ trong lượt. Mỗi đánh giá là «Đã thuộc» hoặc «Cần ôn lại». Lượt «Ôn lại thẻ cần ôn» dùng tập thẻ chưa thuộc của lượt vừa xong. |
| Dấu ghi nhớ | Không có dấu ↔ Đã thuộc, duy nhất nhận diện theo cặp sinh viên–cơ quan. Dấu của cơ quan đã lưu trữ vẫn giữ trong lịch sử và tạm rời mẫu số hiện hành. |

Thống kê mức ghi nhớ theo hệ lấy số cơ quan đang xuất bản đã đánh dấu chia cho tổng số cơ quan đang xuất bản trong hệ. Tổng bằng 0 hiển thị «Chưa có học liệu». Với tổng dương, 0 là «Chưa học», từ 1 đến dưới tổng là «Đang học», bằng tổng là «Hoàn thành». Thống kê ôn thẻ và điểm trắc nghiệm hiển thị riêng. Điểm lấy số câu đúng chia số câu của lượt, bỏ trống tính sai. Hiển thị số đúng/tổng và phần trăm làm tròn một lần khi trình bày, dùng timestamp ISO ở dữ liệu và định dạng `vi-VN` khi hiển thị.

## Giao diện dữ liệu và phản hồi

Các tên HTTP mô tả hành vi adapter. Bản demo tĩnh có thể cung cấp các thao tác tương đương qua một module JavaScript nhỏ.

| Thao tác | Đọc / ghi khái niệm | Kết quả để dựng giao diện |
| --- | --- | --- |
| Tải hệ và mô hình | `GET /bodySystems`, `GET /organs`, `GET /organModels` | Danh sách có thể rỗng, bản ghi chỉ đọc theo quyền, URL mô hình và nguồn. |
| Gửi / tra cứu chủ đề | `POST /topicSuggestions`, tra cứu theo mã qua adapter hoặc theo phiên sinh viên | Khách nhận mã tra cứu. Sinh viên thấy người nhận, trạng thái và phản hồi của đề xuất của mình. Lỗi giữ bản nháp. Yêu cầu lặp của cùng sinh viên và cơ quan đang chờ dùng lại trạng thái đã có. |
| Đánh dấu / bỏ dấu | Đặt trạng thái theo cặp mã sinh viên và cơ quan | Trạng thái hiện tại và thời điểm. Gửi lại cùng thao tác giữ cùng kết quả. |
| Ôn, lưu và nộp quiz | Tạo lượt, cập nhật bản nháp, gửi xác nhận của lượt | Trạng thái và dữ liệu đã lưu. Đáp án đúng và giải thích của quiz xuất hiện ở kết quả sau nộp. |
| Soạn nội dung và duyệt | Đọc hoặc sửa bản nháp, gửi `moderationRequests`, quyết định theo phiên bản | Trạng thái mới, lý do nếu bị từ chối, thông báo cho người soạn. |
| Quản lý tài khoản / lớp / tài nguyên | Đọc danh sách, tạo/sửa theo vai trò, đổi trạng thái | Bản ghi sau thay đổi, hoặc lý do và danh sách tham chiếu đang chặn. |

Quy ước lỗi gồm 401 (hết phiên), 403 (thiếu quyền), 404 (không có bản ghi hoặc ngoài phạm vi), 409 (trùng hoặc dữ liệu vừa đổi), 422 (trường không hợp lệ), lỗi mạng (thử lại). Nếu đang nộp, hiển thị đúng một kết quả cho cùng mã thao tác. Khi tải thất bại, giữ dữ liệu đang xem nếu có và thông báo dữ liệu chưa cập nhật. Dữ liệu demo cần mẫu cho cả bốn vai trò, rỗng, lỗi, vô hiệu hóa, chờ, từ chối, hoàn thành và đã hủy/lưu trữ.
