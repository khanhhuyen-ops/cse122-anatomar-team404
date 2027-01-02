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

## 2026-12-05 · Nâng cấp chi tiết và thao tác khu vực Quản trị viên

- **Công cụ**. Copilot SDK trong VS Code, PowerShell và Git.
- **Prompt chính**. Cải thiện A01–A06: xem chi tiết tài nguyên, hệ cơ quan, hàng duyệt và tài khoản; nâng dashboard và cấu hình nội dung công khai. Giữ CRUD, bộ lọc và phong cách hiện có.
- **Phần AI sinh**. Bổ sung dialog chi tiết có metadata và preview theo loại tài nguyên, preview GLB dùng trình xem hiện có, chi tiết hệ và tài khoản, nội dung/người gửi/phản hồi trong hàng duyệt, mở nhanh việc cần xử lý/hoạt động gần đây, cùng tóm tắt và trạng thái lưu/đặt lại cấu hình mẫu công khai. Đồng bộ `isPublic` của hệ với danh sách hệ được chọn, cập nhật kiểm kê màn hình.
- **Phần nhóm tự sửa**. Nhóm cung cấp yêu cầu và dữ liệu AnatomAR hiện có. Chưa ghi nhận chỉnh sửa thủ công trong lượt này.
- **Cách kiểm chứng**. `git diff --check` thành công; rà cấu trúc dữ liệu mẫu quiz/thẻ, nguồn/giấy phép/tệp GLB, luồng mock API và đối chiếu thay đổi với A01–A06. Không chạy được kiểm thử cú pháp hoặc trình duyệt: môi trường không có Node.js/Python khả dụng (Python là alias Windows Store), và quyền mở trình duyệt tích hợp đã bị từ chối.
- **Điều học được**. Chi tiết cần được dựng theo đúng cấu trúc dữ liệu thực tế (ví dụ `promptVi`, `options[].label`, `explanationVi`), không giả định tên trường hoặc ép dữ liệu thành chuỗi.
- **Còn chờ nhóm**. Chạy ứng dụng qua local server, kiểm thử 6 trang trên desktop/mobile, thử CRUD và lưu/đặt lại trong trình duyệt; xác minh GLB/WebGL cùng lỗi tải và rà lại focus bàn phím, console trước khi nghiệm thu.

## 2026-12-05 · Sửa lỗi xem chi tiết tài khoản Admin

- **Công cụ**. Copilot SDK trong VS Code, tìm kiếm workspace và chẩn đoán Problems.
- **Prompt chính**. Sửa `ReferenceError: protectedAccount is not defined` trong nút «Xem chi tiết» của A02; rà toàn bộ `admin-pages.js` để tìm biến chưa khai báo tương tự.
- **Phần AI sinh**. Khai báo `protectedAccount` ngay trong handler chi tiết, dựa trên quy tắc hiện có `entry.role === "admin"`; giữ nguyên nội dung chi tiết và các hành động chỉ dành cho tài khoản không bị bảo vệ.
- **Phần nhóm tự sửa**. Nhóm cung cấp lỗi Console và vị trí cần kiểm tra. Chưa ghi nhận chỉnh sửa thủ công trong lượt này.
- **Cách kiểm chứng**. VS Code Problems báo không có lỗi cho `admin-pages.js`; tìm kiếm tất cả lần dùng `protectedAccount` xác nhận mỗi lần đều có khai báo trong đúng phạm vi. Đã rà các nhánh `Xem chi tiết`, tài khoản quản trị và hành động sửa/vô hiệu hóa. Chưa chạy trang trên trình duyệt trong lượt này.
- **Điều học được**. Biến khai báo bên trong callback `users.map` không khả dụng trong callback click được đăng ký sau đó; mỗi callback cần biến cục bộ hoặc hàm kiểm tra chung.
- **Còn chờ nhóm**. Mở A02 trên local server, bấm «Xem chi tiết» với tài khoản thường và tài khoản quản trị mẫu, rồi xác nhận Console không còn lỗi runtime.

## 2026-12-05 · Hoàn thiện chi tiết và quản lý cơ quan trong A03

- **Công cụ**. Copilot SDK trong VS Code, PowerShell với HTTP server tạm chỉ đọc, trình duyệt tích hợp dùng Playwright và Git.
- **Prompt chính**. Làm phong phú modal chi tiết và form sửa hệ cơ quan: hiển thị mô tả, đề mục, cơ quan, mô tả ngắn/tên Việt-Anh và tài nguyên; cho phép sửa/thêm/gỡ cơ quan trong hệ; tránh hai thanh cuộn và giữ nguyên quan hệ dùng chung.
- **Phần AI sinh**. Tạo tóm tắt suy ra có ghi nhãn khi hệ chưa có mô tả biên tập; dựng thẻ cơ quan và tài nguyên từ danh mục cùng học liệu đã xuất bản; thêm form quản lý tên/mô tả, đề mục cho cơ quan mới và gỡ liên kết không xóa bản ghi. Cập nhật lưu mock API theo cùng thao tác, giữ nguyên membership ở hệ khác và cơ quan đã lưu trữ; bổ sung CSS responsive và cập nhật A03/F12.
- **Phần nhóm tự sửa**. Nhóm cung cấp yêu cầu và dữ liệu mẫu hiện có. Chưa ghi nhận chỉnh sửa thủ công của nhóm trong lượt này.
- **Cách kiểm chứng**. Chạy trang bằng HTTP server cục bộ và đăng nhập tài khoản demo. Mở chi tiết hệ tuần hoàn: xác nhận 21 cơ quan, 5 đề mục, 3 tài nguyên cùng nguồn/giấy phép; thử thêm cơ quan mới, gắn đề mục, sửa tên/mô tả và gỡ liên kết, xác nhận dữ liệu lưu đúng và không xóa bản ghi. Gỡ tạm Cơ hoành khỏi Hệ cơ, xác nhận membership Hệ hô hấp còn nguyên; thử lưu hệ có cơ quan lưu trữ để xác nhận trạng thái và liên kết được giữ. Khôi phục localStorage sau các phép thử. Kiểm tra modal ở 390 px: không tràn ngang, dialog khóa cuộn và chỉ form cuộn. Console không có lỗi sau khi sửa thiếu import `options`; `git diff --check` và phân tích `db.json` thành công.
- **Điều học được**. Cần lấy mô tả từ dữ liệu biên tập hoặc học liệu đã xuất bản, ghi rõ khi tóm tắt được suy ra từ đề mục. Gỡ cơ quan khỏi một hệ phải cập nhật `systemIds` và `memberships` của đúng hệ, không xóa đối tượng giải phẫu hay quan hệ khác.
- **Còn chờ nhóm**. Rà bàn phím/focus và thử trên thiết bị thật; nhóm cần duyệt độ phù hợp giải phẫu của các mô tả học liệu hiện có trước khi dùng làm nội dung giảng dạy.

## 2026-12-05 · Bổ sung mô tả cho hệ cơ quan và cấu trúc giải phẫu

- **Công cụ**. Copilot SDK trong VS Code, PowerShell và Git.
- **Prompt chính**. Bổ sung mô tả tiếng Việt ngắn, chính xác cho mọi hệ cơ quan và cơ quan/cấu trúc con trong `db.json`, giữ nguyên ID, quan hệ và liên kết tài nguyên.
- **Phần AI sinh**. Viết mô tả tổng quan cho 11 hệ và mô tả vị trí/chức năng cho 210 bản ghi giải phẫu vào `bodySystems[].summary` và `organs[].descriptionVi`. Không tạo bộ dữ liệu mặc định trùng lặp trong JavaScript.
- **Phần nhóm tự sửa**. Nhóm cung cấp yêu cầu; chưa ghi nhận chỉnh sửa thủ công trong lượt này.
- **Cách kiểm chứng**. Script PowerShell đọc/ghi UTF-8, kiểm tra đủ 11 hệ và 210 cơ quan, xác nhận ID tồn tại, phân tích lại JSON, đối chiếu ID/membership/quan hệ cha của cơ quan và bản ghi `organModels` trước khi ghi. Kiểm tra sau cập nhật xác nhận mọi mô tả có 1–2 câu, `git diff --check` thành công và `db.json` chỉ có 221 dòng bổ sung.
- **Điều học được**. Cập nhật theo ID và kiểm tra quan hệ trước khi ghi giúp bổ sung mô tả mà không chạm vào các liên kết giải phẫu hiện có; script ngoài lệnh inline cũng tránh giới hạn độ dài lệnh trên Windows.
- **Còn chờ nhóm**. Nhờ người có chuyên môn giải phẫu rà lại cách diễn đạt và độ chính xác trước khi dùng làm nội dung giảng dạy; kiểm tra hiển thị thực tế trong chi tiết và form sửa A03 trên local server.

## 2026-12-10 · Đồng bộ dữ liệu Quản trị viên sang toàn bộ vai trò xem nội dung

- **Công cụ**. Copilot SDK trong VS Code, PowerShell, Node.js và Git.
- **Prompt chính**. Hoàn thiện quyền Admin cho danh mục hệ cơ quan, cơ quan con, tài nguyên và hàng đợi duyệt; bảo toàn dữ liệu localStorage qua đăng xuất/đăng nhập; đồng bộ thay đổi cho Sinh viên, Giảng viên và Khách qua cùng nguồn dữ liệu; không phát sinh lỗi console.
- **Phần AI sinh**. Chuẩn hóa hợp đồng dữ liệu chung trong `js/api.js` để ghép fallback `db.json` với các bản ghi đã lưu theo ID trên toàn bộ mảng dữ liệu; thêm bước đồng bộ tài nguyên trong phiên bản học liệu/SVG khi Quản trị viên sửa mô hình, ảnh, SVG, PDF hoặc metadata. Giữ đích đăng xuất chỉ xóa key phiên session và tăng phản hồi trạng thái sau thao tác Lưu trong A03/A04. Cập nhật báo cáo sử dụng AI.
- **Phần nhóm tự sửa**. Nhóm cần tiếp tục kiểm tra nghiệp vụ bằng tài khoản demo trên trình duyệt, đặc biệt luồng Admin sửa → lưu → đăng xuất → Sinh viên/Giảng viên/Khách xem lại.
- **Cách kiểm chứng**. Kiểm tra toàn bộ mã nguồn không còn `localStorage.clear()` hoặc `sessionStorage.clear()`; xác nhận `clearSession()` chỉ gọi `sessionStorage.removeItem(SESSION_STORAGE_KEY)`; chạy kiểm tra cú pháp JavaScript bằng Node.js, kiểm tra `git diff --check` và tải các trang qua HTTP local server.
- **Điều học được**. Nguồn dữ liệu chung cần merge theo từng bản ghi thay vì thay mảng nguyên khối; tài nguyên được tham chiếu trong nhiều phiên bản phải đồng bộ metadata và URL theo `assetId` để tránh dữ liệu cũ. Phiên đăng nhập thuộc `sessionStorage`, còn dữ liệu tri thức và tài khoản thuộc `localStorage`, nên đăng xuất không được chạm dữ liệu tri thức.
- **Còn chờ nhóm**. Kiểm thử trình duyệt ba lượt vai trò theo kịch bản bấm Lưu; xác nhận mô hình GLB/SVG/ảnh/PDF mới tải đúng và Console không có lỗi sau đăng xuất, đăng nhập lại và chuyển trang.

## 2026-12-10 · Sửa tính toán “Học liệu theo hệ” và tiến độ cơ quan của Sinh viên

- **Công cụ**. Copilot SDK trong VS Code, PowerShell, Git và Playwright ở trạng thái công cụ tích hợp nếu môi trường cho phép.
- **Prompt chính**. Tìm nơi render phần “Học liệu theo hệ” và tiến độ Sinh viên/Giảng viên, đồng bộ với danh mục hệ/cơ quan từ Admin, loại bỏ đếm sai theo bài học mẫu và đảm bảo sinh viên thấy đủ hệ công khai/cơ quan con sau lưu và đăng nhập lại.
- **Phần AI sinh**. Sửa `catalog()` trong `role-content.js` để lọc hệ chưa lưu trữ và cơ quan chưa lưu trữ; `studentCatalog()` chỉ giữ hệ công khai. Sửa `progress()` trong `role-learning.js` để tổng/tổng theo từng hệ lấy từ toàn bộ cơ quan danh mục đang hoạt động thay vì chỉ danh sách bài cơ quan đã xuất bản. Hiển thị toàn bộ hệ công khai trong thẻ “Học liệu theo hệ” thay vì chỉ ba hệ đầu và gắn nhãn tiến độ là tổng cơ quan thực tế. Cập nhật `belongs()` hỗ trợ cả `memberships` và `systemIds/systemId` để cơ quan mới/cơ quan cũ đều ghép đúng hệ.
- **Phần nhóm tự sửa**. Nhóm cần tạo/sửa cơ quan trong A03 rồi kiểm tra Dashboard/S02 của Sinh viên và danh sách Giảng viên sau khi lưu, đăng xuất và đăng nhập lại.
- **Cách kiểm chứng**. Chạy `git diff --check`; rà tìm phần render “Học liệu theo hệ”, `personal.systems`, `progress()` và các hàm `catalog()`/`belongs()` để xác nhận không còn tính tổng từ danh sách bài mẫu. Kiểm tra không còn `localStorage.clear()` hoặc `sessionStorage.clear()`; xác nhận đăng xuất chỉ xóa key phiên. Kiểm tra môi trường chưa có `node`/`python`/`py` trong PATH nên các lệnh chạy ứng dụng và Playwright tự động chưa thể thực thi trong lượt này.
- **Điều học được**. Tiến độ giải phẫu phải đếm danh mục cơ quan giải phẫu, còn “học liệu” phải đếm bản xuất bản riêng. Hai khái niệm này không nên dùng chung một mảng làm căn cứ. Dữ liệu cơ quan mới phải nhận diện qua cả liên kết membership và systemIds để fallback không bị lệch.
- **Còn chờ nhóm**. Chạy local server trong môi trường có Node hoặc Python, đăng nhập các vai trò, so sánh tổng cơ quan trước/sau khi Admin thêm/sửa/ẩn hệ và xác nhận không có lỗi Console.

## 2026-12-10 · Khắc phục trạng thái “Đang tải” khi mở trang Sinh viên

- **Công cụ**. Copilot SDK trong VS Code, PowerShell, Git và trình duyệt tích hợp Playwright.
- **Prompt chính**. Tìm nguyên nhân trang Sinh viên kẹt ở “Đang tải”, bổ sung xử lý dữ liệu localStorage/db.json bị thiếu hoặc sai kiểu, bảo toàn giao diện tiến độ và “Học liệu theo hệ”, xác nhận không có lỗi Console.
- **Phần AI sinh**. Làm an toàn hàm đọc `localStorage` trong `js/api.js`: JSON lỗi hoặc sai kiểu được bỏ qua/fallback thay vì ném ra ngoại lệ. Guard merge theo ID để phần tử `null`, mảng sai kiểu và trường thiếu không làm treo ghép dữ liệu. Guard tài nguyên, phiên bản học liệu và mảng dữ liệu trong `role-content.js`; bỏ phụ thuộc `findLast` và kiểm tra `scope.classIds` an toàn. Guard lịch sử, mảng hệ/cơ quan/quiz/thẻ trong `role-learning.js`. Trong `student-pages.js`, bắt riêng lỗi Promise dashboard, phân tách lỗi phiên 401/403 khỏi lỗi dữ liệu, chuẩn hóa toàn bộ mảng UI và chuyển “Học liệu theo hệ” sang thẻ rỗng khi không có hệ thay vì treo.
- **Phần nhóm tự sửa**. Nhóm cung cấp yêu cầu tái hiện và dữ liệu demo. Chưa ghi nhận thay đổi thủ công của nhóm sau lượt này.
- **Cách kiểm chứng**. Mở trực tiếp trang Dashboard Sinh viên bằng trình duyệt tích hợp; bấm “Mở bản mô phỏng”; xác nhận giao diện render, 11 thẻ hệ cơ quan, 11 dòng tiến độ/rút gọn, thông tin lớp và nút điều hướng. Đặt `anatomar.mock.v1` thành chuỗi JSON lỗi, reload, xác nhận không còn “Đang tải” và không có cảnh báo/lỗi Console. Đặt dữ liệu ghi đè với các trường sai kiểu và phần tử `null`, reload; xác nhận 11 thẻ hệ vẫn render và không có lỗi Console. Kiểm tra `git diff --check`.
- **Điều học được**. Một lỗi parse hoặc một trường tùy chọn thiếu ở một bản ghi không được lan truyền thành treo toàn bộ Promise; mọi mảng đầu vào nên có guard. Dữ liệu lỗi tại localStorage cần fallback theo từng khóa, không xóa toàn bộ localStorage. Điều kiện 401/403 vẫn phải qua luồng recovery đăng nhập thay vì bị renderer dữ liệu che mất.
- **Còn chờ nhóm**. Kiểm thử luồng Admin lưu dữ liệu mới rồi đăng xuất/đăng nhập lại trên HTTP server, và kiểm Console trên Sinh viên/Giảng viên/Khách sau dữ liệu thật của Admin thay vì chỉ dữ liệu demo.

## 2026-12-10 · Tạo bài học fallback cho mọi cơ quan và đồng bộ nút đánh dấu

