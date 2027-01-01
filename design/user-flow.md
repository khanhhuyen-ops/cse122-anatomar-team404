# Luồng người dùng AnatomAR

Các mã màn hình trỏ đến [bảng kiểm kê](screen-list.md). Phạm vi chức năng theo [yêu cầu dự án §§06–13, 22](../.agents/skills/AnatomAR-project-requirements.md). Phân công người duyệt, phạm vi lớp, chính sách mock và cách tính tiến độ là quy tắc thiết kế đề xuất. [Trạng thái và dữ liệu](../.agents/skills/anatomar-design/references/mock-data.md).

## F01 · Khám phá khóa học và học liệu mẫu

**Khách · X01 → P01 → P02.** Từ trang chủ chọn «Khám phá các hệ cơ quan». P01 cho lọc theo tên hoặc hệ và hiển thị số mẫu có mô hình 3D công khai trong từng hệ, ví dụ «01 mô hình» cho Hệ tuần hoàn khi chỉ có Tim. Mẫu dạng văn bản hoặc ảnh vẫn mở được từ nút «Xem mẫu». P02 hiển thị tên, phần học mẫu, nguồn và điều khiển mô hình nếu có. «Mẫu công khai» chỉ liệt kê mẫu của hệ đang xem. Quay về P01 để chọn hệ khác hoặc đăng ký tại X03 để học sâu hơn.

Nếu lọc không có kết quả, «Xóa bộ lọc» khôi phục danh sách công khai. Nếu mẫu đang lưu trữ hoặc đã bị gỡ, trở về P01 qua X09. Nút quay về giữ bộ lọc còn hợp lệ.

Tại X01, khách dùng cùng trình xem toàn thân với tab Atlas S02. Khách chọn mẫu Nam/Nữ, bật một hoặc nhiều lớp và đọc vị trí, vai trò chính của bộ phận đang chọn. Trình xem hẹp mở lớp qua hộp thoại «Lớp hiển thị». Khi tải lỗi, «Thử tải lại» giữ lựa chọn mẫu và lớp. Nút «Khám phá các hệ cơ quan» dẫn tới thẻ tổng quan ngay trên trang chủ.

Người học kéo để xoay tự do quanh cơ thể. Trên desktop, rê trên hình học hợp lệ để đọc tên, click để xem chi tiết và cuộn khi đang điều khiển để thu phóng. Trên mobile, chạm ngắn để chọn, kéo một ngón để xoay và chụm hai ngón để thu phóng. Các cử chỉ giữ lựa chọn đang đọc.

## F02 · Định vị cơ quan và khám phá mô hình

**Khách · P02. Sinh viên · S02 → S03 hoặc F03.** P02 mở mô hình mẫu. Tab Atlas S02 dùng để quan sát vị trí trên mẫu Nam/Nữ. Người xem xoay, dịch, thu phóng và bật/tắt từng lớp của Open Anatomy 3D. Trên mobile, mở «Lớp hiển thị», chọn các lớp rồi bấm «Áp dụng». Rê chuột hiện tên bộ phận đang hiển thị. Click hoặc chạm ngắn hiển thị tên, nhóm, vị trí và vai trò chính. Khi ẩn lớp của bộ phận đang chọn, phần tổng quan có nút «Hiện lớp». «Bỏ chọn» thu gọn phần tổng quan. Tải lỗi hiện nút thử lại và tab Sơ đồ SVG vẫn mở được.

Tab Sơ đồ SVG dùng sơ đồ toàn thân và danh mục hệ, cơ quan của AnatomAR. Lần mở đầu hiện lớp Da và hệ đang xem nếu tệp có lớp tương ứng. Người học bật hoặc tắt từng hệ tại «Hệ hiển thị», lựa chọn được giữ trong tab trình duyệt. Hình đã ánh xạ trên sơ đồ, danh mục và chú thích đã duyệt của hệ cùng mở một `organId`.

- **Có học liệu đã xuất bản và được phép xem.** «Mở học liệu» chuyển sang S03 đúng hệ và cơ quan. Khi có GLB riêng, «Xem mô hình 3D» mở phương tiện tại S03.
- **Chưa có học liệu.** «Gửi đề xuất học liệu» mở biểu mẫu tại S02 với tên cơ quan và hệ đã chọn. Xem F03 để gửi và theo dõi phản hồi.

Ở P02/S03, người dùng chọn một cấu trúc từ danh sách hoặc hình học đã ánh xạ. Sau xoay, dịch, zoom, reset hoặc thay lớp, hover tính theo hình đang thấy. Khi phát hoạt ảnh, hover được kiểm tra theo pose hiện tại ngay cả khi con trỏ đứng yên. Khi lớp chứa ID đang chọn bị ẩn, thẻ chi tiết giữ ID và cho «Hiện lớp». Khi WebGL hoặc GLB lỗi, danh sách và chi tiết bằng văn bản giữ bộ phận đang học. [Điều khiển và trạng thái 3D](../.agents/skills/anatomar-design/references/viewer-3d.md).

