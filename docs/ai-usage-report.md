# Báo cáo sử dụng AI

Mỗi prompt làm việc trên AnatomAR có một mục riêng theo thứ tự thời gian. Mục ghi rõ phần AI thực hiện, phần nhóm tự sửa và kết quả kiểm chứng thực tế.

## 2026-11-26 · Tổ chức cấu trúc dự án cho nhóm hai thành viên

- **Công cụ**. Codex, PowerShell, Python, Git và Node.js.
- **Prompt chính**. Sau mỗi prompt, khai báo việc dùng AI. Bổ sung cấu trúc thư mục theo yêu cầu CSE122 cho nhóm hai thành viên và giữ các thư mục hiện có để dễ tra cứu, sửa lỗi và nâng cấp.
- **Phần AI sinh**. Tạo các thư mục còn thiếu, tệp nhận diện thư mục rỗng, tệp nền CSS và JS có chú thích, liên kết Figma, tài liệu đề xuất và phân công. Cập nhật README, quy ước báo cáo và người phụ trách của 32 màn hình.
- **Phần nhóm tự sửa**. Nhóm cung cấp số thành viên và yêu cầu bảo toàn cấu trúc hiện có. Chưa ghi nhận chỉnh sửa thủ công của nhóm sau đầu ra AI. Phân công dùng mã `SV1` và `SV2` để nhóm đối chiếu.
- **Cách kiểm chứng**. Đối chiếu mục §20, kiểm tra đường dẫn Markdown, dữ liệu JSON, cú pháp hai tệp JS và phân công 16 màn hình mỗi người. Thử tải bảy tệp qua HTTP cục bộ. So sánh mã băm bốn tệp có sẵn và trạng thái Git của hai demo. Lần kiểm tra bảng đầu tiên gặp lỗi mã hóa dấu gạch trong khoảng mã màn hình. Đã chỉnh phép kiểm tra và chạy lại thành công. Phép thử HTTP chỉ kiểm tra các tệp tĩnh ở giai đoạn chuẩn bị triển khai.
- **Điều học được**. Một bảng kiểm kê duy nhất giúp đối chiếu mã màn hình, người phụ trách, tệp và minh chứng. Khi sắp xếp cấu trúc, kiểm tra đường dẫn và dữ liệu riêng với hành vi ứng dụng để biết phần nào đã được xác minh.

## 2026-11-27 · Hoàn thiện thiết kế Figma và đối chiếu CSE122

- **Công cụ**. Codex, Figma MCP, Figma Desktop với plugin phát triển cục bộ, Edge, PowerShell, Python và Git.
- **Prompt chính**. Rà soát và chỉnh trực tiếp thiết kế AnatomAR trên Desktop và Mobile. Bổ sung SVG tương tác, hoàn thiện nghiệp vụ bốn vai trò, các trạng thái và tài liệu bàn giao theo đề CSE122. Phạm vi thiết kế UI/UX và đặc tả nghiệp vụ.
- **Phần AI sinh**. Thêm chế độ SVG và các vùng chọn Tim/Phổi trái, bổ sung trình soạn trắc nghiệm A–D, chú thích SVG, hộp thoại CRUD, đề xuất, duyệt và phản hồi. Nối điều hướng theo vai trò và cập nhật Design System, sitemap, user flow, kiểm kê và hợp đồng Mock API.
- **Phần nhóm tự sửa**. Nhóm cung cấp thiết kế, đề bài và yêu cầu hiệu chỉnh. Chưa ghi nhận sửa thủ công sau lần cập nhật này. Nhóm cần duyệt nội dung giải phẫu, xác nhận nguồn tài nguyên, hoàn thiện minh chứng và tự giải thích luồng trước khi nộp.
- **Cách kiểm chứng**. Figma MCP hết hạn mức Starter. Bản cập nhật được thực hiện trong Figma Desktop rồi mở lại từ liên kết prototype trong Edge. Kiểm tra cấu trúc 64 màn hình nền và đích liên kết trên hai trang. Bấm thử nhánh SVG → Phổi trái → gửi đề xuất trên Mobile, tooltip và chọn Tim trên Desktop, từ chối trắc nghiệm → lý do → phản hồi → mở lại trình soạn. Kiểm tra ảnh xuất trước và sau khi chỉnh chồng chữ.
- **Điều học được**. Điểm chọn di chuyển theo tư thế dựng sẵn giúp kiểm tra tương tác trong Figma. Picking theo hình học, quy tắc che khuất và clip GLB cần kiểm bằng viewer thật. Gói Starter giới hạn thao tác kết hợp nên các kết quả duyệt dùng những frame phản hồi đã nối. Đồng bộ xuyên màn hình và phiên, form nhập tự do, phân quyền, chấm điểm và thiết bị cảm ứng còn chờ nhóm kiểm chứng khi triển khai.

## 2026-11-27 · Phân lại tương tác Atlas 3D và Sơ đồ SVG

- **Công cụ**. Codex, Figma MCP, Figma Desktop với plugin phát triển cục bộ, Edge, PowerShell, Python, OpenCV và trình kết xuất của mô hình tham chiếu.
- **Prompt chính**. Giữ thiết kế hiện có. Dùng Atlas 3D để quan sát và xem thông tin nhanh. Dùng Sơ đồ SVG để chọn hệ, mở học liệu hoặc gửi đề xuất và theo dõi phản hồi. Đồng bộ Desktop, Mobile, prototype và tài liệu.
- **Phần AI sinh**. Trích vùng bề mặt Tim và Phổi trái từ các hình chiếu của GLB hiện có. Cập nhật tooltip và variant hover/tap cho X01 và S02. Neo hotspot theo vùng hình của từng hệ, chuyển form và xác nhận đề xuất cũ sang SVG, thêm trạng thái đang chờ và lối về thông báo. Đồng bộ các tài liệu thiết kế.
- **Phần nhóm tự sửa**. Nhóm cung cấp cơ chế tương tác và phạm vi. Chưa ghi nhận chỉnh sửa thủ công sau lượt này. Nhóm còn cần duyệt nguồn học liệu, kiểm mặt che khuất và thao tác trên thiết bị thật khi triển khai.
- **Cách kiểm chứng**. Figma MCP còn hết hạn mức Starter. Chỉnh trực tiếp trong Figma Desktop, kiểm tra cấu trúc 24 variant camera trên cả hai trang và sáu variant hotspot trên mỗi trang. Mở lại prototype trong Edge và thử hover, tap mô phỏng, zoom, xoay, reset, tắt/bật Nội tạng, nhánh Tim mở S03 và nhánh Phổi trái gửi đề xuất đến Thông báo. Ví dụ chuyển Quản trị viên đi đến xác nhận.
- **Điều học được**. Một variant hover cho mỗi góc tránh hai tooltip chồng nhau. Đặt vùng tương tác vào variant Nội tạng đang hiện giúp ẩn tương tác cùng mô hình. Figma thể hiện các hình chiếu và dữ liệu mẫu. Kiểm depth theo mọi tổ hợp lớp, hiệu năng, cử chỉ thật và định tuyến người nhận theo dữ liệu cần thực hiện khi triển khai.

## 2026-11-27 · Rà soát giải phẫu và chuẩn hóa 11 hệ cơ quan

- **Công cụ**. Codex, OpenStax, FIPAT TA2, Figma Desktop, PowerShell, Python và Git.
- **Prompt chính**. Rà đủ 11 hệ cơ quan. Chuẩn hóa tên, quan hệ và phân nhóm trong dữ liệu AnatomAR, Atlas, sơ đồ SVG và mô hình 3D. Giữ thiết kế giao diện, tài nguyên và các luồng khác. Đánh dấu thông tin thiếu căn cứ.
- **Phần AI sinh**. Thêm danh mục 11 hệ, 45 phân nhóm, 209 mục và 21 quan hệ có nguồn trong `db.json`. Lập bảng đối chiếu từng node của 13 GLB và 408 mục mô tả cấu trúc cho demo tham chiếu. Bổ sung năm thẻ hệ còn thiếu vào P01 Desktop và Mobile, đồng bộ tên Hệ xương, nhánh thần kinh và các nhãn lớp Atlas. Ghi các ngoại lệ trong [báo cáo rà soát giải phẫu](anatomy-audit.md).
- **Phần nhóm tự sửa**. Nhóm xác định phạm vi và hai nguồn chuẩn. Chưa ghi nhận chỉnh sửa thủ công sau lượt này. Nhóm còn cần duyệt các tên Việt, kiểm hình học và bên của 123 node được đánh dấu, chuẩn bị tài nguyên cho các hệ còn thiếu và đối chiếu tọa độ hotspot trên SVG thực.
- **Cách kiểm chứng**. Kiểm tra ID, cây cha–con, quan hệ nhiều hệ, mã TA2, liên kết nội bộ và 37 trang OpenStax. So sánh mã băm của 13 GLB, đối chiếu 2.229 node và liên kết của 408 mục JSON. Mở lại Figma Desktop, xuất hai khung P01 để kiểm đủ thẻ và bố cục, kiểm nhãn tại bốn khung Atlas, đối chiếu Tim/Phổi trái trên các trạng thái SVG và kiểm tra các đích liên kết sẵn có của P01.
- **Điều học được**. Tách hệ cơ quan, nhánh giải phẫu và công tắc hiển thị giúp phát hiện sai nhóm do dùng tên lớp làm hệ. Mã TA2 và tên node hỗ trợ kiểm tra thuật ngữ. Xác nhận hình dạng, phạm vi và bên của một mesh cần thêm bằng chứng hình học.