- **Công cụ**. Copilot SDK trong VS Code, trình duyệt tích hợp Playwright và Git.
- **Prompt chính**. Khi Admin thêm/sửa hệ/cơ quan hoặc mô tả, Sinh viên phải mở được học chi tiết thay vì “Chưa có bài”, có kiến thức tổng quan, tài nguyên sẵn có và nút đánh dấu đã thuộc.
- **Phần AI sinh**. Trong `role-content.js`, `studentCatalog()` tự tạo bài học Sinh viên fallback cho mọi cơ quan công khai chưa có phiên bản xuất bản: lấy tên Việt/Anh, hệ, mô tả Admin, vị trí/chức năng/cấu tạo, nguồn và tài nguyên thư viện sẵn sàng khớp cơ quan/mesh. Trong `role-learning.js`, `markOrgan()` cho phép đánh dấu bất kỳ cơ quan công khai hiện hành thay vì chỉ kiểm tra bài xuất bản. Trong `student-pages.js`, thẻ cơ quan/S02 luôn hiển thị mô tả và liên kết “Mở bài học chi tiết”; danh sách gắn nhãn “Có bài học chi tiết”; trang chi tiết guard mảng tài nguyên, hiển thị kiến thức fallback và nút đánh dấu/bỏ đánh dấu. Cập nhật báo cáo AI.
- **Phần nhóm tự sửa**. Nhóm cần thử dữ liệu mới thực tế do Admin thêm và xác nhận tài nguyên 3D/SVG/PDF tải được theo metadata mới.
- **Cách kiểm chứng**. Mở Hệ da trong trình duyệt với cơ quan `tissue.skin`; xác nhận thẻ chi tiết hiển thị mô tả Da, liên kết chi tiết, danh mục 10 cơ quan đều ghi “Có bài học chi tiết” thay vì “Chưa có bài”. Mở trang chi tiết Da; xác nhận vị trí, chức năng, cấu tạo và nút “Đánh dấu đã thuộc”. Bấm đánh dấu; xác nhận nút đổi thành “Bỏ dấu đã thuộc”, rồi quay Dashboard xác nhận Hệ da cập nhật từ 0/10 thành 1/10. Tiêm cơ quan mới `organ.test-new` vào localStorage; xác nhận S02 hiển thị mô tả mới, trang chi tiết mở được và nút đánh dấu xuất hiện. Dọn cơ quan và marker kiểm thử khỏi localStorage trình duyệt. Không ghi nhận lỗi Console trong các lần kiểm tra. `git diff --check` đã chạy thành công.
- **Điều học được**. Cơ quan danh mục và bài học xuất bản là hai dữ liệu khác nhau. Nút đánh dấu và tổng tiến độ phải dựa trên danh mục cơ quan công khai; bài chuyên sâu xuất hiện nếu có, fallback xuất hiện nếu chưa có để không tạo màn hình trống.
- **Còn chờ nhóm**. Kiểm tra sau luồng Admin sửa mô tả/ràng buộc hệ bằng HTTP server thật, reload và đăng nhập lại bằng tài khoản Sinh viên; rà tài nguyên 3D/SVG theo nguồn và giấy phép thực tế.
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

## 2026-12-10 · Hợp nhất thay đổi nhánh feat/admin-detail và origin/dev

- **Công cụ**. Copilot SDK trong VS Code, Git, PowerShell và bộ kiểm tra dự án sẵn có.
- **Prompt chính**. Giải quyết mọi xung đột sau khi gộp `origin/dev` vào `feat/admin-detail`, giữ các chi tiết Admin, dữ liệu giải phẫu, đồng bộ học liệu/tiến độ và các tính năng lớp học, nhiệm vụ, hỏi đáp, kho học liệu từ hai nhánh.
- **Phần AI sinh**. Hợp nhất catalog fallback công khai với API kho học liệu và quan hệ `memberships`; gộp lịch sử, tiến độ danh mục và báo cáo lớp/nhiệm vụ; phục hồi một renderer Dashboard Sinh viên có đầy đủ giáo trình, nhiệm vụ, lịch sử và hỏi đáp; để bài cơ quan fallback vẫn mở được khi chưa có phiên bản xuất bản cho hỏi đáp; kết hợp chi tiết, preview, duyệt/từ chối và lịch sử moderation ở A05. Cập nhật bảng kiểm kê để giữ nghiệp vụ Admin chi tiết và các trạng thái/độ phủ từ `origin/dev`.
- **Phần nhóm tự sửa**. Nhóm yêu cầu không bỏ chức năng hợp lệ của hai nhánh. Chưa ghi nhận chỉnh sửa thủ công độc lập sau khi AI tạo phần hợp nhất.
- **Cách kiểm chứng**. Đã rà stage 2/stage 3, tìm marker trên toàn repository, phân tích 3 tệp JSON và nhập các module JavaScript liên quan trong trình duyệt. Smoke test sinh viên xác nhận 11 hệ công khai, 10 cơ quan Hệ da, bài Biểu bì có kiến thức/nút đánh dấu, tiến độ đổi 0/10 → 1/10 rồi hoàn nguyên 0/10; A05 và dashboard Giảng viên tải được. Các trang thử không có lỗi Console. Chạy `git diff --check` sau khi xóa dòng trắng thừa; môi trường không có Node.js nên chưa chạy lệnh cú pháp Node hoặc Markdown linter.
- **Điều học được**. Xung đột ghép tự động có thể không còn marker nhưng vẫn để lại các hàm khai báo trùng hoặc nội dung cắt dở. Cần xác minh theo cả cú pháp và luồng chức năng, không chỉ tìm dấu `<<<<<<<`.
- **Còn chờ nhóm**. Thử A05 với hàng chờ có nội dung thực để kiểm tra duyệt/từ chối, so sánh phiên bản và xem trước GLB; kiểm tra Admin lưu dữ liệu rồi đăng xuất/đăng nhập lại bằng tài khoản khác. Rà Console các màn hình còn lại và chạy bộ lint/parser dự án nếu có trên môi trường nhóm.

## 2026-12-15 · Bổ sung 3 tiện ích học tập cho Sinh viên (Sổ tay ôn thi, Thi thử bấm giờ, So sánh 2 cơ quan)

- **Công cụ**. Antigravity, PowerShell, Node.js và Git.
- **Prompt chính**. Đọc `design/DESIGN.md` và `.agents/skills/anatomar-design/SKILL.md`; bổ sung 3 tiện ích học tập lưu cục bộ theo tài khoản trong `localStorage` cho Sinh viên gồm Ghi chú cá nhân & Sổ tay ôn thi (S01, S02 giáo trình, S03), Chế độ Thi thử tổng hợp có bấm giờ và tự nộp (S04, S06, tách biệt điểm nhiệm vụ lớp) và So sánh nhanh 2 cơ quan song song (S02); đảm bảo responsive mobile, kiểm tra `node --check`, tạo nhánh mới và commit chi tiết từng phần.
- **Phần AI sinh**. Tạo module `js/modules/student-study-tools.js` quản lý lưu trữ tách biệt theo `user.id` trong `localStorage` (`anatomar.studyNotes.v1` và `anatomar.mockExams.v1`) cùng hộp thoại đối chiếu 2 cơ quan. Tích hợp khung ghi chú cá nhân và nút đánh dấu «Hay nhầm / Cần xem trước thi» vào S03 (`student-pages.js`) và mục Giáo trình của S02 (`textbook-pages.js`), thêm khu vực «Sổ tay ôn thi» có lọc theo hệ/trạng thái và nút mở lại bài trên S01. Bổ sung `studentQuestionPool()` trong `role-learning.js` để gom câu hỏi đã xuất bản theo quyền xem, triển khai tạo đề thi thử ngẫu nhiên (10/15/20 câu, 10/15/20 phút), đồng hồ đếm ngược, cảnh báo 1 phút, tự nộp khi hết giờ và trang kết quả `?mock=` trên S06 tách biệt hoàn toàn với `quizAttempts`/nhiệm vụ lớp. Bổ sung nút và hộp thoại «So sánh nhanh 2 cơ quan» trên S02 cùng CSS responsive mobile trong `css/role-pages.css`. Tạo nhánh `feature/student-study-utilities` và tách commit theo từng phần.
- **Phần nhóm tự sửa**. Nhóm xác định yêu cầu nghiệp vụ, phạm vi lưu cục bộ và quy ước nhánh/commit. Chưa ghi nhận chỉnh sửa thủ công của nhóm sau lượt triển khai này.
- **Cách kiểm chứng**. Chạy `node --check` trên toàn bộ 4 module JS đã tạo/sửa (`student-study-tools.js`, `student-pages.js`, `textbook-pages.js`, `role-learning.js`) đều đạt mã thoát 0. Kiểm tra cân bằng dấu ngoặc trong `css/role-pages.css` (496/496). Chạy smoke test ESM bằng Node.js giả lập `localStorage` xác nhận tách dữ liệu giữa hai tài khoản, lưu/lọc ghi chú, sinh đề thi thử ngẫu nhiên, cập nhật đáp án, tự nộp chấm điểm và định dạng đồng hồ đếm ngược. Chưa chạy kiểm thử trình duyệt trực tiếp trên thiết bị thật trong lượt này.
- **Điều học được**. Tách hẳn kho lưu trữ thi thử (`anatomar.mockExams.v1`) khỏi `quizAttempts` và `assignmentProgress` giúp bảo đảm tuyệt đối kết quả tự luyện không ảnh hưởng điểm nhiệm vụ lớp, đồng thời mỗi câu hỏi ghép từ nhiều bộ quiz cần khóa định danh ghép theo phiên bản (`versionId::questionId`) để tránh trùng ID câu.
- **Còn chờ nhóm**. Chạy ứng dụng qua máy chủ HTTP cục bộ và kiểm thử trực tiếp trên trình duyệt desktop/mobile (đặc biệt đồng hồ đếm ngược 1 phút cuối, tự nộp hết giờ, hiển thị bảng so sánh 2 cơ quan ở 320–390 px, và đối chiếu Sổ tay ôn thi giữa hai tài khoản sinh viên khác nhau); cập nhật minh chứng video OBS và mở PR vào `dev`.

## 2026-12-15 · Chọn nguồn icon và hoạt ảnh giải phẫu

- **Công cụ**. Codex, Web Search, PowerShell, Python, FFmpeg, Microsoft Edge và Git.
- **Prompt chính**. Tìm icon và hoạt ảnh phù hợp với AnatomAR, đặt vào `assets/icons` và `assets/animations`, rồi báo cáo những nguồn đã tìm.
- **Phần AI sinh**. Chọn 11 SVG Health Icons theo ID hệ cơ quan trong `db.json` và 25 SVG Lucide cho điều hướng, công cụ học tập và Atlas. Lưu hai giấy phép gốc. Chuyển ba GIF minh họa hô hấp cơ hoành, nhu động ống tiêu hóa và lan truyền điện thế hoạt động sang MP4. Nhúng nguồn, tác giả, giấy phép và ghi chú chuyển đổi vào từng video. Lập [báo cáo nguồn](icon-animation-sources.md).
- **Phần nhóm tự sửa**. Nhóm xác định phạm vi AnatomAR và hai thư mục đích. Lượt này chưa ghi nhận chỉnh sửa thủ công của nhóm.
- **Cách kiểm chứng**. Đối chiếu 11 ID hệ cơ quan và nội dung SVG với bản tải theo commit nguồn. Kiểm tra cú pháp XML của 36 SVG. Đối chiếu giấy phép ở trang nguồn của từng GIF. Dùng FFmpeg giải mã ba MP4 và xác nhận metadata nguồn. Qua HTTP cục bộ, dùng Edge hiển thị đủ 36 SVG, kiểm tra ba video phát, tạm dừng, tua và so sánh khung hình.
- **Điều học được**. Trang của từng tài nguyên là căn cứ để ghi tác giả và giấy phép. MP4 phù hợp với phần xem trước loại Video ở A04 và cho phép người học chủ động điều khiển chuyển động.
- **Còn chờ nhóm**. Rà nội dung chuyên môn của hoạt ảnh khi chọn dùng trong lớp. Khi gắn tài nguyên vào màn hình hoặc học liệu, kiểm tra nhãn tiếng Việt, credit và cách phát trên thiết bị của người học.

## 2026-12-15 · Tích hợp icon và hoạt ảnh vào web

- **Công cụ**. Codex, PowerShell, Git, Node.js, Python, FFmpeg và Chrome qua Chrome DevTools Protocol.
- **Prompt chính**. Bổ sung bộ icon và hoạt ảnh vào web AnatomAR, tạo nhánh riêng và commit chi tiết theo từng nhiệm vụ.
- **Phần AI sinh**. Dùng icon Health Icons cho các thẻ hệ cơ quan và Lucide cho điều hướng, tìm kiếm, hộp thoại và công cụ Atlas. Thêm ba video có ảnh xem trước, mô tả tiếng Việt và credit vào mẫu công khai P02, bài cơ quan S02/S03 và thư viện A04. Dùng nút phát của trình duyệt và hỗ trợ tua khi máy chủ Python trả tệp nguyên khối. Cập nhật bảng kiểm kê, luồng người xem và báo cáo nguồn.
- **Phần nhóm tự sửa**. Nhóm yêu cầu tách nhánh và commit theo nhiệm vụ. Chưa ghi nhận chỉnh sửa thủ công trên nhánh tích hợp. Dùng worktree riêng để giữ phần trắc nghiệm 3D đang làm ở thư mục ban đầu.
- **Cách kiểm chứng**. Chạy kiểm tra cú pháp JavaScript, dữ liệu JSON, metadata tài nguyên và Git. Trên Chrome, chạy chín kịch bản ở 1440 px và 390 px, gồm icon tải đúng, Atlas 3D, điều hướng bàn phím, ba video, kho A04, hồ sơ mock cũ, giảm chuyển động và lỗi tải. Thử thêm cả ba video qua máy chủ Python tĩnh và xác nhận phát, tạm dừng, tua.
- **Điều học được**. Đường dẫn trong biến CSS cần xét nơi dùng biến khi triển khai dưới thư mục con. Video phát được qua HTTP thường vẫn có thể cần bản tải đủ để tua khi máy chủ thiếu hỗ trợ Range.
- **Còn chờ nhóm**. Rà nội dung chuyên môn trước khi dùng video trong lớp và xem lại giao diện trên thiết bị cảm ứng thật.

## 2026-12-15 · Xác nhận commit bộ tài nguyên web

- **Công cụ**. Codex, Git, PowerShell và Python.
- **Prompt chính**. Tự commit các thay đổi tích hợp icon và hoạt ảnh vào web.
- **Phần AI sinh**. Kiểm tra các commit `f5c9bca`, `8eeb345`, `360944c` và `999dd7b` trên nhánh `feature/anatomar-web-media`. Ghi lại kết quả xác nhận trong báo cáo.
- **Phần nhóm tự sửa**. Nhóm yêu cầu tự commit. Chưa ghi nhận chỉnh sửa thủ công trong lượt xác nhận.
- **Cách kiểm chứng**. Dùng `git log`, `git ls-tree`, `git diff --check` và `git status` để xác nhận đủ commit, 36 SVG, ba MP4 và thư mục làm việc sạch.
- **Điều học được**. Worktree dùng chung lịch sử Git nhưng mỗi thư mục có nhánh đang mở và trạng thái tệp riêng.
- **Còn chờ nhóm**. Duyệt nhánh khi đưa các thay đổi vào đợt tích hợp của nhóm.

## 2026-12-16 · Hợp nhất worktree media vào thư mục AnatomAR

- **Công cụ**. Codex, Git, PowerShell, Node.js, máy chủ HTTP Python và Chrome qua Playwright. Đối chiếu các màn hình liên quan theo skill `anatomar-design`.
- **Prompt chính**. Tích hợp hai thư mục AnatomAR thành một sau khi xác định chúng dùng chung kho Git.
- **Phần AI sinh**. Gộp fast-forward 9 commit vào `dev`, từ `a1347a6` đến `61d8db6`, gồm phần media và tiện ích học tập đã có trên nhánh nguồn. Xác nhận 41 tệp tài nguyên và giấy phép đã stage trùng khớp theo nội dung, còn tài liệu nguồn có bản mở rộng trên nhánh media. Lưu trạng thái stage ban đầu tại `2d8bb44` để có thể đối chiếu lại. Gỡ `AnatomAR-web-media` bằng `git worktree remove` sau khi xác nhận worktree sạch. Nhánh quiz 3D vẫn truy cập được tại `feature/quiz-3d-model`.
- **Phần nhóm tự sửa**. Nhóm yêu cầu hợp nhất hai thư mục. Chưa ghi nhận chỉnh sửa thủ công trong lượt này.
- **Cách kiểm chứng**. Đối chiếu cây Git của `dev` với nhánh media và dùng `git worktree list` cùng danh sách thư mục để xác nhận chỉ còn `AnatomAR`. Kiểm tra cú pháp 13 module JavaScript, `db.json`, 36 SVG và `git diff --check`. Chạy lại Chrome từ thư mục chính sau khi gỡ worktree. Xác nhận icon trang chủ, phát và tạm dừng ba video có ghi nguồn ở 390 px, so sánh cơ quan, mở video từ S02 sang S03, lưu và tải lại ghi chú, mở đề thi thử có bộ đếm.
- **Điều học được**. Fast-forward giữ nguyên ID các commit khi nhánh đích là tổ tiên của nhánh nguồn. Sau khi gộp, có thể gỡ một worktree sạch và tiếp tục dùng các commit đó trong thư mục chính.
- **Còn chờ nhóm**. Nhóm duyệt khi đưa bản `dev` cục bộ vào đợt phát hành trên GitHub.

## 2026-12-19 · Chặn truy cập nhanh vào khu vực quản trị