Với Tim, mức 0% hiển thị mô hình nguyên vẹn có hoạt ảnh. Khi tăng mức phân tách, trình xem tải 13 GLB minh họa đã xác minh từ R2 và cho chọn từng bộ phận để đọc vị trí, vai trò. Nếu tải lỗi, người xem có thể tăng mức phân tách lại để thử lại.

Với Phổi, Dạ dày và Não bộ, «Xem hoạt ảnh» mở video minh họa ngay trong P02 hoặc dẫn từ thẻ cơ quan ở S02 tới tab «Video / Hoạt ảnh» ở S03. Video hiện ảnh xem trước, mô tả tiếng Việt và nguồn. Người xem chủ động phát, tạm dừng hoặc tua. Khi tệp lỗi, mô tả và nguồn vẫn đọc được.

Tim, Não, Phổi, Thận và Dạ dày hiển thị mô hình nguyên vẹn ở 0% và tự phát clip nếu người xem cho phép chuyển động. Kéo «Mức phân tách» hoặc chọn từ danh sách để xem các phần rời. Rê chuột hiện tên và viền xanh nhạt. Bấm, chạm hoặc chọn từ danh sách giữ lựa chọn và hiện vị trí, vai trò chính. Đưa thanh về 0% để xem lại mô hình nguyên vẹn. Khi tải bộ phận lỗi, trình xem trở về 0% và cho thử lại qua thanh điều chỉnh. Tụy dùng chế độ xem nguyên vẹn với các điều khiển camera.

## F03 · Gửi và tra cứu đề xuất chủ đề

**Khách · P01 → P03.** Chọn «Đề xuất chủ đề». Chọn loại «Hệ cơ quan» hoặc «Cơ quan», nhập tên chủ đề và lý do. Kiểm tra các trường rồi «Gửi đề xuất». Thành công hiển thị mã tra cứu và trạng thái «Đang chờ». Khách dùng mã ở phần «Tra cứu đề xuất» để đọc trạng thái và phản hồi hiển thị công khai cho chính đề xuất đó.

**Sinh viên · S02 → X07.** Chọn cơ quan, loại học liệu và ghi nội dung. Hệ thống ưu tiên giảng viên phụ trách bài cơ quan rồi đến giảng viên của hệ. A05 nhận đề xuất chưa phân công. S01 hiện các bước chờ tiếp nhận, tiếp nhận, biên soạn, chờ duyệt hoặc hoàn thành. X07 báo thay đổi trạng thái. Yêu cầu trùng khi đang xử lý giữ cùng ID.

Khi ghi lỗi, giữ nội dung rồi «Thử gửi lại». Chặn tạo bản ghi trùng nếu người dùng gửi lại cùng yêu cầu đang xử lý. Mã sai có hướng dẫn kiểm tra lại. Sau F13, P03 hiển thị «Đã chấp nhận» hoặc «Bị từ chối» cùng lý do phù hợp. Chấp nhận ghi nhận đề xuất cho danh mục cần bổ sung.

## F04 · Tài khoản, phiên và thông tin cá nhân

**Người dùng · X01/X02/X03/X04 → S01/T01/A01 → X05/X06/X07.**

1. **Đăng nhập.** Supabase xác thực email và mật khẩu. Vai trò lấy từ hồ sơ được liên kết với tài khoản Auth. Người dùng đi về khu vực đúng vai trò hoặc đích nội bộ đã yêu cầu nếu có quyền.
2. **Đăng ký.** X03 tạo tài khoản Sinh viên và yêu cầu xác minh email. Liên kết mở X02. Khi email chưa được xác minh hoặc liên kết hết hạn, người dùng có thể gửi lại từ X02 hoặc X03. Giao diện báo khi cần chờ trước lần gửi tiếp theo.
3. **Quên mật khẩu.** X04 gửi liên kết đặt lại mật khẩu qua email. Liên kết mở X04 để nhập mật khẩu mới. Liên kết đã dùng hoặc hết hạn cho phép yêu cầu email mới. Đổi thành công quay về X02.
4. **Sau đăng nhập.** Supabase lưu tên hiển thị tại X05, lựa chọn giảm chuyển động tại X06 và trạng thái đã đọc tại X07 trong Supabase. «Đăng xuất» kết thúc phiên trình duyệt. Dữ liệu đã lưu được tải lại khi đăng nhập.
5. **Truy cập.** Hết phiên tại trang riêng thì mở X08 với «Đăng nhập lại». Chọn đích quay lại từ trang nội bộ được phép. Thiếu quyền có «Về khu vực của tôi». X09 dùng cho bản ghi mất, nội dung đã ẩn hoặc bản ghi riêng ngoài phạm vi mà không cần tiết lộ sự tồn tại. Lỗi kết nối ưu tiên thông báo tại vùng nội dung và nút thử lại.

## F05 · Học theo hệ và cập nhật mức ghi nhớ