## 2026-11-28 · Tạo lớp và tham gia bằng mã

- **Công cụ**. Codex, Figma MCP, Figma Desktop, plugin phát triển cục bộ, PowerShell và Git.
- **Prompt chính**. Cho giảng viên tạo lớp có mã riêng và sinh viên nhập mã do giảng viên cung cấp để tham gia.
- **Phần AI sinh**. Cập nhật T07 để hiển thị và sao chép mã lớp. Thêm mục «Lớp của tôi» và form nhập mã ở S01 trên Desktop/Mobile. Nối các trạng thái tạo lớp, nhập mã, xác nhận, tham gia lại và bổ sung đặc tả F08, sitemap, bảng màn hình, hợp đồng dữ liệu.
- **Phần nhóm tự sửa**. Nhóm nêu rõ quy trình chia sẻ mã qua giảng viên. Chưa ghi nhận thay đổi thủ công sau lượt này. Nhóm cần triển khai sinh mã duy nhất, sao chép thật, kiểm quyền, lưu thành viên và kiểm thử đồng bộ S01/T07/T04.
- **Cách kiểm chứng**. Kiểm tra các đích prototype F08 trên hai trang, đối chiếu mã lớp mẫu, xuất khung T07, S01 và các hộp thoại. Phát hiện và sửa nền thẻ tiến độ trên Mobile để nội dung nằm đúng trong thẻ. Bản Figma dùng mã và trạng thái mẫu.
- **Điều học được**. Mã tham gia thuộc bản ghi lớp. Danh sách sinh viên ở T07 và báo cáo T04 cần đọc cùng dữ liệu thành viên với thao tác tham gia ở S01. Gửi lại cùng mã cần trả trạng thái đã tham gia và giữ một mục thành viên.

## 2026-11-28 · Đồng bộ đặc tả trước khi triển khai MVP

- **Công cụ**. Codex, PowerShell, Python và Git.
- **Prompt chính**. Đối chiếu bộ đặc tả và đề CSE122. Thống nhất điều hướng, quyền, lớp, duyệt học liệu, ID, phương tiện, đề xuất và dữ liệu mock. Giữ các trang đã duyệt và hoãn AI tùy chọn. Phạm vi cập nhật tài liệu hiện có.
- **Phần AI sinh**. Chốt quyền theo vai trò và bản ghi, tạo lớp và tham gia theo mã, phiên bản học liệu, bộ quiz và nhóm thẻ, tiến độ theo cơ quan, điều kiện xuất bản và hoàn tất đề xuất kèm thông báo. Cập nhật điều hướng, thành phần dùng chung, hợp đồng mock và các trường hợp nghiệm thu.
- **Phần nhóm tự sửa**. Nhóm cung cấp đề gốc và yêu cầu thiết kế. Chưa ghi nhận chỉnh sửa thủ công sau lượt này. Nhóm cần xác nhận phương án hai thành viên, chuẩn bị học liệu và dữ liệu mẫu, đối chiếu các trạng thái mới trong Figma, triển khai và kiểm thử.
- **Cách kiểm chứng**. So sánh mã màn hình, tên tệp và phân công của 32 dòng với bản trước. Kiểm đủ 16 tên tệp nền tảng, 9 trang dùng chung, 4 vai trò, 13 mã luồng, 11 hệ và 8 tập dữ liệu tối thiểu. Kiểm liên kết Markdown nội bộ, `git diff --check` và xác nhận đề gốc cùng `db.json` giữ nội dung hiện có. Đây là rà soát tài liệu.
- **Điều học được**. Định danh giải phẫu, phiên bản đã xuất bản và khả năng tải tài nguyên là ba điều kiện khác nhau. Dùng chung phép tính tiến độ và ghi xuất bản cùng kết quả đề xuất để các vai trò đọc trạng thái nhất quán.

## 2026-11-28 · Atlas Open Anatomy 3D và học liệu cơ quan trên Figma