- **Công cụ**. Copilot SDK trong VS Code, Git, PowerShell và Chromium qua Playwright.
- **Prompt chính**. Hoàn thiện authentication/authorization và role guard; chỉ làm trên `fix/auth-role-guard`, kiểm thử truy cập trực tiếp, reload và điều hướng; cập nhật báo cáo AI.
- **Phần AI sinh**. Tạo nhánh `fix/auth-role-guard` từ HEAD hiện tại để giữ lịch sử commit sẵn có. Giữ auth/session và kiểm tra vai trò từ mock API hiện tại; bỏ nút đăng nhập nhanh bằng admin demo trên trang Admin khi chưa có session. Role không khớp tiếp tục dùng trang 403 hiện có. Không sửa CRUD, dữ liệu hay các trang Visitor.
- **Phần nhóm tự sửa**. Nhóm xác định phạm vi, nhánh đích và yêu cầu kiểm thử/commit/push. Chưa ghi nhận chỉnh sửa mã thủ công của nhóm.
- **Cách kiểm chứng**. Qua trình duyệt với máy chủ tĩnh PowerShell, xác nhận khách/chưa đăng nhập bị chặn ở Admin và trang protected; Sinh viên/Giảng viên vào URL Admin nhận 403; Quản trị viên vào Dashboard, reload và chuyển đến Quản lý người dùng thành công; Quản trị viên vào trang Sinh viên nhận 403. Không ghi nhận uncaught exception hoặc console error trong các luồng đã chạy.
- **Điều học được**. Guard ở route cần tính cả lối đăng nhập demo có sẵn trên màn hình lỗi 401, không chỉ kiểm tra role sau khi đã đăng nhập.
- **Còn chờ nhóm**. Xác nhận trải nghiệm trên môi trường triển khai. Backend không nằm trong phạm vi; auth mock phía trình duyệt không thay thế kiểm soát quyền ở máy chủ.

## 2026-12-20 · Hoàn thiện Trang chủ dành cho Khách

- **Branch**. `feature/visitor-home` (tạo từ `dev` sau khi fetch/pull `origin/dev`; `dev` đã cập nhật).
- **Công cụ AI**. Codex, PowerShell và Git.
- **Mục đích/công việc**. Hoàn thiện điều hướng, CTA, danh sách hệ công khai và trạng thái khôi phục trình xem 3D tại Trang chủ; giữ nguyên JavaScript thuần, API mock và dữ liệu hiện có.
- **Các file đã thay đổi**. `index.html`, `js/main.js`, `js/modules/site-shell.js`, `css/style.css` và mục này trong `docs/ai-usage-report.md`.
- **AI đã hỗ trợ**. Thay thẻ hệ tĩnh bằng danh sách lấy từ `getPublicCatalog()` trong `js/api.js`, thêm liên kết tới trang hệ đã lọc, bổ sung CTA xem mẫu và đề xuất chủ đề, đóng menu di động sau khi chọn liên kết, thêm trạng thái thử lại khi module Atlas không khởi tạo được và cải thiện bố cục/focus của thẻ.
- **Các test đã thực hiện**. PowerShell đọc `db.json` thành công và xác nhận có 11 hệ; kiểm tra 9 đích liên kết cục bộ của `index.html` và sự tồn tại của các module liên quan; `git diff --check` đạt. Đã thử `node --check` nhưng môi trường không cài Node.js. Lệnh Python cũng không chạy được do executable WindowsApps không truy cập được.
- **Lỗi/bug đã sửa**. Các thẻ hệ trên Trang chủ trước đây là nội dung tĩnh, không mở chức năng liên quan; CTA thiếu đường vào xem mô hình mẫu và đề xuất chủ đề; menu di động không tự đóng sau khi chọn liên kết; lỗi import Atlas không có nút thử lại.
- **Kiểm tra thủ công đã thực hiện**. Đọc và rà mã HTML, luồng navbar, URL đích, trạng thái loading/error, nhãn điều khiển Atlas và quy tắc responsive/focus trong CSS. Chưa thể mở trang, kiểm tra Console hoặc thao tác ở 360, 390, 768, 1024, 1280 và 1440 px vì môi trường không có trình duyệt/Playwright và máy chủ Python không chạy được.
- **Còn chờ nhóm**. Chạy lại trang qua HTTP trên máy có Python và trình duyệt, thử xoay/zoom/reset Atlas, luồng retry, navbar/keyboard và các kích thước đã nêu; xác nhận Console, rồi ghi nhận kết quả kiểm tra trình duyệt.

## 2026-12-20 · Hoàn thiện Visitor – Body Systems

- **Branch**. `feature/visitor-systems`, tạo từ `dev` sau khi fetch/pull `origin/dev`.
- **Phạm vi đã audit/sửa**. P01 (`pages/visitor-systems-overview.html`), catalog công khai trong `js/api.js`, luồng lọc/tìm trong `js/modules/visitor-entry.js`, điều hướng P01 → P02/P03 và CSS responsive trong `css/visitor-pages.css`. Giữ data layer hiện có, không thêm backend hoặc nguồn dữ liệu riêng.
- **Vấn đề chính đã xử lý**. Catalog công khai bỏ qua record null/sai dạng, thiếu mảng, ID hoặc tên; system ID không tồn tại/không công khai có trạng thái giải thích và nút xóa lọc; trạng thái rỗng phân biệt danh mục chưa có dữ liệu với truy vấn không có kết quả. Search, lọc theo hệ, URL trực tiếp và reset tiếp tục dùng query string hiện có.
- **Kiểm thử/validation đã thực hiện**. PowerShell parse `db.json`, xác nhận 6 hệ công khai hợp lệ; xác nhận route P01/P02/P03 và icon tìm kiếm tồn tại; rà sự hiện diện của flow tìm/lọc/rỗng/URL sai cùng breakpoint CSS 900px và 680px; `git diff --check` đạt.
- **Kết quả cuối cùng**. Danh sách P01 vẫn được tạo từ `getPublicCatalog()` và link mẫu/đề xuất dùng ID hệ, cơ quan cùng route đang có.
- **Giới hạn/chưa xử lý**. Môi trường không có Node.js hoặc trình duyệt/Playwright; Python WindowsApps không chạy được. Vì vậy chưa thể chạy server, kiểm tra runtime/Console hay thao tác ở 360, 390, 768, 1024, 1280 và 1440 px. Nhóm cần kiểm tra trên máy có runtime/trình duyệt trước khi phát hành.

## 2026-12-20 · Hoàn thiện Visitor – 3D Model Viewer

- **Branch**. `feature/visitor-model`, tạo từ `dev` sau khi fetch/pull `origin/dev`.
- **Phạm vi đã audit/sửa**. P02 (`pages/visitor-organ-preview.html`), model mount trong `js/modules/role-viewer.js`, tích hợp Visitor và metadata trong `js/modules/visitor-entry.js`, CSS Visitor liên quan trong `css/visitor-pages.css`. Viewer vẫn dùng Three.js 0.180.0 và catalog/API hiện tại.
- **AI đã hỗ trợ**. Làm rõ loading dữ liệu và loading model; chặn request Visitor cũ cập nhật model mới và dispose model trả về muộn; từ chối geometry/bounds rỗng hoặc không hợp lệ; chỉ dùng animation clip hợp lệ; dọn control/model phụ khi tải lỗi trước khi hiện retry; chỉ render link source HTTPS khi metadata có URL hợp lệ; loại bỏ nút retry ẩn không có handler.
- **Kiểm thử/validation đã thực hiện**. PowerShell parse `db.json`, rà 9 asset model/video công khai và các file cục bộ; xác nhận CSS/JS/import/route của P02 tồn tại; kiểm tra tĩnh các guard stale request, geometry, animation, metadata và retry; xác nhận P02 không có `href="#"`; `git diff --check` đạt.
- **Kết quả cuối cùng**. Thiếu model, metadata hoặc geometry sẽ đi vào trạng thái lỗi có thể thử lại thay vì để model cũ hoặc nội dung `undefined` xuất hiện.
- **Giới hạn kiểm thử**. Môi trường không có Node.js hoặc trình duyệt; chưa thể chạy HTTP, kiểm tra Console/runtime, thao tác xoay/zoom/reset/animation hoặc xem responsive tại 360, 390, 768, 1024, 1280 và 1440 px. Đây là kiểm tra tĩnh, không phải xác nhận runtime.

## 2026-12-20 · Hoàn thiện Visitor – Topic Suggestion

- **Branch**. `feature/visitor-suggestion`, tạo từ `dev` sau khi fetch và cập nhật `origin/dev`.
- **Prompt/phạm vi chính**. Hoàn thiện riêng luồng Visitor đề xuất chủ đề/học liệu và tra cứu phản hồi, giữ kiến trúc HTML/CSS/ES module, mock API và `localStorage` hiện có.
- **File đã thay đổi**. `js/api.js`, `js/modules/visitor-entry.js`, `docs/ai-usage-report.md`.
- **AI đã hỗ trợ**. Rà schema `topicSuggestions` và catalog; bổ sung loại học liệu theo các giá trị hiện có; kiểm tra dữ liệu đầu vào đã trim và giới hạn độ dài; bảo vệ dữ liệu null/sai cấu trúc; lưu trạng thái `pending` cùng mã tra cứu qua `anatomar.mock.v1`; thêm trạng thái đang gửi/tra cứu, chặn submit lặp, thông báo lỗi/thành công và kiểm tra schema khi tra cứu.
- **Nhóm tự sửa/đối chiếu**. Đối chiếu tên field với `db.json` và consumer quản trị hiện có; khi rà diff phát hiện và sửa tham chiếu biến tên chủ đề chưa khai báo thành `requestedName` đã kiểm tra.
- **Kiểm thử/validation**. Đã kiểm tra tĩnh schema dữ liệu, danh sách loại học liệu, validation API/form, guard submit lặp, route và asset liên quan; kiểm tra `git diff --check`. Các xác nhận này không thay thế kiểm thử runtime.
- **Lỗi/bug đã xử lý**. Form trước thiếu loại học liệu; dữ liệu chỉ có thể rỗng khoảng trắng hoặc vượt giới hạn; payload/storage không đúng cấu trúc có thể gây lỗi; thiếu trạng thái đang gửi và chặn gửi lặp; tra cứu có thể gặp record thiếu field; đồng thời sửa biến `requestedName` chưa khai báo trong patch.
- **Kiểm tra thủ công**. Đã đọc luồng P03, cách API đọc catalog và ghi/đọc `topicSuggestions`, cùng các field được consumer quản trị dùng. Chưa thao tác thực tế trên trình duyệt.
- **Giới hạn/còn chờ nhóm kiểm chứng**. Môi trường hiện tại không có Node.js hoặc trình duyệt khả dụng, nên chưa chạy server, Console/runtime, persistence thực tế hay responsive/keyboard trên trình duyệt. Nhóm cần kiểm tra flow gửi/tra cứu và các kích thước màn hình trước khi phát hành.
- **Công cụ và điều học được**. Codex hỗ trợ audit và sửa code; PowerShell/`rg` dùng để kiểm tra source và dữ liệu. Các loại học liệu và status phải bám schema hiện có; validation giao diện cần được lặp lại ở data layer để dữ liệu lưu không lệch schema.

## 2026-12-20 · Audit Authentication + Role Guard

- **Branch**. `fix/auth-role-guard`; branch đã tồn tại trên remote với commit auth trước đó. Đã fetch/pull `origin/dev`, giữ nguyên commit cũ và hợp nhất `origin/dev` vào branch; không reset hoặc force-push.
- **Prompt/phạm vi chính**. Audit login, logout, session, truy cập URL trực tiếp và điều hướng theo role; giữ HTML/ES modules và mock API hiện tại.
- **File do lượt này thay đổi**. `js/api.js`, `js/modules/auth.js`, `js/modules/site-shell.js`, `docs/ai-usage-report.md`. Merge nền `origin/dev` cũng mang các file `dev` mới nhất vào branch.
- **AI đã hỗ trợ**. Siết validation email/password và role/active account trước khi đăng nhập; chỉ cho tạo session với user hợp lệ; từ chối và xóa session thiếu/sai cấu trúc, thiếu expiry, hết hạn hoặc gắn với user inactive/role không hợp lệ; thêm latch submit và `aria-busy` cho form login; làm mới session/header khi khôi phục trang từ BFCache để logout không giữ lại trạng thái protected cũ. Role page tiếp tục dùng `getSession(role)` trước khi render và trang 403 hiện có.
- **Nhóm tự sửa/đối chiếu**. Đối chiếu role với routes và user schema hiện có; giữ các entry AI Usage Report từ hai nhánh khi xử lý xung đột append trong bước merge.
- **Validation đã thực hiện**. Đọc/rà login/logout/session, role route và HTML direct URL; xác nhận các route Student/Teacher/Admin gắn `role-entry.js`, protected shared pages có `data-protected`, `db.json` parse được và role mẫu hợp lệ; kiểm tra tĩnh các điều kiện role/session, login latch và `git diff --check`.
- **Giới hạn kiểm thử**. Môi trường không có Node.js, Deno, Bun, Playwright hoặc trình duyệt; chưa chạy kiểm thử syntax/import bằng runtime, Console, direct URL, Back/refresh hay thao tác Guest/Student/Teacher/Admin trên trình duyệt. Các flow đó cần được nhóm kiểm tra trên môi trường có browser.
- **Công cụ và điều học được**. Codex, PowerShell, Git và `rg`. Guard cần xác thực session và role tại data layer trước khi dựng route; ẩn navigation không thay thế route guard. Mock client-side không cung cấp ranh giới bảo mật server-side.

## 2026-12-16 · Rà soát, kiểm chứng 3 tính năng hỗ trợ giảng dạy trực tiếp và đồng bộ đặc tả luồng

- **Công cụ**. Antigravity, PowerShell, Node.js và Git.
- **Prompt chính**. Đọc `design/DESIGN.md`, `design/user-flow.md` (F16, F19, F22) và `.agents/skills/anatomar-design/SKILL.md`; bổ sung 3 tính năng hỗ trợ giảng dạy trực tiếp cho Giảng viên (trộn đề quiz ở T10/S04, chế độ Đố nhanh & Lưu góc nhìn trong `teaching-preview.js`, và ghim FAQ bài học ở T11/S03 kèm phân quyền lớp), chạy `node --check`, tạo nhánh mới và commit từng thành phần bằng tiếng Việt.
- **Phần AI sinh**. Tạo nhánh `feature/teacher-live-teaching-tools` từ `dev` và đối chiếu mã nguồn hiện hành: xác nhận cả 3 tính năng đã được triển khai và hợp nhất sẵn vào `dev` tại commit `8da6a27` (gồm các commit `1fa9608`, `b0aaaf7`, `1bf6f68`, `18a11cd`, `24f3cb5`) trên `assignment-pages.js`, `role-assignments.js`, `role-learning.js`, `teaching-preview.js`, `lesson-questions.js`, `teacher-proposals.js`, `student-pages.js`, `css/role-pages.css` và `css/viewer.css`. Bổ sung phần mô tả nghiệp vụ còn thiếu cho 3 tính năng này vào `design/user-flow.md` tại các mục F16, F19 và F22, đồng thời ghi nhận kết quả kiểm chứng vào báo cáo sử dụng AI.
- **Phần nhóm tự sửa**. Nhóm xác định yêu cầu 3 tính năng giảng dạy trực tiếp và phạm vi kiểm chứng quyền truy cập theo lớp. Chưa ghi nhận chỉnh sửa thủ công sau lượt rà soát này.
- **Cách kiểm chứng**. Chạy `node --check` trên toàn bộ 9 module JavaScript liên quan (`assignment-pages.js`, `role-assignments.js`, `role-learning.js`, `teaching-preview.js`, `lesson-questions.js`, `teacher-proposals.js`, `student-pages.js`, `role-viewer.js`, `organ-parts-viewer.js`) đều đạt mã thoát 0. Chạy kịch bản kiểm thử tự động ESM bằng Node.js xác nhận: (1) lưu cấu hình `shuffleQuestions`/`shuffleOptions` trên T10, cố định `questionOrder` và `optionOrders` khi tải lại S04, hiển thị ký hiệu A–D khớp vị trí đã trộn và nộp chấm điểm đúng; (2) luồng hỏi đáp, ghim và bật/tắt ghim FAQ trên T11; (3) sinh viên cùng lớp thấy mục FAQ trên S03 với danh tính người hỏi (`studentId`, `studentName`) được ẩn hoàn toàn; (4) sinh viên ngoài lớp không thấy FAQ của lớp khác và giảng viên khác không thể đổi trạng thái FAQ của lớp không phụ trách.
- **Điều học được**. Việc đối chiếu lịch sử Git (`8da6a27`) trước khi chỉnh sửa giúp tránh trùng lặp mã nguồn đã hợp nhất, đồng thời phát hiện phần đặc tả luồng F16, F19, F22 trong `design/user-flow.md` chưa được cập nhật tương ứng với mã thực tế.
- **Còn chờ nhóm**. Kiểm thử trực quan trên trình duyệt thực tế cho chế độ «Đố ngẫu nhiên 1 bộ phận», «Công bố đáp án» và «Lưu / Khôi phục góc nhìn trình chiếu» trên cả SVG, Atlas 3D và mô hình cơ quan 3D; duyệt và gộp nhánh `feature/teacher-live-teaching-tools` vào `dev` nếu cần cập nhật tài liệu đặc tả.


## 2026-12-18 · Điều chỉnh thanh điều hướng thu gọn chỉ hiện logo và thích ứng camera 3D