**Sinh viên · S01 → S02 Sơ đồ SVG → S03 → S01.** Mở hệ cần học từ bảng điều khiển. Chọn cơ quan và đọc hoặc xem mô hình theo F02. Nút «Đánh dấu đã thuộc» tạo dấu ghi nhớ cho sinh viên và cơ quan hiện tại. Thành công đổi trạng thái thành «Đã thuộc», đồng thời cho phép «Bỏ đánh dấu» nếu chọn nhầm.

S01 và T04 tính số cơ quan đang xuất bản, sinh viên có quyền xem và đã đánh dấu thuộc chia cho tổng cơ quan đang xuất bản và được phép xem. Tổng bằng 0 hiển thị «Chưa có học liệu». Tỷ lệ ghi nhớ, điểm bài làm và hoàn thành nhiệm vụ hiển thị độc lập.

## F06 · Ôn thẻ ghi nhớ

**Sinh viên · S01/S03 → S05.** Chọn hệ hoặc nhóm thẻ liên quan và bấm «Bắt đầu ôn». Mỗi bước trình bày một câu gợi nhớ bằng tên hoặc hình. «Hiện đáp án» mở vị trí/chức năng. Chọn «Đã thuộc» hoặc «Cần ôn lại» rồi sang thẻ kế tiếp. Có nút về thẻ trước, chỉ báo thẻ hiện tại trên tổng và «Thoát lượt ôn».

Kết thúc lượt hiển thị số thẻ đã đánh giá và hành động «Ôn lại thẻ cần ôn». Có thể tiếp tục một lượt dở từ S01 hoặc S05. Nếu không có thẻ được xuất bản, S05 dẫn về hệ khác. Đánh giá thẻ thuộc kết quả ôn thẻ. Dấu ghi nhớ cơ quan dùng thao tác riêng tại S03. Giảng viên dùng T08 để soạn và gửi duyệt thẻ theo F09/F10.

## F07 · Làm và xem kết quả trắc nghiệm ghi nhớ

**Cloud · T03 → A05 → S04/S06 hoặc T10 → S01.** Giảng viên tạo, sửa, gửi duyệt hoặc lưu trữ bộ câu hỏi của mình. Khi được duyệt, Sinh viên thuộc phạm vi công bố có thể tự luyện. T10 ghim phiên bản khi giao vào lớp Cloud. Danh sách câu hỏi cho Sinh viên giữ các mã vùng SVG và bộ phận 3D của lựa chọn. S06 hiển thị giải thích và đánh dấu đáp án sau khi Supabase chấm. Bản câu hỏi định vị nhiều mesh tiếp tục dùng bộ GLB đi kèm khi bộ phận chưa đủ điều kiện chuyển R2.

**Sinh viên · S01/S02 → S04 → S06.** Chọn hệ và bài, đọc mục tiêu, số câu và cách chấm. «Bắt đầu làm bài» mở một bản nháp cố định bộ câu. Mỗi bước hiển thị câu hỏi về vị trí hoặc chức năng cùng nhóm lựa chọn. Cho phép quay lại, đổi đáp án và tiếp tục khi mở lại phiên. Mỗi câu có một đáp án đúng. Thời gian làm do sinh viên tự điều chỉnh.

«Kiểm tra và nộp» mở tóm tắt câu đã trả lời, câu bỏ trống và liên kết đi tới từng câu. Hộp thoại xác nhận ghi rõ câu bỏ trống tính 0 điểm và kết quả sẽ được lưu. Chỉ chuyển sang S06 khi đã ghi nhận lượt làm. Lỗi giữ bản nháp và cho nộp lại cùng lượt.

S06 hiển thị số đúng/tổng, tỷ lệ, đáp án đã chọn, đáp án đúng và giải thích, kể cả câu sai hoặc bỏ trống. «Làm lại» tạo lượt mới. «Xem lại hệ cơ quan» quay về S02 ở đúng hệ. Khi chưa từng làm, S01 hiển thị «Chưa có lượt làm» tại phần điểm.

## F08 · Quản lý lớp và đọc tiến độ

**Giảng viên · T01 → T07 → T04.** Tạo lớp, nhập tên và mô tả. T07 có Tổng quan, Thành viên, Nhiệm vụ, Học liệu và Tiến độ. Thao tác lặp lại báo sinh viên đã có trong lớp. Gỡ thành viên giữ dữ liệu cá nhân và thu hồi quyền theo lớp. Lưu trữ chốt báo cáo và dừng việc giao nhiệm vụ.

T04 chọn lớp mình quản lý, lọc theo hệ và nhiệm vụ. Báo cáo lớp lấy trung bình các tỷ lệ ghi nhớ có mẫu số, trung bình phần trăm bài làm đã nộp và số lượt sinh viên hoàn thành nhiệm vụ trên tổng lượt giao. Chọn tên sinh viên để xem chi tiết. Giá trị 0 được giữ khi có dữ liệu đo.