- **Công cụ**. Codex, Figma Desktop với plugin phát triển cục bộ, Figma MCP, Edge, PowerShell, Python và Three.js để kết xuất tệp GLB dùng trong Figma.
- **Prompt chính**. Cập nhật dự án Figma AnatomAR hiện có. Dùng Giaiphau3D để tham chiếu tổ chức và điều hướng. Dựa vào demo `third-part/open-anatomy-3d` cho nguồn GLB và thao tác. Thiết kế Atlas 11 hệ, trang học liệu theo loại, yêu cầu của sinh viên, biên tập và quyền theo tài nguyên của giảng viên. Phạm vi là thiết kế Figma.
- **Phần AI sinh**. Cập nhật Atlas công khai và Atlas sinh viên trên Desktop/Mobile. Dùng hai GLB Open Anatomy 3D tại commit `c050aa7`, ghi nguồn và giấy phép, giữ bảy lớp hiển thị và cây tra cứu 11 hệ. Nối trạng thái chọn, cô lập, camera, tìm kiếm và lỗi với trang cơ quan. Thêm mẫu lý thuyết có hình OpenStax, PDF, 3D, video, ôn tập, yêu cầu học liệu và trình biên tập theo từng tài nguyên. Thể hiện lưu nháp, xuất bản theo lớp, đổi sang công khai và gỡ xuất bản. [Atlas](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=70-1020) · [Học liệu và quyền](https://www.figma.com/design/jzAM858NL0lg4GnAU2SP64/AnatomAR?node-id=206-23024).
- **Phần nhóm tự sửa**. Nhóm chọn demo tham chiếu và ưu tiên Tim, Phổi, Não. Chưa ghi nhận chỉnh sửa thủ công sau lượt này. Nhóm cần cung cấp GLB chi tiết, học liệu và video thật, duyệt hình học của từng mesh, bổ sung ánh xạ các cấu trúc còn thiếu và kiểm thử viewer cùng mock API trên thiết bị thật.
- **Cách kiểm chứng**. Đọc cấu trúc hai GLB, đối chiếu danh mục 147 khóa và kiểm tra nguồn, giấy phép. Figma MCP chạm hạn mức Starter. Bản cập nhật được lưu qua Figma Desktop. Hoàn thành 67 kiểm tra cấu trúc và liên kết Desktop/Mobile, gồm 11 hệ và đường truy cập công khai. Xuất và rà bố cục, sau đó mở prototype trong Edge để thử rê Tim, chọn và mở học liệu Tim. Kiểm chứng này áp dụng cho bản thiết kế và dữ liệu mẫu.
- **Điều học được**. Lớp hiển thị điều khiển hình học của mô hình. Hệ cơ quan tổ chức nội dung theo giải phẫu. Tên node như `lung_l` dùng để ánh xạ và cần kiểm hình học trước khi đưa vào học liệu. Tệp GLB toàn thân và mô hình cơ quan chi tiết có vòng đời tải riêng. Quyền xem thuộc từng tài nguyên và cần kiểm cả ở tìm kiếm, xem trước và tải xuống khi triển khai.

## 2026-11-28 · Giữ mẫu nữ khi bật lớp Cơ vân và gân

- **Công cụ**. Codex, Figma Desktop, Edge và Three.js để kết xuất ảnh từ GLB gốc.
- **Prompt chính**. Sửa lỗi bật «Cơ vân và gân» ở mẫu nữ làm Atlas nhảy sang mẫu nam.
- **Phần AI sinh**. Thêm trạng thái mẫu nữ hiện lớp cơ từ `anatomy-female.glb`, nối lại công tắc và nút «Áp dụng» trên Atlas sinh viên và công khai. Nút đổi mẫu giữ trạng thái của lớp cơ.
- **Phần nhóm tự sửa**. Nhóm phát hiện lỗi và mô tả cách tái hiện. Chưa ghi nhận thay đổi thủ công sau lượt này. Nhóm còn cần kiểm tra quy tắc giữ mẫu và lớp trong viewer WebGL khi triển khai.
- **Cách kiểm chứng**. Kiểm 22 điều kiện về đích liên kết, ảnh và trạng thái chọn. Mở prototype trong Edge rồi bật và tắt lớp cơ ở mẫu nữ trên Desktop và Mobile.
- **Điều học được**. Mẫu cơ thể và lớp hiển thị là hai trạng thái độc lập. Hộp chọn lớp trên Mobile cần áp dụng vào đúng mẫu đã mở hộp.

## 2026-11-29 · Triển khai khu vực Giảng viên và Sinh viên

- **Công cụ**. Codex, Figma MCP, bản xuất Figma Desktop/Mobile, PowerShell, Git, Node.js, Microsoft Edge và Playwright.
- **Prompt chính**. Rà soát mã nguồn và thiết kế. Triển khai màn hình Giảng viên và Sinh viên gồm quản lý lớp, học liệu theo quyền, thẻ, trắc nghiệm, đề xuất và tiến độ. Kiểm thử luồng thực tế với dữ liệu mock và chuẩn bị điểm ghép cho phần dùng chung do thành viên khác phụ trách.
- **Phần AI sinh**. Triển khai T01–T08 và S01–S06 bằng HTML, CSS và JavaScript thuần. Thêm phiên mẫu, danh mục học liệu có phiên bản, quyền ở cấp bài và tài nguyên, báo cáo lớp lưu trữ, thẻ và lượt quiz giữ phiên bản. Thêm SVG lồng ngực, tài nguyên minh họa OpenStax và trình xem GLB dùng mô hình Open Anatomy 3D với ghi nguồn. Giảng viên gửi bản duyệt. Quyết định xuất bản dùng API mock của Quản trị viên. README ghi lệnh chạy và hợp đồng ghép X02, X07, A04 và A05.
- **Phần nhóm tự sửa**. Nhóm cung cấp yêu cầu, thiết kế và phân công. Chưa ghi nhận chỉnh sửa thủ công sau lượt này. Nhóm còn cần ghép và kiểm thử các màn hình dùng chung, thư viện và hàng đợi duyệt, bổ sung tài nguyên khóa học đã xác minh và chuẩn bị video OBS.
- **Cách kiểm chứng**. Duyệt 14 tuyến trong Edge, rà bố cục ở 320 px, 390 px và desktop. Chạy các ca tạo và lưu trữ lớp, thêm/gỡ, sao chép và tham gia bằng mã, chặn truy cập chéo, soạn và gửi duyệt, nối đề xuất, tiếp tục ôn thẻ, làm quiz và xem kết quả. Kiểm tra độc lập bằng Node.js cho phiên bản bị từ chối, phiên bản mới được duyệt, thu hồi quyền theo lớp, nộp lặp và URL. Tải hai GLB thật, thử raycasting, cô lập, đổi mẫu và lớp, zoom, xem mô hình tim và chuyển sang SVG khi mạng tải GLB lỗi. Máy chủ PDF mẫu trả HTTP 200 với kiểu application/pdf. Figma MCP đạt hạn mức Starter nên kiểm giao diện bằng khung học liệu lấy được và bản xuất đã lưu. Luồng duyệt trong kiểm thử đi qua API mock.
- **Điều học được**. Phiên bản xuất bản, quyền lớp và khả năng tải tệp cần được kiểm ở mỗi lối vào học liệu. Lượt làm giữ thứ tự và đáp án theo bản đã mở, còn học liệu riêng của lớp cần kiểm lại thành viên trước khi cho tiếp tục.

## 2026-11-29 · Triển khai đăng nhập, đăng ký và đặt lại mật khẩu

- **Công cụ**. Copilot SDK trong VS Code, PowerShell và trình duyệt tích hợp.
- **Prompt chính**. Đọc `AGENTS.md`, `README.md`, `db.json`, cấu trúc `pages/`, `css/`, `js/`; dựa trên Figma và quy chuẩn dự án để triển khai chức năng đăng nhập/đăng ký và các trang liên quan.
- **Phần AI sinh**. Tạo giao diện X02–X04; mock API đọc tài khoản từ `db.json`, đăng ký và cập nhật mật khẩu vào lưu trữ cục bộ; tạo phiên demo, kiểm tra tài khoản vô hiệu hóa và thêm tài khoản mẫu. Cập nhật README và kiểu dùng chung.
- **Phần nhóm tự sửa**. Chưa ghi nhận chỉnh sửa thủ công của nhóm. Dashboard theo vai trò chưa có trong repository; sau đăng nhập demo hiển thị rõ trạng thái phiên thay vì điều hướng tới trang chưa tồn tại.
- **Cách kiểm chứng**. Đã đọc yêu cầu F04, đặc tả, kiểm kê và luồng; kiểm tra Figma nhưng quyền hiện tại chỉ cho xem board tổng quan, không cho đọc chính xác nội dung các frame xác thực. Chạy ứng dụng qua HTTP cục bộ và kiểm thử bằng trình duyệt: đăng nhập thành công, đăng ký rồi đăng nhập, đặt lại mật khẩu rồi đăng nhập bằng mật khẩu mới, từ chối tài khoản vô hiệu hóa, email trùng, mật khẩu sai, xác nhận mật khẩu lệch và mã reset sai. Kiểm tra reflow ở 320 px trên cả ba trang; `git diff --check` và kiểm tra JSON được thực hiện sau khi sửa.
- **Điều học được**. Trong bản demo client-side, cần nói rõ ranh giới giữa phiên mô phỏng và xác thực production; tránh điều hướng thành công tới dashboard chưa được triển khai.
- **Còn chờ nhóm**. Đối chiếu pixel với frame xác thực trên Figma; xác nhận luồng chuyển dashboard khi các trang theo vai trò được triển khai; thay mock client-side bằng backend xác thực trước khi dùng dữ liệu thật.

## 2026-11-30 · Quan sát vị trí bộ phận trên Atlas 3D

- **Công cụ**. Codex, PowerShell, Git, Node.js, Microsoft Edge và Playwright. Tham chiếu demo và mã nguồn Open Anatomy 3D.
- **Prompt chính**. Bỏ danh mục giải phẫu khỏi mô hình toàn thân. Dùng 3D để tương tác và quan sát vị trí bộ phận. Dùng cách phân chia bộ phận từ Open Anatomy 3D.
- **Phần AI sinh**. Tách Atlas toàn thân khỏi luồng học liệu. Thêm bộ chọn làm nổi một nhóm trong hình thể toàn thân, chọn trực tiếp bộ phận, nhãn tiếng Việt và ghi nguồn. Mở danh mục, bài và đề xuất qua Sơ đồ SVG. Khôi phục JSON mẫu bằng cách gỡ các dòng dấu xung đột Git. Cập nhật đặc tả S02, luồng F02, F03, F05 và hướng dẫn hiển thị.
- **Phần nhóm tự sửa**. Nhóm xác định phạm vi Atlas và cung cấp nguồn. Chưa ghi nhận chỉnh sửa thủ công sau lượt này. Nhóm còn cần duyệt thuật ngữ tiếng Việt và kiểm tra cảm ứng trên thiết bị thật.
- **Cách kiểm chứng**. Đối chiếu 147 khóa và metadata với hai GLB ở commit `c050aa7`. Mẫu Nam có 128 mesh và 12 điểm khớp. Mẫu Nữ có 133 mesh và 12 điểm khớp. Trong Edge, tải hai mẫu và thử chọn hình học ở cả bảy nhóm, kéo, xoay, zoom, đổi mẫu, giữ nhóm, mở học liệu Tim qua SVG và chuyển sang SVG khi GLB lỗi. Rà bố cục ở 320 px, 390 px và desktop. So sánh JSON đã khôi phục với toàn bộ phần dữ liệu mẫu trong Git.
- **Kiểm tra cảm ứng mô phỏng**. Chạm vào Tim để chọn và dùng «Bỏ chọn» trong Edge ở chế độ mobile.
- **Điều học được**. Three.js có thể đổi tên node trùng, ví dụ nhóm Da và mesh Da. Đối chiếu theo tên gốc của node GLB để áp dụng đúng màu, độ trong và hành vi chọn.

## 2026-11-30 · Tổng quan bộ phận khi chọn trên Atlas 3D

- **Công cụ**. Codex, PowerShell, Node.js, Edge, Playwright và OpenStax Anatomy and Physiology 2e.
- **Prompt chính**. Bổ sung một số thông tin tổng quan khi chọn từng bộ phận trên mô hình toàn thân.
- **Phần AI sinh**. Thêm ô vị trí và vai trò chính dưới vùng xem cùng liên kết nguồn. Soạn 100 mô tả tiếng Việt bao phủ 147 mục theo khóa của Open Anatomy 3D. Các mục theo cặp dùng cùng mô tả với bên trái hoặc phải tương ứng. Ô tổng quan đổi theo lựa chọn và ẩn khi bỏ chọn hoặc khi đang chuyển mẫu.
- **Phần nhóm tự sửa**. Nhóm yêu cầu bổ sung tổng quan. Chưa ghi nhận chỉnh sửa thủ công sau lượt này. Nhóm còn cần rà thuật ngữ và trải nghiệm đọc trên thiết bị thật.
- **Cách kiểm chứng**. Kiểm đủ 147 mục có vị trí, vai trò và mã nguồn. Dùng Edge để chọn bộ phận ở cả bảy nhóm, kiểm mô tả Tim và Phổi phải, liên kết nguồn, đổi mẫu, bỏ chọn và mở bài Tim qua SVG. Rà chiều rộng desktop, 320 px và 390 px. Chạm chọn Tim và bỏ chọn trong chế độ giả lập mobile.
- **Điều học được**. Giữ khóa bộ phận tách khỏi nội dung giải thích, dùng chung mô tả cho cặp trái và phải, rồi điền bên cơ thể theo khóa khi hiển thị.

## 2026-11-30 · Hoàn thiện các màn hình dùng chung

- **Công cụ**. Copilot SDK trong VS Code, trình duyệt tích hợp, PowerShell và Git.
- **Prompt chính**. Xem thiết kế Figma AnatomAR cùng tài liệu `design/`, `docs/`, `css/`, `js/`, `pages/`; xác định và triển khai các màn hình dùng chung còn thiếu theo quy chuẩn dự án.
- **Phần AI sinh**. Tạo Landing page (X01), Giới thiệu (X10/F14), Hồ sơ (X05), Cài đặt (X06), Thông báo (X07), 403 (X08), 404 (X09) và Header/Footer dùng chung. Bổ sung mock thao tác hồ sơ, cài đặt giảm chuyển động, trạng thái thông báo và huy hiệu chưa đọc; đồng bộ trang xác thực đang có. Cập nhật đặc tả, kiểm kê, luồng người dùng, phân công nhóm và README.
- **Phần nhóm tự sửa**. Chưa ghi nhận chỉnh sửa thủ công của nhóm trong các thay đổi này.
- **Cách kiểm chứng**. Figma chỉ xem được board tổng quan; không đọc được nội dung frame đủ rõ để đối chiếu pixel. Chạy ứng dụng qua HTTP cục bộ và kiểm tra trên trình duyệt: các trang hiển thị và reflow ở 320 px; cập nhật hồ sơ và initials; lưu cài đặt; lọc/đánh dấu thông báo và cập nhật badge; menu mobile/Escape; đăng xuất; chuyển trang được bảo vệ sang 403; About và 404. Thử đăng xuất xác nhận URL đích là `/index.html`. `db.json` parse thành công bằng PowerShell `ConvertFrom-Json`; `git diff --check` không báo lỗi. Repository không có build/test runner được cấu hình.
- **Điều học được**. Các trạng thái dùng chung (phiên khách/đăng nhập, chưa đọc, lỗi và chuyển động) cần được kiểm tra cùng lúc với từng trang, không chỉ đối chiếu bố cục tĩnh.
- **Còn chờ nhóm**. Đối chiếu chi tiết với frame Figma khi có quyền truy cập; duyệt nội dung và giao diện; thay mock client-side/lưu trữ cục bộ bằng API và xác thực production trước khi dùng dữ liệu thật.

## 2026-12-02 · Bật và tắt lớp hiển thị trên Atlas 3D

- **Công cụ**. Codex, Figma MCP, bản xuất Figma mobile đã lưu, PowerShell, Node.js, Playwright và Microsoft Edge.
- **Prompt chính**. Thay menu «Nhóm quan sát» trên Atlas bằng điều khiển ẩn/hiện từng lớp như trong thiết kế.
- **Phần AI sinh**. Thêm bảng bảy ô chọn cạnh mô hình và hộp thoại «Lớp hiển thị» trên mobile. Mặc định hiện Xương và sụn cùng Nội tạng. Thay đổi lớp giữ góc nhìn và mẫu Nam/Nữ. Hình học của lớp ẩn không nhận tương tác. Bộ phận đang đọc giữ phần tổng quan và có nút «Hiện lớp» khi lớp đó bị ẩn. Cập nhật đặc tả và luồng S02.
- **Phần nhóm tự sửa**. Nhóm cung cấp ảnh menu cần thay và yêu cầu theo thiết kế. Chưa ghi nhận chỉnh sửa thủ công sau lượt này. Nhóm còn cần kiểm tra trên điện thoại thật.
- **Cách kiểm chứng**. Đối chiếu khung desktop trong Figma MCP và bản xuất mobile sau khi MCP đạt hạn mức. Chạy Edge với GLB Nam/Nữ thật, thử chọn hình học ở cả bảy lớp, giữ camera và lớp khi đổi mẫu, ẩn rồi hiện lại lớp của bộ phận đang đọc. Ở 320 px và 390 px, thử chạm ô chọn, áp dụng, đóng, trả focus, tải lại và chuyển sang Sơ đồ SVG khi chặn tải GLB. Kiểm cú pháp JavaScript và `git diff --check`.
- **Điều học được**. Ẩn lớp cần cập nhật cả lệnh vẽ và tập mesh dùng để dò giao điểm. Hộp thoại có thể giữ lựa chọn tạm cho đến lúc áp dụng mà vẫn dùng chung trạng thái lớp với bảng desktop.

## 2026-12-02 · Đồng bộ giao diện và Atlas 3D của AnatomAR

- **Công cụ**. Codex, Figma MCP, bản xuất Figma đã lưu, PowerShell, Node.js, Playwright và Microsoft Edge.
- **Prompt chính**. Đồng bộ thiết kế cho toàn bộ dự án, ưu tiên Atlas 3D.
- **Phần AI sinh**. Dùng một trình xem Open Anatomy 3D trên trang chủ và tab Atlas của Sinh viên. Thống nhất bảng lớp, hộp thoại ở vùng hẹp, điều khiển xoay và dịch, thẻ thông tin và nguồn. Mẫu Nam/Nữ, lớp và camera của từng mẫu dùng chung trạng thái trong một tab. Dùng chung kiểu trình xem cho học liệu 3D và xem trước của Giảng viên. Đưa token màu, phông chữ và kiểu nhãn hệ về CSS dùng chung, đồng bộ dấu hiệu nhận diện và cập nhật đặc tả.
- **Phần nhóm tự sửa**. Nhóm cung cấp thiết kế và xác định Atlas là ưu tiên. Chưa ghi nhận chỉnh sửa thủ công sau lượt này. Các màn hình P01–P03 và A01–A06 còn ở giai đoạn đặc tả. Nhóm còn cần rà trên thiết bị thật.
- **Cách kiểm chứng**. Figma MCP đạt hạn mức Starter nên đối chiếu bản xuất Atlas desktop/mobile và đặc tả trong repo. Dùng Edge kiểm tra 24 trang web hiện có ở 320 px và desktop. Thử hai GLB thật, giữ lớp khi đổi mẫu và chuyển trang, lớp ẩn, thẻ tổng quan, thao tác dịch, tải lỗi, lối sang SVG, mô hình Tim và hộp xem trước của Giảng viên. Mô phỏng sự kiện quay lại trang để kiểm tra việc đọc trạng thái mới. Kiểm tra cú pháp JavaScript, hai tệp JSON và `git diff --check`.
- **Điều học được**. Dùng chiều rộng vùng xem để quyết định hiện bảng lớp hay hộp thoại. Logo, token và điều khiển dùng chung giảm sai lệch giữa các vai trò, còn định danh bộ phận vẫn thuộc danh mục của mô hình.

## 2026-12-03 · Triển khai màn hình Khách và Quản trị viên

- **Công cụ**. Copilot SDK trong VS Code, PowerShell, trình duyệt tích hợp với Playwright và Git.
- **Prompt chính**. Đọc bảng màn hình, luồng người dùng, yêu cầu dự án, `AGENTS.md`, `db.json` và mã HTML/CSS/JS hiện có; triển khai các màn hình và chức năng còn thiếu của Khách và Quản trị viên, nối shell/mock API, cập nhật tài liệu và báo cáo AI.
- **Phần AI sinh**. Tạo P01–P03 và A01–A06, bổ sung điều hướng công khai và Admin theo vai trò, quản lý tài khoản/hệ/đề mục/thư viện, cấu hình nội dung công khai, duyệt học liệu và tra cứu đề xuất bằng mã. Thêm dữ liệu cấu hình công khai mặc định, quy tắc kiểm tra tham chiếu trước khi lưu trữ, CSS responsive và cập nhật README.
- **Phần nhóm tự sửa**. Chưa ghi nhận chỉnh sửa thủ công của nhóm trong lượt này. Nhóm còn cần duyệt giao diện/nội dung, thử trên điện thoại thật và kiểm tra nguồn, giấy phép của tài nguyên trước khi dùng làm học liệu.
- **Cách kiểm chứng**. `db.json` được đọc lại bằng `ConvertFrom-Json`; `git diff --check` không báo lỗi. Mở ứng dụng qua máy chủ HTTP PowerShell và thử trực tiếp trên trình duyệt: P01 lọc không kết quả/xóa lọc; P02 xem Tim, Sọ và trạng thái xem thử dạng văn bản khi chưa có tài nguyên phù hợp; P03 gửi đề xuất, nhận mã, tra cứu trạng thái chờ rồi tiếp nhận ở A05. Mở đủ sáu tuyến Admin, kiểm điều hướng/quyền và không có lỗi JavaScript; thử lọc tài khoản quản trị chỉ đọc, chặn email trùng, chặn lưu trữ hệ/tài nguyên còn tham chiếu, mở form thêm hệ, xem bốn tài nguyên mẫu và lưu cấu hình công khai. Thử reflow P02 ở viewport 320 px. Repository không có build/test runner; Node.js/Python không chạy được trong môi trường này nên xác minh cú pháp và hành vi bằng trình duyệt.
- **Điều học được**. Cấu hình công khai phải là nguồn quyết định danh mục Khách nhìn thấy; thứ tự cần được giữ khi lưu và đọc lại. Tài khoản, hệ và tài nguyên đang được nội dung khác tham chiếu cần có thông báo chặn lưu trữ thay vì xóa dữ liệu.
- **Còn chờ nhóm**. Thử lại các luồng với dữ liệu trình duyệt sạch; kiểm tra responsive/bàn phím trên thiết bị thật; xác nhận yêu cầu giấy phép và nội dung mẫu Sọ; thay lưu trữ client-side bằng API có xác thực/phân quyền phía máy chủ trước khi dùng dữ liệu thật.

## 2026-12-03 · Sơ đồ toàn thân SVG và điều khiển từng hệ

- **Công cụ**. Codex, PowerShell, Git, Node.js, Playwright và Microsoft Edge.
- **Prompt chính**. Chuyển sơ đồ SVG sang `assets/organ-svg/body_atlas.svg` và cho phép ẩn hoặc hiện từng hệ cơ quan.
- **Phần AI sinh**. Tích hợp sơ đồ tại tab Sơ đồ SVG của Sinh viên. Thêm ô chọn cho 10 hệ trong tệp và lưu lựa chọn trong tab trình duyệt. Nối hình có mục tương ứng với danh mục và thẻ chi tiết. Giữ sơ đồ học liệu theo hệ trong mục mở rộng và giữ lối chọn từ danh mục khi tải SVG lỗi.
- **Phần nhóm tự sửa**. Nhóm cung cấp tệp SVG. Chưa có chỉnh sửa thủ công được ghi nhận sau lượt này.
- **Cách kiểm chứng**. Dùng Edge bật và tắt cả 10 lớp, tắt hết, mở Tim và Phổi trái bằng bàn phím, mở sơ đồ học liệu Tim, kiểm tra lựa chọn sau khi tải lại và chặn tải SVG để thử danh mục. Rà bố cục desktop, 320 px và 390 px. Mô phỏng chạm để đổi lớp và chọn Tim. Chạy `node --check` và `git diff --check`.
- **Điều học được**. ID nhóm SVG `cardiovascular` tương ứng với hệ `circulatory` trong danh mục. Các hình trái và phải có thể cùng dẫn đến một mục khi dữ liệu mô tả cấu trúc chung.

## 2026-12-03 · Tương tác và phân tách mô hình tim 3D

- **Công cụ**. Codex, PowerShell, Python, Node.js, Playwright và Microsoft Edge.
- **Prompt chính**. Dùng các bộ phận tim trong `assets/models/heart/`, cho chọn tương tác như Atlas 3D, thêm thanh phân tách và phát hiệu ứng tim đập khi thanh ở 0%.
- **Phần AI sinh**. Nối mô hình nguyên vẹn và 13 GLB bộ phận với trình xem dùng chung. Ở 0% dùng clip đập sẵn có. Khi kéo thanh, tải và dịch các phần tĩnh, tự điều chỉnh khung, hiện tên khi rê chuột và làm nổi phần được chọn bằng chuột, chạm hoặc danh sách. Cập nhật đường dẫn tài nguyên, giữ tương thích với dữ liệu trình duyệt cũ và thêm trạng thái thử lại khi tải phần rời lỗi.
- **Phần nhóm tự sửa**. Nhóm cung cấp các GLB đã tách. Chưa ghi nhận chỉnh sửa thủ công sau lượt này.
- **Cách kiểm chứng**. Đọc cấu trúc của 14 GLB và so mã băm tệp hoạt ảnh với tệp tim gốc. Thử trên Edge tại P02, S03 và xem trước của Giảng viên. Xác nhận canvas thay đổi khi tim đập, nhận diện cả 13 phần khi tách tối đa, chạm chọn động mạch chủ, giữ chế độ khi đặt lại camera, về 0%, tôn trọng giảm chuyển động, thử lại khi tải lỗi và quay về 0% trong lúc tải. Kiểm tra dữ liệu cache cũ và bố cục ở 320 px, 390 px và desktop.
- **Điều học được**. Mô hình có hoạt ảnh dùng một mesh. Các GLB tĩnh giữ tọa độ lắp ráp, nên trình xem có thể dịch từng phần từ vị trí gốc và quay về đúng clip đập khi ghép lại.
- **Còn chờ nhóm**. Rà tên từng phần theo hình học và xác nhận nguồn, giấy phép của các bản tách. Thử thao tác trên điện thoại thật.

## 2026-12-03 · Viền tương tác và tổng quan từng bộ phận tim

- **Công cụ**. Codex, PowerShell, Node.js, Python, Playwright, Microsoft Edge và OpenStax.
- **Prompt chính**. Bỏ nút dừng hoạt ảnh của tim. Khi rê chuột, vẽ viền xanh nhạt như Atlas 3D. Khi chọn bộ phận trên mô hình hoặc trong danh sách, giữ viền và hiển thị tổng quan.
- **Phần AI sinh**. Mô hình tim tự dùng clip gốc ở 0% theo cài đặt giảm chuyển động. Thêm viền xanh nhạt cho phần đang rê và phần đang chọn. Đồng bộ danh sách với thẻ vị trí và vai trò chính cho 13 bộ phận. Gắn nguồn diễn giải theo [OpenStax §19.1](https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy) và [§20.5](https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways).
- **Phần nhóm tự sửa**. Nhóm cung cấp yêu cầu và ảnh điều khiển «Bộ phận của tim». Chưa ghi nhận chỉnh sửa thủ công sau lượt này.
- **Cách kiểm chứng**. Mở trình xem Tim của Khách và Sinh viên trong Edge. So khung hình để kiểm tim đập khi thanh ở 0% và đứng yên khi giảm chuyển động. Kiểm đủ 13 thẻ và nguồn, chọn bằng danh sách, chuột và chạm mô phỏng. Đối chiếu màu viền trên ảnh chụp và rà bố cục ở 320 px. Chạy kiểm tra cú pháp và `git diff --check`.
- **Điều học được**. Viền của phần đang rê và phần đang chọn có thể hiện đồng thời. Lựa chọn trong danh sách chỉ đổi một phần được chọn và một thẻ tổng quan.
- **Còn chờ nhóm**. Thử trên thiết bị cảm ứng thật và rà nội dung tiếng Việt trước khi dùng trong bài học.

## 2026-12-04 · Tương tác cho các mô hình cơ quan còn lại

- **Công cụ**. Codex, PowerShell, Python, Node.js, Playwright, Microsoft Edge, Grab3D và OpenStax.
- **Prompt chính**. Làm nốt trên các mô hình còn lại trong `assets/models`.
- **Phần AI sinh**. Dùng chung trình xem phân tách cho Tim, Não, Phổi, Thận và Dạ dày. Nối 35 GLB phần rời mới với thao tác rê, bấm, chạm hoặc chọn từ danh sách và thẻ giải thích tiếng Việt. Tự phát clip có sẵn ở 0% theo cài đặt chuyển động. Đăng ký năm mô hình mẫu, gồm mô hình Tụy tĩnh. Gắn Não vào bài theo lớp, Phổi và Dạ dày vào bản xem trước của bài nháp. Thêm nút thử tải lại và cập nhật dữ liệu mô phỏng cũ.
- **Phần nhóm tự sửa**. Nhóm cung cấp các GLB trong thư mục mô hình. Chưa ghi nhận chỉnh sửa thủ công của nhóm trong lượt này.
- **Cách kiểm chứng**. Đọc node, mesh, clip và metadata GLB. Đối chiếu nguồn Grab3D và điều kiện CC0 1.0. Chạy Edge với tệp thật. Xác nhận hoạt ảnh ở 0%, rê nhận đủ 35 vùng mới và 13 phần Tim, chọn trực tiếp và bằng danh sách, đặt lại camera, xóa lựa chọn khi về 0%, xem và xoay Tụy. Kiểm tra dữ liệu trình duyệt cũ, giảm chuyển động, mô phỏng chạm ở 390 px, bố cục 320 px, thử lại khi tải lỗi, bài Não của Sinh viên và xem trước Dạ dày của Giảng viên. Chạy kiểm tra cú pháp JavaScript và `git diff --check`.
- **Điều học được**. Các bản tách giữ tọa độ lắp ráp, nên có thể dùng chung thanh phân tách và điều chỉnh khoảng dịch riêng theo từng cơ quan. Mô hình gốc và phần rời có vòng đời tải khác nhau. Tệp Tụy chứa một mesh tĩnh, phù hợp để quan sát toàn cơ quan.
- **Còn chờ nhóm**. Rà ranh giới giải phẫu của các vùng cắt gần đúng và thử hiệu năng, thao tác trên điện thoại thật.

## 2026-12-06 · Tái cấu trúc phân hệ Giảng viên

- **Công cụ**. Codex, PowerShell, Python HTTP Server, Node.js, Playwright và Microsoft Edge.
- **Prompt chính**. Rà repository và triển khai lần lượt các phase cho điều hướng, kho học liệu, Atlas, lớp, nhiệm vụ, tiến độ, đề xuất, kiểm duyệt và trình chiếu.
- **Phần AI sinh**. Thêm T09–T11. Cập nhật dashboard, lớp, tiến độ, biểu mẫu Atlas và phiên bản học liệu. Tái sử dụng các màn sinh viên, mock store, thông báo và viewer hiện có. Bổ sung dữ liệu nhiệm vụ và tiến độ, ghim phiên bản, kiểm tra quyền sở hữu và lớp. Cập nhật đặc tả và hướng dẫn demo.
- **Phần nhóm tự sửa**. Nhóm cung cấp yêu cầu, dữ liệu mẫu và các thay đổi đã staged trước khi triển khai. Chưa ghi nhận chỉnh sửa thủ công của các chức năng trong lượt này.
- **Cách kiểm chứng**. Dùng Edge thử tạo lớp, thêm sinh viên, giao bốn loại học liệu, lưu và duyệt phiên bản mới, mở đúng phiên bản ghim, hoàn thành nhiệm vụ và xem báo cáo. Thử phân quyền lớp, ngưỡng quiz và lượt học tự do, đóng và lưu trữ, nhắc nhở, lỗi lưu và gửi lại, lý do từ chối, nhân bản và chuyển hướng. Thử vòng đề xuất đến xuất bản và thông báo. Kiểm tra trình chiếu Tim, hồi quy sáu mô hình mẫu, SVG lỗi và dữ liệu lưu cũ. Chạy kiểm tra cú pháp, JSON và `git diff --check`.
- **Điều học được**. Ghim phiên bản và gắn ID nhiệm vụ vào lượt làm cho phép giữ kết quả đối chiếu được khi phiên bản xuất bản thay đổi. Quyền lớp phải được kiểm tra lại khi sinh viên mở và ghi tiến độ, vì thành viên có thể thay đổi sau khi giao.
- **Còn chờ nhóm**. Thử thiết bị cảm ứng thật, xác nhận giấy phép SVG, ghi video minh chứng và kiểm tra quyền phía máy chủ nếu dự án có backend.

## 2026-12-08 · Ôn tập, hỏi đáp và kiểm duyệt AnatomAR

- **Công cụ**. Codex, PowerShell, Node.js, Chromium headless, Python và Git.
- **Prompt chính**. Bổ sung các tính năng đã đề xuất vào web hiện tại, tự tạo nhánh riêng và commit.
- **Phần AI sinh**. Thêm định vị bằng SVG và radio, ôn câu sai theo cơ quan, lịch ôn thẻ, giao củng cố từ tiến độ lớp, hỏi đáp theo bài và lớp, đối chiếu và lịch sử duyệt, bảng độ phủ và theo dõi xác nhận giấy phép. Cập nhật đặc tả, luồng, bảng kiểm kê và kịch bản demo.
- **Phần nhóm tự sửa**. Nhóm cung cấp dữ liệu và tài nguyên sẵn có. Chưa ghi nhận chỉnh sửa thủ công trong lượt triển khai.
- **Cách kiểm chứng**. Chạy Chromium với hồ sơ tạm qua máy chủ HTTP cục bộ. Kiểm tra soạn và duyệt câu SVG, chọn vùng, chọn radio bằng bàn phím, tính điểm, lọc câu sai, mở bài liên quan, ôn một thẻ đến hạn, hỏi và trả lời qua Thông báo, mở bản nháp củng cố, xem bản sửa và nhiệm vụ ghim bản cũ, lịch sử duyệt, độ phủ và lọc giấy phép. Thử ở 390 px và desktop, kiểm tra lượt nộp cũ giữ bài và điểm ban đầu sau duyệt. Chạy kiểm tra cú pháp JS, JSON và diff.
- **Điều học được**. Các vòng ôn, giao bài và kiểm duyệt cần tham chiếu cùng ID cơ quan và phiên bản. Tính khả dụng của tài liệu đính kèm phải được kiểm tra lại khi hiển thị.
- **Còn chờ nhóm**. Thử cảm ứng trên thiết bị thật, xác nhận nguồn của SVG và GLB phần rời đã có, cập nhật minh chứng Figma và quay video OBS của các màn hình liên quan.

## 2026-12-08 · Lớp học demo và bộ ôn tập cho 11 hệ

- **Công cụ**. Codex, PowerShell, Python, PyMuPDF, Node.js, Chromium headless và OpenStax.
- **Prompt chính**. Tạo thêm tài khoản demo sinh viên và lớp học với các tiến độ khác nhau để demo với giảng viên. Tạo quiz và thẻ ghi nhớ cho từng hệ từ nguồn tham khảo. Ghi vào báo cáo sử dụng AI.
- **Phần AI sinh**. Thêm tám tài khoản sinh viên, hai lớp, hai nhiệm vụ và lịch sử bài đọc, trắc nghiệm, thẻ, dấu ghi nhớ trong `db.json`. Soạn 11 bộ quiz và 11 bộ thẻ gồm 44 câu và 44 thẻ, mỗi mục có nguồn. Hiện liên kết nguồn ở giải thích quiz và mặt sau thẻ. Nạp các bản ghi demo mới theo ID khi trình duyệt đã có dữ liệu lưu.
- **Phần nhóm tự sửa**. Nhóm cung cấp giáo trình PDF, cấu trúc dữ liệu và phạm vi demo. Chưa ghi nhận chỉnh sửa thủ công sau lượt triển khai.
- **Cách kiểm chứng**. Đối chiếu kiến thức với văn bản các trang được trích trong giáo trình và các mục OpenStax về da và bạch huyết. Kiểm tra ID cơ quan, đủ 11 hệ, bốn phương án riêng và một đáp án cho từng câu. Thử tám tài khoản, lớp đúng quyền, đúng hạn, nộp muộn, quá hạn, lượt quiz dưới ngưỡng và lượt ôn dở. Dùng Chromium kiểm tra báo cáo lớp, tiếp tục ôn và nguồn trên đáp án ở 390 px. Kiểm tra hồ sơ trình duyệt có dữ liệu từ trước, cú pháp JavaScript và diff. [Giáo trình](https://drive.google.com/file/d/1SQkTwgZFvyQzFnbwnz5uEDTDw27NfeZE/view) · [OpenStax 5.1](https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin) · [OpenStax 5.2](https://openstax.org/books/anatomy-and-physiology-2e/pages/5-2-accessory-structures-of-the-skin) · [OpenStax 21.1](https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems)
- **Điều học được**. Mỗi lượt làm cần ghi phiên bản học liệu và mục nhiệm vụ. Ba chỉ số hoàn thành nhiệm vụ, điểm quiz và số thẻ tự đánh giá thể hiện các việc khác nhau.
- **Còn chờ nhóm**. Giảng viên hoặc người phụ trách chuyên môn rà lại thuật ngữ và độ khó trước khi dùng trong lớp thật. Chọn kịch bản D1 hoặc D2 để quay video OBS.

## 2026-12-09 · Công cụ quản lý, báo cáo CSV và nhập học liệu hàng loạt cho Giảng viên

- **Công cụ**. Antigravity (Swarm multi-agent: analytics, importer, verifier), PowerShell, Node.js, Playwright và Microsoft Edge.
- **Prompt chính**. Nâng cấp công cụ quản lý và báo cáo cho Giảng viên (client-side): cảnh báo sinh viên nguy cơ (At-risk) và gửi nhắc nhở hàng loạt chống spam trên T01 & T04; xuất báo cáo CSV chuẩn UTF-8 BOM trên T04 & T07; nhập câu hỏi/thẻ hàng loạt từ CSV/JSON kèm tệp mẫu, bảng xem trước và báo lỗi từng dòng trên T03 & T08; kiểm thử với `teacher@anatomar.test` trên lớp Demo D1 & Demo D2.
- **Phần AI sinh**. Tạo `js/modules/teacher-analytics.js` và `js/modules/teacher-import.js`, mở rộng `js/modules/role-assignments.js` (`remindStudentsBulk`), tích hợp vào `js/modules/teacher-pages.js` (T01, T03, T04, T07, T08) và bổ sung kiểu responsive/tiếp cận trong `css/role-pages.css`.
- **Phần nhóm tự sửa**. Chưa có (chờ nhóm rà soát giao diện và ngưỡng điểm/hạn theo thực tế môn học).
- **Cách kiểm chứng**. Chạy `node --check` trên các module mới/sửa, `git diff --check`, kiểm thử đơn vị Node cho bộ phân tích CSV/JSON và kiểm thử trình duyệt Edge headless (Playwright) với `teacher@anatomar.test` trên lớp Demo D1 & Demo D2 qua T01, T04, T07, T03 và T08 ở desktop 1440×900 và mobile 390×844 (0 lỗi console/trang, kiểm tra byte UTF-8 BOM `0xEF 0xBB 0xBF`, lọc `due_soon` 24–48 giờ và chống spam nhắc nhở 1 lần/ngày).
- **Điều học được**. Phân tách module logic phân tích và nhập liệu khỏi `teacher-pages.js` giúp dễ kiểm thử và tái sử dụng; sinh viên nộp muộn nhưng đã hoàn thành không được tính là quá hạn chưa nộp; bảng trên mobile 390 px cần `min-width: 0` ở grid cha và cuộn ngang cục bộ để không tràn trang; thêm UTF-8 BOM ở đầu tệp CSV giúp Excel mở đúng tiếng Việt có dấu.
- **Còn chờ nhóm**. Mở thử tệp `.csv` xuất ra trực tiếp bằng Microsoft Excel trên máy nhóm, kiểm thử cảm ứng thật trên điện thoại và rà soát ngưỡng điểm quiz mặc định (70% khi bài không đặt `minimumScore`).

## 2026-12-10 · Nâng cấp trải nghiệm giảng dạy trực tiếp: đảo quiz, đố nhanh 3D/SVG và FAQ theo lớp

- **Công cụ**. Antigravity (Gemini swarm multi-agent: `shuffle-dev`, `quickquiz-dev`, `faq-dev`, `verifier`), PowerShell, Node.js và Git.
- **Prompt chính**. Bổ sung ba tính năng hỗ trợ giảng dạy trực tiếp trên AnatomAR: (1) tùy chọn đảo thứ tự câu hỏi và đảo thứ tự đáp án theo mục trắc nghiệm trên T10 và áp dụng ổn định trên S04/S06; (2) đố nhanh 1 bộ phận ngẫu nhiên kèm công bố đáp án và lưu/khôi phục góc nhìn trình chiếu (F19) trên SVG, Atlas 3D và mô hình cơ quan 3D; (3) ghim câu hỏi sinh viên thành Hỏi đáp chung (FAQ) theo lớp trên T11 và hiển thị trên S03 với kiểm soát quyền theo lớp, ẩn danh người hỏi và lọc quyền học liệu đính kèm.
- **Phần AI sinh**.
  - Đảo quiz T10/S04/S06: cập nhật `js/modules/role-assignments.js` (lưu `shuffleQuestions`, `shuffleOptions` cho mục quiz), `js/modules/assignment-pages.js` (ô chọn khi tạo/sửa/sao chép nhiệm vụ và huy hiệu hiển thị) và `js/modules/role-learning.js` (trộn Fisher-Yates, lưu `questionOrder`/`optionOrders` trên bản nháp lượt làm để giữ thứ tự khi tải lại, trộn mới khi làm lại, chấm điểm theo ID câu hỏi và phương án).
  - Đố nhanh & lưu góc nhìn trình chiếu F19: cập nhật `js/modules/teaching-preview.js` và `css/viewer.css` để thêm nút «Đố ngẫu nhiên 1 bộ phận», «Công bố đáp án», tự động ẩn tên/mô tả và chọn cấu trúc trên SVG/Organ 3D (tránh lặp liên tiếp), cùng nút «Lưu góc nhìn trình chiếu» / «Khôi phục góc nhìn đã lưu» vào `localStorage` theo khóa bài học (`anatomar.teaching.preset.v1:<lessonKey>`).
  - FAQ bài học theo lớp T11/S03: cập nhật `js/modules/lesson-questions.js` (mở rộng `answerLessonQuestion` nhận `isFaq`, thêm `toggleLessonQuestionFaq`, bổ sung `faqs` trong `studentLessonQuestions` và hàm `studentLessonFaqs` với kiểm tra lớp đang mở, danh sách trường trắng để không lộ `studentId`/`studentName`, lọc học liệu đính kèm qua `available`), `js/modules/teacher-proposals.js` (ô chọn ghim FAQ khi trả lời và nút «Ghim thành FAQ» / «Bỏ ghim FAQ» cho câu đã trả lời), `js/modules/student-pages.js` (mục «Câu hỏi thường gặp của lớp» trên S03) và `css/role-pages.css`.
- **Phần nhóm tự sửa**. Chưa có (chờ nhóm tự rà soát giao diện thực tế và điều chỉnh câu chữ nếu cần).
- **Cách kiểm chứng**. Chạy `node --check` trên cả 7 tệp JS đã sửa (`role-assignments.js`, `assignment-pages.js`, `role-learning.js`, `teaching-preview.js`, `lesson-questions.js`, `teacher-proposals.js`, `student-pages.js`) đều đạt mã thoát 0; kiểm tra `git status --short` xác nhận chỉ sửa đúng các tệp thuộc phạm vi và không phát sinh tệp thừa. Chạy bộ kiểm thử tự động Node (ngoài kho mã) xác minh: (1) lưu/giữ/làm lại thứ tự trộn quiz và chấm điểm chuẩn không rò rỉ `correctOptionId`; (2) đố nhanh SVG/Organ 3D, tự ẩn tên/mô tả, công bố đáp án và lưu/khôi phục preset `localStorage` kèm chống lỗi JSON hỏng; (3) cô lập nghiêm ngặt FAQ giữa các lớp, ẩn hoàn toàn danh tính sinh viên hỏi trong payload và DOM, lọc học liệu đính kèm theo phạm vi quyền hiện tại và chặn thao tác trái quyền (403/404/409).
- **Điều học được**. Lưu thứ tự trộn theo từng lượt làm (`questionOrder`/`optionOrders`) trong khi giữ nguyên chấm điểm theo ID gốc giúp tương thích ngược với dữ liệu cũ và đảm bảo ổn định khi tải lại trang. Khi xây dựng dữ liệu dùng chung trong lớp như FAQ, tạo đối tượng bằng danh sách trường trắng (whitelist) thay vì sao chép nguyên bản ghi giúp loại trừ nguy cơ rò rỉ thông tin cá nhân người hỏi.
- **Còn chờ nhóm**. Kiểm thử thủ công trên trình duyệt thật (desktop và mobile 390 px) cho cả ba luồng: giao bài có đảo quiz và làm bài trên S04/S06, trình chiếu F19 với mô hình 3D thật (tách lớp, đố nhanh, lưu và khôi phục góc nhìn), và kiểm tra chéo hai tài khoản sinh viên khác lớp trên T11/S03; xác nhận quyền lớp phía máy chủ khi chuyển từ mock client-side sang backend thật.

## 2026-12-10 · Sửa 4 lỗi sau kiểm thử commit `1fa9608` (Atlas 3D trình chiếu, đồng bộ đố nhanh, khôi phục camera 3D, nhãn A–D khi trộn đáp án)

- **Công cụ**. Antigravity (Gemini swarm multi-agent: `quickquiz-dev`, `shuffle-dev`, `verifier`, `faq-dev`), PowerShell, Node.js và Git.
- **Prompt chính**. Sửa tận gốc 4 lỗi phát hiện khi kiểm thử commit `1fa9608`: (1) Atlas 3D toàn thân không mở được trong chế độ trình chiếu; (2) đáp án đố nhanh không đồng bộ với bộ phận đang tô sáng khi đổi lựa chọn trên SVG/3D; (3) khôi phục góc nhìn 3D chỉ khôi phục mức phân tách mà không khôi phục xoay/thu phóng; (4) ký hiệu phương án trắc nghiệm bị xáo trộn (`B, C, D, A`) sau khi trộn đáp án thay vì `A, B, C, D`.
- **Phần AI sinh**.
  - Lỗi 1 (`js/modules/role-viewer.js`, `js/modules/teaching-preview.js`): thay `<form>` lồng nhau bên trong `[data-atlas-layer-dialog]` (bị trình duyệt HTML5 loại bỏ khi nằm trong `<form>` của `dialog()`) bằng `<div class="atlas-layer-body">` và nút `[data-atlas-apply-layers]`; bảo vệ toàn bộ truy vấn DOM tùy chọn (gồm `clear`, `selection`, `overview`, `layerDialog`, nút áp dụng/đóng); thêm lớp `.atlas` và nối bộ điều khiển Atlas 3D cho đố nhanh trong `teaching-preview.js`.
  - Lỗi 2 (`js/modules/organ-parts-viewer.js`, `js/modules/teaching-preview.js`): bổ sung `id` vào bản đồ `overviews` của `organ-parts-viewer.js` và thêm `syncActiveQuizTarget` trong `teaching-preview.js` để đồng bộ trực tiếp mục tiêu đố nhanh và đáp án theo cấu trúc đang tô sáng trên SVG, Organ 3D và Atlas 3D (xóa chọn sẽ ẩn nút «Công bố đáp án» thay vì giữ đáp án cũ).
  - Lỗi 3 (`js/modules/role-viewer.js`, `js/modules/organ-parts-viewer.js`, `js/modules/teaching-preview.js`): thêm `getCameraState()` / `setCameraState()` (sao chép giá trị phẳng `position`, `target`, `quaternion`, `zoom`, gọi `controls.update()`, `camera.updateProjectionMatrix()`, `render()`), hỗ trợ `initialCamera` / `pendingCamera` sau khi tải bất đồng bộ GLB và lưu/khôi phục đầy đủ camera cùng mức phân tách, lớp và giới tính Atlas trong `localStorage`.
  - Lỗi 4 (`js/modules/role-learning.js`, `js/modules/student-pages.js`): thêm `displayLetter` (`A, B, C, D` theo chỉ số hiển thị sau khi trộn) trong `quizView()`, hiển thị `displayLetter` tại `.answer-letter`, chú thích SVG và bảng kết quả S06 cho đủ câu chữ, SVG và 3D trong khi giữ nguyên `option.id`, `correctOptionId` và logic chấm điểm.
- **Phần nhóm tự sửa**. Chưa có (nhóm phát hiện và báo cáo 4 lỗi từ kiểm thử commit `1fa9608`; chưa ghi nhận chỉnh sửa thủ công sau bản vá).
- **Cách kiểm chứng**. Chạy `node --check` trên cả 5 tệp JS đã sửa (`role-viewer.js`, `organ-parts-viewer.js`, `teaching-preview.js`, `role-learning.js`, `student-pages.js`) đều đạt mã thoát 0 và `git status --short` không phát sinh tệp thừa. Chạy bộ kiểm thử tự động Node + mock DOM/API (ngoài kho mã) xác minh đủ 4 bản vá (kể cả phát hiện và bổ sung guard cho `clear` trong `mountAtlas()`) cùng toàn bộ hồi quy đảo quiz và FAQ theo lớp.
- **Điều học được**. Không lồng `<form>` vào bên trong hộp thoại đã có `<form>` vì trình phân tích HTML5 sẽ bỏ thẻ `<form>` trong; luôn tách nhãn hiển thị (`displayLetter`) khỏi định danh chấm điểm (`option.id`) và sao chép mảng số phẳng khi chụp trạng thái camera Three.js để tránh bị đột biến sau đó.
- **Còn chờ nhóm**. Kiểm thử trực quan WebGL trên trình duyệt thật (Microsoft Edge desktop và mobile 390 px): mở Atlas 3D trong hộp thoại trình chiếu, xoay/thu phóng/phân tách và khôi phục góc nhìn Tim 3D, kiểm tra đồng bộ tô sáng khi đố nhanh trên mô hình 3D thật, hộp thoại lọc lớp ở 390 px và hiển thị `A, B, C, D` trên S04/S06.

## 2026-12-13 · Kiểm thử giao diện AnatomAR bằng web-ui-qa

- **Công cụ**. Codex, skill `web-ui-qa`, PowerShell, Git, Python HTTP Server, Node.js, Playwright Core, Microsoft Edge, Google Chrome và Chrome DevTools Protocol.
- **Prompt chính**. Kiểm kê toàn bộ route, trang và component. Chạy website rồi tương tác qua trình duyệt ở các chiều rộng 360, 390, 768, 1024, 1440 và 1920 px. Rà khả năng tiếp cận, responsive, console, mạng và hiệu năng. Lưu báo cáo, ca kiểm thử, ảnh, danh sách lỗi và đề xuất sửa trong `qa-artifacts/`.
- **Phần AI sinh**. Lập ma trận, dựng bộ kiểm thử riêng, thao tác qua bốn vai trò với dữ liệu demo, chụp ảnh và thu log. Phân loại 14 lỗi, ghi cách tái hiện, ảnh, vị trí code và đề xuất sửa sau khi đánh giá. [Báo cáo QA](../qa-artifacts/2026-12-13-24f3cb5/qa-report.md) · [Test cases](../qa-artifacts/2026-12-13-24f3cb5/test-cases.md)
- **Phần nhóm tự sửa**. Chưa có chỉnh sửa thủ công được ghi nhận trong lượt này. Thay đổi trong checkout gồm bộ minh chứng QA và mục báo cáo này.
- **Cách kiểm chứng**. Chạy 246 lượt mở route/trạng thái theo viewport, 76 ca tương tác, bố cục, tiếp cận và tương thích, cùng 18 mẫu hiệu năng/HTTP. Kết quả cuối có 325 PASS, 15 FAIL, 1 BLOCKED, 10 NOT RUN. Hai ca ghi cùng lỗi favicon. Đã chạy lại các ca bị ảnh hưởng bởi kết nối máy chủ cục bộ. Ảnh và log phân biệt lỗi chủ động với lỗi thực tế.
- **Điều học được**. Kiểm tra tràn ngang cấp tài liệu có thể đạt dù bảng bẻ chữ hoặc cắt tên thương hiệu trong component. Cần đo phần tử và đọc ảnh. Với GLB, ghi thời điểm canvas sẵn sàng bên cạnh LCP. Với clipboard, đối chiếu dữ liệu đã sao chép và phản hồi trên giao diện.
- **Còn chờ nhóm**. Xử lý và chạy lại S05 cùng A03 trước khi nghiệm thu hai luồng. Kiểm chứng trình đọc PDF thực sự mở đúng trang, bàn phím/trình đọc màn hình trên thiết bị thật, các engine còn thiếu và các hạng mục chưa chạy trong ma trận.

## 2026-12-13 · Sửa và kiểm thử lại 14 lỗi QA AnatomAR

- **Công cụ**. Codex, skill `web-ui-qa` và `anatomar-design`, PowerShell, Git, Python HTTP Server đa luồng, Node.js, Playwright Core, Microsoft Edge, Google Chrome, Firefox, WebKit và axe-core.
- **Prompt chính**. Tái hiện hai lỗi High rồi sửa toàn bộ 14 lỗi đã xác nhận. Giữ dữ liệu demo và minh chứng gốc, chạy lại đủ bộ automation, đo P01 cold/warm và mở lại DEFER-05. Tạo nhánh và commit tách theo từng lỗi với mô tả chi tiết.
- **Phần AI sinh**. Sửa flashcard, đề mục, trạng thái phiên bản, bộ lọc và tương tác Sửa tài khoản, bảng nhiệm vụ, focus menu, giảm chuyển động, bố cục tải P01, tên thương hiệu P02, clipboard, thông báo lưu và favicon. Bổ sung ca trong bộ automation đã có cùng ảnh, log và báo cáo. [Báo cáo sửa lỗi](../qa-artifacts/2026-12-13-anatomar-fixes/fix-report.md) · [Hồi quy](../qa-artifacts/2026-12-13-anatomar-fixes/regression-report.md)
- **Phần nhóm tự sửa**. Chưa ghi nhận chỉnh sửa thủ công trong lượt này. Nhánh `fix/anatomar-confirmed-qa` có 14 commit mã nguồn theo BUG-ID và một commit ghi nhận kiểm thử.
- **Cách kiểm chứng**. 340/340 ca gốc PASS, gồm 15 ca từng FAIL. Chạy 41 trạng thái từ 36 route qua sáu viewport, đủ chín script gốc và Chromium thực. Trong 28 ca bổ sung, 25 PASS gồm DEFER-05, hai ca axe cùng FAIL một lỗi nhãn đã có trên mã gốc và một ca PDF Firefox headless BLOCKED. Trình đọc Chrome hiển thị đúng trang PDF 214. CLS P01 trung vị cold 0,2498 → 0,0003 và warm 0,3016 → 0,0000. Log cuối ghi 0 exception JavaScript chưa bắt và 0 lỗi HTTP tài nguyên ngoài dự kiến.
- **Điều học được**. Cần đối chiếu cả giá trị clipboard và phản hồi trên màn hình, giữ phạm vi CSS theo header và đo dịch chuyển trong giai đoạn tải thật. Với tài liệu PDF, kiểm tra toolbar và ảnh trang đã vẽ cùng với request. Dùng kết quả theo ID để tách ca gốc khỏi ca bổ sung.
- **Còn chờ nhóm**. Rà nhãn tài khoản đã xác nhận trên S01 và A06, kiểm thử trên thiết bị thật và công nghệ trợ năng, rồi bổ sung các điều kiện phát hành chưa đo. [Các mục còn lại](../qa-artifacts/2026-12-13-anatomar-fixes/remaining-issues.md)