- **Công cụ**. Antigravity, PowerShell, Node.js, Playwright Core, Microsoft Edge và Git.
- **Prompt chính**. Điều chỉnh lại thanh điều hướng, làm thích ứng camera khi thu nhỏ thanh điều hướng, khi thu gọn không hiện tên dự án mà chỉ hiện logo, tự tạo nhánh riêng và tự commit theo nhiệm vụ.
- **Phần AI sinh**. Tạo nhánh `feat/sidebar-collapse-camera-adaptation`. Cập nhật markup `.brand` trong `js/modules/role-ui.js` tách rõ `.brand-mark` (logo) và `.brand-name` (tên dự án, giữ `aria-label`/`title`), bổ sung `title` cho các liên kết điều hướng, mở rộng nút «Thu gọn điều hướng» cho các trang vai trò và phát sự kiện `anatomar:layout-change` đồng bộ theo chu kỳ chuyển đổi bố cục. Sửa `css/role-pages.css` bỏ cách thụt chữ `text-indent`/`margin-left: -4rem`, ẩn trực quan `.brand-name` khi thu gọn để chỉ hiện logo căn giữa cùng chuyển động mượt tôn trọng `reduce-motion`/`prefers-reduced-motion`. Trong `js/modules/role-viewer.js` và `js/modules/organ-parts-viewer.js`, bổ sung `onResize` và `syncSize`, tự tính tỷ lệ `camera.zoom` thích ứng theo bề rộng khung nhìn khi thu gọn/mở rộng sidebar (giữ nguyên tỷ lệ zoom người dùng và preset góc nhìn), đồng thời bảo đảm `camera.aspect` cập nhật trước khi `frameParts()` khung lại các bộ phận 3D.
- **Phần nhóm tự sửa**. Nhóm cung cấp ảnh chụp thanh điều hướng và yêu cầu hành vi thu gọn/thích ứng camera. Chưa ghi nhận chỉnh sửa thủ công sau lượt triển khai này.
- **Cách kiểm chứng**. Chạy `node --check` cho `role-ui.js`, `role-viewer.js`, `organ-parts-viewer.js` và `git diff --check` đều hợp lệ. Chạy kiểm thử tự động trên Microsoft Edge (WebGL) tại 1440×900 trên trang mô hình 3D Tim (`student-organ-model.html`) và Dashboard Giảng viên (`teacher-dashboard.html`): xác nhận khi thu gọn sidebar rộng 228 px → 72 px, logo `.brand-mark` giữ kích thước 28×28 px căn giữa tuyệt đối (`centerDelta = 0`), tên `.brand-name` ẩn trực quan (`1×1 px`), canvas WebGL tự co giãn 1066×400 → 1222×400 → 1066×400 px không có lỗi Console/PageError, và trạng thái thu gọn giữ nguyên qua reload.
- **Điều học được**. Quy tắc cũ dùng `text-indent` và `margin-left: -4rem` trên flex container dễ làm lệch logo hoặc lộ chữ khi thu gọn; tách phần tử `.brand-mark` và `.brand-name` kết hợp lớp ẩn trực quan giúp hiển thị gọn gàng mà vẫn giữ nhãn truy cập cho trình đọc màn hình. Ngoài ra, đồng bộ thứ tự `renderer.setSize`/`camera.aspect` trước `frameParts()` qua hook `onResize` tránh lệch khung hình khi sidebar có hiệu ứng chuyển động.
- **Còn chờ nhóm**. Kiểm tra trực quan bằng mắt trên trình duyệt desktop với cả Atlas 3D, mô hình cơ quan phân tách và chế độ trình chiếu; duyệt và gộp nhánh `feat/sidebar-collapse-camera-adaptation` vào `dev`.

## 2026-12-19 · Đồng bộ dữ liệu giữa Visitor và Admin

- **Công cụ**. Copilot SDK trong VS Code, Git, PowerShell và Chromium qua Playwright.
- **Prompt chính**. Tiếp tục từ code hiện tại trên `fix/data-consistency`, rà soát tính nhất quán dữ liệu Visitor/Admin, số liệu dashboard, đề xuất, hệ cơ quan, mô hình và user; kiểm thử, cập nhật báo cáo, commit và push.
- **Phần AI sinh**. Tạo `fix/data-consistency` từ branch auth hiện tại, kế thừa các commit của `dev`. Gom fallback `publicSettings` dùng chung giữa public catalog và Admin snapshot. Đồng nhất bộ lọc đề xuất có thể xử lý giữa Dashboard và Review Queue, loại mục đã giao giảng viên khỏi tác vụ Admin. Hiển thị rõ người gửi Visitor là khách ẩn danh. Không đổi cấu trúc database/mock API.
- **Phần nhóm tự sửa**. Nhóm xác định phạm vi dữ liệu, yêu cầu chỉ tiếp tục phát triển từ code hiện tại và quy trình commit/push. Chưa ghi nhận sửa thủ công trong lượt này.
- **Cách kiểm chứng**. Qua trình duyệt, gửi đề xuất Visitor và xác nhận nó xuất hiện ở Admin Review; approve và reject đều cập nhật trạng thái/phản hồi khi tra cứu mã. Sửa tên/mô tả hệ tuần hoàn trong Admin và xác nhận Visitor nhận dữ liệu mới. Tắt/bật quyền công khai model tim trong Admin và xác nhận catalog Visitor bỏ/nhận lại asset. Cập nhật tên user qua API và xác nhận `getUsers` cùng Admin snapshot thấy cùng giá trị; khôi phục dữ liệu sau test. Xác nhận đề xuất đã giao giảng viên không xuất hiện trong Dashboard hoặc Review Queue, số lượng chờ khớp; không có console error hoặc request lỗi trong các luồng kiểm tra. Chạy `git diff --check`.
- **Điều học được**. Dashboard và hàng đợi phải dùng cùng tiêu chí “đang chờ và chưa được giao”; trạng thái dữ liệu đã có ở API nhưng cách tổng hợp khác nhau vẫn tạo hành động sai.
- **Còn chờ nhóm**. Chạy thêm kiểm thử trên môi trường triển khai/đa trình duyệt. Ứng dụng tiếp tục dùng mock data trong trình duyệt theo kiến trúc hiện tại.

## 2026-12-23 · Rà soát yêu cầu CSE122, sửa lỗi nguyên tử và hợp nhất nhánh ổn định

- **Công cụ**. Antigravity (swarm đa tác tử: `auditor-ui`, `auditor-js`, `auditor-docs`, `fixer-core`), Git, PowerShell, Node.js và Python.
- **Prompt chính**. Rà soát toàn diện dự án AnatomAR theo `AnatomAR-project-requirements.md` (§§05–23), lập báo cáo truy vết, sửa các lỗi có thể khắc phục an toàn theo từng commit nguyên tử trên nhánh `fix/audit-requirements`, hợp nhất các nhánh ổn định, kiểm chứng lại và cập nhật báo cáo.
- **Phần AI sinh**. Lập `docs/audit-report.md` (26 mục rà soát, bảng đối chiếu trước/sau, danh sách lỗi theo mức độ ưu tiên và bảng trạng thái 6 nhánh Git chưa hợp nhất). Thực hiện 8 commit khắc phục nguyên tử: bổ sung `.gitignore` và gỡ tracking 26 tệp `.pyc` dưới `rag/` (`1d7214d`); merge `origin/feat/sidebar-collapse-camera-adaptation` (`437414c`); cherry-pick `origin/fix/data-consistency` (`cd33266`) giữ nguyên bảo mật từ `fix/auth-role-guard`; cherry-pick phần xóa CSS nội tuyến `0107124` (`24fce88`); thêm kiểm tra `authenticate(users, "admin")` trong `createManagedUser` và `updateManagedUser` (`4609809`); bổ sung timestamps thiếu trong `db.json` (`de13193`); khôi phục `docs/anatomy-audit.md` (`e5cb70e`); đồng bộ cây thư mục, ánh xạ schema và nguồn tài nguyên trong `README.md` (`cf23567`). Cập nhật `docs/audit-report.md` (`9121eb6`).
- **Phần nhóm tự sửa**. Nhóm cung cấp bộ yêu cầu CSE122, cấu trúc kho mã nguồn và các nhánh tính năng hiện có. Chưa ghi nhận chỉnh sửa thủ công sau lượt này.
- **Cách kiểm chứng**. Sau khắc phục (`cf23567`): `node --check` **37/37 PASS**; ES module import **107/107 hợp lệ**; `db.json` JSON hợp lệ và thiếu `id`/`createdAt`/`updatedAt` = `0/0/0` cho `notifications`, `bodySystems`, `organs`; `0` inline `style=`/`<style>` trên 36 HTML và JS ngoài `vendor`; 5 tệp CSS cân bằng dấu ngoặc; `0` đường dẫn cục bộ HTML hỏng; `git diff --check 1080cb5..HEAD` sạch; `0` tệp `__pycache__/*.pyc` còn bị track trong `rag/`. Kiểm tra liên kết Markdown tương đối (`README.md` + `docs/*.md`): 53 liên kết, **1 hỏng** (`docs/anatomy-audit.md:28 -> ../assets/data/anatomy-source-audit.csv`; liên kết cũ `docs/ai-usage-report.md:36` đã hết lỗi).
- **Điều học được**. Việc tách kiểm tra chỉ đọc thành 3 góc (UI, JS/dữ liệu, docs/Git) trước khi sửa giúp phát hiện chính xác commit rác bytecode `7bc2e5d`, giữ an toàn các kiểm tra phân quyền hiện có khi cherry-pick và tránh force-merge nhánh RAG còn xung đột rộng.
- **Còn chờ nhóm**. Tách PR riêng cho 14 commit mã nguồn RAG (`b070f24..1a873fa`) kèm cleanup `css/rag-chatbot.css`/`js/modules/rag-chatbot.js`; tùy chọn khôi phục `assets/data/anatomy-source-audit.csv` để đóng liên kết ở `docs/anatomy-audit.md:28`; xác nhận giấy phép 13 GLB bộ phận tim và PDF giáo trình; hoàn tất các minh chứng ngoài repo (§15 xác nhận nhóm 2 SV, §17 Trello, §18 video OBS, §19 Figma trực tuyến, §23 chuỗi duyệt đề).

## 2026-12-31 · Supabase Auth qua Resend và lưu thao tác Cloud