«Xuất báo cáo (.csv)» trên T07 tải tiến độ cả lớp. Trên T04 tệp theo lớp, sinh viên, hệ và nhiệm vụ đang xem. Lớp lưu trữ dùng số liệu đã chốt. Tệp UTF-8 có họ tên, email, mức ghi nhớ, điểm trung bình, thẻ, xác nhận bài đọc và trạng thái nhiệm vụ.

## F09 · Soạn cơ quan, trắc nghiệm, sơ đồ và thẻ

**Giảng viên · T01 → T09 → T03/T05/T08.** T02 và T06 chuyển tới Biên soạn Atlas T05, giữ tham số bản ghi.

| Loại | Trình tự | Kiểm tra trước khi gửi duyệt |
| --- | --- | --- |
| Tài liệu cơ quan | T05 chọn cơ quan trên SVG hoặc danh mục → nhập tên, tên khoa học, vị trí giải phẫu, cấu tạo, chức năng và nguồn → lưu nháp hoặc gửi duyệt | Giữ ID cơ quan, dữ liệu vị trí cũ và quyền sở hữu. Chức năng, cấu tạo và nguồn HTTPS bắt buộc khi gửi duyệt |
| Cơ quan mới | T05 → Đề xuất cơ quan mới → chọn hệ, nhập tên cơ quan và nội dung → lưu nháp hoặc gửi duyệt | Sau khi A05 duyệt, cơ quan có định danh và xuất hiện trong danh mục của hệ. Chú thích SVG dùng định danh đó. Một vùng bấm trên hình cần đường hình học đã ánh xạ. |
| Bộ mô hình cơ quan do giảng viên tải lên | T05 chọn cơ quan → «Thêm bộ mô hình 3D (.glb)» → chọn các GLB bộ phận → nhập tên, vị trí và chức năng của từng mesh → xem trước → lưu nháp hoặc gửi duyệt | Các tệp dùng chung hệ tọa độ, gốc và tỷ lệ. GLB 2.0 có dữ liệu nhúng, tối đa 100 MB mỗi tệp. Có thể thêm GLB nguyên vẹn ở 0%. Vị trí và chức năng theo mesh, tác giả và giấy phép cần có khi gửi duyệt |
| Trắc nghiệm | T03 tạo bản nháp theo hệ → thêm câu/lựa chọn → chọn đáp án đúng, nhập giải thích → xem thử | Ít nhất một câu, mỗi câu có bốn lựa chọn khác nhau, đúng một đáp án và có giải thích |
| Sơ đồ chú thích đã soạn | T05 → Sơ đồ chú thích đã soạn → mở hoặc tạo sơ đồ → chọn cơ quan trực tiếp trên SVG toàn thân hoặc trong danh sách → nhập nhãn chú thích → xem trước | Dùng SVG toàn thân cho mọi hệ. Giữ nhãn và ID cơ quan của nội dung đã soạn. Biểu mẫu và dữ liệu mới bỏ tọa độ X/Y |
| Thẻ ghi nhớ | T08 chọn hệ → soạn mặt gợi nhớ và mặt đáp án → sắp thứ tự, xem trước hai mặt | Có mặt gợi nhớ, đáp án và mô tả văn bản phù hợp nếu dùng hình |

Mỗi form có «Lưu bản nháp» và «Xem trước». «Gửi duyệt» kiểm tra dữ liệu và đưa phiên bản vừa gửi sang «Đang chờ». Bản nháp chưa xuất bản có thể lưu trữ. Muốn sửa mục đã xuất bản thì tạo bản nháp mới. Rời trang khi chưa lưu có «Ở lại» hoặc «Rời trang». Dữ liệu vừa nhập được giữ nếu gửi lỗi.

Trên T03/T08, «Nhập hàng loạt» mở tệp mẫu CSV hoặc JSON và bảng xem trước có lỗi theo dòng. Sau khi xác nhận, các mục hợp lệ được thêm vào cuối bản đang soạn. Chọn «Lưu bản nháp» hoặc «Gửi duyệt» để lưu. T03 nhập câu chữ và câu định vị SVG qua tệp. Câu định vị 3D được soạn trong biểu mẫu.

Phạm vi mới gồm «Dùng chung cho sinh viên» và «Chỉ các lớp được chọn». Chỉ giảng viên phụ trách chọn được lớp mở của mình. Mẫu công khai dùng cấu hình A06. Dữ liệu lớp và tài liệu của lớp được kiểm tra lại ở mock API khi mở.

## F10 · Duyệt, xuất bản và lưu trữ học liệu

**Giảng viên · T03/T05/T08 → Quản trị viên A05 → Thông báo X07.** A05 xem số phiên bản, nội dung, nguồn, lớp và bản xem trước SVG/3D. Khi duyệt, mock API kiểm tra phạm vi và nguồn tệp rồi cập nhật bản xuất bản. Phiên bản trước vẫn được sinh viên dùng trong thời gian chờ, và tiếp tục phục vụ nhiệm vụ đã ghim phiên bản nếu còn được phép xem. Khi từ chối, giảng viên nhận lý do, sửa và gửi lại.

