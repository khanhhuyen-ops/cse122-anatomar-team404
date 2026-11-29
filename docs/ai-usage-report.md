# Báo cáo sử dụng AI

Mỗi prompt làm việc trên AnatomAR có một mục riêng theo thứ tự thời gian. Mục ghi rõ phần AI thực hiện, phần nhóm tự sửa và kết quả kiểm chứng thực tế.

## 2026-11-26 · Tổ chức cấu trúc dự án cho nhóm hai thành viên

- **Công cụ**. Codex, PowerShell, Python, Git và Node.js.
- **Prompt chính**. Sau mỗi prompt, khai báo việc dùng AI. Bổ sung cấu trúc thư mục theo yêu cầu CSE122 cho nhóm hai thành viên và giữ các thư mục hiện có để dễ tra cứu, sửa lỗi và nâng cấp.
- **Phần AI sinh**. Tạo các thư mục còn thiếu, tệp nhận diện thư mục rỗng, tệp nền CSS và JS có chú thích, liên kết Figma, tài liệu đề xuất và phân công. Cập nhật README, quy ước báo cáo và người phụ trách của 32 màn hình.
- **Phần nhóm tự sửa**. Nhóm cung cấp số thành viên và yêu cầu bảo toàn cấu trúc hiện có. Chưa ghi nhận chỉnh sửa thủ công của nhóm sau đầu ra AI. Phân công dùng mã `SV1` và `SV2` để nhóm đối chiếu.
- **Cách kiểm chứng**. Đối chiếu mục §20, kiểm tra đường dẫn Markdown, dữ liệu JSON, cú pháp hai tệp JS và phân công 16 màn hình mỗi người. Thử tải bảy tệp qua HTTP cục bộ. So sánh mã băm bốn tệp có sẵn và trạng thái Git của hai demo. Lần kiểm tra bảng đầu tiên gặp lỗi mã hóa dấu gạch trong khoảng mã màn hình. Đã chỉnh phép kiểm tra và chạy lại thành công. Phép thử HTTP chỉ kiểm tra các tệp tĩnh ở giai đoạn chuẩn bị triển khai.
- **Điều học được**. Một bảng kiểm kê duy nhất giúp đối chiếu mã màn hình, người phụ trách, tệp và minh chứng. Khi sắp xếp cấu trúc, kiểm tra đường dẫn và dữ liệu riêng với hành vi ứng dụng để biết phần nào đã được xác minh.

## 2026-11-29 · Triển khai đăng nhập, đăng ký và đặt lại mật khẩu

- **Công cụ**. Copilot SDK trong VS Code, PowerShell và trình duyệt tích hợp.
- **Prompt chính**. Đọc `AGENTS.md`, `README.md`, `db.json`, cấu trúc `pages/`, `css/`, `js/`; dựa trên Figma và quy chuẩn dự án để triển khai chức năng đăng nhập/đăng ký và các trang liên quan.
- **Phần AI sinh**. Tạo giao diện X02–X04; mock API đọc tài khoản từ `db.json`, đăng ký và cập nhật mật khẩu vào lưu trữ cục bộ; tạo phiên demo, kiểm tra tài khoản vô hiệu hóa và thêm tài khoản mẫu. Cập nhật README và kiểu dùng chung.
- **Phần nhóm tự sửa**. Chưa ghi nhận chỉnh sửa thủ công của nhóm. Dashboard theo vai trò chưa có trong repository; sau đăng nhập demo hiển thị rõ trạng thái phiên thay vì điều hướng tới trang chưa tồn tại.
- **Cách kiểm chứng**. Đã đọc yêu cầu F04, đặc tả, kiểm kê và luồng; kiểm tra Figma nhưng quyền hiện tại chỉ cho xem board tổng quan, không cho đọc chính xác nội dung các frame xác thực. Chạy ứng dụng qua HTTP cục bộ và kiểm thử bằng trình duyệt: đăng nhập thành công, đăng ký rồi đăng nhập, đặt lại mật khẩu rồi đăng nhập bằng mật khẩu mới, từ chối tài khoản vô hiệu hóa, email trùng, mật khẩu sai, xác nhận mật khẩu lệch và mã reset sai. Kiểm tra reflow ở 320 px trên cả ba trang; `git diff --check` và kiểm tra JSON được thực hiện sau khi sửa.
- **Điều học được**. Trong bản demo client-side, cần nói rõ ranh giới giữa phiên mô phỏng và xác thực production; tránh điều hướng thành công tới dashboard chưa được triển khai.
- **Còn chờ nhóm**. Đối chiếu pixel với frame xác thực trên Figma; xác nhận luồng chuyển dashboard khi các trang theo vai trò được triển khai; thay mock client-side bằng backend xác thực trước khi dùng dữ liệu thật.

## 2026-11-30 · Hoàn thiện các màn hình dùng chung

- **Công cụ**. Copilot SDK trong VS Code, trình duyệt tích hợp, PowerShell và Git.
- **Prompt chính**. Xem thiết kế Figma AnatomAR cùng tài liệu `design/`, `docs/`, `css/`, `js/`, `pages/`; xác định và triển khai các màn hình dùng chung còn thiếu theo quy chuẩn dự án.
- **Phần AI sinh**. Tạo Landing page (X01), Giới thiệu (X10/F14), Hồ sơ (X05), Cài đặt (X06), Thông báo (X07), 403 (X08), 404 (X09) và Header/Footer dùng chung. Bổ sung mock thao tác hồ sơ, cài đặt giảm chuyển động, trạng thái thông báo và huy hiệu chưa đọc; đồng bộ trang xác thực đang có. Cập nhật đặc tả, kiểm kê, luồng người dùng, phân công nhóm và README.
- **Phần nhóm tự sửa**. Chưa ghi nhận chỉnh sửa thủ công của nhóm trong các thay đổi này.
- **Cách kiểm chứng**. Figma chỉ xem được board tổng quan; không đọc được nội dung frame đủ rõ để đối chiếu pixel. Chạy ứng dụng qua HTTP cục bộ và kiểm tra trên trình duyệt: các trang hiển thị và reflow ở 320 px; cập nhật hồ sơ và initials; lưu cài đặt; lọc/đánh dấu thông báo và cập nhật badge; menu mobile/Escape; đăng xuất; chuyển trang được bảo vệ sang 403; About và 404. Thử đăng xuất xác nhận URL đích là `/index.html`. `db.json` parse thành công bằng PowerShell `ConvertFrom-Json`; `git diff --check` không báo lỗi. Repository không có build/test runner được cấu hình.
- **Điều học được**. Các trạng thái dùng chung (phiên khách/đăng nhập, chưa đọc, lỗi và chuyển động) cần được kiểm tra cùng lúc với từng trang, không chỉ đối chiếu bố cục tĩnh.
- **Còn chờ nhóm**. Đối chiếu chi tiết với frame Figma khi có quyền truy cập; duyệt nội dung và giao diện; thay mock client-side/lưu trữ cục bộ bằng API và xác thực production trước khi dùng dữ liệu thật.