- **Công cụ**. Codex, Supabase CLI, Playwright Chromium, Gmail, Node.js, Git và GitHub CLI.
- **Prompt chính**. Kiểm tra Supabase Auth và Resend SMTP, hoàn thiện đăng ký, xác minh, đăng nhập và đặt lại mật khẩu trên website. Chuyển các thao tác CRUD chính còn lưu cục bộ sang Supabase, giữ hồ sơ và tiến độ, kiểm tra quyền ba vai trò rồi phát hành.
- **Phần AI sinh**. Bổ sung biểu mẫu và trạng thái Auth, điều hướng liên kết email, xử lý liên kết đã dùng và giới hạn gửi. Chuyển hồ sơ, cài đặt, thông báo, ghi chú, hỏi đáp lớp, phản hồi đề xuất và thi thử sang Supabase. Bổ sung RPC có phạm vi quyền và ràng buộc chống đổi định danh hoặc vai trò từ phía sinh viên.
- **Phần nhóm tự sửa**. Nhóm cấu hình Resend SMTP, Site URL và hai Redirect URL trước lần kiểm thử này.
- **Cách kiểm chứng**. Gửi email thật tới hộp thư thử nghiệm ngoài nhóm Supabase, mở liên kết xác minh và khôi phục, thử lại liên kết đã dùng. Đăng xuất rồi đăng nhập trong một phiên trình duyệt khác để kiểm tra dữ liệu ghi bền. Kiểm tra ba vai trò, 25 ca kiểm thử dịch vụ và PostgreSQL hosted. Chạy lại luồng trực tiếp trên vtkh.cloud sau khi GitHub Pages phát hành và so sánh sáu tập dữ liệu sau khi dọn bản ghi thử. [Báo cáo QA](qa-report.md#supabase-auth-và-lưu-dữ-liệu-theo-tài-khoản).
- **Điều học được**. Phải kiểm thử liên kết email bằng đúng tên miền triển khai và đọc lại dữ liệu trong một phiên độc lập. Kiểm tra đăng ký cần đối chiếu cả hồ sơ được tạo từ Auth lẫn quyền truy cập từng khu vực.
- **Còn chờ nhóm**. Nếu cần nhập tiến độ từng lưu trong trình duyệt Demo, xác định hồ sơ và dữ liệu nguồn của từng thành viên. Giáo trình và chỉ mục lưu trên máy theo quyết định về quyền sử dụng.

## 2026-12-31 · AnatomAR v1.0, khôi phục giao diện và thống nhất Supabase

- **Công cụ**. Codex, Git worktree, kỹ năng anatomar-design và web-ui-qa, Playwright Chromium, PostgreSQL, PostgREST và Supabase CLI.
- **Prompt chính**. Lấy demo ổn định làm chuẩn UX/UI, bỏ hai phiên bản người dùng, hoàn thiện thao tác có dữ liệu thật, kiểm tra Auth, R2, quyền và nghiệm thu trên vtkh.cloud.
- **Phần AI sinh**. Khôi phục shell, biểu mẫu, trình chiếu và thống kê. Chuyển thành viên lớp, giao phiên bản học liệu, quiz, thẻ, đọc Atlas và cấu hình trình chiếu sang Supabase. Giữ giáo trình dưới dạng tệp do người dùng mở tại chỗ.
- **Phần nhóm tự sửa**. Nhóm đã phát triển giao diện demo, bộ mô hình, kiểm thử học phần và cấu hình tài nguyên Cloud. Lượt này dùng các commit trước làm tham chiếu và giữ checkout đang thay đổi của nhóm.
- **Cách kiểm chứng**. Đối chiếu screenshot, chạy kiểm thử frontend tích hợp PostgreSQL/PostgREST, thử làm mới phiên qua Supabase thật và kiểm tra RLS. Sau khi phát hành, mở lại 33 đường vào theo vai trò, kiểm tra Gmail ngoài nhóm, R2, trợ lý và tiến độ quiz/lớp trên vtkh.cloud. [Kết quả QA](qa-report.md#anatomar-v10--nghiệm-thu-giao-diện-và-cloud).
- **Điều học được**. Có thể giữ khung điều hướng và trình xem chung khi thay nguồn dữ liệu. Mã màn hình, ID phiên bản, và quyền trên máy chủ giúp giữ nguyên luồng người dùng khi nâng cấp.
- **Còn chờ nhóm**. Xác minh quyền phân phối các GLB bộ phận Tim, thiết bị AR và minh chứng OBS/Trello cần thành viên nhóm tự thực hiện.

## 2026-12-31 · Công bố 13 mesh minh họa Tim

- **Công cụ**. Codex, kỹ năng anatomar-design và web-ui-qa, Supabase CLI, Cloudflare R2, Git và Playwright Chromium.
- **Prompt chính**. Nhóm xác nhận đã tạo các mesh minh họa bằng ChatGPT và yêu cầu đưa toàn bộ mesh Tim còn giữ lại lên bản phát hành.
- **Phần AI sinh**. Đăng ký nguồn và quyền công bố cho 13 bản ghi, thêm manifest theo SHA-256, đồng bộ với R2 và nối chế độ phân tách vào trình xem chung. Dùng ID mô hình Tim để ghép bộ phận khi mô hình nguyên vẹn được tải từ một URL ký.
- **Phần nhóm tự sửa**. Nhóm tạo các GLB minh họa, xác nhận nguồn và cho phép công bố trong AnatomAR.
- **Cách kiểm chứng**. Đọc lại 13 tệp R2, đối chiếu kích thước, mã băm, kiểu tệp, CORS và phản hồi khi thiếu chữ ký. Kiểm thử tải bộ phận, chọn Van ba lá, trở về mức 0% và thử tải lại khi signer báo lỗi. [Báo cáo QA](qa-report.md#phát-hành-13-mesh-minh-họa-tim).
- **Điều học được**. ID mô hình giữ liên kết với các bộ phận khi URL tải có thời hạn. Kiểm tra byte gốc và byte R2 giảm nguy cơ phát hành nhầm phiên bản.
- **Còn chờ nhóm**. Kiểm chứng học liệu trên thiết bị AR vật lý trong buổi demo.

## 2027-01-01 · Khôi phục Atlas, trình đọc và nhiệm vụ theo bản demo

- **Công cụ**. Codex, kỹ năng anatomar-design và web-ui-qa, Git worktree, Playwright Edge Chromium, PostgreSQL, PostgREST, Supabase CLI và Gmail cho ca Auth thử nghiệm.
- **Prompt chính**. Khôi phục đầy đủ chức năng của bản demo chiều 31/12, ưu tiên Atlas, trình đọc và nhiệm vụ đọc. Dùng bản PDF đã tải lên sau khi nhóm xác nhận quyền, chạy kiểm thử trước khi merge và triển khai.
- **Phần AI sinh**. Nối bài học và học liệu 2D, 3D, PDF với thao tác chọn cơ quan. Nối mục lục, trình đọc, ghi chú và trạng thái nhiệm vụ với Supabase và R2. Phục hồi bộ GLB nhiều phần trong bài cơ quan, mô tả mesh và trình chiếu. Bổ sung tùy chọn giao diện lưu theo tài khoản.
- **Phần nhóm**. Nhóm cung cấp bản demo và xác nhận quyền sử dụng PDF giáo trình trong AnatomAR. Checkout gốc được dùng làm tham chiếu ở chế độ chỉ đọc.
- **Cách kiểm chứng**. Chạy baseline và bản ứng viên trong trình duyệt. Kiểm tra Atlas, trình đọc theo trang, nghiệp vụ giao bài, phân quyền và lưu qua phiên. Đối chiếu ảnh và dùng dữ liệu tách riêng để chạy ca tạo lớp, kiểm duyệt, làm bài và trình chiếu. [Ma trận kiểm thử](feature-parity-matrix.md).
- **Điều học được**. Tách ID tài liệu, phiên bản và mục nhiệm vụ để mở đúng tài liệu. Ghi mốc mở bài và xác nhận hoàn thành độc lập. Giữ metadata mesh đi cùng phiên bản học liệu để có thể duyệt, trình chiếu và giao bài.
- **Còn chờ kiểm chứng**. Theo dõi các ca còn lại trong ma trận, gồm kiểm thử trên bản triển khai chính thức và thiết bị vật lý nếu cần trình diễn AR.


## 2027-01-01 · Đối chiếu đề xuất học liệu và sổ tay

- **Công cụ**. Codex, Git worktree, Playwright Edge Chromium, PostgreSQL, PostgREST và Supabase CLI.
- **Prompt chính**. Tiếp tục khôi phục bản demo chiều 31/12, dùng PDF đã tải lên và kiểm thử trước khi merge, phát hành.
- **Phần AI sinh**. Khôi phục mục yêu cầu của sinh viên, chuyển đề xuất từ Atlas vào Supabase, định tuyến cho giảng viên phụ trách và khôi phục các thao tác trong sổ tay. Ghi kết quả kiểm thử production của bản phục hồi chính.
- **Phần nhóm**. Nhóm xác nhận bản PDF được sử dụng trong website và cung cấp snapshot làm chuẩn so sánh.
- **Cách kiểm chứng**. Hai phiên sinh viên và một phiên giảng viên chạy trên staging. API kiểm tra quyền, bộ lọc và chống yêu cầu trùng. Trình duyệt kiểm tra ghi chú, gắn cờ, bỏ cờ và xóa. [Kết quả](qa-report.md#kiểm-thử-bổ-sung-đề-xuất-và-sổ-tay).
- **Điều học được**. Cơ quan được chọn trong Atlas cần đi cùng yêu cầu và tài khoản người gửi. Trạng thái đánh dấu cần được đọc lại từ cùng bản ghi Supabase sau khi đổi phiên.
- **Còn chờ nhóm**. Minh chứng OBS sinh viên tự làm lại và kiểm thử AR trên thiết bị vật lý.

## 2027-01-01 · Khôi phục xử lý đề xuất của giảng viên

- **Công cụ**. Codex, Git worktree, PostgreSQL, PostgREST, Supabase CLI và Playwright Edge Chromium.
- **Prompt chính**. Kiểm tra phần còn lại của bản demo 31/12 sau khi đã xác minh Atlas, trình đọc và nhiệm vụ đọc trên website.
- **Phần AI sinh**. Khôi phục chuyển đề xuất cho quản trị viên, gắn đề xuất với bản nháp hoặc bản đã công bố và mở đúng học liệu theo liên kết sau khi duyệt. Hiển thị nhãn trạng thái trong biểu mẫu phản hồi.
- **Cách kiểm chứng**. Dùng sinh viên gửi, giảng viên tiếp nhận và chọn bản nháp, quản trị duyệt, sau đó kiểm tra trạng thái hoàn thành tự cập nhật và đường dẫn vào đúng bài. Dùng đề xuất riêng kiểm tra chuyển hàng đợi và phân quyền xử lý.
- **Điều học được**. Chỉ hoàn tất yêu cầu khi bản đã duyệt phù hợp loại, hệ, cơ quan và phạm vi truy cập của sinh viên. Trạng thái duyệt học liệu và trạng thái yêu cầu được liên kết ở máy chủ.

## 2027-01-01 · Khôi phục học liệu của lớp sinh viên

- **Công cụ**. Codex, Git worktree, PostgreSQL, PostgREST, Playwright Edge Chromium và Supabase CLI.
- **Prompt chính**. Tiếp tục đối chiếu chức năng của bản demo 31/12 và lưu mọi thay đổi nghiệp vụ ở Cloud.
- **Phần AI sinh**. Khôi phục trang học liệu của lớp ở S01, nối đúng bài cơ quan, sơ đồ, quiz, thẻ và tệp được cấp qua lớp. Lọc nhiệm vụ theo lớp và kiểm tra thành viên trước khi trả danh mục.
- **Cách kiểm chứng**. Tạo lớp và cho sinh viên tham gia. Giảng viên soạn bài giới hạn theo lớp, quản trị duyệt. Sinh viên thấy học liệu cùng nhiệm vụ và mở đúng bài. Sinh viên ngoài lớp bị từ chối, lớp lưu trữ ẩn phần học liệu.
- **Điều học được**. Học liệu cấp theo quyền lớp khác với bài giao theo phiên bản. Trang lớp cần dùng hai truy vấn có quyền và điều hướng từng loại qua module hiện có.

## 2027-01-01 · Khôi phục tổng quan giảng dạy và báo cáo tiến độ

- **Công cụ**. Codex, Git worktree, PostgreSQL, PostgREST, Playwright Edge Chromium và Supabase CLI.
- **Prompt chính**. Tiếp tục khôi phục đủ chức năng bản demo 31/12, kiểm thử trực tiếp và triển khai bản đã nghiệm thu lên vtkh.cloud.
- **Phần AI sinh**. Khôi phục bộ lọc, chi tiết sinh viên, bảng câu sai, CSV, tổng quan lớp và cảnh báo giảng viên. RPC giới hạn báo cáo theo lớp, kiểm tra lại người nhận lời nhắc và chốt báo cáo khi lưu trữ.
- **Phần nhóm**. Bản demo và tài khoản được cấp dùng làm đối chiếu. Hồ sơ minh chứng trên thiết bị thật thuộc phần nhóm kiểm tra.
- **Cách kiểm chứng**. Chạy cùng thao tác trên snapshot và website trước sửa. Trên staging đã tạo lớp, giao bài đọc và quiz, kiểm tra CSV theo bộ lọc, lời nhắc chống trùng, tiến độ đọc và quyền phiên.
- **Điều học được**. Kết quả lịch sử có thể chỉ lưu số câu đúng và tổng câu. Báo cáo cần đọc được cả dữ liệu đó và kết quả mới có chi tiết theo câu.

## 2027-01-01 · Khôi phục chi tiết lớp cho giảng viên

- **Công cụ**. Codex, Git worktree, PostgreSQL, PostgREST, Supabase CLI và Playwright Edge Chromium.
- **Prompt chính**. Tiếp tục khôi phục các thao tác của bản demo 31/12 trên hạ tầng Cloud.
- **Phần AI sinh**. Khôi phục tìm lớp, lọc trạng thái và năm tab chi tiết của T07. Tạo lớp lưu mô tả cùng giao dịch, quản lý thành viên theo email đã đăng ký, mở bản xem trước học liệu riêng và dùng bản chốt tiến độ khi lưu trữ.
- **Phần nhóm**. Bản demo là căn cứ đối chiếu giao diện và các thao tác đã có.
- **Cách kiểm chứng**. Mở cùng tuyến chi tiết trong bản demo và website cũ. Chạy staging với phiên giảng viên, sinh viên và quản trị để tạo, sửa, tìm lớp, thêm/gỡ thành viên, duyệt và xem học liệu, mở bài giao, xuất CSV và lưu trữ.
- **Điều học được**. Dùng ID lớp trong URL giúp các liên kết từ báo cáo và nhiệm vụ mở đúng tab. Bản xem trước của giảng viên cần gắn với phiên bản đã duyệt cho lớp, kể cả khi giảng viên đã có bản nháp mới.

## 2027-01-01 · Khôi phục bảng điều khiển quản trị

- **Công cụ**. Codex, Git worktree, PostgreSQL, PostgREST, Playwright Edge Chromium và Supabase CLI.
- **Prompt chính**. Đối chiếu các màn hình còn thiếu của bản demo 31/12 và khôi phục với dữ liệu Cloud đang dùng.
- **Phần AI sinh**. Khôi phục tác vụ cần chú ý, hoạt động gần đây, metadata tài nguyên và độ phủ theo hệ ở A01. Dùng chung hộp thoại quyết định với A05, thêm cách mở học liệu đã xuất bản từ bảng độ phủ.
- **Phần nhóm**. Bản demo là tham chiếu cho bố cục và nghiệp vụ quản trị.
- **Cách kiểm chứng**. Đối chiếu snapshot với trang Cloud trong trình duyệt. Trên staging duyệt một bài và từ chối một bài khác, mở lại hoạt động, kiểm tra metadata thiếu và học liệu đã công bố theo hệ. Kiểm thử quyền bởi sinh viên và giảng viên.
- **Điều học được**. Số độ phủ cần đếm bản xuất bản hiện hành, kể cả nội dung cấp theo lớp. Mục còn thiếu nguồn hoặc giấy phép được xác định trực tiếp từ metadata Supabase.

## 2027-01-01 · Khôi phục lưu trữ tài nguyên quản trị

- **Công cụ**. Codex, Git worktree, PostgreSQL, PostgREST, Supabase CLI và Playwright Edge Chromium.
- **Prompt chính**. Tiếp tục khôi phục đầy đủ demo chiều 31/12, kiểm thử các luồng rồi tích hợp và phát hành lên vtkh.cloud.
- **Phần AI sinh**. Thêm thao tác lưu trữ và khôi phục cho A04. Supabase giữ phiên bản, trạng thái trước lưu trữ và kiểm tra tham chiếu. Khôi phục dùng lại bản ghi và tệp R2 hiện có.
- **Phần nhóm**. Bản demo chiều 31/12 cung cấp hành vi của danh mục và điều kiện bảo toàn học liệu đang sử dụng.
- **Cách kiểm chứng**. Đối chiếu hai phiên bản qua Playwright. Chạy kiểm thử SQL cho phân quyền, trạng thái, hàng đợi tệp và hai thứ tự giao dịch đồng thời. Kiểm thử staging đạt 72 lượt mở trang và 26 ca dịch vụ.
- **Điều học được**. Tham chiếu học liệu có thể dùng mã Supabase, mã danh mục hoặc mã tệp thành phần. Cả thao tác tạo tham chiếu lẫn lưu trữ cần khóa cùng bản ghi để tránh xung đột.
## 2027-01-01 · Khôi phục chi tiết hệ cơ quan

- **Công cụ**. Codex, Git worktree, PostgreSQL, PostgREST, Supabase CLI và Playwright Edge Chromium.
- **Prompt chính**. Tiếp tục khôi phục các màn hình của bản demo 31/12, kiểm thử trước khi hợp nhất và phát hành.
- **Phần AI sinh**. A03 hiển thị chi tiết hệ, đề mục, cơ quan và tài nguyên liên quan. Bổ sung thao tác thêm cơ quan, gắn hoặc gỡ khỏi hệ và lưu trữ có kiểm tra tham chiếu.
- **Phần nhóm**. Bố cục, danh mục và quy trình của demo làm căn cứ đối chiếu.
- **Cách kiểm chứng**. Mở Hệ tuần hoàn và mục Tim, sau đó tạo hệ, đề mục, cơ quan thử. Kiểm tra lỗi khi lưu trữ mục còn được dùng, gỡ liên kết và khôi phục. Chạy kiểm tra hồi quy PostgreSQL, 72 lượt mở trang và 26 ca dịch vụ.
- **Điều học được**. Tài nguyên được bài cơ quan sử dụng có thể chỉ gắn qua bản học liệu đã công bố. Kết hợp quan hệ đó với dòng gắn trực tiếp để hiện đủ nội dung cho quản trị.

## 2027-01-01 · Bổ sung danh mục tài nguyên quản trị

- **Công cụ**. Codex, Git worktree, Supabase CLI, PostgREST và Playwright Edge Chromium.
- **Prompt chính**. Tiếp tục khôi phục thư viện tài nguyên của demo 31/12 và xác minh chức năng trên website sau phát hành.
- **Phần AI sinh**. Kết hợp tài nguyên đã đăng ký với các mục chỉ lưu ở danh mục mô hình, bổ sung metadata, bộ lọc quyền và đường mở mục từ A01.
- **Phần nhóm**. Giữ nguồn và quyền công bố của danh mục giải phẫu đã sử dụng trong bản demo.
- **Cách kiểm chứng**. Đối chiếu kiểm kê hosted, lọc SVG đã lưu trữ và mục chờ xác nhận, xem metadata và liên kết TA2, kết xuất thử GLB từ R2, chạy lại lưu trữ và khôi phục tài nguyên ở staging.
- **Điều học được**. Một mục có thể được phân phối qua signer bằng mã danh mục dù chưa có mã trong bảng tải lên. Hiển thị cả hai qua một thư viện giúp kiểm tra học liệu và giấy phép đúng quan hệ.

## 2027-01-01 · Khôi phục sửa metadata và xác nhận quyền A04

- **Công cụ**. Codex, Git worktree, PostgreSQL, PostgREST, Supabase CLI và Playwright.
- **Prompt chính**. Tiếp tục khôi phục bản demo 31/12 với Supabase và R2, kiểm thử trước khi hợp nhất và phát hành.
- **Phần AI sinh**. Nối biểu mẫu quyền của A04 với nguồn dữ liệu hiện tại. Quản trị viên chỉnh được metadata, xác nhận quyền, lưu trữ và khôi phục mục danh mục. Tài nguyên đã duyệt có quy tắc giữ phiên bản phân phối khi chỉ cập nhật metadata.
- **Phần nhóm**. Bản demo, danh mục giải phẫu và các quyết định cấp quyền có sẵn là căn cứ đối chiếu.
- **Cách kiểm chứng**. Chạy lại staging từ schema và seed. Kiểm tra biểu mẫu baseline, tình huống thiếu nguồn và sai quyền, lưu trên PostgreSQL, mở lại qua phiên mới, 72 lượt mở trang và 26 ca dịch vụ.
- **Điều học được**. Trạng thái xác nhận metadata và xác nhận tệp đủ điều kiện phân phối có vòng đời riêng. Sửa nguồn hoặc mô tả cần giữ nguyên tệp mà Atlas đang dùng.

## 2027-01-01 · Khôi phục cấu hình công khai A06

- **Công cụ**. Codex, Git worktree, PostgreSQL, PostgREST, Supabase CLI và Playwright.
- **Prompt chính**. Tiếp tục khôi phục chức năng quản trị của bản demo 31/12 và nghiệm thu trên website.
- **Phần AI sinh**. Khôi phục chỉnh thứ tự hệ và cơ quan, tóm tắt lựa chọn, xem chi tiết mẫu, đặt lại và xác nhận lưu. Trang chủ và trang Khách lấy cùng thứ tự đã lưu.
- **Phần nhóm**. Giao diện A06 và danh mục từ bản demo làm căn cứ đối chiếu.
- **Cách kiểm chứng**. Mở hai phiên bản trong trình duyệt. Trên staging, đổi thứ tự, thử đặt lại và kiểm tra danh mục Khách qua phiên độc lập. Ca SQL xác thực quyền và cấu hình cũ, 72 lượt mở trang và 26 ca dịch vụ.
- **Điều học được**. Thứ tự ở trang giới thiệu và điều kiện truy cập danh mục học là hai nhu cầu. Bỏ mục nổi bật trên trang Khách vẫn phải giữ học liệu đang dùng ở Atlas và trang soạn bài.

## 2027-01-01 · Khôi phục lịch sử duyệt A05

- **Công cụ**. Codex, Git worktree, PostgreSQL, PostgREST, Supabase CLI, GitHub CLI và Playwright.
- **Prompt chính**. Tiếp tục khôi phục đầy đủ bản demo chiều 31/12, ưu tiên Atlas, trình đọc và nhiệm vụ đọc. Dùng bản PDF nhóm đã xác nhận có quyền sử dụng, kiểm thử trước khi hợp nhất và phát hành trên vtkh.cloud.
- **Phần AI sinh**. Khôi phục bộ lọc lịch sử A05, đối chiếu hai phiên bản, hiển thị nhiệm vụ đang dùng bản trước và dùng lại trình xem câu hỏi định vị 3D. Truy vấn trả lịch sử theo quyền quản trị.
- **Phần nhóm**. Snapshot của bài tập lớn và các luồng A01/A05 làm căn cứ so sánh. Nhóm xác nhận quyền sử dụng tệp PDF hiện có.
- **Cách kiểm chứng**. Đối chiếu hai bản trên trình duyệt, kiểm tra SQL và thao tác duyệt trên staging từ nhiều vai trò. Kiểm tra màn hình hẹp và chạy lại 72 lượt mở trang cùng 26 ca dịch vụ.
- **Điều học được**. Phiên bản đối chiếu thuộc hồ sơ của từng lần duyệt. Các lần phát hành tiếp theo vẫn dùng được hồ sơ cũ và nhiệm vụ đã giao tiếp tục mở bản đã ghim.

## 2027-01-01 · Khôi phục quản lý tài khoản A02

- **Công cụ**. Codex, Playwright, PostgreSQL, PostgREST, Deno, Supabase CLI và GitHub CLI.
- **Prompt chính**. Tiếp tục khôi phục chức năng của bản demo 31/12, kiểm thử các vai trò và dữ liệu thật trước khi hợp nhất và phát hành.
- **Phần AI sinh**. Khôi phục lọc và xem chi tiết tài khoản, lớp đang phụ trách, vô hiệu hóa và kích hoạt lại. Edge Function đã có quyền quản trị được mở rộng để tạo tài khoản giảng viên cùng hồ sơ trong Supabase Auth.
- **Phần nhóm**. Giao diện bản demo, quy tắc quản trị của nhóm và các tài khoản lớp mẫu làm căn cứ đối chiếu.
- **Cách kiểm chứng**. SQL kiểm tra vai trò ban đầu. Trình duyệt chạy Edge Function thật với Auth thử trên staging, kiểm tra đăng nhập sau khi tạo, vô hiệu hóa và mở lại, xử lý lớp đang phụ trách và lỗi trùng email.
- **Điều học được**. Quyền của tài khoản đăng ký công khai và tài khoản được quản trị viên tạo cần nguồn dữ liệu cấp quyền riêng. Hồ sơ dùng chung tiếp tục là nguồn phân quyền sau khi tài khoản đổi vai trò.

## 2027-01-01 · Xem trước Atlas và tài nguyên trong kho giảng viên

- **Công cụ**. Codex, Playwright, PostgreSQL, PostgREST, Supabase CLI và GitHub CLI.
- **Prompt chính**. Tiếp tục khôi phục đầy đủ bản demo chiều 31/12. Giữ các chức năng đã có của giảng viên và kiểm thử trước khi hợp nhất, phát hành.
- **Phần AI sinh**. Nối xem trước bài cơ quan, chú thích SVG và tệp GLB đang soạn. Khôi phục các dòng tài nguyên trong kho, bộ lọc loại và mở biểu mẫu giao đúng tài nguyên theo lớp có quyền.
- **Phần nhóm**. Trình bày bản demo, danh mục mô hình và quy tắc giao học liệu theo lớp của AnatomAR làm căn cứ đối chiếu.
- **Cách kiểm chứng**. Mở snapshot và bản Cloud trong trình duyệt. Kiểm tra trực tiếp chú thích, mô hình, focus, bản nháp, bộ lọc, giao ảnh theo phiên bản đã duyệt và sinh viên mở ảnh. Dùng SQL để đối chứng quyền giảng viên, sinh viên và lớp, rồi chạy hồi quy các tuyến.
- **Điều học được**. Tệp trong bản đang sửa có thể xem trước, còn thao tác giao phải dựa vào phiên bản xuất bản và phạm vi mà nghiệp vụ nhiệm vụ cho phép.

## 2027-01-01 · Xem trước quiz và thẻ giảng viên

- **Công cụ**. Codex, Playwright, GitHub CLI, trình xem 3D và staging PostgreSQL/PostgREST.
- **Prompt chính**. Tiếp tục khôi phục các thao tác của bản demo 31/12, kiểm thử giảng viên trước khi hợp nhất và phát hành.
- **Phần AI sinh**. Khôi phục xem trước câu hỏi, đáp án, mô hình và hai mặt thẻ. Nối chọn cấu trúc trực tiếp trên 3D vào từng phương án và thêm lối làm việc qua danh sách khi WebGL không khả dụng.
- **Phần nhóm**. Dùng dữ liệu, mô hình Tim đã được nhóm cho phép và trình soạn trong bản demo làm căn cứ đối chiếu.
- **Cách kiểm chứng**. Chạy trình duyệt với WebGL và với WebGL tắt. Chọn cấu trúc trên canvas, gán từ danh sách, xem đáp án, kiểm tra hai mặt thẻ, sau đó lưu. Chạy lại các tuyến và ca dịch vụ.
- **Điều học được**. Xem trước lấy dữ liệu đang nhập trên cùng biểu mẫu với thao tác lưu. Mô hình và danh sách cần ghi vào cùng phương án để người dùng có thể tiếp tục khi thiết bị không dựng được 3D.

## 2027-01-01 · Nhân bản bài cơ quan T09

- **Công cụ**. Codex, Gemini Neon Medium trong Antigravity, Edge Chromium qua Playwright, PostgreSQL, PostgREST, Supabase CLI và GitHub CLI.
- **Prompt chính**. Tiếp tục khôi phục bản demo chiều 31/12, kiểm thử trước khi merge và deploy lên vtkh.cloud. Giữ hoạt động của Atlas, trình đọc và nhiệm vụ đọc.
- **Phần nhóm**. Dùng luồng chọn cơ quan đích và quy tắc gán cấu trúc trong bản demo để đối chiếu.
- **Phần Codex**. Khôi phục hộp thoại chọn cơ quan, kiểm tra quyền và giao dịch, giữ GLB theo phiên bản và cho gán lại cấu trúc của cơ quan đích.
- **Prompt giao Gemini**.

> Review the current uncommitted AnatomAR T09 organ lesson copy change in this workspace. Read only js/modules/cloud-teacher-materials.js, js/services/cloud-material-service.js, supabase/migrations/0050_organ_lesson_copy.sql, and matching prior definitions if needed. Check same-system vacant target rules, ownership and R2 reference access, duplicate requests and concurrent writes, preserving the source and clearing mesh mappings. Return severity, file, line, and a regression check for each issue. Reply in Vietnamese. Include a brief AI-usage record with this prompt, output, and verification limits. Review only. Do not edit files or run commands, use production, or read credentials.

> Recheck the amended T09 patch. We now reject organ copy through the legacy RPC, retain a different copy ID per target, exclude unpublished direct attachments, validate existingResourceIds, and allow valid mesh remapping in the target organ. Metadata was already SQL NOT NULL and is now normalized to an object when copying. Verify the R2 read rule against supabase/migrations/0035_cloud_model_bundles.sql. Report only any remaining blocking issue and write the brief AI-usage record in this conversation, including both prompts, the findings, and what your source review did not verify. Reply in Vietnamese. Read only and do not use production or credentials.

- **Phần Gemini**. Gemini chỉ ra khả năng gọi API cũ, lỗi đổi đích sau khi mất phản hồi mạng, tài nguyên đã lưu trữ và kiểu của danh sách tệp. Codex xử lý các trường hợp này và kiểm tra bằng SQL và trình duyệt. Lượt review thứ hai xác nhận các điểm chặn đã được sửa và đọc bộ GLB dựa vào phiên bản. Gemini ghi lại hai prompt, kết quả và giới hạn trong cuộc hội thoại.
- **Giới hạn kiểm chứng**. Gemini rà soát mã nguồn. Codex chạy SQL, thử phản hồi bị mất trong trình duyệt và kiểm tra bằng ứng dụng. PostgreSQL có ràng buộc metadata SQL `NOT NULL`. Mã lưu bản sao chuẩn hóa thêm trường hợp giá trị JSON khác object. Tên mesh tiếp tục chọn đúng mesh trong tệp. Mã gán cấu trúc giải phẫu được đặt lại.
- **Điều học được**. Mỗi cơ quan đích cần mã yêu cầu riêng để thử lại an toàn. Kiểm thử truy cập tệp theo phiên bản giúp phát hiện sai phạm vi khi dùng lại cùng đối tượng R2 trong bản nháp.

## 2027-01-01 · Kiểm tra mô tả mesh khi gửi duyệt T05

- **Công cụ**. Codex, Playwright với Edge Chromium, PostgreSQL, PostgREST.
- **Prompt chính**. Khôi phục đầy đủ hành vi trong bản demo chiều 31/12 và kiểm thử trước khi phát hành.
- **Phần nhóm**. Quy tắc trong demo yêu cầu vị trí và chức năng cho từng bộ phận khi gửi bản mô hình đi duyệt.
- **Phần Codex**. Khôi phục thông báo ở trình soạn và kiểm tra phía PostgreSQL khi bản đi vào trạng thái chờ duyệt.
- **Cách kiểm chứng**. Tái hiện trên trình duyệt. Xác nhận thiếu mô tả hiển thị thông báo trước khi gửi yêu cầu mạng. Lưu nháp, mở lại, nhập hai mô tả và gửi duyệt. SQL xác nhận từ chối cả chuỗi chỉ có khoảng trắng.
- **Điều học được**. Kiểm tra trước khi tải tệp giúp giảng viên sửa dữ liệu ngay. Ràng buộc dữ liệu cũng áp dụng cho các lần lưu từ phiên bản giao diện cũ.

## 2027-01-01 · Review và nghiệm thu quy tắc gửi duyệt Atlas

- **Công cụ**. Codex, Gemini Neon Medium, Edge Chromium và PostgreSQL/PostgREST.
- **Prompt chính**. Tiếp tục khôi phục bản demo chiều 31/12, ưu tiên Atlas, trình đọc và nhiệm vụ đọc giáo trình. Kiểm thử trước khi phát hành.
- **Phần nhóm**. Quy tắc và nội dung bản demo được giữ làm căn cứ đối chiếu luồng giảng viên.
- **Prompt giao Gemini**.

> Review AnatomAR PR 70 at commit 860accf in this Antigravity workspace. Read the Git changes or the corresponding files for cloud-teacher-materials.js, model-bundle-editor.js and migration 0051, and compare the original T05 rule in role-content.js if needed. Verify pending transitions, optional draft descriptions, Vietnamese validation before upload, Supabase trigger behavior, historical data, role scope and possible release blockers. Return concise findings with file and line plus a case to validate each, in Vietnamese. Write a brief AI-usage record with this prompt, findings and review limits. Read only and do not edit project files, access production or read credentials. Do not run deployment commands.

> Recheck the follow-up changes in PR 70. Pending versions now reject non-array resources and require string mesh descriptions. Before uploading, the form also checks missing anatomy and missing class selection, then opens the GLB editor and focuses the first missing mesh description when applicable. Verify that historical versions and legitimate drafts stay editable and identify any remaining release blocker. Reply in Vietnamese with a short update to your AI-usage record and its limits. Read only. Do not access production or credentials and do not edit files.

- **Phần Gemini**. Hai lượt rà mã nguồn xác nhận bản nháp vẫn chỉnh sửa được. Gemini đề nghị kiểm tra đúng kiểu JSON ở PostgreSQL, phát hiện sớm dữ liệu bài chưa đủ và mở phần GLB khi báo lỗi. Codex bổ sung ràng buộc và đưa focus vào ô còn thiếu, kể cả khi tệp bộ phận đang thu gọn.
- **Cách kiểm chứng**. Codex chạy staging bằng trình duyệt và SQL. Ca gửi duyệt thử dữ liệu trống, thiếu lớp, ký tự trắng và mô tả JSON sai kiểu. Đã kiểm tra lưu bản nháp và chuyển bản đủ mô tả sang chờ duyệt. Gemini rà soát mã nguồn trong hai lượt.
- **Điều học được**. Kiểm tra cả kiểu lẫn nội dung giúp trình soạn và PostgreSQL trả cùng thông báo, kể cả với phiên bản giao diện cũ.

## 2027-01-01 · Hỏi đáp bài cơ quan theo lớp và nhiệm vụ

- **Công cụ**. Codex, Gemini Neon Medium, Edge Chromium, PostgreSQL, PostgREST, Supabase CLI và GitHub CLI.
- **Prompt chính**. Tiếp tục khôi phục bản demo chiều 31/12 và kiểm thử các vai trò trước khi phát hành.
- **Phần nhóm**. Luồng T11 và quy tắc ghim FAQ gắn bài cơ quan trong bản demo làm căn cứ đối chiếu.
- **Prompt giao Gemini**.

> Review the uncommitted AnatomAR F22 changes in this workspace. Check migration 0052 and the related Cloud frontend paths for S03, T11 and pinned assignments. Compare role and class scope for asking, replying, linking published organ lessons, rendering anonymous FAQ, pinning and unpinning. Check backward compatibility of the legacy RPCs and stored questions. Report each reproducible issue with severity, file, line and a verification case in Vietnamese. Include a short AI-usage record with the prompt and review limits. Read only. Do not edit files, access production, or read credentials.

> Recheck the F22 amendments. The original ask RPC remains intact. A new catalog question can still be sent from an open enrolled class without a published lesson, and retries retain their original question ID and version. FAQ visibility is based on open class membership and the assigned class, while linked lessons are independently filtered by current access. After a learner leaves, teachers can unpin existing FAQs but cannot edit or newly pin their answers. Keep attachment choices limited to the class teacher's published lessons, as relatedMaterials in the 31 December baseline requires; legacy replies retain existing related IDs and readers still pass current-scope checks. Identify any remaining blocking issue only and append a short Vietnamese AI-usage review update. Read only, do not access production or credentials, and do not edit files.

- **Phần AI sinh**. Nối hỏi đáp từ đúng lớp và phiên bản của nhiệm vụ, thêm chọn học liệu đã xuất bản, hiển thị FAQ ẩn danh và khôi phục ghim, bỏ ghim.
- **Review chéo**. Gemini phát hiện rủi ro mất FAQ lịch sử và khác biệt với RPC cũ, cùng các quyền khi sinh viên rời lớp. Codex sửa và chạy lại điều kiện tương ứng. Phạm vi chọn bài trong phản hồi theo quy tắc bản demo, gồm bài do giảng viên của lớp phụ trách. Người học chỉ thấy liên kết còn quyền mở.
- **Cách kiểm chứng**. So sánh hai giao diện trong Chromium. Chạy câu hỏi từ nhiệm vụ, phản hồi gắn bài, kiểm tra người học cùng lớp, ghim, bỏ ghim và lưu phiên bản. SQL kiểm tra lớp khác, quyền đã đổi, câu hỏi danh mục và RPC cũ. Gemini kiểm tra mã nguồn trong hai lượt.
- **Điều học được**. Quyền đọc FAQ ẩn danh dựa trên thành viên lớp. Quyền đọc bài được gắn cần kiểm tra riêng theo phạm vi hiện tại.

## 2027-01-01 · Seed trình diễn Atlas và bảo toàn dữ liệu cũ

- **Công cụ**. Codex, Gemini Neon Medium, Edge Chromium, PostgreSQL và Supabase CLI.
- **Prompt chính**. Hoàn thiện bản demo bằng dữ liệu mẫu trên Supabase và giữ dữ liệu đã chỉnh sửa khi chạy lại seed.
- **Phần nhóm**. Lớp và tài khoản giả lập, bài Tim, sơ đồ lồng ngực và quy tắc phân quyền lấy từ dự án.
- **Prompt giao Gemini**.

> Review the AnatomAR demonstration seed changes in migration 0053 and the seed generator. Check strict targeting of synthetic users and classes, candidate lesson rights, Supabase seed and migration order, repeated execution, and preservation of existing edits and study progress. Report any reproducible issue and its verification step in Vietnamese. Return a brief AI-usage record with the prompt, findings and limits. Read only. Do not access production, credentials or edit files.

> Recheck the 0053 and generated seed amendments. Base rows now use ON CONFLICT DO NOTHING instead of overwriting existing records, and the final demo hook checks whether 0053 exists. The class is locked before checking its synthetic membership, and the new assignment has a 30-day deadline so it is active during the demo. Look for any remaining blocking issue in the actual checked-out changes and append a brief Vietnamese AI-usage update with review limits. Read only and do not access production, credentials or edit files.

> Check the last seed review note about organ parent references. The generator now records only newly inserted organ IDs in a transaction-local temp table and updates parent or variant references only for those IDs. Existing rows, including deliberately cleared parent relations, stay as edited. The static verifier still counts 552 source rows. Confirm only this change and add one sentence to the review record in Vietnamese. Read only and do not use production or credentials.

- **Phần AI sinh**. Bổ sung nhiệm vụ Atlas, ghi chú và FAQ cho lớp demo. Bộ sinh seed giữ các dòng đã tồn tại và chỉ thiết lập liên kết cha hoặc biến thể cho cơ quan vừa thêm.
- **Review chéo và kiểm chứng**. Gemini chỉ ra việc seed cũ ghi đè dữ liệu, cách xử lý hạn mặc định và lượt cập nhật liên kết cơ quan. Codex sửa, dựng PostgreSQL từ schema rỗng và nạp lại seed sau khi đổi liên kết, tiến độ, nội dung ghi chú và tiêu đề. Các chỉnh sửa được giữ. Edge Chromium xác nhận lớp demo mở hai loại bài và học liệu cập nhật tiến độ. Gemini rà soát tĩnh và chạy bộ kiểm tra seed.
- **Điều học được**. Tách trường hợp bổ sung dữ liệu mẫu khỏi việc cập nhật dữ liệu người dùng. Khóa bản ghi lớp và kiểm tra thành viên trước khi thêm nhiệm vụ mẫu.

## 01/01/2027 · T05 · Nguồn mô hình Atlas theo phiên bản

- **Công cụ**. Codex, Gemini trong Antigravity, PostgreSQL và Edge Chromium.
- **Yêu cầu tính năng**. Tiếp tục khôi phục bản demo 31/12, ưu tiên Atlas, trình đọc và nhiệm vụ đọc giáo trình. Dùng PDF đã được cấp phép và kiểm thử trước khi phát hành.

> Review T05 Atlas model provenance for AnatomyAR. Baseline 0390037 has a model source URL distinct from the organ theory source. Please inspect js/modules/model-bundle-editor.js, lesson-media.js, teaching-preview.js and supabase/migrations/0050_organ_lesson_copy.sql in this workspace. Return concise findings for a patch that stores an optional HTTPS model source in versioned resources JSON, uses it on newly uploaded GLBs and shows credits in preview and student view. Review how to preserve a previously saved model source when an old client omits the new key, and how copy, moderation and assigned versions keep their original provenance. Also identify the separate per-model visibility enforcement surfaces for a later task. Please review only, with no files changed, no live requests and no secrets read.

> Please review the final T05 provenance delta for 0054, lesson-media.js and teaching-preview.js. I kept model credit visible while hiding descriptions, aligned the bundle source link labels, and added SQL IPv6/port validation. The SQL test verified omitted/cleared model source, forged inputs, copy, moderation and an assignment retaining the superseded version's source. Compare actual published reads with 0034 (which already filters per-resource catalog output). Call out any concrete source/version regression before release. Please review only, with no files changed, no live requests and no secrets read.

- **Phần AI sinh**. Codex khôi phục trường nguồn mô hình độc lập trong T05. Ghi nguồn vào phiên bản học liệu và các GLB mới. Hiển thị tác giả, giấy phép và liên kết ngay trong trình xem.
- **Review chéo và kiểm chứng**. Gemini rà soát lần lưu từ giao diện cũ, bản sao, điều hướng qua nhiệm vụ và kiểm tra URL. Sau review, Codex giữ thông tin nguồn khi ẩn mô tả, dùng cùng nhãn cho liên kết mô hình và bổ sung ca IPv6, cổng sai và IPv4 đặt trong ngoặc. Codex xác nhận migration 0034 đã lọc tài nguyên trả về ở danh mục. Đã kiểm tra qua trình duyệt, qua hai phiên giảng viên và qua các vai trò ở PostgreSQL.
- **Điều học được**. Lưu nguồn trong phiên bản bài để nhiệm vụ ghim và phiên bản đã duyệt giữ đúng ghi công khi giảng viên cập nhật mô hình.

## 01/01/2027 · T05 · Phạm vi xem mô hình Atlas theo lớp

- **Công cụ**. Codex, Gemini trong Antigravity, PostgreSQL và Edge Chromium.
- **Yêu cầu tính năng**. Tiếp tục khôi phục chức năng Atlas của bản trình diễn 31/12 và xác nhận quyền mở học liệu trên Supabase/R2.

> Audit T05 per-model visibility restoration against baseline 0390037 in AnatomyAR. The parent organ lesson and its GLB bundle can have separate class restrictions. Review current migrations 0006, 0022, 0023, 0034, 0035, 0038 and 0054 together with the signer read-resource and read-model-bundle handlers. Identify each permitted read path for a published lesson, its JSON, a pinned assignment or a raw part file, and review a least-privilege implementation that preserves older versions. Please propose regression cases for two classes, a class member, a nonmember, the owner and an administrator. Read only. Do not change files, use production or read credentials.

> Please review the actual staged 0055 migration and T05 editor delta. PostgreSQL tests check a broad theory lesson with a class-only bundle, the catalog plus direct table RLS, the raw registry and version-aware signing, and a learner in two classes receiving the model only in the allowed assignment. The hosted schema check showed no direct browser write grant on content_versions. We keep this task limited to GLB bundles and preserve metadata for authorized direct readers. Please identify any release-blocking regression or permissions error in the actual patch. Read only. Do not change files, use production or read credentials.

- **Phần AI sinh**. Codex khôi phục phạm vi riêng cho bộ GLB và kiểm tra quyền trên truy vấn nội dung, tài nguyên trực tiếp, lớp học và nhiệm vụ ghim phiên bản.
- **Review chéo và kiểm chứng**. Gemini xác định các đường đọc cần kiểm tra và chỉ ra lỗi nhãn trong kho giảng viên, trạng thái trả về của liên kết nhiệm vụ và trường hợp thay đổi phạm vi toàn bài. Codex sửa các điểm này. PostgreSQL kiểm tra hai lớp, sinh viên tham gia cả hai lớp, giảng viên sở hữu bài, giảng viên khác và quản trị viên. Edge Chromium xác nhận giao diện, duyệt bài và đọc lại qua hai phiên.
- **Điều học được**. Khi mô hình có phạm vi riêng, cả nội dung bài lẫn quyền ký tệp cần kiểm tra đúng lớp và phiên bản. Kiểm tra trực tiếp quyền theo lớp của nhiệm vụ khi một sinh viên tham gia nhiều lớp.

## 01/01/2027 · T05 · Tài liệu đính kèm qua HTTPS

- **Công cụ**. Codex, Gemini trong Antigravity, Edge Chromium và PostgreSQL.
- **Yêu cầu tính năng**. Khôi phục chức năng đính kèm học liệu trong Biên soạn Atlas của bản demo, dùng Supabase lưu phiên bản và kiểm thử trực tiếp quyền xem.

> Audit the T05 HTTPS attachment restoration against the stable AnatomAR teacher editor. The new entry is a URL with credit, source, alt text and an optional class scope stored in the organ lesson version. Review compat with catalog, class library, assignments pinned to an older version, copy and moderation, and the URL validation/rendering of PDF/image/video. The reader's private textbook must still use its existing signed R2 route. The product should never fetch a teacher-supplied URL on the server. Review the current workspace read-only. Do not change files, use production or read credentials.

> Review the actual revised 0056 attachment feature before release. The visitor catalog now keeps the public lesson using a constrained public-version helper and filters the restricted attachment even for direct requests. Changed classes appear in moderation, cached saves revalidate scope, and authored PDFs open as links even on the same origin. PostgreSQL tests include mixed public and class-only content as anon, permission denial from direct version reads and immutable assignment links. Identify only reproducible release-blocking issues. Please review read-only, without touching production or credentials.

- **Phần AI sinh**. Codex thêm trình đính kèm, đồng bộ dữ liệu Supabase, nối danh mục, lớp, màn duyệt và nhiệm vụ ghim.
- **Review chéo và kiểm chứng**. Gemini phát hiện việc lọc cả dòng phiên bản làm mất bài công khai khi có tài liệu theo lớp, kiểm tra thiếu lớp ở màn đối chiếu và phạm vi còn lưu khi dùng giao diện cũ. Codex sửa đường đọc công khai và bổ sung ca thử khách, giữ lớp trong đối chiếu, kiểm tra lại quyền khi lưu. Kiểm thử PostgreSQL đối chiếu cả quyền đọc trực tiếp. Edge Chromium kiểm tra thêm, xem trước, lưu, mở lại, xem PDF ngoài và quyền đọc theo lớp.
- **Điều học được**. Danh mục công khai cần lọc từng tài nguyên trước khi trả dữ liệu. Đánh giá quyền xem của bài và từng tài liệu theo đúng phiên bản.

## 02/01/2027 · T05 · Soạn bài cạnh sơ đồ Atlas

- **Công cụ**. Codex, Gemini trong Antigravity, Edge Chromium và PostgreSQL.
- **Yêu cầu tính năng**. Khôi phục bố cục Biên soạn Atlas của bản demo 31/12. Giữ các luồng dữ liệu Supabase và kiểm thử trước khi phát hành.

> Review the T05 editor workspace parity for AnatomAR. Browser comparison showed baseline 0390037 selecting the heart opens the organ form alongside SVG with system, organ search and organ selector, while the hosted Cloud version opens a modal. Review the existing cloud teacher editor and role-ui form handling for a minimal embedded restore that shares the same save and preview, keeps assignment/library deep links, and handles pending/owned/occupied organs. Identify concrete compatibility cases for desktop, mobile and keyboard. Review only, with no file edits, production requests or secrets.

> Recheck the actual T05 workspace after fixes. User-initiated SVG and selector navigation and saved organ edit links use the embedded form. Explicit new, preview, and teaching routes retain their actions. The workspace now shows pending/rejected/occupied state, withdrawal, assignment and presentation controls with the current permission checks. The form retains unsaved data if navigation is cancelled and restores focus after save; mobile and no-results search have dedicated checks. Report only reproducible regressions in workspace/deep links or authorization. Read only, with no files changed, production requests, or secrets.

- **Phần AI sinh**. Codex đưa lại sơ đồ và danh mục tìm cơ quan theo hệ bên cạnh trình soạn. Dùng chung logic lưu, xem trước và tải học liệu. Khôi phục đường dẫn sửa, báo trạng thái chờ duyệt và bài do người khác phụ trách.
- **Review chéo và kiểm chứng**. Gemini chỉ ra việc giữ focus sau lưu, giữ dữ liệu khi hủy điều hướng, các thao tác của bài đã lưu và đường dẫn vào kho tài nguyên. Codex xử lý các điểm đó, giữ ngữ cảnh hệ/cơ quan và kiểm tra trang lưu trữ chỉ còn xem trước. Kiểm thử bằng SQL và Edge Chromium trên desktop, mobile, bàn phím và phiên đăng nhập độc lập.
- **Điều học được**. Trình soạn mở trong trang và trình mở từ kho có thể dùng chung luồng lưu. Khi đổi cách trình bày, cần kiểm tra lại điều hướng của liên kết cũ và focus sau thao tác.

## 02/01/2027 · Nhiệm vụ mẫu mô hình 3D và ảnh Tim

- **Công cụ**. Codex, Gemini trong Antigravity, PostgreSQL và Edge Chromium.
- **Yêu cầu tính năng**. Hoàn thiện dữ liệu trình diễn Atlas bằng nhiệm vụ mở trực tiếp mô hình 3D và ảnh 2D.

> Review migration 0058 for the AnatomAR demo classroom. It extends the existing guarded seed so demo.class.d1 has a separate task for the published Heart GLB and 2D image, using canonical assignment choices and pinned versions. Inspect synthetic-class targeting and locking, preserving existing progress and edits during repeated seed, offline/bootstrap behavior, and the standard student resource routes. Return only reproducible issues and targeted tests, read-only, with no production calls, secrets or file edits.

- **Phần AI sinh**. Codex thêm một nhiệm vụ riêng của lớp mẫu, dùng phiên bản và ID tài nguyên đang công bố. Lần chạy migration trên hạ tầng hiện tại chỉ thêm nhiệm vụ mới. Lần chạy seed từ đầu vẫn khởi tạo trọn bộ dữ liệu mẫu.
- **Review chéo và kiểm chứng**. Gemini chỉ ra một ca kiểm thử đếm gộp nhiệm vụ mới với hai nhiệm vụ cũ. Codex sửa ca đếm, kiểm thử theo ID câu hỏi và lựa chọn khi đề xáo vị trí, đồng thời xác nhận PostgreSQL từ chối sửa thẳng phiên bản bằng quyền giảng viên. Sau khi chạy lại, tác vụ mẫu đã sửa và tiến độ được giữ. Edge mở mô hình, giải mã ảnh và đọc tiến độ 1/2 ở phiên mới.
- **Điều học được**. Chọn phiên bản và tài nguyên qua cùng bộ lọc với T10 giúp dữ liệu mẫu kiểm tra được đường dẫn thật mà sinh viên sẽ dùng.

## 02/01/2027 · S02 · So sánh bằng bài giải phẫu đã xuất bản

- **Công cụ**. Codex, Gemini trong Antigravity, PostgreSQL và Edge Chromium.
- **Yêu cầu tính năng**. Đối chiếu S02 với bản demo và hiển thị bài cơ quan người xem có quyền đọc.

> Review the current AnatomAR edit in js/modules/cloud-atlas.js. Browser proof for baseline 0390037 versus vtkh.cloud showed the comparison dialog discarded the readable published Heart theory and showed only catalog facts. The proposed fix uses the existing scoped Cloud RPC, matches published versions to catalog organs, preserves catalog-only choices and S03 navigation, and shows a retryable error if the RPC is unavailable. Verify class visibility, ordering against the S03 lesson lookup, concurrent comparison buttons, and error handling. Reply with reproducible issues or explicit no findings and targeted test cases. Review read-only, no production requests, credentials or edits.

> Recheck the current comparison patch after both findings. It clears the previous feedback on retry, uses the existing role login redirect on signed-in 401, and shows a Vietnamese message on guest 401 or 403. Review the exact current changes and report only reproducible issues that remain. Keep this read-only, with no production requests or credentials.

- **Phần AI sinh**. Codex nối bài đối chiếu với cùng RPC Supabase mà S03 dùng, giữ nội dung danh mục cho cơ quan chưa có bài khả dụng.
- **Review chéo và kiểm chứng**. Gemini kiểm tra thứ tự phiên bản, phân quyền lớp, thao tác đồng thời và báo lỗi. Codex sửa thông báo cũ còn hiện sau khi thử lại, chuyển đăng nhập khi phiên hết hạn và Việt hóa lỗi quyền đọc. Lượt review lại không còn lỗi tái hiện. Edge kiểm thử hai lối vào từ SVG và Atlas 3D, đổi cột, liên kết S03, quyền khách và quyền lớp.
- **Điều học được**. S02 và S03 cùng chọn phiên bản đầu theo thứ tự RPC để nội dung người học nhìn thấy nhất quán.

## 02/01/2027 · T05 · Mở bài cơ quan từ trình chiếu Atlas

- **Công cụ**. Codex, Gemini trong Antigravity, PostgreSQL và Edge Chromium.
- **Yêu cầu tính năng**. Khôi phục liên kết từ cơ quan đang chọn trong trình chiếu tới đúng trình soạn như bản demo. Đối chiếu trải nghiệm trên SVG, 3D và mobile.

> Review the AnatomAR T05 presentation navigation patch in js/modules/cloud-teacher-materials.js and js/modules/teaching-preview.js. Edge reproduced a 31/12 demo feature missing on vtkh.cloud: selecting the Heart hotspot inside the SVG teaching modal used to expose a link to the teacher organ workspace. Review the restored link for SVG and whole-body 3D, the Cloud schema containing systemId rather than legacy memberships, quick-quiz and hide-name handling, layer or mode changes, and draft safety. Report concrete reproducible issues and targeted tests. Read-only, no production requests, secrets, or edits.

> Review the current T05 patch again after fixes. One state handler drives name visibility for manual toggles and quiz. Hidden SVG selections are cleared. The destination uses the existing belongs predicate and the list of visible systems. SVG answers use the Cloud primary system and catalog facts when the version has none. Opening the same organ closes the modal and focuses the current editor; a different organ retains the existing beforeunload protection and opens the editor fragment. Report only reproducible remaining defects in this patch. Read-only, without changing files, accessing production or using credentials.

> Recheck commit 94e1b99 for your remaining secondary-system finding. Both the presentation link and SVG quiz answer now call visibleSystemForOrgan. The targeted staging scenario gives Heart a hidden primary system and a visible secondary circulatory membership, then verifies that both the link and the revealed answer use the visible system. Report any reproducible issue in this change. Review read-only with no file edits, secrets, or production calls.

> The Edge parity test reproduced one more gap during teacher whole-body presentation: the published Heart theory exists but the SVG quiz omitted both location and function because Cloud presentation passed no entries. Review the current present() change passing the already scoped publishedAtlasLessons('organ', null) response to teachingPreview(), noting that saved lesson fields still take precedence and source rows follow RPC order. Confirm role/class filtering and whether launch still handles an unavailable lesson list. Read-only, no production requests, file edits, or credentials.

- **Phần AI sinh**. Codex nối cơ quan đang chọn vào Biên soạn Atlas, kiểm tra hệ mà cơ quan thuộc về, trả focus về đúng bài, và giữ bản nháp khi mở lại chính cơ quan hiện tại. Mở cơ quan khác dùng xác nhận điều hướng đã có. Câu đố SVG đọc vị trí và chức năng từ bài Supabase đã xuất bản theo quyền của giảng viên.
- **Review chéo và kiểm chứng**. Gemini chỉ ra sai khác khi ẩn tên, đổi lớp hiển thị, mở bài cùng cơ quan và công bố đáp án ngoài hệ mặc định. Codex sửa trạng thái nút, đường dẫn và dữ liệu khi đố theo SVG. Edge kiểm thử thao tác qua bàn phím, nhiều hệ, tiết lộ đáp án, đổi SVG và 3D, hai kích thước màn hình và bảo vệ nháp.
- **Điều học được**. Nút điều hướng trong trình chiếu phụ thuộc vào trạng thái đang chọn, lớp đang hiển thị, và chế độ ẩn tên. Dữ liệu hệ của cơ quan cần lấy từ cùng danh mục với trình soạn.

## 02/01/2027 · P02 · Giữ học liệu khi mô hình hoặc video lỗi tải

- **Công cụ**. Codex, Gemini trong Antigravity, Edge Chromium và PostgREST.
- **Yêu cầu tính năng**. Đối chiếu mẫu công khai với bản demo và giữ phần đọc, nguồn cùng điều khiển khi một tệp bị lỗi.

> In the current AnatomAR IDE worktree, inspect the shared repository commit 1083f8f using git show. It contains the P02 patch for this review.
> Review the uncommitted AnatomAR P02 visitor media recovery patch in js/modules/visitor-entry.js, role-viewer.js and lesson-video.js. On the deployed baseline, a signer failure erases all public anatomy in the visitor sample. Verify the change keeps public text/source visible, keeps working video and model independent, retries with a fresh signed link, retains animation and split controls for public models, and preserves existing non-deferred video and role-viewer callers. Report reproducible defects, with emphasis on expired links, focus and stale asynchronous results. Read only, no production requests, credentials or file edits.

> Recheck the exact updated cumulative P02 patch in qa-artifacts/p02-visitor-media-review.patch inside this IDE workspace. The patch adds a per-stage request guard for organ viewers, moves keyboard focus via the loading status to the new retry or first camera control, moves focus from the failed video to its retry control, and serializes video URL renewal. Check for remaining reproducible issues in the changes only. Read-only, no production requests, secrets, Git commands or file edits.

- **Phần AI sinh**. Codex hiển thị phần lý thuyết trước, tách tải mô hình và video, xin liên kết R2 mới khi thử lại.
- **Review chéo và kiểm chứng**. Gemini chỉ ra việc mất focus khi bảng điều khiển hoặc video đổi trạng thái và yêu cầu cũ có thể ghi đè lượt mới. Codex giữ focus qua phần đang tải, chặn kết quả cũ và chạy một lượt cấp URL video tại một thời điểm. Gemini kiểm tra lại bản sửa. Edge mô phỏng lỗi riêng từng tệp và xác nhận mô tả, nguồn, phân tách mô hình, phát và tua video.
- **Điều học được**. Phần mô tả, danh mục và từng tệp có thể được hiển thị độc lập. Ca thử thử lại cần kiểm tra URL mới và focus bằng bàn phím.

- **Prompt tổng hợp của Gemini**.

> Draft a short Vietnamese AI usage note for the P02 review just completed. Quote both engineering prompts from this conversation exactly, then summarize your own findings and the changes verified on the second review. Label checks you performed as source review. Put the draft only in qa-artifacts/p02-gemini-ai-note.md in this IDE workspace so Codex can verify and integrate it into the release report. Do not edit product files or Git-tracked files. No production calls or credentials.

- **Ghi chú Gemini**. Gemini soạn bản nháp, trích đúng hai prompt kỹ thuật và ghi bốn phát hiện về focus, yêu cầu 3D chồng nhau và lượt xin URL video. Lượt hai xác nhận các thay đổi trong mã. Codex kiểm thử trình duyệt trên staging và website.
- **Phần nhóm**. Còn chờ video OBS của từng thành viên và kiểm chứng AR trên thiết bị tương thích.

## 02/01/2027 · X06 và X07 · Tải lại dữ liệu tài khoản

- **Công cụ**. Codex, Gemini trong Antigravity, Edge Chromium, PostgreSQL và PostgREST.
- **Yêu cầu tính năng**. Thử lại tại chỗ khi lần tải cài đặt hoặc thông báo thất bại. Giữ đúng quyền, trạng thái lưu và điều hướng bàn phím.

> Review qa-artifacts/account-request-recovery.patch in this AnatomAR IDE workspace. In Cloud, settings and notifications become unusable after a failed read and have no retry. Check the new local retry, account data loading, and keyboard focus after marking notifications read or saving settings. Check existing Supabase permissions, repeated clicks, and stale/failed responses. Report only reproducible regressions in the patch. Source review only, no tracked file changes, credentials, or production requests.

> Recheck the updated cumulative account-request-recovery.patch in qa-artifacts in this IDE workspace. Individual and all-notification updates now share one pending state and disable both kinds of action until completion. Re-evaluate the prior overlap, focus after repeated success/failure, and the unchanged settings read/write controls. Report remaining reproducible issues only. Source review, no tracked file edits, credentials, or production calls.

- **Phần AI sinh**. Codex thêm trạng thái tải và điều khiển thử lại, giữ nội dung biểu mẫu khi lưu thất bại và điều hướng focus sau cập nhật.
- **Review chéo và kiểm chứng**. Gemini tìm thấy khả năng thao tác đánh dấu một thông báo và đánh dấu tất cả chạy chồng nhau. Codex đồng bộ hai thao tác theo một trạng thái đang lưu. Gemini kiểm tra lại mã. Edge tái hiện lỗi tải, phục hồi bằng bàn phím, thử lỗi lưu và mở liên kết đúng bài Tim. PostgreSQL xác nhận thời điểm đã đọc.
- **Điều học được**. Khi cùng sửa trạng thái của danh sách, cần cập nhật nhất quán cả nút từng dòng, nút toàn bộ và phần phản hồi.

- **Prompt tổng hợp bản ghi của Gemini**.

> Draft your Vietnamese AI usage note for the X06 and X07 source review in this conversation. Quote the two review prompts exactly and record the confirmed overlap issue and the source changes you checked on re-review. Label your work as source review. Save only in qa-artifacts/account-request-gemini-ai-note.md for Codex to verify and integrate. Do not edit tracked files, call production, or use credentials.

- **Ghi chú Gemini**. Gemini soạn bản nháp trích đúng hai prompt rà soát, ghi lỗi cập nhật thông báo chồng nhau và xác nhận bản sửa qua mã nguồn. Codex chạy Edge và đối chiếu Supabase trên website.
- **Phần nhóm**. Video OBS của từng thành viên và kiểm chứng AR bằng camera cần minh chứng thực tế.

## 02/01/2027 · Kiểm tra nhanh bản demo

- **Công cụ**. Gemini trong Antigravity, Codex và Playwright với Edge, Firefox, WebKit.
- **Trích prompt kỹ thuật**.

> Mở website và chạy ca kiểm tra nhanh theo hành trình demo. Với sinh viên, bấm Tim trên SVG, mở mô hình 3D và ảnh 2D, đọc Bài 20 trang 214 rồi 215, mở bài đọc từ nhiệm vụ và kiểm tra tiến độ. Với giảng viên và quản trị, kiểm chứng luồng giao/duyệt bài và phạm vi quyền qua các ca sẵn có. Kiểm tra máy tính và khung mobile. Dùng bằng chứng hiện có cho luồng đã đạt trên cùng bản. Chạy lại khi có thay đổi liên quan hoặc kết quả cũ chưa bao phủ yêu cầu.

- **Phần AI thực hiện**. Antigravity kiểm sáu tuyến trên hai kích thước và ghi kết quả từ trình duyệt. Codex kiểm log, xác minh lại yêu cầu P01 bị hủy, mở X10, và chạy ca SVG, ảnh 2D, trình đọc trên ba trình duyệt.
- **Kiểm chứng**. Hành trình đọc nhận byte PDF qua HTTP 206 và giữ trang sau tải lại. Các ca giao bài và lưu tiến độ dùng bằng chứng đã có trên cùng cây mã. [Báo cáo QA](qa-report.md#website-thực--kiểm-tra-nhanh-bản-demo-ngày-02-01-2027).
- **Điều học được**. Chờ danh mục ổn định trước khi đổi tuyến để phân biệt lỗi tải với yêu cầu bị trình duyệt hủy. Dùng cùng phiên bản phát hành khi nối các bằng chứng.
- **Phần nhóm**. Xác nhận nguồn SVG toàn thân, video OBS và lát cắt do từng thành viên thực hiện theo hồ sơ học phần.

## 02/01/2027 · Đối chiếu liên kết minh chứng cá nhân

- **Công cụ**. Codex, Edge, Git và GitHub CLI.
- **Công việc**. Đối chiếu trang do mỗi thành viên phụ trách với thẻ, phiên bản mã và frame thiết kế. Dùng kết quả kiểm thử của bản đã phát hành.
- **Kiểm chứng**. Mở hồ sơ nhóm trên LMS và bốn frame P02/A02 ở desktop, mobile. Đối chiếu nhánh, commit hoặc PR với thẻ công việc. [Liên kết minh chứng cá nhân](team-assignment.md#liên-kết-minh-chứng-cá-nhân).
- **Phần nhóm**. Thành viên tự giải thích, dựng lại trang và quay video. Nhóm bổ sung liên kết video và commit thay đổi trực tiếp sau khi thực hiện.

## 02/01/2027 · Xác nhận nguồn sơ đồ toàn thân

- **Công cụ và phần AI sinh**. Nhóm xác nhận đã dùng ChatGPT để tạo trực tiếp tệp `assets/organ-svg/body_atlas.svg`, không dùng nguồn tham khảo bên ngoài.
- **Phần của nhóm**. Tích hợp sơ đồ vào Atlas và đối chiếu nguồn với người cung cấp tài nguyên.
- **Kiểm chứng**. Đối chiếu tệp hiện tại với commit `2770930`. Luồng chọn Tim từ sơ đồ đã qua kiểm thử trên ba trình duyệt. [Nguồn tài nguyên](../README.md#mô-hình-cơ-quan-và-nguồn-tài-nguyên) · [Kiểm thử](qa-report.md#website-thực--kiểm-tra-nhanh-bản-demo-ngày-02-01-2027).


## 02/01/2027 · Tinh gọn giao diện đọc giáo trình, học liệu, thẻ ôn tập và đăng nhập trải nghiệm

- **Công cụ**. Antigravity (Gemini), Microsoft Edge, Node.js, Python HTTP server cục bộ, Supabase MCP và Git.
- **Prompt chính**. Xóa khối «Tim trong lồng ngực» và «Sơ đồ lồng ngực» ở S02; tinh gọn phần đọc giáo trình chỉ giữ dòng `(trang ... đến ...)` dưới ghi công giáo trình và vẫn mở từ trang bắt đầu; xóa nút lặp workflow (như «Đọc lý thuyết», thanh nút lặp dưới các tab S03, «Xem mô hình 3D» và «So sánh cơ quan này» ở S02); chuyển danh sách bộ thẻ ôn tập sang lưới 1 hàng 3 ô; thêm phần «Tài khoản trải nghiệm» điền nhanh 1 giảng viên và 1 sinh viên nhiều tài nguyên nhất trên trang đăng nhập; bỏ nhãn «Giảng dạy» thừa ở sidebar giảng viên.
- **Phần AI sinh**. Cập nhật `js/modules/cloud-atlas.js`, `js/modules/textbook-pages.js`, `js/modules/organ-learning.js`, `js/modules/cloud-flashcards.js`, `js/modules/role-ui.js`, `js/modules/auth.js`, `pages/login.html`, `css/role-pages.css` và `css/style.css` trên worktree sạch `fix/anatomar-reader-atlas-cleanup` tách từ `origin/main` (`af51ae2`). Kiểm tra thống kê tài nguyên trên Supabase và đặt lại mật khẩu cho hai tài khoản trải nghiệm (`teacher@anatomar.test`, `cloud.student@anatomar.test`) cùng tài khoản quản trị riêng (không đưa vào mã nguồn).
- **Phần nhóm tự sửa**. Nhóm chụp ảnh trực tiếp các khu vực cần lược bỏ, chọn cách điền sẵn mật khẩu cho hai tài khoản trải nghiệm, duyệt từng màn hình trên trình duyệt cục bộ `http://127.0.0.1:8000` trước khi yêu cầu commit và triển khai.
- **Cách kiểm chứng**. Chạy `node --check` trên toàn bộ tệp JavaScript đã sửa, `git diff --check`, xác nhận đăng nhập `HTTP 200` qua Supabase Auth cho ba tài khoản (giảng viên, sinh viên, quản trị), mở trực tiếp các trang S02, S03, giáo trình Bài 20, thẻ ôn tập, trang đăng nhập và sidebar giảng viên trên Microsoft Edge để nhóm nghiệm thu trước khi phát hành.
- **Điều học được / Còn chờ nhóm**. Lược bỏ các lối dẫn trùng đích và đưa thẻ ôn tập sang lưới 3 cột giúp hành trình demo rõ ràng hơn. Video OBS cá nhân của từng thành viên và kiểm chứng AR bằng camera trên thiết bị thật tiếp tục chờ nhóm hoàn tất.


## 02/01/2027 · Tự động phát hoạt ảnh 3D ở mức phân tách 0% và bỏ nút Phát/Dừng hoạt ảnh

- **Công cụ**. Antigravity (Gemini), Node.js và Git/GitHub CLI.
- **Prompt chính**. Bỏ nút dừng/phát hoạt ảnh trên các mô hình 3D; giữ nguyên tắc đồng nhất khi tách (mức phân tách > 0%) thì dừng hoạt ảnh, khi mức phân tách = 0% thì tự động phát hoạt ảnh.
- **Phần AI sinh**. Bỏ nút `Phát hoạt ảnh`/`Dừng hoạt ảnh` (`[data-teach-play]` trong `js/modules/organ-parts-viewer.js` và `[data-play]` trong `js/modules/role-viewer.js`). Với mô hình có tách bộ phận, `playback()` tự chạy ở mức `0%` và tự dừng khi kéo tách `> 0%` trên cả chế độ học lẫn trình chiếu. Với mô hình đơn có hoạt ảnh, `syncPlayback()` tự phát khi tab đang mở và không bật giảm chuyển động.
- **Phần nhóm tự sửa**. Nhóm chốt quy tắc đồng nhất cho mọi mô hình 3D và yêu cầu loại bỏ nút bật/tắt thủ công.
- **Cách kiểm chứng**. Chạy `node --check` trên `js/modules/organ-parts-viewer.js` và `js/modules/role-viewer.js`, `git diff --check`, đối chiếu không còn tham chiếu `data-teach-play` / `data-play` và xác nhận bản phát hành trên `vtkh.cloud`.
- **Điều học được / Còn chờ nhóm**. Gắn trạng thái hoạt ảnh trực tiếp vào mức phân tách giúp trải nghiệm nhất quán giữa P02, S03 và T05 trình chiếu mà không thừa nút điều khiển.


## 02/01/2027 · Thiết kế lại thẻ nút tài khoản trải nghiệm trên trang đăng nhập

- **Công cụ**. Antigravity (Gemini) và Git/GitHub CLI.
- **Prompt chính**. Thiết kế lại khối nút tài khoản trải nghiệm trên `pages/login.html` cho gọn, không dính chữ và đều chiều rộng.
- **Phần AI sinh**. Chuyển hai nút điền nhanh sang dạng thẻ ngang toàn chiều rộng (`.demo-account-btn`) tách riêng nhãn vai trò + email ở bên trái và nhãn «Điền nhanh» dạng pill bên phải, thêm `?v=2` cho `style.css` ở `pages/login.html` để tránh cache CSS cũ trên trình duyệt.
- **Phần nhóm tự sửa**. Nhóm phát hiện lỗi hiển thị dính chữ/lệch chiều rộng và yêu cầu chỉnh giao diện.
- **Cách kiểm chứng**. Chạy `git diff --check`, phát hành qua `dev` lên `vtkh.cloud` và đồng bộ vào `main`.
- **Điều học được / Còn chờ nhóm**. Dùng lớp riêng cho nút dạng thẻ thay vì kế thừa trực tiếp `.button` (inline-flex) và gắn tham số phiên bản CSS giúp tránh xung đột bố cục khi trình duyệt giữ cache cũ.


## 02/01/2027 · Tách lớp hiển thị Atlas 3D theo đủ 11 hệ cơ quan

- **Công cụ**. Antigravity (Gemini), Node.js và Git/GitHub CLI.
- **Prompt chính**. Tách lớp hiển thị của Atlas 3D từ 7 lớp gộp (có «Nội tạng») thành đủ 11 hệ cơ quan đồng nhất với sơ đồ toàn thân SVG (Hệ da, Hệ xương, Hệ cơ, Hệ thần kinh, Hệ nội tiết, Hệ tuần hoàn, Hệ bạch huyết và miễn dịch, Hệ hô hấp, Hệ tiêu hóa, Hệ tiết niệu, Hệ sinh dục).
- **Phần AI sinh**. Cập nhật `atlasLayers`, thêm ánh xạ `atlasPartLayer(part)` phủ đủ 147/147 cấu trúc trong `assets/data/open-anatomy-catalog.json` và hàm tương thích ngược `normalizeAtlasLayers()` trong `js/modules/role-viewer.js` để giữ tương thích với `sessionStorage` và góc nhìn trình chiếu đã lưu cũ.
- **Phần nhóm tự sửa**. Nhóm phát hiện sự lệch giữa danh sách hệ hiển thị của SVG và Atlas 3D và yêu cầu tách đủ 11 hệ.
- **Cách kiểm chứng**. Kiểm tra cú pháp `node --check js/modules/role-viewer.js`, `git diff --check`, đối chiếu toàn bộ 147 cấu trúc danh mục Atlas 3D khớp 11 hệ không bỏ sót mục nào, hợp nhất qua `dev` (GitHub Pages) và `main`.
- **Điều học được / Còn chờ nhóm**. Ánh xạ trực tiếp theo `part.system` và `part.category` cho phép tách đủ 11 hệ trên cùng hai tệp GLB toàn thân mà không cần đổi tài nguyên R2.


## 02/01/2027 · Chuyển danh sách trắc nghiệm sang lưới 1 hàng 3 bài

- **Công cụ**. Antigravity (Gemini), Node.js và Git/GitHub CLI.
- **Prompt chính**. Chuyển danh sách thẻ trắc nghiệm sang dạng lưới 1 hàng 3 bài giống như trang thẻ ghi nhớ.
- **Phần AI sinh**. Đổi khung danh sách bộ trắc nghiệm trong `js/modules/cloud-quiz.js` sang `.grid.three` (`data-quiz-cards`) và mở rộng quy tắc căn đều chiều cao thẻ cùng nút hành động ở đáy thẻ trong `css/role-pages.css` dùng chung với `[data-decks]`.
- **Phần nhóm tự sửa**. Nhóm yêu cầu đồng bộ bố cục lưới 3 cột giữa thẻ ghi nhớ và ngân hàng trắc nghiệm.
- **Cách kiểm chứng**. Chạy `node --check js/modules/cloud-quiz.js`, `git diff --check`, phát hành qua `dev` lên `vtkh.cloud` và đồng bộ vào `main`.
- **Điều học được / Còn chờ nhóm**. Dùng chung selector `:is([data-decks], [data-quiz-cards])` giúp hai màn hình ôn tập giữ cùng nhịp lưới trên desktop và tự gộp 1 cột trên mobile.


## 02/01/2027 · Đồng bộ lớp Cloud của sinh viên và thiết kế lại khối «Lớp của tôi»

- **Công cụ**. Antigravity (Gemini), Supabase MCP, Node.js và Git/GitHub CLI.
- **Prompt chính**. Kiểm tra lý do tài khoản sinh viên Nguyễn Gia An hiện «Chưa có lớp học» dù vẫn có nhiệm vụ được giao; đồng bộ lại lớp Cloud hợp lệ và thiết kế lại giao diện khối «Lớp của tôi» trên `student-dashboard.html`.
- **Phần AI sinh**. Đối chiếu RPC `public.cloud_classroom_state()` phát hiện bộ lọc `private.is_managed_classroom_id` chỉ nhận mã lớp bắt đầu bằng `classroom.`, nên đã cập nhật `public.class_members` của `cloud.student@anatomar.test` sang 2 lớp Cloud hợp lệ (`classroom.demo-cloud.abdomen`, `classroom.demo-cloud.head-neck`) khớp với danh sách nhiệm vụ. Đồng thời thiết kế lại mục `#my-classes` trong `js/modules/cloud-classroom.js` và `css/role-pages.css` từ danh sách gạch đầu dòng sang đầu mục gọn có số lớp + nút «Tham gia lớp» cùng lưới thẻ lớp (`.student-class-grid`, `.student-class-card`) hiển thị trạng thái «Đang học», sĩ số và nút «Học liệu của lớp» căn đều.
- **Phần nhóm tự sửa**. Nhóm phát hiện sự bất nhất giữa danh sách lớp và nhiệm vụ, đồng thời yêu cầu thiết kế lại khối «Lớp của tôi» cho dễ nhìn.
- **Cách kiểm chứng**. Truy vấn kiểm chứng trên Supabase xác nhận 2 lớp của sinh viên đều có `visible_in_dashboard = true` và khớp nhiệm vụ; chạy `node --check js/modules/cloud-classroom.js`, `git diff --check`, phát hành qua `dev` lên `vtkh.cloud` và hợp nhất vào `main`.
- **Điều học được / Còn chờ nhóm**. Khi cập nhật dữ liệu mẫu `class_members` cần tuân thủ tiền tố `classroom.` của `is_managed_classroom_id` để các RPC bảng điều khiển và nhiệm vụ trả về đồng nhất. Video OBS cá nhân và kiểm chứng AR bằng camera tiếp tục chờ nhóm hoàn tất.