Giảng viên có thể «Hủy gửi duyệt» khi yêu cầu còn đang chờ. Bản nháp được giữ để sửa. Nếu trạng thái đã thay đổi ở nơi khác, tải lại hàng đợi và giữ ngữ cảnh. Quản trị viên lưu trữ nội dung đã xuất bản khi không còn phụ thuộc đang hoạt động. Kết quả học đã lưu vẫn hiển thị theo phiên bản tại thời điểm làm. Liên kết đến nội dung không còn được công bố dùng X09.

T01 hiện số học liệu chờ duyệt. Sau khi duyệt một học liệu SVG, sinh viên thấy mục đó trong danh sách học liệu của hệ tại S02.

Quản trị viên có thể xem trước bộ GLB trong hàng đợi duyệt. Sau khi duyệt, sinh viên trong phạm vi được cấp quyền mở tab «Mô hình 3D» của S03. Kéo thanh phân tách và chọn mesh trên hình hoặc trong danh sách để xem vị trí và chức năng. Các mô tả vẫn đọc được khi WebGL lỗi. Dữ liệu mô phỏng dùng chung giữa các vai trò trong cùng hồ sơ trình duyệt và địa chỉ web.

## F11 · Quản lý tài khoản và phân quyền

**Quản trị viên · A01 → A02.** Tìm/lọc tài khoản theo tên, email mẫu, vai trò và trạng thái. «Thêm tài khoản» mở biểu mẫu cho vai trò Sinh viên hoặc Giảng viên. Chỉnh sửa tên, vai trò hoặc trạng thái theo từng bản ghi. Email mẫu là duy nhất. Xác nhận đổi vai trò hoặc «Vô hiệu hóa tài khoản» và nêu hiệu lực với truy cập.

Khi tài khoản giảng viên còn phụ trách lớp đang mở, hướng dẫn xử lý lớp trước khi đổi vai trò hoặc vô hiệu hóa. Tài khoản quản trị mẫu chỉ đọc. Vô hiệu hóa giữ dữ liệu nghiệp vụ và chặn đăng nhập hoặc tiếp tục phiên cũ. «Kích hoạt lại» yêu cầu xác nhận. Báo lỗi tại trường hoặc vùng danh sách và giữ bộ lọc sau khi cập nhật.

## F12 · Cấu hình hệ, thư viện mô hình và nội dung công khai

**Quản trị viên · A01 → A03/A04/A06.** A03 tạo/sửa hệ, tên, mô tả, đề mục và thứ tự; xem danh sách cơ quan cùng tài nguyên gắn kèm; thêm cơ quan con, sửa tên/mô tả hoặc gỡ cơ quan khỏi hệ đang cấu hình. Gỡ chỉ xóa liên kết với hệ này, không xóa bản ghi cơ quan hay quan hệ với hệ khác. A04 đăng ký tham chiếu tệp GLB/SVG/ảnh, chọn cơ quan hoặc chế độ sử dụng, nhập tác giả, nguồn, giấy phép và mô tả thay thế. Chạy xem trước, kiểm tra tệp và khai báo hoạt ảnh nếu có. A06 chọn các hệ, cơ quan và tài nguyên mẫu công khai. Quản trị viên điều chỉnh thứ tự hệ và cơ quan, xem chi tiết mẫu, xem trạng thái chưa lưu và có thể đặt lại trước khi xác nhận. Trang chủ và danh mục Khách áp dụng lựa chọn đã lưu. Danh mục học và soạn bài vẫn dùng các hệ hiện hoạt theo A03.

Xác nhận trước khi lưu trữ hệ hoặc tài nguyên đã dùng. Khi còn cơ quan, mô hình mẫu hoặc học liệu xuất bản tham chiếu, hiển thị danh sách phụ thuộc và hướng dẫn đổi liên kết trước. Chỉ cấu hình mẫu từ các cơ quan đã xuất bản và mô hình còn dùng được. «Hủy» bỏ thay đổi đang nhập theo quy tắc dữ liệu chưa lưu. Công khai đọc cấu hình đã lưu gần nhất.

**Tài nguyên Cloud · T05/T09/A04 → S03.** Giảng viên hoặc quản trị viên đăng nhập Supabase, chọn cơ quan/hệ, tải tệp và ảnh thu nhỏ, sau đó lưu nháp hoặc xuất bản. Form báo tiến độ, lỗi và kết quả lưu đã xác nhận. Người học có session mở tài nguyên đã xuất bản ở S03. Xóa tài nguyên gỡ metadata khỏi danh sách và chuyển tệp R2 sang hàng đợi dọn. [Thiết lập tài nguyên Cloud](../docs/r2-supabase-setup.md).

## F13 · Xử lý đề xuất chủ đề

**Quản trị viên · A01 → A05. Khách · P03.** Mở nhóm «Đề xuất chủ đề», lọc đang chờ và đọc tên, loại, lý do. «Chấp nhận đề xuất» ghi nhận phạm vi cần bổ sung. «Từ chối đề xuất» yêu cầu lý do hiển thị cho người gửi. Quản trị viên đọc kết quả trong hàng đợi. Khách xem kết quả ở P03 bằng mã tra cứu. Nếu một quản trị viên khác đã xử lý, tải lại trạng thái trước khi thao tác tiếp.

**Đề xuất từ atlas · S02 → X07 → T11 hoặc A05.** T11 xử lý đề xuất được giao và mở T05 để biên soạn. A05 tiếp nhận đề xuất chưa được phân công hoặc được chuyển lên. Xem chu trình F18.

## AI-1 đến AI-3 · Nhánh tùy chọn (§12)

| Nhánh | Điểm mở | Đầu vào và đầu ra | Thao tác thủ công luôn có |
| --- | --- | --- | --- |
| AI-1 · Nhận diện cơ quan | S02 | Chọn vùng hoặc ảnh mẫu → gợi ý cơ quan, cấu trúc liên quan và căn cứ hiển thị → xác nhận hoặc chọn lại. | Danh sách cơ quan và bộ lọc |
| AI-2 · Gợi ý ôn lại | S01/S06 | Chọn phạm vi tiến độ → gợi ý hệ cần ôn, ghi dữ liệu dùng để suy luận → xác nhận, chỉnh hoặc bỏ qua. | Xem tiến độ và chọn hệ |
| AI-3 · Giải thích cấu trúc | S03 | Chọn cấu trúc → xem giải thích và nguồn kiểm chứng nếu có → dùng hoặc bỏ qua. | Thẻ mô tả giải phẫu đã xuất bản |

Nếu thực hiện, mỗi nhánh có kiểm tra đầu vào, «Đang phân tích…», «Chưa đủ dữ liệu», kết quả có giải thích, chưa chắc chắn và lỗi. Cung cấp «Thử lại», «Dùng cách thủ công» và đường báo cáo phản hồi sai. Cho phép chấp nhận, sửa hoặc từ chối trước khi lưu gợi ý phù hợp. Bản gợi ý giữ nhãn và nằm ngoài nội dung đã duyệt cho tới khi được kiểm chứng.

## F14 · Tìm hiểu AnatomAR

**Khách · X01/X10 → X01 hoặc X03.** Từ liên kết «Giới thiệu» ở Header/Footer, đọc mục tiêu của nguyên mẫu, các cách học dự kiến và trạng thái triển khai. «Quay về trang chủ» trở lại X01; «Tạo tài khoản» bắt đầu luồng X03. Nội dung giới thiệu chỉ mô tả phạm vi dự án, không thay thế học liệu giải phẫu đã duyệt.

## F15 · Quản lý kho học liệu

**Giảng viên · T01 → T09 → T03/T05/T08.** Lọc học liệu của mình theo tên, hệ, cơ quan, loại, trạng thái, phạm vi và ngày. Xem trước, tạo bản sửa, nhân bản, gửi hoặc hủy gửi duyệt và lưu trữ bản nháp. Bản sao bài cơ quan chọn cơ quan cùng hệ hiện chưa có bài. Phiên bản xuất bản tiếp tục được dùng trong lúc bản sửa chờ duyệt.

## F16 · Tạo và giao nhiệm vụ

**Giảng viên · T07/T09 → T10 → X07 → S01.** Chọn lớp mở do mình quản lý, nhập mục tiêu và hạn, chọn học liệu đã duyệt dành cho lớp, lưu nháp hoặc xác nhận giao. Sinh viên mở nhiệm vụ từ thông báo hoặc S01 và dùng S02–S06. Xác nhận đọc và khám phá được ghi riêng. Lượt quiz/ôn thẻ có ID nhiệm vụ và mục được giao. Quiz có thể yêu cầu ngưỡng phần trăm, kèm hai tùy chọn «Đảo thứ tự câu hỏi» và «Đảo thứ tự đáp án» lưu trong cấu hình mục nhiệm vụ; khi sinh viên bắt đầu làm bài tại S04, thứ tự ngẫu nhiên được cố định trong bản nháp của lượt làm để tải lại trang không làm đổi thứ tự và ký hiệu A–D khớp vị trí hiển thị. Mỗi mục giữ ID phiên bản đã giao. Quá hạn tính theo hạn và mốc hoàn thành, trong khi nhiệm vụ đã giao vẫn có thể được làm đến khi giảng viên đóng.

«Sao chép nhiệm vụ» mở biểu mẫu mới có tên, mục tiêu, học liệu đủ quyền cho lớp nhận và ngưỡng điểm đã chọn. Nếu đã có phiên bản xuất bản mới, biểu mẫu chọn bản mới và thông báo. Học liệu ngoài phạm vi của lớp được liệt kê để giảng viên chọn mục khác. Giảng viên đặt lịch mới và xác nhận giao để sinh viên nhận thông báo.

## F17 · Theo dõi kết quả nhiệm vụ

**Giảng viên · T10 → T04.** Xem số mục hoàn thành theo sinh viên. Lọc báo cáo theo nhiệm vụ rồi mở hồ sơ sinh viên trong lớp. T10 cho chỉnh hạn, nhắc trong ứng dụng, đóng hoặc hủy. Kết quả giữ sau đóng, hủy và lưu trữ lớp.

T01 và T04 cho lọc sinh viên trong lớp đang mở theo nhiệm vụ chưa hoàn thành có hạn trong 48 giờ, nhiệm vụ quá hạn hoặc lượt trắc nghiệm cuối dưới ngưỡng. Dùng điểm tối thiểu của mục được giao hoặc 70% mặc định. Giảng viên xác nhận nhắc theo danh sách đang lọc, sau đó hệ thống kiểm tra lại tiến độ và thành viên. Mỗi sinh viên nhận tối đa một lời nhắc cho mỗi nhiệm vụ hoặc một lời nhắc ôn theo lớp trong ngày theo giờ Việt Nam.

## F18 · Tiếp nhận và xử lý đề xuất

**Giảng viên · T11 → T05 → A05 → X07 → S02/S03.** Tiếp nhận đề xuất được giao, liên kết bản soạn, gửi duyệt. Nếu bản bị từ chối, đề xuất trở lại đang biên soạn. Hoàn thành khi bản đã xuất bản đáp ứng đúng loại và người gửi có quyền mở. T11 cho từ chối kèm lý do hoặc chuyển về A05.

## F19 · Trình chiếu giảng dạy

**Giảng viên · T05/T09 → Chế độ giảng dạy.** Mở SVG toàn thân, Atlas 3D hoặc mô hình của bài. Bật/tắt lớp phù hợp, xoay, dịch, thu phóng, phân tách và phát/dừng clip khi có. Có thể ẩn tên hoặc mô tả để đặt câu hỏi trong lớp. Chế độ «Đố ngẫu nhiên 1 bộ phận» tự chọn và làm nổi một cấu trúc đang hiển thị trên SVG hoặc mô hình 3D, tự bật ẩn tên và ẩn mô tả, sau đó mở nút «Công bố đáp án» để hiện tên và chức năng cho cả lớp. «Lưu góc nhìn trình chiếu» lưu loại trình xem, mức phân tách, lớp đang bật và góc camera theo bài học vào `localStorage` để khôi phục nhanh khi lên lớp. Bấm thoát hoặc Escape để về biểu mẫu.

## F20 · Thực hành định vị SVG và 3D

**T03 → A05 → S04 → S06.** Giảng viên chọn kiểu định vị, bốn vùng SVG khác nhau, mô tả từng vị trí, đáp án thuộc hệ của bộ và lời giải. Sau duyệt, sinh viên chọn bằng sơ đồ hoặc radio và tiếp tục lượt nháp như quiz chữ. Sau khi nộp, S06 hiện đáp án và vùng đúng. Khi SVG lỗi, nhóm phương án văn bản vẫn dùng được.

Với định vị 3D, giảng viên chọn cơ quan và bộ mô hình có sẵn hoặc bộ GLB đã duyệt. Bấm trực tiếp lên mô hình hoặc dùng danh sách radio để gán bốn cấu trúc khác nhau, chọn đáp án đúng rồi xem trước và gửi duyệt. Bộ GLB phải được cấp quyền cho toàn bộ phạm vi của đề. A05 xem bộ mô hình đã chọn, đáp án và giải thích trước khi duyệt.

Sinh viên ở S04 chọn cấu trúc trên mô hình hoặc bằng radio và tiếp tục được lượt đang làm. S06 hiện cấu trúc đúng, lựa chọn của sinh viên và giải thích. Câu hỏi đã lưu giữ bộ mô hình và các ID cấu trúc đã gán. Nếu bộ đó không còn khả dụng hoặc WebGL lỗi, sinh viên vẫn dùng văn bản để làm bài và xem kết quả.

## F21 · Ôn câu sai, thẻ đến hạn và bài củng cố

**S06 → S03/S05.** Lọc câu sai hoặc bỏ trống. Mở bài hoặc thẻ gắn cơ quan theo phạm vi được cấp. Khi thiếu liên kết, mở danh mục của hệ. **S01 → S05.** Thẻ cần ôn lại đến hạn sau 1 ngày, thẻ đã thuộc sau 3 ngày. Lịch lấy đánh giá gần nhất trong phiên bản hiện hành. S05 lưu lượt ôn đến hạn hoặc theo cơ quan độc lập với lượt ôn toàn nhóm và lượt theo nhiệm vụ.

**T04 → T10.** Trong phạm vi lớp, lấy lượt nộp cuối của từng thành viên theo phiên bản và mục nhiệm vụ. T04 hiển thị số sai trên số đã nộp và số chưa nộp. T10 nhận học liệu đã duyệt có quyền giao để điền trước cho bản nháp. Giảng viên chọn hạn, xem lại học liệu và xác nhận giao.

## F22 · Hỏi đáp theo bài cơ quan

**S03 → T11 → X07 → S01/S03.** Sinh viên chọn lớp đang mở khi gửi câu hỏi. Lưu bài, cơ quan và phiên bản đang xem, gồm bản ghim nếu đến từ nhiệm vụ. Giảng viên của lớp trả lời, có thể chọn bài mà sinh viên có quyền đọc và đánh dấu «Ghim thành Hỏi đáp chung (FAQ) cho lớp này» (cũng như bật/tắt ghim đối với câu đã trả lời trong lớp đang mở). Sinh viên nhận thông báo và đọc lại lịch sử. Trên S03, mục «Câu hỏi thường gặp của lớp» hiển thị các câu đã ghim của lớp đang học, ẩn tên người hỏi để bảo vệ riêng tư và lọc học liệu đính kèm theo quyền hiện tại; sinh viên ngoài lớp không thấy FAQ của lớp khác.

**Trợ lý giải phẫu · S01 Bản Demo và Bản Cloud.** Sinh viên đăng nhập theo chế độ đã chọn và mở «Hỏi đáp giải phẫu». Trợ lý hiển thị câu trả lời và liên kết tới nguồn trong danh mục giải phẫu. Khi API gặp lỗi, sinh viên có thể thử lại hoặc tiếp tục các hoạt động học.

## F23 · Đối chiếu phiên bản và theo dõi độ phủ

**A01/A03 → A05/A04.** Độ phủ đếm học liệu đang xuất bản theo hệ, gồm bài cơ quan có gắn 3D. Mở ô để xem danh sách theo hệ và loại. A05 đối chiếu nội dung, nguồn và phạm vi với bản xuất bản tại thời điểm ra quyết định. Hộp thoại liệt kê nhiệm vụ đang dùng bản trước. Lịch sử lọc được theo hệ, loại và quyết định. A04 mở Sửa metadata từ thẻ tài nguyên hoặc danh mục và lưu nguồn, tác giả, giấy phép, mô tả thay thế cùng trạng thái xác nhận. Quản trị viên cần điền đủ thông tin trước khi xác nhận. Thao tác xác nhận giữ nguyên tệp và phiên bản phân phối của các mẫu đã duyệt. Trạng thái công khai tuân theo phê duyệt phát hành. Tài nguyên danh mục có thể được lưu trữ và khôi phục khi đáp ứng điều kiện tham chiếu.

## F24 · Đọc giáo trình theo bài

**S01/S02/S03 → Giáo trình trong S02.** Sinh viên tìm theo tên bài hoặc hệ cơ quan và có thể mở bài trực tiếp từ Atlas. Trình đọc hiện trang in và trang PDF, mở bản được cấp quyền từ R2 tại đúng bài, hỗ trợ chuyển trang và lưu ghi chú trong Supabase. Người học có thể mở PDF cá nhân trong cùng trình đọc.

**T10/S01 → Giáo trình trong S02.** Nhiệm vụ theo bài mở ngay tại trang đã giao. Hệ thống ghi nhận đã mở sau khi cấp quyền vào tệp. «Xác nhận đã đọc» ghi trạng thái hoàn thành của sinh viên và cập nhật báo cáo của giảng viên.

**T10 → S01 → S02/S04 → T04/T10.** Giảng viên chọn bài đọc, quiz và hạn trong cùng nhiệm vụ. Khi sinh viên mở PDF từ nhiệm vụ, ghi nhận đã mở. Hoàn thành mục đọc bằng nút xác nhận, còn quiz được chấm riêng. Giảng viên xem số bài đã xác nhận theo từng sinh viên. Hiệu lực nhiệm vụ theo lớp và phiên bản tài liệu đã giao.

### Atlas, AR, thẻ và quản trị Cloud

X01 tải hai mẫu cơ thể và dữ liệu danh mục đã xuất bản. Từ sơ đồ S02, người học chọn cơ quan hoặc so sánh thông tin rồi sang S03. S03 hiển thị mô hình trước khi người học chọn AR. Nếu trình duyệt hỗ trợ, người học tiếp tục theo yêu cầu camera của thiết bị. Nếu thiếu hỗ trợ camera/AR, trình xem 3D vẫn sẵn sàng.

Giảng viên tạo bản nháp ở T08 và gửi duyệt. Quản trị viên xem nội dung và phiên bản trước ở A05 trước khi chấp nhận hoặc từ chối. Mỗi sinh viên ở S05 nhận phiên bản được cấp quyền, lật thẻ, lưu đánh giá và có thể lọc đến hạn. Các màn quản trị dùng tài khoản Supabase đúng vai trò; A02 giữ hồ sơ mẫu ở chế độ chỉ xem và quản lý tài khoản đã liên kết Auth.
