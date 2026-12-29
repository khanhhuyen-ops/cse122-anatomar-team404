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

## 2026-12-15 · Bổ sung dạng câu hỏi «Định vị cấu trúc trên mô hình 3D» cho luồng trắc nghiệm (T03 → A05 → S04 → S06)

- **Công cụ**. Antigravity, PowerShell, Node.js và Git.
- **Prompt chính**. Đọc `design/DESIGN.md`, `design/user-flow.md` (F20) và `.agents/skills/anatomar-design/SKILL.md`; mở rộng schema `kind: "model3d"` trong `db.json` và `js/modules/role-content.js` hỗ trợ cả `organ-parts-data.js` và bộ GLB đã duyệt mà không làm hỏng câu hỏi chữ/SVG; nâng cấp T03 (chọn 1 bộ phận đúng + 3 gây nhiễu trực tiếp trên 3D hoặc radio dự phòng khi WebGL lỗi, xem thử, kiểm tra hợp lệ), A05, S04 và S06; thêm bộ quiz mẫu 3D cho Tim (`quiz.heart-3d`) vào `db.json`; kiểm tra cú pháp JS, responsive desktop/mobile, cập nhật tài liệu liên quan, tự tạo nhánh mới và commit chi tiết từng nhiệm vụ.
- **Phần AI sinh**. Tạo nhánh `feature/quiz-3d-model`. Mở rộng `getOrgan3DParts()` và `teacherContent()` trong `js/modules/role-content.js` để hỗ trợ cả bộ phân tách trong `organ-parts-data.js` lẫn bộ GLB đã duyệt (`partFiles` có ≥ 4 mesh) và xuất bộ đếm `count3d`/`countSvg` cho danh sách quiz. Thêm bộ quiz mẫu 5 câu `quiz.heart-3d` / `quiz.heart-3d.v1` cho Hệ tuần hoàn (Tim) vào `db.json` với `organId: "organ.heart"` và `structureId` khớp `organ-parts-data.js`. Nâng cấp hộp thoại chọn bộ phận 3D ở T03 (`js/modules/teacher-pages.js`) cho phép bấm trực tiếp mesh 3D để gán vào phương án A–D, đánh dấu đáp án đúng, kèm danh sách radio dự phòng khi WebGL lỗi và bổ sung `onError` fallback cho xem thử ở T03 và A05 (`js/modules/admin-pages.js`) cùng CSS responsive trong `css/role-pages.css`. Hiển thị nhãn `Định vị 3D` / `Định vị SVG` trên thẻ bộ câu hỏi tại S04 (`js/modules/student-pages.js`). Cập nhật `design/screen-list.md`, `design/user-flow.md` và `.agents/skills/anatomar-design/references/mock-data.md`.
- **Phần nhóm tự sửa**. Nhóm xác định yêu cầu nghiệp vụ F20, luồng T03 → A05 → S04 → S06 và dữ liệu giải phẫu nền. Chưa ghi nhận chỉnh sửa thủ công của nhóm sau lượt triển khai này.
- **Cách kiểm chứng**. Chạy `node --check` trên 10 module JS liên quan (`role-content.js`, `role-learning.js`, `role-viewer.js`, `organ-parts-data.js`, `organ-parts-viewer.js`, `teacher-pages.js`, `teacher-import.js`, `admin-pages.js`, `student-pages.js`, `student-study-tools.js`) đều đạt mã thoát 0. Chạy kiểm tra JSON và đối chiếu toàn vẹn `db.json` bằng Node.js xác nhận 16 phiên bản quiz (51 câu chữ, 5 câu `model3d` của `quiz.heart-3d.v1` có đủ `organId`, `structureId` hợp lệ theo `organ-parts-data.js` và 4 phương án không trùng). Rà bố cục responsive desktop/mobile cho `.quiz-3d-layout`, `.inspect-slot-grid`, `.result-3d-details` trong `css/role-pages.css`.
- **Điều học được**. Kết hợp chọn trực tiếp trên mesh 3D với nhóm radio dự phòng giúp luồng soạn bài (T03), duyệt (A05) và làm bài (S04) giữ được tính tiếp cận WCAG 2.2 AA và vẫn hoàn thành được khi WebGL không khả dụng. Việc hỗ trợ đồng thời `organ-parts-data.js` và `partFiles` của GLB đã duyệt giữ tương thích ngược hoàn toàn với dữ liệu quiz hiện có.
- **Còn chờ nhóm**. Chạy ứng dụng qua HTTP server cục bộ và kiểm thử trực tiếp trên trình duyệt desktop/mobile có WebGL lẫn giả lập tắt WebGL cho toàn bộ luồng T03 (soạn mới + gửi duyệt) → A05 (xem trước + duyệt) → S04 (làm bộ `quiz.heart-3d` bằng click mesh 3D và radio) → S06 (kiểm tra highlight cấu trúc đúng/sai và link ôn S03); quay video OBS minh chứng và tạo PR vào `dev`.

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

## 2026-12-24 · Thiết kế kiến trúc cơ sở dữ liệu Supabase Free, migration seed và lớp dịch vụ hai chế độ

- **Công cụ**. Antigravity (swarm đa tác tử: `api-engineer`, `qa-verifier`, `docs-architect`), Node.js, PowerShell và Git.
- **Prompt chính**. Thiết kế và triển khai tầng cơ sở dữ liệu/API miễn phí ($0) cho AnatomAR trên nhánh `feature/database-api-integration`: khảo sát hiện trạng, chọn nền tảng miễn phí, thiết kế schema PostgreSQL chuẩn hóa + RLS, viết script di trú dữ liệu từ `db.json`, xây dựng lớp dịch vụ hai chế độ (Cloud Supabase / Local Demo), hiển thị trạng thái chế độ dữ liệu trung thực, kiểm thử tự động và viết tài liệu bàn giao.
- **Phần AI sinh**.
  - Chọn **Supabase Free** (PostgreSQL 500 MB, 50.000 MAU, 5 GB DB egress + 5 GB cached egress, 1 GB Storage, 2 active projects, tự tạm dừng sau 7 ngày không hoạt động và khôi phục được trong 1 năm, $0 / không cần thẻ tín dụng) so với Firebase Spark.
  - Tạo schema chuẩn hóa [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql) gồm **31 bảng** (bảo toàn ID ổn định từ `db.json`, không lưu mật khẩu hay BLOB GLB/PDF) và [`supabase/migrations/0002_rls_policies.sql`](../supabase/migrations/0002_rls_policies.sql) bật RLS cho toàn bộ 31 bảng kèm view ẩn danh `public.class_lesson_faqs` (ẩn `student_id`).
  - Tạo `scripts/db/migrate-db-json.mjs` và `scripts/db/verify-seed.mjs`, sinh `supabase/seed.sql` và `supabase/seed-report.json` với **537 dòng** idempotent (đã loại bỏ 19 trường mật khẩu, không có `DELETE` phá hủy).
  - Xây dựng lớp dịch vụ hai chế độ trong `js/services/` (`config.js`, `mode-state.js`, `http-client.js`, `local-adapter.js`, `index.js`, `auth-service.js`, `atlas-service.js`, `learning-service.js`, `assessment-service.js`, `user-service.js`), mẫu cấu hình `js/config.example.js`, `.env.example` và huy hiệu trạng thái `.data-mode-badge`. Chặn khóa `service_role` và tiền tố bí mật ngay ở phía trình duyệt.
  - Từ lỗi kiểm thử phát hiện ở `scripts/db/test-services.mjs`, chuẩn hóa kiểu trả về giữa chế độ Cloud và Local Demo cho `listClasses`, `listAssignments`, `listLessonQuestions`, `listTopicSuggestions` trong `js/services/local-adapter.js` và `js/services/learning-service.js` (giữ wrapper gốc qua `localAdapter.listTeacherDirectory`).
  - Tạo tài liệu bàn giao [`docs/database-architecture.md`](database-architecture.md) (tiếng Việt, kèm ERD Mermaid, từ điển 31 bảng, ma trận RLS, hướng dẫn thiết lập Cloud và tối ưu hạn mức miễn phí) và cập nhật [`README.md`](../README.md).
- **Phần nhóm tự sửa**. Nhóm xác định yêu cầu giữ nguyên dữ liệu demo cục bộ, không tạo thông tin kết nối giả và chỉ dùng gói miễn phí $0. Chưa ghi nhận chỉnh sửa thủ công sau lượt này.
- **Cách kiểm chứng**.
  - `node --check`: **13/13 OK** trên `js/services/*.js`, `js/config.example.js`, `js/modules/site-shell.js`, `js/modules/role-ui.js`.
  - `node scripts/db/verify-seed.mjs`: **ALL PASS** (2 migrations cân bằng, 31 bảng bật RLS, 0 `passwordHash`, 0 `service_role`, 0 `DELETE`, 537 dòng khớp `seed-report.json`).
  - Quét bí mật (`supabase/`, `js/services/`, `js/config.example.js`, `.env.example`): **0 phát hiện**.
  - `node scripts/db/test-services.mjs`: **25 passed, 0 failed, 25 total** (sau khi sửa bất đồng kiểu trả về của 4 hàm đọc giữa Cloud và Local Demo).
  - Kiểm tra tự động liên kết Markdown nội bộ trong `docs/database-architecture.md` và `README.md`: **ALL INTERNAL LINKS OK**.
- **Điều học được**. Khi thiết kế lớp dịch vụ hai chế độ (`cloud` / `local-demo`), các hàm đọc phía local dễ trả về object wrapper từ UI cũ (`{ classes, students }`, `{ entries }`, `{ questions }`) thay vì mảng phẳng như REST API. Việc viết bộ kiểm thử đối chiếu song song hai chế độ giúp phát hiện và thống nhất hợp đồng dữ liệu trước khi nối backend thật.
- **Còn chờ nhóm**. **`[PENDING CLOUD CREDENTIALS]`** — tạo dự án Supabase Free, chạy `0001_initial_schema.sql`, `0002_rls_policies.sql` và `supabase/seed.sql`, tạo tài khoản trong Supabase Auth rồi liên kết `profiles.auth_user_id`, sao chép `js/config.example.js` thành `js/config.local.js` (chỉ dùng `publishable`/`anon` key, tuyệt đối không dùng `service_role`), kiểm thử end-to-end trên Cloud thật và xác nhận giấy phép các tài nguyên GLB/PDF trước khi phát hành công khai.

## 2026-12-24 · Triển khai live Supabase Free (`zqxwkgvnrnyigdegsqsn`) và vá cảnh báo bảo mật

- **Công cụ**. Antigravity, Supabase MCP Plugin, PowerShell, Node.js và Git.
- **Prompt chính**. Kết nối plugin Supabase vừa cài, tạo project miễn phí trong tổ chức `khanhhuyen Org`, đẩy migrations schema + RLS và kiểm tra bảo mật.
- **Phần AI sinh**. Tạo project Supabase Free `anatomar` (`zqxwkgvnrnyigdegsqsn`, region `ap-southeast-1`, `$0/tháng`, trạng thái `ACTIVE_HEALTHY`). Đẩy thành công `0001_initial_schema` (31 bảng chuẩn hóa) và `0002_rls_policies`. Chạy `get_advisors(security)` phát hiện 1 ERROR (`security_definer_view` trên `public.class_lesson_faqs`) và 17 WARN (`function_search_path_mutable` trên `set_updated_at()`, 8 hàm `SECURITY DEFINER` lộ qua `/rest/v1/rpc/*`). Tạo và đẩy migration `0003_security_hardening` ([supabase/migrations/0003_security_hardening.sql](../supabase/migrations/0003_security_hardening.sql)): cố định `search_path = ''`, chuyển toàn bộ 8 hàm helper sang schema `private` không lộ API, thay view `SECURITY DEFINER` bằng bảng ẩn danh `public.class_faqs` đồng bộ qua trigger + view `public.class_lesson_faqs` với `security_invoker = true`. Tạo `js/config.local.js` (đã nằm trong `.gitignore`, chỉ chứa `publishable` key công khai).
- **Phần nhóm tự sửa**. Người dùng cài plugin Supabase và xác nhận tạo project Free tại `ap-southeast-1`.
- **Cách kiểm chứng**. `list_tables` xác nhận đủ 31 bảng với `rls_enabled: true`. `get_advisors(security)` trả về `{"lints":[]}` (**0 ERROR, 0 WARN**). Kiểm tra HTTP thực tế tới `https://zqxwkgvnrnyigdegsqsn.supabase.co/rest/v1/body_systems?select=id,name_vi` bằng `publishable` key trả về **HTTP 200 `[]`**. `node --check js/config.local.js` đạt exit 0. `git status` xác nhận `js/config.local.js` không bị track.
- **Điều học được**. Supabase Advisor phát hiện chính xác các bẫy bảo mật Postgres phổ biến (`security_definer_view`, mutable `search_path`, và hàm `SECURITY DEFINER` mặc định lộ qua `/rest/v1/rpc/` trong schema `public`). Chuyển helper vào schema `private` và dùng bảng ẩn danh đồng bộ qua trigger giúp vừa đảm bảo quyền riêng tư FAQ vừa đạt 0 cảnh báo bảo mật.
- **Còn chờ nhóm**. Dán và chạy `supabase/seed.sql` (537 dòng, 505 KB) trong Supabase SQL Editor để nạp toàn bộ dữ liệu mẫu lên Cloud (do máy local chưa cài `supabase` CLI/`psql`), và tích hợp `<script src="js/config.local.js"></script>` vào các trang HTML khi muốn bật Cloud mode trực tiếp trên trình duyệt; sau đó kiểm thử luồng thật và merge `feature/database-api-integration` vào `dev`.

## 2026-12-24 · Sửa lỗi NOT NULL trên `assignment_progress.completed_at` khi nạp `seed.sql`

- **Công cụ**. Antigravity, Supabase MCP Plugin, Node.js và Git.
- **Prompt chính**. Xử lý lỗi `ERROR: 23502: null value in column "completed_at" of relation "assignment_progress" violates not-null constraint` khi chạy `supabase/seed.sql` trên Supabase SQL Editor.
- **Phần AI sinh**. Chỉnh cột `public.assignment_progress.completed_at` thành nullable (bỏ `NOT NULL` và `DEFAULT now()`) trực tiếp trên project live `zqxwkgvnrnyigdegsqsn` và lưu migration `supabase/migrations/0004_fix_assignment_progress_nullable.sql` (vì sinh viên đã mở bài nhưng chưa hoàn thành có `completed_at = NULL`).
- **Phần nhóm tự sửa**. Người dùng chạy `supabase/seed.sql` và gửi ảnh lỗi SQL Editor.
- **Cách kiểm chứng**. Truy vấn `information_schema.columns` xác nhận `is_nullable = 'YES'` và `column_default = null` trên Supabase live.
- **Điều học được**. Khi biểu diễn trạng thái tiến độ `chưa hoàn thành` bằng `completed_at = NULL`, ràng buộc `NOT NULL DEFAULT now()` trong schema sẽ chặn các bản ghi `in-progress`.
- **Còn chờ nhóm**. Bấm **Run** lại `supabase/seed.sql` trong Supabase SQL Editor và kiểm tra `select count(*) from public.organs;` (`210`) cùng `select count(*) from public.assignment_progress;` (`15`).

## 2026-12-24 · Cải thiện khu vực tài khoản demo trên trang đăng nhập để dễ trình bày

- **Công cụ**. Antigravity, Node.js và Git.
- **Prompt chính**. Kiểm tra trạng thái tích hợp Supabase trên web, liệt kê tài khoản demo và chỉnh sửa phần tài khoản demo trên web để dễ trình bày dự án.
- **Phần AI sinh**. Mở sẵn mục «Tài khoản demo trình bày đồ án» trên `pages/login.html`, thêm mô tả ngắn cho từng vai trò (`Sinh viên · Có lớp, bài đọc & tiến độ`, `Giảng viên · Quản lý 5 lớp & nhiệm vụ`, `Quản trị viên · Nhập thủ công để đảm bảo bảo mật`), thêm nút **Điền nhanh** cho `Sinh viên` (`demo.sv01@anatomar.test`) và `Giảng viên` (`teacher@anatomar.test`), và nút **Sao chép** mật khẩu dùng chung (`AnatomAR-demo`) trong `js/modules/auth.js` cùng kiểu `.demo-account-item`, `.demo-password-row`, `.button-sm` trong `css/style.css` (không CSS inline, giữ nguyên quy tắc bảo mật không cho đăng nhập nhanh `admin`).
- **Phần nhóm tự sửa**. Người dùng yêu cầu tối ưu trải nghiệm demo khi trình bày.
- **Cách kiểm chứng**. `node --check js/modules/auth.js` đạt exit 0; kiểm tra cân bằng ngoặc `css/style.css` và `0` CSS inline trong `pages/login.html`. Đối chiếu danh sách toàn bộ 19 tài khoản trong `db.json` cùng số lớp tham gia/phụ trách.
- **Điều học được**. Nút **Điền nhanh** chỉ điền form (`email`/`password`) cho tài khoản trình bày không đặc quyền giúp demo mượt mà hơn mà không phá vỡ luồng `signIn()` hay chốt bảo mật của vai trò Quản trị viên.
- **Còn chờ nhóm**. Nếu muốn chuyển toàn bộ các trang web từ chế độ Local Demo (`db.json` + `localStorage`) sang đọc/ghi trực tiếp Supabase Cloud (`zqxwkgvnrnyigdegsqsn`), cần nạp `js/config.local.js` trước `js/main.js` và nối từng trang sang `js/services/*`.

## 2026-12-24 · Hoàn thiện tích hợp Supabase Cloud-first cho web AnatomAR

- **Công cụ**. Antigravity (swarm: `cloud-core`, `html-wirer`, `cloud-qa`), Supabase MCP Plugin, Node.js và Git.
- **Prompt chính**. Chuyển AnatomAR từ Local Demo-first sang **Cloud-first** với Supabase Free (`zqxwkgvnrnyigdegsqsn`, 537/537 bản ghi), cấu hình tĩnh an toàn trên toàn bộ `index.html` và `pages/*.html`, refactor `js/api.js` thành API Gateway thống nhất, tích hợp huy hiệu trạng thái trung thực 4 chế độ, kiểm thử thực tế live Cloud và RLS.
- **Phần AI sinh**.
  - Migration `0005_auth_profile_sync` (`bd29ee4`): trigger `private.handle_new_auth_user()` tự tạo `public.profiles` với `role = 'student'` khi đăng ký qua Supabase Auth, không tin metadata vai trò từ client và **không** tự liên kết email vào tài khoản `teacher`/`admin` seed sẵn.
  - `js/config.js` + nạp `<script src=".../js/config.js"></script>` trước module scripts trên đủ **36/36 tệp HTML** (`d9c3c81`), chỉ dùng `publishable` key công khai (không `service_role`).
  - `js/services/cloud-provider.js`, cập nhật `js/services/config.js`, `js/services/mode-state.js`, `js/services/http-client.js`, `js/services/auth-service.js` và refactor `js/api.js` (`6894307`): mặc định Cloud-first, ánh xạ 15 bảng công khai từ snake_case → camelCase đúng hợp đồng frontend, TTL cache, xác thực GoTrue, **0 fallback âm thầm** khi gặp `401`/`403`/RLS.
  - Cập nhật `js/modules/site-shell.js`, `js/modules/role-ui.js` và `css/style.css` (`33cf1b0`): huy hiệu 4 trạng thái trung thực (`Đang kết nối…` / `Supabase Cloud` / `Dữ liệu mẫu cục bộ` / `Mất kết nối` kèm nút `Thử lại` và `Dùng Local Demo`).
  - Bộ kiểm thử live `scripts/db/test-cloud-integration.mjs` và cập nhật `scripts/db/test-services.mjs` theo mặc định Cloud-first.
- **Phần nhóm tự sửa**. Người dùng xác nhận dự án Supabase `zqxwkgvnrnyigdegsqsn` và yêu cầu chuyển sang Cloud-first. Chưa ghi nhận chỉnh sửa thủ công thêm.
- **Cách kiểm chứng**.
  - `node scripts/db/test-cloud-integration.mjs`: **7/7 PASS** trên live `https://zqxwkgvnrnyigdegsqsn.supabase.co` (`anatomySources=38`, `bodySystems=11`, `systemSubdivisions=45`, `organs=210`, `anatomicalRelationships=21`, `visualLayers=7`, `anatomyReferenceAssets=13`, `anatomyPrototypeBindings=5`, `organModels=10`, `organLessons=2`, `visualLessons=2`, `quizzes=2`, `flashcardGroups=2`, `contentVersions=8`, `publicSettings` = 6 hệ nổi bật; RLS trả `[]` cho 6 bảng riêng tư).
  - `node scripts/db/test-services.mjs`: **25/25 PASS**.
  - Persistence round-trip trực tiếp trên live Supabase (`INSERT` → anon REST bị RLS chặn `[]` → `UPDATE` cập nhật `updated_at` → `DELETE` sạch, `study_notes=0`, `organs=210`).
  - `node --check`: **51/51 PASS**; secret scan: **0** secret thực; `git diff --check 8dfcc60..HEAD`: sạch; HTML inline CSS: **0** trên 36 tệp; `get_advisors(security)`: **0 ERROR, 0 WARN**.
- **Điều học được**. Không bao giờ hiển thị `Supabase Cloud` chỉ dựa vào config mà phải chờ HTTP 200 thực tế; không tự động fallback sang Local Demo khi gặp lỗi `401`/`403`/RLS để tránh né phân quyền; và tuyệt đối không auto-link email đăng ký công khai vào tài khoản `teacher`/`admin` seed sẵn.
- **Còn chờ nhóm**. Kiểm thử trực quan trên trình duyệt (Desktop/Mobile, Network tab) và đăng ký/cấp tài khoản `auth.users` thực tế trên Supabase Auth cho giảng viên/sinh viên khi triển khai thật (19 tài khoản seed `*.anatomar.test` giữ `auth_user_id = NULL` để dùng an toàn trong Local Demo, không chứa mật khẩu plaintext hay tự nâng quyền). Chưa deploy production bên ngoài.

## 2026-12-24 · Chọn và hiển thị tài khoản demo nhiều dữ liệu nhất trên trang đăng nhập

- **Công cụ**. Antigravity, Supabase MCP Plugin, Node.js và Git.
- **Prompt chính**. Đưa tài khoản demo có nhiều thông tin nhất lên giao diện đăng nhập để dễ trình bày với giảng viên.
- **Phần AI sinh**. Truy vấn thống kê dữ liệu thực tế trên 18 tài khoản đang hoạt động của Supabase live (`zqxwkgvnrnyigdegsqsn`). Xác định: Sinh viên nhiều dữ liệu nhất là `demo.sv02@anatomar.test` (Hoàng Phúc: 1 lớp, 1 cơ quan đã thuộc, 3 lượt quiz, 2 lượt ôn thẻ, 3 mục nhiệm vụ, 1 thông báo) và Giảng viên nhiều dữ liệu nhất là `teacher@anatomar.test` (Minh Anh: 5 lớp, 15 bộ quiz, 5 bài cơ quan). Cập nhật `pages/login.html` và `js/modules/auth.js` để đưa `demo.sv02@anatomar.test` và `teacher@anatomar.test` lên nút **Điền nhanh**, kèm mô tả số liệu thực tế và giữ `admin@anatomar.test` nhập thủ công.
- **Phần nhóm tự sửa**. Người dùng yêu cầu ưu tiên tài khoản nhiều dữ liệu nhất khi trình bày.
- **Cách kiểm chứng**. Truy vấn SQL live trên Supabase `zqxwkgvnrnyigdegsqsn` đối chiếu số lượng bản ghi của từng tài khoản; `node --check js/modules/auth.js` đạt exit 0; kiểm tra `0` CSS inline trên `pages/login.html`.
- **Điều học được**. Thống kê trực tiếp từ database giúp chọn đúng tài khoản trình bày giàu dữ liệu (`demo.sv02` có 3 lượt quiz nhiều hơn `demo.sv01` có 2 lượt quiz).
- **Còn chờ nhóm**. Khi trình bày trực tiếp luồng có đăng nhập, chuyển sang chế độ **Local Demo** nếu dùng tài khoản `*.anatomar.test` (hoặc tạo user thật trong Supabase Auth dashboard khi trình diễn trên Cloud).
## 2026-12-18 · Tích hợp Chatbot Hỏi đáp Giải phẫu RAG (Backend FastAPI + FAISS + Frontend + Kiểm thử & Đánh giá)

- **Công cụ**. Antigravity (swarm đa tác nhân), Python 3.14, PyMuPDF (`fitz`), Sentence-Transformers (`intfloat/multilingual-e5-base`), FAISS (`IndexFlatIP`), FastAPI, Google GenAI SDK (`google-genai`), Pytest, Node.js, Playwright trên Microsoft Edge và Git.
- **Prompt chính**. Thiết kế, triển khai, kiểm thử và đánh giá hoàn chỉnh hệ thống RAG chatbot hỏi đáp giải phẫu học dựa trên giáo trình `assets/data/Giai Phau Nguoi-DH Y HN - virad.org.pdf` trên nhánh `feat/rag-chatbot-integration`, gồm pipeline nạp dữ liệu/chunking/embedding/FAISS, FastAPI backend bảo mật `GEMINI_API_KEY`, giao diện chatbot nổi cho sinh viên kèm trích dẫn trang PDF (`#page=`), bộ kiểm thử tự động (pytest + Playwright), bộ đánh giá 50 câu hỏi và tài liệu `rag/README.md`.
- **Phần AI sinh**.
  - **Backend & Knowledge Base (`rag/app/**`, `rag/scripts/ingest.py`, `rag/requirements.txt`, `rag/.env.example`, `.gitignore`)**: khảo sát 516 trang PDF giáo trình (lớp văn bản OCR sẵn, bỏ 10 trang đầu bìa/mục lục, ánh xạ 45 bài khớp `js/modules/textbook.js` với `pdf_page = printed_page + 4`), làm sạch Unicode NFC, chunking phân cấp (400 token, overlap 80 -> 1.063 chunk), mã hóa bằng `intfloat/multilingual-e5-base`, lưu FAISS `IndexFlatIP` + JSON metadata/manifest kèm SHA-256 & config fingerprint (không dùng pickle), FastAPI với `GET /api/rag/health`, `GET /api/rag/documents`, `POST /api/rag/ask`, kiểm duyệt `cited_chunk_ids` chặt chẽ và rate limiting theo IP.
  - **Frontend Chatbot (`css/rag-chatbot.css`, `js/modules/rag-api.js`, `js/modules/rag-chatbot.js`, móc tích hợp trong `js/modules/role-ui.js` & `css/role-pages.css`)**: nút nổi góc dưới phải trên trang Sinh viên, panel hỏi đáp tiếng Việt (4 câu hỏi gợi ý, Markdown an toàn chống XSS, thẻ trích dẫn `Nguồn tham khảo` mở thẳng giáo trình `#page=<pdf_page>`, sao chép, tạo cuộc trò chuyện mới, lưu `sessionStorage` theo `user.id` và xóa sạch khi đăng xuất, xử lý trạng thái offline/timeout/429/insufficient_evidence, responsive Desktop/Tablet/Mobile).
  - **QA, Đánh giá & Tài liệu (`rag/tests/**`, `rag/eval/eval_dataset.json`, `rag/scripts/evaluate.py`, `rag/eval/evaluation_report.md`, `rag/README.md`)**: 30 unit/integration tests bằng pytest, bộ đánh giá 50 câu hỏi kiểm chứng trực tiếp từ trang thực của giáo trình (38 câu trả lời được + 12 câu ngoài phạm vi/prompt injection/thiếu bằng chứng), kịch bản đánh giá xuất báo cáo thực tế và tài liệu tiếng Việt `rag/README.md`.
- **Phần nhóm tự sửa**. Nhóm cung cấp giáo trình PDF gốc và đặc tả thiết kế/yêu cầu tích hợp RAG. Trong quá trình kiểm thử Playwright, nhóm QA phát hiện lỗi `clearRagChatSession` ghi đè lại mảng rỗng vào `sessionStorage` sau khi đăng xuất và đã sửa triệt để trong `js/modules/rag-chatbot.js`.
- **Cách kiểm chứng**.
  - Chạy `python -m pytest rag/tests/ -v`: **30/30 test đạt** (đọc PDF fixture, làm sạch text, chunking, L2/E5 prefix, FAISS save/load/hash-check, truy xuất, lọc trích dẫn giả, lỗi LLM, validation/rate-limit FastAPI).
  - Chạy `python -m rag.scripts.evaluate` trên 50 câu hỏi đối với chỉ mục FAISS thực (1.063 chunk): **Recall@5 = 94.7% (36/38)**, **MRR@5 = 0.8772**, độ trễ truy xuất trung bình **70.8 ms** (P95 = 97.8 ms), độ chính xác từ chối chỉ dựa vào ngưỡng cosine `0.80` là **33.3% (4/12)** (các câu chứa từ khóa giải phẫu nhưng ngoài giáo trình được tầng prompt LLM kiểm duyệt thêm ở chế độ E2E).
  - Smoke test FastAPI thực trên chỉ mục FAISS: `GET /api/rag/health` (200, 1.063 chunk), `GET /api/rag/documents` (200, 45 bài), `POST /api/rag/ask` câu ngoài phạm vi (200, `insufficient_evidence`).
  - Kiểm thử Playwright trên Microsoft Edge (Desktop `1440×900`, Tablet `768×1024`, Mobile `390×844`): xác nhận 0 API key trong frontend, FAB không che Atlas/3D, mở/đóng/Escape, Enter/Shift+Enter, loading & chống gửi trùng, chống XSS, thẻ trích dẫn & link `#page=221`, sao chép, lưu lịch sử `sessionStorage` xuyên trang, xóa sạch khi đăng xuất, trạng thái lỗi offline/429/thiếu bằng chứng, 0 tràn ngang và 0 lỗi trang. Kiểm tra `node --check` và `git diff --check`.
- **Điều học được**. Tách biệt rõ `pdf_page` và `printed_page` theo bảng ánh xạ của `textbook.js` giúp liên kết `#page=` luôn mở đúng trang giáo trình; kiểm duyệt `cited_chunk_ids` ở backend kết hợp escape HTML trước khi render Markdown ở frontend chặn đồng thời cả trích dẫn ảo giác lẫn XSS; hàm xóa phiên `sessionStorage` cần dùng `removeItem` khi danh sách tin nhắn rỗng để không tạo lại khóa trống sau đăng xuất.
- **Còn chờ nhóm**. Thiết lập `GEMINI_API_KEY` thật trong `rag/.env` và chạy `python -m rag.scripts.evaluate --e2e` để ghi nhận chỉ số trả lời/trích dẫn end-to-end với Gemini thực; rà chuyên môn các câu trả lời giải phẫu và cấu hình `ALLOWED_ORIGINS` + `window.ANATOMAR_RAG_API_URL` khi triển khai production.


## 2026-12-18 · Bổ sung hướng dẫn lệnh Windows CMD cho bước tạo `rag/.env`

- **Công cụ**. Antigravity, PowerShell và Git.
- **Prompt chính**. Xử lý lỗi `'Copy-Item' is not recognized` khi người dùng chạy lệnh tạo `rag/.env` trên Windows Command Prompt (`cmd.exe`).
- **Phần AI sinh**. Tạo sẵn tệp cục bộ `rag/.env` (đã gitignore) từ `rag/.env.example` và bổ sung lệnh `copy rag\.env.example rag\.env` cho Windows CMD trong `rag/README.md`.
- **Phần nhóm tự sửa**. Người dùng phản hồi lỗi môi trường CMD. Nhóm sẽ tự điền `GEMINI_API_KEY` vào `rag/.env`.
- **Cách kiểm chứng**. Xác nhận `rag/.env` đã được tạo cục bộ và bị bỏ qua bởi `.gitignore` (`git status` không theo dõi `rag/.env`).
- **Điều học được**. Hướng dẫn Windows cần ghi rõ cả lệnh cho Command Prompt (`copy`) và PowerShell (`Copy-Item`) để tránh nhầm shell.
- **Còn chờ nhóm**. Mở `rag/.env`, điền `GEMINI_API_KEY` thật rồi chạy `uvicorn rag.app.main:app --host 127.0.0.1 --port 8000`.


## 2026-12-18 · Cập nhật model Gemini mặc định sang `gemini-3.5-flash-lite` khắc phục lỗi 404

- **Công cụ**. Antigravity, PowerShell, Python (`google-genai`, `pytest`, `FastAPI TestClient`) và Git.
- **Prompt chính**. Chẩn đoán và sửa lỗi `404 Not Found` (`502 Bad Gateway`) khi gọi `POST /api/rag/ask` dù đã nhập `GEMINI_API_KEY`.
- **Phần AI sinh**. Chẩn đoán nguyên nhân từ Gemini API: `models/gemini-2.5-flash` không còn khả dụng cho API key mới và Google khuyến nghị `gemini-3.5-flash-lite`. Cập nhật `LLM_MODEL=gemini-3.5-flash-lite` trong `rag/.env` cục bộ, `rag/.env.example`, `rag/app/config.py`, `rag/app/generator.py` (đồng thời ghi log thêm `model` và `code` an toàn không lộ key) và `rag/README.md`.
- **Phần nhóm tự sửa**. Người dùng cung cấp log lỗi và cấu hình `GEMINI_API_KEY` trong `rag/.env`.
- **Cách kiểm chứng**. Chạy `python -m pytest rag/tests -q` đạt **30/30 PASS** (1,18s). Chạy kiểm thử end-to-end thật qua `TestClient` gọi `POST /api/rag/ask` với câu hỏi «Tim có cấu tạo như thế nào?» trên FAISS index 1.063 chunk + `gemini-3.5-flash-lite`: nhận `HTTP 200`, `status="answered"`, câu trả lời đúng giáo trình kèm trích dẫn `[1] Bài 20 · Tim và hệ bạch huyết (PDF 221, trang in 217)`.
- **Điều học được**. Tên model mặc định của LLM cần bám theo danh sách model đang khả dụng cho API key hiện hành và log mã lỗi HTTP an toàn giúp phát hiện nhanh lỗi ngừng hỗ trợ model.
- **Còn chờ nhóm**. Khởi động lại `uvicorn rag.app.main:app --host 127.0.0.1 --port 8000` để nạp `rag/.env` mới và kiểm tra hỏi đáp trực tiếp trên trình duyệt.


## 2026-12-18 · Tự động xóa lịch sử tin nhắn chatbot theo từng phiên đăng nhập (session)

- **Công cụ**. Antigravity, PowerShell, Node.js và Git.
- **Prompt chính**. Xóa tin nhắn chatbot cho mỗi session.
- **Phần AI sinh**. Cập nhật `js/api.js` bổ sung `clearRagChatStorage()` và gọi tự động trong cả `saveSession()` (mọi phiên đăng nhập mới) lẫn `clearSession()` (đăng xuất từ bất kỳ trang nào hoặc khi phiên hết hạn). Cập nhật `js/modules/rag-chatbot.js` gắn khóa lưu trữ theo cả `userId` và `createdAt` của `anatomar.session.v1` (`anatomar.rag.chat.v1:${userId}:${sessionStamp}`), dọn sạch khóa phiên cũ trong `loadHistory()` và xóa trọn khóa theo tiền tố trong `clearRagChatSession()`.
- **Phần nhóm tự sửa**. Nhóm yêu cầu tách và xóa sạch tin nhắn theo từng phiên đăng nhập. Chưa ghi nhận chỉnh sửa thủ công sau lượt này.
- **Cách kiểm chứng**. Chạy `node --check` trên `js/api.js` và `js/modules/rag-chatbot.js`, `git diff --check`, cùng kiểm thử ESM mô phỏng `sessionStorage` xác nhận `clearSession()` và `saveSession()` đều xóa sạch toàn bộ khóa `anatomar.rag.chat.v1:*` (`SESSION_CLEAR_OK`).
- **Điều học được**. Gắn khóa lịch sử chat vào dấu thời gian `createdAt` của phiên và dọn tại tầng quản lý phiên tập trung (`js/api.js`) đảm bảo không bao giờ sót tin nhắn cũ dù người dùng đăng xuất từ trang công khai hay phiên hết hạn tự động.
- **Còn chờ nhóm**. Kiểm tra trực tiếp trên trình duyệt luồng đăng nhập → hỏi đáp → đăng xuất (hoặc đổi tài khoản) → đăng nhập lại để xác nhận hộp thoại trở về trạng thái trống.


## 2026-12-18 · Bổ sung tự động thử lại và model dự phòng cho lỗi Gemini 503 tạm thời

- **Công cụ**. Antigravity, PowerShell, Python (`google-genai`, `pytest`, `FastAPI TestClient`) và Git.
- **Prompt chính**. Khắc phục hiện tượng hỏi được 1 câu rồi các câu sau bị lỗi `503 Service Unavailable` → `502 Bad Gateway` từ Gemini API.
- **Phần AI sinh**. Bổ sung cấu hình `LLM_FALLBACK_MODEL=gemini-3.1-flash-lite` trong `rag/app/config.py`, `rag/.env.example` và truyền vào `GeminiGenerator` trong `rag/app/main.py`. Nâng cấp `GeminiGenerator._call_llm()` trong `rag/app/generator.py` tự động thử lại tối đa 3 lần với backoff ngắn (`0,8s`, `1,6s`) khi gặp lỗi tạm thời (`429`, `500`, `502`, `503`, `504`, timeout) và tự động chuyển sang model dự phòng nếu model chính vẫn quá tải.
- **Phần nhóm tự sửa**. Người dùng cung cấp log server thực tế ghi nhận lỗi `503 Service Unavailable` từ Google API.
- **Cách kiểm chứng**. Chạy `python -m pytest rag/tests -q` đạt **30/30 PASS** (1,21s). Chạy kiểm thử end-to-end thật gửi 4 câu hỏi gợi ý liên tiếp tới `POST /api/rag/ask` trên FAISS index thật: cả 4/4 câu đều nhận `HTTP 200 OK` ổn định.
- **Điều học được**. Các endpoint LLM công khai có thể trả `503 Service Unavailable` ngắt quãng khi cao tải; việc bổ sung retry backoff ngắn kết hợp model dự phòng giúp trải nghiệm chatbot mượt mà mà không để lỗi tạm thời tràn ra giao diện.
- **Còn chờ nhóm**. Khởi động lại `uvicorn rag.app.main:app --host 127.0.0.1 --port 8000` để áp dụng bản sửa và kiểm tra hỏi nhiều câu liên tiếp trên trình duyệt.


## 2026-12-18 · Tối ưu toàn diện pipeline RAG (Query Understanding, Hybrid BM25+FAISS RRF, Neighbor Expansion, Fallback & Multi-turn)

- **Công cụ**. Antigravity, PowerShell, Python (`PyMuPDF`, `FAISS`, `sentence-transformers`, `google-genai`, `FastAPI`, `pytest`), Node.js và Git.
- **Prompt chính**. Kiểm tra nguyên nhân gốc khiến chatbot RAG thường xuyên từ chối trả lời câu hỏi cơ bản (như «Não có những thành phần nào?», «Tế bào là gì?», câu không dấu, đồng nghĩa, nối tiếp), tối ưu toàn bộ pipeline RAG (query understanding/rewriting, hybrid search Dense+BM25 RRF, hiệu chỉnh threshold, fallback retrieval, mở rộng chunk liền kề, cải thiện system prompt, debug logging, hỗ trợ hội thoại nhiều lượt) và đánh giá Trước/Sau trên bộ ≥60 câu hỏi thực tế, tự commit chi tiết từng phần.
- **Phần AI sinh**.
  - Thêm `rag/app/query_processor.py` chuẩn hóa Unicode, bỏ dấu tiếng Việt (`strip_diacritics`), mở rộng truy vấn theo từ đồng nghĩa/thuật ngữ giải phẫu và giải tham chiếu câu hỏi nối tiếp từ `history` (luôn giữ truy vấn gốc, không hardcode đáp án).
  - Thêm `rag/app/sparse_index.py` xây dựng chỉ mục BM25 thuần Python (hỗ trợ unigram + bigram tiếng Việt không dấu/có dấu).
  - Nâng cấp `rag/app/retriever.py` sang **Hybrid Search (FAISS Dense + BM25 Sparse qua Reciprocal Rank Fusion)**, giảm trọng số mục `Bộ câu hỏi trắc nghiệm trong sách` khi có văn xuôi giáo trình, hiệu chỉnh `SIMILARITY_THRESHOLD=0.74` / `TOP_K=6`, bổ sung **Fallback Retrieval** tối đa 1 vòng, **Neighbor Chunk Expansion** cùng chương và **Debug Trace** cho developer (`RAG_DEBUG=false` mặc định, không lộ trên UI sinh viên).
  - Cập nhật `rag/app/prompts.py` cho phép tổng hợp đa đoạn, trả lời phần có căn cứ và nêu rõ phần giáo trình chưa đề cập (ví dụ «Tế bào là gì?» trong giáo trình Giải phẫu đại thể), chỉ từ chối hoàn toàn khi không có bằng chứng hữu ích.
  - Cập nhật `rag/app/config.py`, `rag/app/schemas.py`, `rag/app/rag_service.py`, `rag/app/main.py`, `rag/.env.example`, `js/modules/rag-api.js` và `js/modules/rag-chatbot.js` để hỗ trợ truyền `history` hội thoại nhiều lượt.
  - Bổ sung `rag/tests/test_query_and_hybrid.py` (6 test mới), mở rộng `rag/eval/eval_dataset.json` lên **65 câu hỏi** đối chiếu giáo trình thật và nâng cấp `rag/scripts/evaluate.py`.
- **Phần nhóm tự sửa**. Người dùng cung cấp danh sách câu hỏi thực tế gặp lỗi và tiêu chí đánh giá. Chưa ghi nhận chỉnh sửa thủ công sau lượt tối ưu này.
- **Cách kiểm chứng**. Chạy `python -m pytest rag/tests -q` đạt **36/36 PASS**; `node --check` trên `rag-api.js` và `rag-chatbot.js` PASS. Chạy benchmark thực tế **Trước vs Sau trên 65 câu hỏi**: Recall@K tăng **80,77% (42/52) → 96,15% (50/52)** (+15,38%), MRR tăng **0,7468 → 0,8782**, False Refusal (tầng retrieval) giảm **3/52 → 0/52 (0%)**, độ trễ trung bình giảm **113,5 ms → 71,6 ms**. Chạy kiểm thử live end-to-end với Gemini trên 10 câu hỏi (6 câu báo lỗi, 2 câu không dấu, 1 câu nối tiếp đa lượt, 1 câu ngoài phạm vi): **10/10 đạt yêu cầu**, trả lời đúng giáo trình kèm trích dẫn trang thật và từ chối chính xác câu ngoài phạm vi.
- **Điều học được**. Nguyên nhân gốc của việc từ chối sai không chỉ nằm ở prompt mà chủ yếu do pure dense search bỏ sót kiến thức rải rác nhiều chương (như các phần của não ở Bài 30/32/34/35), bị nhiễu bởi ngân hàng câu hỏi trắc nghiệm cuối sách và thiếu tín hiệu từ khóa không dấu. Kết hợp Query Expansion + Hybrid BM25/FAISS RRF + Neighbor Expansion + Prompt tổng hợp giải quyết đồng thời cả độ phủ lẫn độ chính xác trích dẫn.
- **Còn chờ nhóm**. Khởi động lại `uvicorn rag.app.main:app --host 127.0.0.1 --port 8000`, tải lại trình duyệt (`Ctrl+F5`) để kiểm thử trực tiếp hội thoại nhiều lượt và câu hỏi không dấu; có thể chạy `python -m rag.scripts.evaluate --e2e` nếu muốn xuất thêm báo cáo E2E đầy đủ trên cả 65 câu.

## 2026-12-18 · Loại bỏ CSS nội tuyến trong AnatomAR

- **Công cụ**. Codex, Git, PowerShell, Node.js, Microsoft Edge và Playwright Core.
- **Prompt chính**. Rà toàn bộ dự án và sửa việc dùng style trực tiếp trong HTML và lúc chạy ở Mốc 2.
- **Phần AI sinh**. Chuyển bảy khai báo HTML và bộ 36 biểu tượng sang CSS dựa trên `data-icon`. Chuyển kiểu canvas, ô nhập và vùng sao chép chatbot sang stylesheet. Tooltip dùng vị trí động qua hiệu ứng được tái sử dụng để vẫn bám theo con trỏ.
- **Phần nhóm tự sửa**. Người dùng xác định vấn đề từ báo cáo Mốc 2 và yêu cầu sửa toàn bộ. Chưa ghi nhận sửa thủ công cho các dòng trong bản sửa này.
- **Cách kiểm chứng**. Quét 36 HTML, 40 JS và 38 SVG. Có 0 thuộc tính style trong HTML/SVG được kiểm tra và 0 ghi style trực tiếp trong JS. Edge vượt 205/205 ca mở giao diện ở năm chiều rộng và 5/5 ca tương tác về icon, canvas, tooltip, chạm và chatbot.
- **Điều học được**. Ngoài template cần kiểm tra DOM sau khi mô hình và hộp thoại xuất hiện. OrbitControls thêm kiểu khi khởi tạo và công cụ chụp ảnh có thể tự thêm kiểu cho ô nhập trong lúc kiểm thử.
- **Còn chờ nhóm**. Tích hợp bản sửa từ nhánh làm việc vào nhánh bàn giao khi phù hợp và kiểm tra trên thiết bị thật. Ca chatbot lần này dùng phản hồi API mô phỏng để kiểm chứng giao diện.

## 2026-12-20 · Kiểm tra luồng trắc nghiệm định vị 3D

- **Công cụ**. Codex, `anatomar-design`, `web-ui-qa`, Git, Node.js và Playwright trên Edge.
- **Prompt chính**. Kiểm tra phần soạn câu hỏi bằng cách chọn cấu trúc 3D, dùng bộ GLB đã duyệt, xem trước khi duyệt, làm bài và chấm điểm kèm phương án dự phòng WebGL đã hoàn thiện chưa.
- **Phần AI thực hiện**. Đối chiếu luồng T03–A05–S04–S06 trên `origin/main` (`fee7f5a`) và nhánh local `feature/quiz-3d-model` (`1d9ef6a`). Tạo câu hỏi Tim và bộ bốn GLB hình học cho bài Tụy trong dữ liệu kiểm thử cục bộ. Lưu bảng kết quả và ảnh trong `qa-artifacts/2026-12-20-quiz-3d-8a88186b/`.
- **Phần nhóm tự sửa**. Chưa ghi nhận chỉnh sửa thủ công sau lần kiểm tra.
- **Kiểm chứng**. `main` đạt 10/12 ca. T03 chưa gán đáp án khi bấm trực tiếp vào Tim và chưa nhận bộ GLB Tụy đã duyệt. Xem trước, duyệt, lưu lượt làm và chấm điểm hoạt động. Khi tắt WebGL ở 390 px, radio vẫn nộp được bài và chấm đúng 2/2. Nhánh tính năng đạt 13/13 ca, gồm gán trực tiếp và làm bài bằng bốn mesh GLB vừa được duyệt.
- **Điều học được**. Duyệt được bộ GLB ở A05 và chọn được bộ đó ở T03 là hai bước cần được thử riêng. Cần tắt WebGL trong trình duyệt để kiểm tra khả năng nộp và truy cập kết quả qua radio.
- **Còn chờ nhóm**. Tích hợp hai phần còn thiếu vào nhánh dùng chung, chạy lại các ca T03 và kiểm tra thay phiên bản GLB khi còn lượt làm đang mở. Chưa thử trên thiết bị di động thật.
## 2026-12-20 · Hoàn thiện luồng trắc nghiệm định vị 3D

- **Công cụ**. Codex, Git, Node.js, Edge và Playwright, dùng đặc tả `anatomar-design` và quy trình `web-ui-qa`.
- **Prompt chính**. Sửa các điểm thiếu trong luồng soạn câu hỏi định vị 3D và tự commit vào đúng nhánh.
- **Phần AI thực hiện**. Hợp nhất `origin/dev` vào `feature/quiz-3d-model` tại `7e98ed7`, giữ các mục báo cáo từ cả hai nhánh. Hoàn thiện chọn cấu trúc trực tiếp ở T03 cùng radio dự phòng, chọn và lưu đúng bộ GLB đã duyệt cho từng câu. A05 xem đúng mô hình và đáp án trước khi duyệt. S04 và S06 dùng lại bộ đã chọn. Đề cũ đối chiếu theo ID cấu trúc, còn phạm vi của đề phải phù hợp với quyền của bài học và bộ GLB.
- **Phần nhóm tự sửa**. Nhóm yêu cầu sửa luồng và tự commit trên nhánh tính năng. Chưa ghi nhận chỉnh sửa mã thủ công của nhóm trong lượt này.
- **Cách kiểm chứng**. `node --check` đạt cho 38 tệp JavaScript. Kiểm tra dữ liệu xác nhận đề Tim cũ vẫn chọn mẫu gốc, bộ đang chờ hoặc sai phạm vi bị loại và A05 tìm được bộ đã xuất bản. Playwright trên Edge đạt 18/18 ca, gồm chọn trực tiếp, T03 và A05 xem trước, duyệt bộ GLB Tụy và bộ Tim theo lớp, làm bài và chấm điểm, radio dự phòng cho giảng viên và sinh viên khi tắt WebGL.
- **Điều học được**. Một cơ quan có thể có nhiều bộ mô hình. Cần lưu lựa chọn của câu hỏi để lúc duyệt và lúc làm bài cùng dùng một bộ, đồng thời kiểm tra quyền của bộ GLB theo phạm vi của đề.
- **Còn chờ nhóm**. Duyệt thay đổi trước khi đưa vào nhánh dùng chung và kiểm tra lại trên thiết bị di động thật.

## 2026-12-24 · Hợp nhất toàn bộ nhánh tính năng ổn định vào `dev`

- **Công cụ**. Antigravity, Git, PowerShell và Node.js.
- **Prompt chính**. Xem xét merge hết các nhánh ngoài vào `dev` và commit bằng tiếng Việt.
- **Phần AI sinh**. Lần lượt hợp nhất 3 nhánh chứa thay đổi chưa có trên `dev` với commit tiếng Việt:
  1. `08b3a46` — `feature/database-api-integration` (Supabase Cloud-first, migrations `0001`–`0005`, seed 537 dòng, tầng `js/services/`, huy hiệu 4 trạng thái, tài khoản demo giàu dữ liệu nhất).
  2. `2389d8e` — `origin/fix/anatomar-inline-css` (bao gồm toàn bộ 15 commit nguồn RAG từ `origin/feat/rag-chatbot-integration` + commit `0107124` dọn CSS nội tuyến). Giải quyết 3 xung đột nhẹ: giữ `data-home-systems` trong `index.html`, giữ cả chốt bảo mật `check(...)` lẫn `clearRagChatStorage()` trong `js/api.js`, và giữ nối tiếp hai phía trong `docs/ai-usage-report.md`.
  3. `36290a8` — `feature/quiz-3d-model` (tính năng trắc nghiệm định vị 3D cho tim trên T03/A05/S04/S06). Chỉ xung đột append-only ở `docs/ai-usage-report.md`, toàn bộ mã nguồn tự hợp nhất sạch.
  - **Bỏ qua có chủ đích**: `origin/fix/data-consistency` (đã cherry-pick vào `dev` tại `cd33266`), `origin/feature/svg-atlas-redesign` (tụt hậu 89 commit, đã khôi phục riêng `docs/anatomy-audit.md`), và `backup/dev-before-sync` (nhánh sao lưu).
- **Phần nhóm tự sửa**. Người dùng yêu cầu rà soát và merge toàn bộ nhánh ngoài vào `dev`.
- **Cách kiểm chứng**. Trên `dev` (`36290a8`): `node --check` đạt **53/53 PASS (0 FAIL)**; `db.json` hợp lệ; `node scripts/db/test-cloud-integration.mjs` đạt **7/7 PASS** trên live Supabase Cloud; `node scripts/db/test-services.mjs` đạt **25/25 PASS**; xác nhận đủ 17 tệp `rag/app/` + `css/rag-chatbot.css` + `js/modules/rag-chatbot.js` trên `dev`.
- **Điều học được**. Hợp nhất tuần tự với `--no-ff --no-commit` giúp bảo toàn cả chốt bảo mật `js/api.js` lẫn logic `clearRagChatStorage()` của RAG mà không làm mất dữ liệu hay lịch sử.
- **Còn chờ nhóm**. Kiểm tra trực quan trên trình duyệt (đặc biệt luồng RAG chatbot, trắc nghiệm định vị 3D và trạng thái Supabase Cloud), sau đó `git push origin dev` khi sẵn sàng.

## 2026-12-28 · Visitor Final Validation và Authentication/Role Guard

- **Công cụ**. Codex, Git và PowerShell. Máy hiện tại không chạy được Node.js hoặc Python; không có trình duyệt/runtime khả dụng trong phiên này.
- **Prompt chính**. Audit cuối các luồng Visitor Home, Body Systems, 3D Model, Topic Suggestion, Authentication, Role Guard, điều hướng chéo, dữ liệu/tài nguyên và accessibility cơ bản; chỉ sửa trong phạm vi Visitor/Auth.
- **Phần AI thực hiện**. Fetch và pull `origin/dev`, tạo branch `fix/visitor-final-validation`. Audit Home → hệ cơ quan → mẫu 3D, Home → đề xuất → tra cứu trạng thái, và Guest → Login → protected route → Logout. Rà soát `site-shell.js`, `role-entry.js`, `role-ui.js`, `auth.js`, `visitor-entry.js`, `role-viewer.js`, `api.js` cùng route Student/Teacher/Admin. Không phát hiện lỗi Visitor/Auth có thể sửa độc lập mà vẫn giữ hợp đồng dữ liệu hiện tại; không thay đổi mã sản phẩm. Ghi nhận P03 khi chạy Cloud hiện trả lỗi 501 có chủ đích trong `submitPublicSuggestion`; schema/RLS/service hiện có không cung cấp tra cứu công khai theo tracking code. Không thêm backend/schema hoặc lưu cục bộ lệch khỏi nguồn Admin.
- **Phần nhóm tự sửa**. Chưa có chỉnh sửa thủ công do nhóm trong lượt audit này.
- **Cách kiểm chứng**. PowerShell `ConvertFrom-Json` đọc được `db.json` (24 mảng cấp cao nhất), quét ID không thấy trùng; quét link/asset tĩnh trong HTML không có đích thiếu; đường dẫn `path`/`poster` trong `db.json` không có asset thiếu; import tương đối tĩnh trong JavaScript không thiếu; không thấy `href="#"`; rà được 26 khai báo protected route; `git diff --check` đạt. Chưa chạy JavaScript syntax check, login/role test, browser, responsive ở 360/390/768/1024/1280/1440px, bàn phím hoặc WebGL vì không có Node.js/trình duyệt/runtime khả dụng.
- **Điều học được**. Guard được kiểm tra ở bước lấy session theo role trước khi render role page; shell xử lý session chung và kiểm tra lại khi trang khôi phục từ BFCache. Muốn hoàn tất submit/tra cứu Visitor trên Cloud cần hợp đồng tra cứu công khai an toàn mà hệ thống hiện chưa có.
- **Còn chờ nhóm**. Cần chốt endpoint/luồng lưu và tra cứu P03 phù hợp chính sách bảo mật hiện có, sau đó kiểm thử P03 trên Cloud và chạy lại các luồng, viewport cùng WebGL trên trình duyệt thật.

## 2026-12-28 · Kiểm tra runtime bổ sung Visitor/Auth

- **Công cụ**. Codex, PowerShell, Git và Node.js v26.15.1. `python --version` và `py --version` đều không chạy được trong môi trường hiện tại. Không có `package.json`; không có công cụ browser automation khả dụng. Local TCP bị môi trường chặn (`EACCES`), nên không thể khởi chạy server/HTTP smoke test.
- **Prompt chính**. Tiếp tục kiểm tra runtime Home, Body Systems, model viewer, Topic Suggestion, Authentication và Role Guard trên branch `fix/visitor-final-validation`.
- **Phần AI thực hiện**. Chạy `node --check` trên 53 file JS; đọc `db.json` bằng JSON parser; chạy `scripts/db/test-services.mjs`; kiểm tra auth/role guard bằng Node harness (đủ Student/Teacher/Admin, role mismatch/role không hợp lệ, user không tồn tại, session hết hạn); rà luồng khóa submit đề xuất, Retry và loại bỏ request model cũ; kiểm tra route và tài nguyên tĩnh trong HTML. Thử smoke HTTP qua server Node cục bộ nhưng bị loopback chặn. Không sửa mã sản phẩm vì chưa tái hiện lỗi thuộc phạm vi Visitor/Auth.
- **Phần nhóm tự sửa**. Không có sửa code thủ công trong lượt này.
- **Cách kiểm chứng**. Syntax JavaScript **53/53 đạt**; service tests **25/25 đạt**; harness auth/guard đạt role matrix Student/Teacher/Admin, 401, 403 và session hết hạn; 9 trang/entry route Visitor/Auth và vai trò tồn tại, tham chiếu tĩnh không thiếu, không có `href="#"`; `db.json` parse hợp lệ với 26 collection cấp cao nhất. `git diff --check` được chạy lại sau mục báo cáo này. `scripts/db/verify-seed.mjs` có **1 lỗi dữ liệu ngoài phạm vi**: `content_versions` có 36 dòng trong seed SQL và 37 trong `db.json`; kiểm tra này vẫn đạt core-table parity. HTTP smoke test không chạy được do TCP loopback bị chặn; không kiểm tra UI trực quan.
- **Điều học được**. Có thể kiểm chứng service/auth logic bằng Node dù Python không khả dụng; xác nhận visitor submit có cờ chống submit đồng thời và viewer kiểm tra request còn hiện hành. Static test và service harness không thay thế kiểm tra browser/WebGL hoặc luồng Cloud thực.
- **Còn chờ nhóm**. Chạy browser automation và viewport/WebGL trên máy có browser; kiểm tra submit/tra cứu Topic Suggestion với endpoint Cloud phù hợp; rà và quyết định xử lý chênh lệch `content_versions` bằng kiểm tra dữ liệu riêng.

## 2026-12-28 · Hoàn thiện khu vực Quản trị viên

- **Công cụ**. Codex, skill `anatomar-design`, Git, PowerShell và Node.js v26.15.1. Repository không có `package.json`; không có browser automation khả dụng và loopback bị chặn nên không chạy được trình duyệt/server HTTP.
- **Prompt chính**. Hoàn thiện A01–A06 trên branch `feature/admin-complete`, giữ kiến trúc HTML/CSS/ES modules và mock API hiện tại; kiểm tra an toàn dữ liệu, authorization, responsive và thao tác quản trị.
- **Phần AI thực hiện**. Cập nhật Dashboard để lấy thêm số tài nguyên thư viện; lọc và báo số bản ghi user sai cấu trúc; siết validation create/update user, body system, subdivision, asset, public settings và proposal; từ chối ID cập nhật không tồn tại; thêm liên kết asset–cơ quan cùng metadata poster, URL giấy phép và ghi chú xử lý nguồn; giữ guard Admin và quy tắc khóa tài khoản Admin mẫu. Các trang User, Body Systems, Model Library, Review Queue và Settings sẵn có đã được rà soát và giữ luồng hiện tại.
- **Phần nhóm tự sửa**. Không có sửa code thủ công do nhóm trong lượt này.
- **Cách kiểm chứng**. `node --check` đạt **53/53** file; `node scripts/db/test-services.mjs` đạt **25/25**; Node harness xác nhận snapshot và bản ghi malformed, CRUD/ID thiếu, URL HTTPS, liên kết cơ quan, metadata tài nguyên, bảo vệ Admin, cấu hình lỗi và proposal không thể review hai lần; `db.json` parse hợp lệ; 6 route Admin có guard metadata, tham chiếu HTML không thiếu và không có `href="#"`. `git diff --check` được chạy trước commit. `scripts/db/verify-seed.mjs` vẫn báo lệch ngoài phạm vi: `content_versions` có 36 dòng trong `seed.sql` và 37 trong `db.json`; không chỉnh seed. Chưa kiểm tra UI/browser/responsive do môi trường không có công cụ và chặn loopback.
- **Điều học được**. Validation trong mock API là lớp bảo vệ chính cho dữ liệu form; snapshot cần lọc record trước khi render để lỗi một user không làm hỏng cả khu vực Admin. Tham chiếu asset nên được kiểm tra với danh mục cơ quan đang hoạt động.
- **Còn chờ nhóm**. Chạy kiểm tra trực quan và bàn phím trên browser ở kích thước desktop/mobile; rà riêng chênh lệch `content_versions` trước khi quyết định cập nhật dữ liệu.

## 2026-12-28 · Rà soát sau tích hợp Admin trên `dev`

- **Công cụ**. Codex, PowerShell, Git và Node.js v26.15.1. Không có `package.json` hoặc browser automation; kết nối local loopback bị chặn trong lần kiểm tra trước nên không xác nhận UI qua HTTP.
- **Prompt chính**. Xác nhận commit Admin đã tích hợp trên `dev`, rà diff Admin và kiểm tra regression Visitor/Auth/Role Guard ở mức code/data; không mở rộng tính năng.
- **Phần AI thực hiện**. Xác nhận `git pull --ff-only origin dev` không có cập nhật mới và commit `6585af1` đứng ngay trên `dev`; đối chiếu `js/api.js`, `js/modules/admin-data.js`, `js/modules/admin-pages.js` cùng thay đổi báo cáo. Chạy harness Admin, Visitor catalog/suggestion và role matrix sau khi tích hợp; không phát hiện regression trực tiếp, không sửa code.
- **Phần nhóm tự sửa**. Không có thay đổi thủ công trong lượt rà soát.
- **Cách kiểm chứng**. `node --check` đạt **53/53**; `node scripts/db/test-services.mjs` đạt **25/25**; harness Admin/Visitor/Auth đạt; `db.json` parse được với 26 key cấp cao nhất; route Admin, guard metadata, import tương đối và asset/poster cục bộ được kiểm tra; không có `href="#"`, TODO hoặc Coming soon trong phạm vi Admin; `git diff --check` đạt. `node scripts/db/verify-seed.mjs` có một lỗi parity đã tồn tại ngoài diff Admin: `content_versions` là 36 dòng ở `seed.sql`, 37 trong `db.json`; commit Admin không sửa hai file này.
- **Điều học được**. Kiểm tra data/service xác nhận logic, route guard và regression API; trạng thái loading/WebGL/layout vẫn cần kiểm tra trực quan trong browser.
- **Còn chờ nhóm**. Chạy browser/responsive/WebGL khi có browser automation và xem xét riêng chênh lệch `content_versions`; không xử lý trong lượt này.
\n

## 2026-12-28 · Hoàn thiện và nghiệm thu AnatomAR theo đề CSE122

- **Công cụ**. Codex, Gemini qua Edge, Git, GitHub, Playwright, axe-core, Node.js và Python.
- **Prompt chính của nhóm**. Dùng tệp “MASTER PROMPT — HOÀN THIỆN, KIỂM THỬ VÀ TRIỂN KHAI ANATOMYAR”. Codex làm Tech Lead điều phối và nghiệm thu, Gemini rà soát song song. Đọc đề trong `.agents/skills/AnatomAR-project-requirements.md`, đối chiếu repository và Gemini, sửa lỗi theo ưu tiên P0/P1, chạy kiểm thử theo vai trò và viewport, commit tiếng Việt, hợp nhất các nhánh đủ điều kiện, deploy và kiểm chứng trên `vtkh.cloud`. Duy trì ma trận yêu cầu, backlog, trạng thái nhánh và bằng chứng để tiếp tục sau gián đoạn.
- **Phần AI thực hiện**. Codex tái hiện lỗi đăng nhập demo trên website, sửa thiết lập bản demo, bỏ nạp lặp cấu hình ES module, sửa điểm nhận focus của liên kết bỏ qua điều hướng, đồng bộ seed với câu hỏi định vị 3D, khôi phục lối đề xuất cơ quan mới và giữ query/fragment khi chuyển từ T02/T06. Tạo kiểm thử trình duyệt, ma trận và bảng công việc. Gemini rà luồng giảng viên, nêu các ca phân biệt lỗi điều hướng và lỗi dữ liệu, soạn phần bàn giao QA-02 bên dưới. Patch trong cuộc chia sẻ Gemini đề xuất trộn người dùng Cloud với dữ liệu demo. Codex chọn Local Demo riêng cho bản đồ án để quy trình ghi và đọc nhất quán theo chế độ.
- **Phần nhóm tự sửa**. Nhóm cung cấp đề bài, prompt điều phối, URL triển khai và cuộc trò chuyện Gemini. Chưa có thay đổi thủ công mới được xác minh trong lượt này. Các mục đã có ở cuối báo cáo cục bộ được giữ nguyên.
- **Cách kiểm chứng**. Playwright/Edge chạy các luồng Khách, Sinh viên, Giảng viên và Quản trị viên trong context mới theo từng ca. Chạy test dịch vụ, kiểm tra seed, kiểm tra cú pháp và quét axe trên mẫu giao diện. Đã hợp nhất PR #8–#11, triển khai GitHub Pages hai lần và đối chiếu bản mới `1bb74ea` với `main` `cacd3f0`. Bổ sung giới hạn chờ, cho phép thử lại khi tải dữ liệu mẫu và kiểm tra lỗi mạng mô phỏng trên HTTPS. Kết quả và giới hạn ghi trong [báo cáo QA](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/blob/main/docs/qa-report.md) và [bảng đối chiếu](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/blob/main/docs/nghiem-thu-cse122.md).
- **Điều học được**. Badge Supabase có thể hiện kết nối thành công khi danh mục công khai tải được, trong khi tài khoản và dữ liệu nghiệp vụ mẫu vẫn chưa dùng được. Kiểm thử redirect cần kiểm tra cả tham số, dữ liệu giữ sau lần lưu và quyền của vai trò tại trang đích.
- **Còn chờ nhóm**. Liên kết Trello, OBS của từng màn hình, đối chiếu với các frame Figma đã duyệt và xác nhận quy mô nhóm, nguồn và giấy phép của các tài nguyên đang chờ.

### QA-02 · Bàn giao của Gemini, được Codex đối chiếu

- **Công cụ**. Gemini trong [phiên QA-02](https://gemini.google.com/app/bdfc59c096b36d27).
- **Prompt chính, vòng 1**.

  > Nhiệm vụ QA-02 cho AnatomAR/CSE122, chỉ review đọc nguồn công khai, không ghi GitHub, không cần quyền hoặc dữ liệu riêng. Repo https://github.com/khanhhuyen-ops/cse122-anatomar-team404 (ưu tiên nhánh dev công khai). Đối chiếu .agents/skills/AnatomAR-project-requirements.md §08–09 và design/screen-list.md. Phạm vi: luồng giảng viên quản lý lớp, CRUD soạn quiz/flashcard, giao bài và theo dõi tiến độ; đọc pages/teacher-*.html và các module teacher-pages, assignment-pages, role-assignments. Trả về tối đa 5 thiếu sót cụ thể có đường dẫn file/dòng hoặc đoạn code quan sát được, độ ưu tiên, điều kiện kỳ vọng, 5–8 bước/case Playwright nghiệm thu, kèm những điểm không kiểm chứng được. Không áp dụng patch, không làm xác thực/API vì Codex làm phần đó. Nếu không đọc được nguồn, ghi rõ và chỉ tạo checklist kiểm thử dựa theo đề.

- **Prompt chính, vòng 2**.

  > QA-02 vòng 2. Hãy rà chính xác từ trích đoạn dưới, không cần GitHub. Đề §08: teacher-anatomy-manage.html C/R/U/D (lưu trữ) thêm/sửa cơ quan, gán vào hệ trên SVG; teacher-visual-builder.html C/R/U/D ghép sơ đồ/mô hình; teacher-quiz-builder.html C/R/U; teacher-student-progress.html R. §09 yêu cầu tệp đúng tên, điều hướng, tải/rỗng/lỗi, responsive, kiểm tra hợp lệ, mock JSON. Thiết kế: T02 và T06 là URL tương thích chuyển đến T05 (Biên soạn Atlas); T05 có biên soạn lý thuyết/SVG/GLB, lưu trữ. T07 tạo/sửa/lưu trữ lớp, T08 flashcards, T10 giao bài. Mã hiện tại ở role-entry.js: `if (["teacher-anatomy-manage", "teacher-organ-editor"].includes(page)) { location.replace("teacher-visual-builder.html" + location.search); } else { /* xác định vai trò và mount */ }`. Trả lời ngắn: cách xác minh redirect T02 thực sự đáp ứng CRUD đầu-cuối, 2–3 case biên phân biệt lỗi dữ liệu với lỗi điều hướng, và tiêu chí chấp nhận trên 360px. Chỉ nêu kết luận có thể suy ra từ trích đoạn.

- **Phần AI thực hiện**. Gemini báo không đọc được repository ở vòng 1. Vòng 2 dùng trích đoạn đặc tả và mã để phân tích đường dẫn cũ, mất fragment, dữ liệu rỗng và biểu mẫu ở 360px. Gemini trả lại bản ghi Markdown. Codex đối chiếu bản ghi, sửa mô tả người cung cấp trích đoạn và nối các nhận xét với ca browser đã chạy.
- **Phần nhóm tự sửa**. Nhóm cung cấp chỉ dẫn phối hợp và tiêu chí của đề. Phần phân tích tĩnh và ca Playwright thuộc lượt AI này.
- **Cách kiểm chứng**. Gemini thực hiện phân tích tĩnh. Codex kiểm tra chuyển hướng giữ `system`, `organ` và fragment. Ca `teacher_new_organ` thực hiện từ mở T02 ở 360px đến lưu, gửi duyệt và thấy cơ quan trong danh mục sau khi quản trị viên duyệt.
- **Điều học được**. Chuyển hướng đúng trang và giữ định danh là hai điều kiện khác nhau. Dữ liệu nháp chưa được duyệt cần mở lại được ngay cả khi chưa có `organId`.
- **Còn chờ nhóm**. Xác nhận các thao tác T02/T05 trong video OBS, kiểm tra tải GLB, hotspot SVG và lưu trữ đầy đủ theo bảng nghiệm thu.

## 2026-12-28 · Kết nối thư viện tài nguyên với Supabase và Cloudflare R2

- **Công cụ**. Codex, Git, PostgreSQL, Deno, Node.js và Playwright/Edge. Đối chiếu tài liệu chính thức của Supabase và Cloudflare.
- **Prompt chính của nhóm**. Tệp “MASTER PROMPT: Nối Database (Supabase) & Lưu trữ Bảo mật (Cloudflare R2) cho Các Trang Quản lý Tài nguyên — AnatomAR”. Tạo nhánh riêng, audit các trang quản lý và schema trước khi viết code, thêm `resources` và RLS, dùng Supabase Auth để phân quyền thao tác qua Edge Function. Ký URL PUT trong 300 giây từ server, tải trực tiếp lên R2, chỉ báo thành công khi R2 và Postgres xác nhận. Dọn object khi ghi thất bại, khi thay hoặc xóa tệp. Giữ tài nguyên mẫu `assets/`, ghi hướng dẫn triển khai và kiểm tra bốn ca tải GLB, quyền sinh viên, sai định dạng hoặc quá dung lượng và xóa tệp.
- **Phần AI thực hiện**. Codex triển khai migration, Edge Function, luồng quản lý T05/T09/A04 và đọc tài nguyên tại S03. Dùng thông tin xác thực R2 tạm thời theo từng object để giữ mã Access Key dài hạn ở server. Thêm kiểm tra quyền sở hữu, phiên bản bản ghi và hàng đợi dọn theo giao dịch. Soạn hướng dẫn CORS, secrets, lịch dọn và nghiệm thu.
- **Phần nhóm tự sửa**. Nhóm cung cấp prompt và tiêu chí demo. Chưa có thay đổi code thủ công của nhóm được kiểm chứng trong lượt này.
- **Cách kiểm chứng**. Chạy migration và test RLS trên PostgreSQL cục bộ, nhập 10 metadata mẫu, chạy hai ca Deno và 25 ca dịch vụ Node.js. Playwright kiểm tra Cloud bằng Supabase/R2 mô phỏng ở các phiên giảng viên, sinh viên và quản trị viên, có xem GLB bằng WebGL. Hồi quy Local Demo đạt 20/20. Đã gửi truy vấn đọc tới Supabase của dự án để xác nhận danh mục hiện có và trạng thái triển khai bảng/function. [Bằng chứng QA](qa-report.md#thư-viện-tài-nguyên-cloud)
- **Điều học được**. URL S3 ký sẵn chứa mã Access Key dùng để ký. Thông tin xác thực tạm thời theo từng object giữ mã khóa cha ở server. Xóa object trong khi URL PUT còn hạn có thể cho phép dùng URL đó ghi lại object. Hàng đợi giữ yêu cầu dọn tới khi hết hạn.
- **Còn chờ nhóm**. Cấp quyền trên Supabase và cấu hình bucket R2 thử nghiệm, tạo tài khoản theo vai trò, áp dụng migration, triển khai function và chạy đủ ca trên dịch vụ thật trước buổi demo.

## 2026-12-28 · Thiết lập môi trường tài nguyên Cloud

- **Công cụ**. Codex, Edge, Supabase CLI, GitHub CLI và Python.
- **Prompt chính của nhóm**. Thiết lập tài nguyên Cloud cho AnatomAR trên dịch vụ thực tế, thao tác trực tiếp và yêu cầu người dùng hỗ trợ khi gặp bước đăng nhập.
- **Phần AI thực hiện**. Đẩy nhánh tính năng lên GitHub. Đối chiếu lịch sử migration Supabase, chạy dry run, áp dụng đúng migration tài nguyên, triển khai Edge Function và tạo hai tài khoản thử nghiệm theo vai trò. Mở trang R2 của tài khoản Cloudflare quản lý tên miền demo.
- **Phần nhóm tự sửa**. Người dùng xác thực Supabase CLI và đăng nhập Cloudflare. Bước kích hoạt R2 yêu cầu chủ tài khoản xác nhận thanh toán theo mức sử dụng.
- **Cách kiểm chứng**. Đọc lại trạng thái Edge và migration trên Supabase, xác nhận 10 tài nguyên công bố và RLS. Gọi API bằng phiên giảng viên và sinh viên thật để kiểm tra quyền đọc và ghi, quyền xin URL và lỗi định dạng hoặc dung lượng. [Bằng chứng QA](qa-report.md#kiểm-tra-trên-supabase-của-dự-án)
- **Điều học được**. Dự án đã có lịch sử migration theo timestamp, nên cần đối chiếu bản ghi hosted và dry run trước khi áp dụng migration mới.
- **Còn chờ nhóm**. Hoàn tất kích hoạt R2. Sau đó cấu hình bucket, secrets và lịch dọn, thử tải và xóa tệp thật, tích hợp bản Cloud vào website demo.

## 2026-12-28 · Tiếp tục triển khai thư viện tài nguyên Cloud

- **Công cụ**. Codex, Edge, Supabase CLI, GitHub CLI, Deno, Node.js và Python.
- **Phần AI thực hiện**. Tạo bucket R2 riêng tư, cấu hình CORS, dùng khóa S3 giới hạn theo bucket cho URL ký, và đặt lịch dọn tệp qua Supabase Cron. Chuẩn bị và kiểm tra bản phát hành website trên nhánh `dev`.
- **Phần nhóm thực hiện**. Nhóm kích hoạt R2 cho tài khoản Cloudflare.
- **Cách kiểm chứng**. Hai tài khoản Auth thật chạy luồng tải, công bố, tải từ phiên riêng, thay và xóa GLB. Kiểm tra CORS, từ chối GET thiếu chữ ký và chặn ghi đè HTTP 412. Cron nhận HTTP 200 từ Edge Function. [Bằng chứng kiểm thử](qa-report.md#kiểm-tra-trực-tiếp-cloudflare-r2)
- **Điều học được**. URL ký S3 dùng được với khóa riêng cho bucket. Có thể kiểm tra thực tế tính bất biến của object và tách quyền của bộ lập lịch khỏi quyền service-role.

## 2026-12-29 · Di trú dữ liệu nghiệp vụ AnatomAR lên Cloud

- **Công cụ**. Codex, Gemini, Supabase CLI, GitHub CLI, Playwright/Edge, PostgreSQL, Node.js và pytest.
- **Prompt chính của nhóm**. Tiếp tục triển khai dữ liệu AnatomAR trên dịch vụ quản lý. Dùng Supabase cho dữ liệu và quyền nghiệp vụ, R2 cho học liệu dung lượng lớn, khảo sát backend lưu trữ RAG. Kiểm thử trên dữ liệu và tài khoản thật trước khi xác nhận phát hành.
- **Phần AI thực hiện**. Sao lưu dữ liệu nghiệp vụ, thiết kế RPC và giao diện lớp Cloud, kiểm tra quyền theo vai trò, bổ sung điều kiện backend RAG và gỡ liên kết phát hành của bản giáo trình cục bộ. Gemini đối chiếu tiêu chí kiểm định định dạng, nguồn, ID, phân quyền và phục hồi khi chuyển mô hình sang R2.
- **Phần nhóm thực hiện**. Nhóm quyết định giữ giáo trình và dữ liệu dẫn xuất trên máy trong khi xác nhận quyền sử dụng. Nhóm đã cấu hình quyền truy cập các dịch vụ từ đợt triển khai trước.
- **Cách kiểm chứng**. Dùng hai phiên trình duyệt gọi Supabase production, kiểm tra ghi và đọc lại lớp, bài giao và điểm. Chạy đối chứng RLS/RPC, hồi quy Local Demo, xác minh seed và các ca offline cho RAG. [Kết quả kiểm thử](qa-report.md#lớp-học-cloud-và-giáo-trình-cục-bộ)
- **Điều học được**. Chấm điểm trong transaction phía máy chủ bảo vệ đáp án và giúp lượt nộp lại trả kết quả gốc. Phiên riêng của hai vai trò phát hiện lỗi đồng bộ mà kiểm thử chung một hồ sơ trình duyệt dễ bỏ sót.
- **Còn chờ nhóm**. Xác nhận quyền với giáo trình, mesh chưa rõ nguồn và xử lý các bản phát hành lịch sử nếu cần. Theo dõi chức năng chưa di trú và chuẩn bị bước kiểm thử với tài khoản giảng viên trình diễn. [Bảng công việc Cloud](cloud-migration-board.md)

### Kiểm tra sau phát hành và mở rộng tiến độ học

- **Phần AI thực hiện**. Codex triển khai Tim/Tụy qua Edge lên R2, giữ ID và kiểm tra từ hai vai trò. Bổ sung thao tác đánh dấu cơ quan đã thuộc trên S03 và thống kê tiến độ S01 lưu trong Supabase.
- **Cách kiểm chứng**. Đối chiếu SHA-256 sau khi tải và kiểm tra quyền đọc, CORS, WebGL trên website. Kiểm tra trạng thái học trên hai phiên trình duyệt riêng và kiểm thử SQL với hai sinh viên, khách chưa đăng nhập và giảng viên. [Bằng chứng](qa-report.md#nghiệm-thu-website-và-học-liệu-r2)
- **Điều học được**. Giữ nguyên ID tài nguyên cho phép đổi kho tệp mà vẫn dùng các tham chiếu hiện có. Phải kiểm tra tiến độ trên một phiên độc lập để xác nhận dữ liệu đã lưu phía máy chủ.

- **Đối chiếu cuối**. Gemini đề xuất kiểm tra lại SHA-256, URL hết hạn, nguồn học liệu và bằng chứng hai vai trò. Codex chạy các ca trên tên miền demo, xác nhận URL R2 cũ hết hạn và URL mới hoạt động, cập nhật ma trận và hợp nhất phiên bản mới.
- **Review RPC ghi nhớ**. Gemini rà luồng ghi trạng thái với hai phiên cùng đánh dấu một cơ quan và nêu các điều kiện về quyền, ràng buộc duy nhất và tính lũy đẳng. Codex đối chiếu migration và thử hai yêu cầu thật đồng thời trên Supabase, kiểm tra đúng một bản ghi và giữ nguyên thời điểm đánh dấu khi gọi lặp.

## 2026-12-29 · Di trú Atlas, AR, thẻ và quản trị

- **Công cụ**. Codex, Gemini, PostgreSQL, Supabase CLI, Cloudflare R2, GitHub CLI và Playwright/Edge.
- **Prompt chính của nhóm**. Tiếp tục chuyển dữ liệu Atlas, AR, thẻ và các màn quản trị còn dùng bản mô phỏng sang Supabase/R2. Hợp nhất, triển khai và kiểm thử trên website thật. Giáo trình vẫn giữ trên máy.
- **Phần AI thực hiện**. Codex phát triển Atlas dùng catalog Supabase và GLB R2, nối trình xem AR, chuyển các màn quản trị và luồng soạn/duyệt/ôn thẻ. Gemini phản biện về ghi đồng thời qua JSONB, kiểm tra phiên bản đang công bố và quyền đọc theo lớp. Codex đối chiếu nhận xét với tên cột, ràng buộc và dữ liệu của dự án trước khi áp dụng.
- **Phần nhóm thực hiện**. Nhóm quyết định tiếp tục giữ bản giáo trình và các tệp dẫn xuất trên máy. Các mô hình đưa lên R2 được chọn từ tài nguyên có điều kiện sử dụng đã đối chiếu.
- **Điều học được**. Có thể công bố riêng hai GLB được duyệt bằng danh sách phiên bản cho phép, đồng thời giữ tệp khác sau đăng nhập. Việc lưu một đánh giá theo từng thẻ trong transaction tránh ghi đè đánh giá của tab khác.
- **Cách kiểm chứng**. Chạy đối chứng SQL theo vai trò, hồi quy giao diện, kiểm thử ghi đồng thời với hai phiên Supabase production, đối chiếu checksum sau khi tải R2 và mở các luồng trên website thật. Tài khoản quản trị tạm và dữ liệu QA đã được dọn. [Bằng chứng](qa-report.md#atlas-ar-thẻ-và-quản-trị-cloud)
- **Còn chờ nhóm**. Kiểm thử camera AR trên thiết bị tương thích và xác nhận quyền dùng bộ GLB tách rời hoặc sơ đồ do nhóm cung cấp. Quy trình nhập thẻ hàng loạt, bài giao thẻ ghim phiên bản và quiz định vị nhiều mesh tiếp tục theo bảng việc Cloud.

## 2026-12-29 · Xử lý xung đột khi pull origin/dev

- **Công cụ**. Codex, Git, PowerShell và Node.js trên Windows.
- **Prompt chính**. Phân biệt khác biệt LF/CRLF với thay đổi logic trong `js/config.js` và `scripts/db/test-cloud-integration.mjs`, giữ các bản sửa hai phía, kiểm tra cú pháp và hoàn tất merge commit.
- **Phần AI thực hiện**. Giữ cách nạp classic script, endpoint và khóa publishable từ HEAD `c833814`. Áp dụng mặc định `local-demo` của `origin/dev` `d4198ad`, đồng bộ một dòng trong `js/services/config.js` để cấu hình thực tế khớp với bản công khai. Bài kiểm thử giữ import từ tầng dịch vụ của HEAD và bật Cloud tường minh theo origin/dev. Hai tệp có conflict được lưu bằng LF.
- **Phần nhóm tự sửa**. Nhóm đã chạy `git pull origin dev` và xác định hai tệp có conflict. Không có chỉnh sửa thủ công khác được ghi nhận trong lượt xử lý.
- **Cách kiểm chứng**. Đối chiếu ba bản trong index đều dùng LF và bản làm việc ban đầu dùng CRLF trên Windows. `node --check` đạt cho hai tệp xử lý và cấu hình dịch vụ. Kiểm tra nạp classic script và ghi đè chế độ Cloud đạt. Bộ dịch vụ đạt 25/25 ca. Bài tích hợp chạy trên Windows với Supabase thật, chỉ đọc, đạt 7/7 ca.
- **Điều học được**. Git đã chuẩn hóa xuống dòng trong index. Xung đột nằm ở cách nạp cấu hình và chế độ mặc định. Git tự gộp được tệp cấu hình dịch vụ nhưng cần đối chiếu hành vi với hai tệp bị xung đột.
- **Còn chờ nhóm**. Chưa chạy lại bộ kiểm thử trên Linux.

## 2026-12-29 · Mục 21 · Bàn giao dữ liệu Cloud cho AnatomAR

- **Công cụ**. Codex, PowerShell, Git, Node.js, Deno, PGlite, Playwright/Chromium, skill `anatomar-design` và skill `web-ui-qa`.
- **Prompt chính**. Tiếp quản dữ liệu Cloud AnatomAR, kiểm kê repo, bổ sung Supabase Auth, ngân hàng quiz, thẻ, bài tập, sơ đồ và media R2 cùng dữ liệu mẫu. Bảo toàn Local Demo và bàn giao cấu hình, migration, seed, kiểm thử.
- **Phần AI thực hiện**. Thêm migration 0013–0014, RPC soạn/giao/làm/chấm quiz và RLS giấu đáp án trước khi nộp. Viết script Auth/seed lặp lại được cho 16 bộ quiz/56 câu, 14 bộ thẻ/48 thẻ và 2 bài giao gốc, thêm 11 bộ quiz/12 câu, 11 thẻ, 2 bài giao Cloud và 9 kết quả mẫu. Tích hợp nút đổi nguồn, phiên đăng nhập Supabase, T03/S04/S06 và đường giao từ T10. Edge chỉ phát hành tệp có trong manifest và đối chiếu lại SHA-256. Sơ đồ lồng ngực dùng mục có ghi công riêng để giữ nguyên mục lưu trữ cũ.
- **Phần nhóm tự sửa**. Nhóm chọn kiểm thử cục bộ và nhận lệnh triển khai hosted để thực hiện sau. Chưa ghi nhận chỉnh sửa mã thủ công trong lượt này.
- **Cách kiểm chứng**. PostgreSQL cục bộ áp dụng 14 migration, chạy seed bổ sung hai lần và qua 5 bộ kiểm thử SQL. Node đạt 25/25 ca dịch vụ, kiểm tra seed nền và cú pháp JS. Deno kiểm tra kiểu Edge và đạt 2/2 ca, gồm từ chối SVG sai SHA-256. Dry run đối chiếu 10/10 tệp. Chromium đạt 17/17 ca Local Demo và 3/3 ca 3D bổ sung. Bộ 360 px đạt 7/7 với WebGL phần mềm và 7/7 khi tắt WebGL. Các ca Cloud dùng HTTP fixture. [Kết quả](qa-report.md#bàn-giao-quiz-cloud--kiểm-thử-cục-bộ)
- **Điều học được**. Giữ nguyên ID câu hỏi/vùng và ghim phiên bản cho phép thay nguồn dữ liệu mà vẫn chấm nhất quán. Các RPC đọc chỉ trả lựa chọn trong lượt làm. Kết quả là đường đọc riêng của chủ lượt, với giải thích và vị trí đáp án sau khi nộp.
- **Còn chờ nhóm**. Áp dụng migration/seed và deploy Edge lên dự án hosted, cấp mật khẩu demo và kiểm tra Auth/R2 với hai phiên thật. Lô R2 mới ưu tiên sơ đồ lồng ngực. Bài giao đọc/thẻ có metadata, còn luồng làm bài giao Cloud hiện dùng quiz. [Trình tự bàn giao](r2-supabase-setup.md#7-bàn-giao-ngân-hàng-quiz-và-seed-cloud)

## 2026-12-29 · Xác nhận trạng thái hai chế độ dữ liệu

- **Công cụ**. Codex, PowerShell, Git và Node.js.
- **Prompt chính**. Xác nhận hiện tại có thể dùng cả lựa chọn Bản Demo và Bản Cloud hay chưa.
- **Phần AI thực hiện**. Đối chiếu mặc định `local-demo` với kết quả kiểm thử cục bộ của luồng Cloud và trạng thái bàn giao hosted.
- **Phần nhóm tự sửa**. Nhóm hỏi lại phạm vi có thể sử dụng. Lượt này chỉ cập nhật nhật ký.
- **Cách kiểm chứng**. Cấu hình runtime trả `local-demo`. Đọc lại báo cáo QA về hồi quy Local Demo và giao diện Cloud dùng HTTP fixture. Kết quả triển khai hosted của lô mới vẫn chờ kiểm chứng.
- **Điều học được**. Nút chọn nguồn và ca giao diện Cloud chạy đạt tại máy là hai mốc riêng với việc dữ liệu mới đã có trên Supabase/R2 thật.
- **Còn chờ nhóm**. Áp dụng migration/seed, deploy Edge và kiểm tra Auth/R2 thật theo hướng dẫn bàn giao.

## 2026-12-29 · Mở rộng dữ liệu lớp Cloud mẫu

- **Công cụ**. Codex, Git, PowerShell, Node.js, PostgreSQL qua PGlite, Playwright và Chromium.
- **Prompt chính**. Mở rộng bản Cloud giả với khoảng 2–3 giảng viên, 3–5 lớp, nhiều sinh viên hơn và tiến độ đa dạng hơn.
- **Phần AI thực hiện**. Mở rộng seed thành 3 giảng viên, 5 lớp, 24 sinh viên, 35 lượt tham gia lớp và 15 bài giao. Sinh 45 lượt nộp có điểm từ 0 đến 100, 77 lượt tự luyện, 234 dấu ghi nhớ và 21 hồ sơ ôn thẻ. Chuẩn bị bản xem trước loopback dùng các RPC từ PostgreSQL cục bộ đã nạp seed.
- **Phần nhóm tự sửa**. Nhóm xác định quy mô dữ liệu và cho phép kiểm tra trên máy. Chưa ghi nhận chỉnh sửa mã thủ công trong lượt này.
- **Cách kiểm chứng**. Kiểm tra nâng cấp seed hai tài khoản và chạy lặp, giữ hạn nộp cũ và giữ dấu ghi nhớ đã sửa. Năm bộ SQL liên quan đạt. Auth fixture xác nhận tạo thêm 25 tài khoản, tái dùng khi chạy lặp và từ chối email trùng ngoài lô. Sáu phiên Chromium ở 360 px xác nhận lớp của từng giảng viên và các mức 4/6, 2/6, 0/3 bài đã nộp theo từng sinh viên mẫu. [QA dữ liệu lớp mẫu](qa-report.md#mở-rộng-dữ-liệu-lớp-cloud-mẫu)
- **Điều học được**. Điểm giả cần khớp với phương án đúng của bản câu hỏi ghim. Dùng cùng RPC khi xem thử giúp kiểm chứng cả dữ liệu và phạm vi quyền của từng vai trò.
- **Còn chờ nhóm**. Lô mở rộng đã sẵn sàng ở bản Cloud giả cục bộ. Nếu cần trình diễn hosted, nạp lô đã duyệt bằng quy trình seed Supabase.

## 2026-12-29 · Chuẩn bị gói RAG và chỉ mục trên R2

- **Công cụ**. Codex, PowerShell, Git, Python, FAISS, botocore, uv, Node.js và Playwright/Edge. Đọc tài liệu Hugging Face và Cloudflare. Dùng skill quản lý plugin, `anatomar-design` và `web-ui-qa`.
- **Prompt chính**. Tìm cách chạy RAG khi Render Free thiếu RAM. Xem xét Docker Spaces, chuẩn bị gói và kiểm thử cục bộ, hỗ trợ lưu chỉ mục trên R2 và cập nhật phạm vi kiến thức.
- **Phần AI thực hiện**. Đóng gói backend FastAPI dùng Torch CPU và model embedding đã ghim. Bổ sung phát hành R2 theo SHA-256, PUT có điều kiện, nạp bản đã chọn và kiểm tra checksum trước khi mở FAISS. Thêm chế độ ingest PDF ngoài giáo trình mặc định và kết nối nút hỏi đáp S01 với phiên Supabase.
- **Phần nhóm tự sửa**. Nhóm cung cấp kết quả thử Render, chọn bàn giao gói cục bộ và đề xuất dùng R2. Chưa ghi nhận phần sửa mã thủ công của nhóm trong lượt này.
- **Cách kiểm chứng**. 55/55 ca Python và 25/25 ca Node qua. Dùng CPU E5 và FAISS thật để thử hai bản chỉ mục tổng hợp và quay từ v2 về v1. R2, xác thực và câu trả lời Gemini dùng fixture. Edge đi qua 6 ca ở 360 px. Khởi động Uvicorn từ gói mã và giải bộ dependency Linux/Python 3.12. [Kết quả QA](qa-report.md#chỉ-mục-rag-trên-r2--kiểm-thử-cục-bộ)
- **Điều học được**. Mã SHA-256 của manifest vừa xác định bản cần dùng vừa ràng buộc nội dung. Có thể kiểm tra bản mới và quay về bản cũ bằng biến cấu hình, dùng lại ảnh Docker khi encoder vẫn cùng phiên bản.
- **Còn chờ nhóm**. Duyệt và chuẩn bị bộ tài liệu online, chọn nơi chạy Docker, cấu hình bucket và khóa, rồi kiểm tra R2, Supabase và Gemini trên dịch vụ thật.

## 2026-12-29 · Tổng hợp nơi lưu dữ liệu AnatomAR

- **Công cụ**. Codex, Git, PowerShell và Node.js.
- **Prompt chính**. Tổng kết các dữ liệu của AnatomAR đang được lưu như thế nào.
- **Phần AI thực hiện**. Đối chiếu dữ liệu mẫu và lưu trữ trình duyệt, Supabase Auth/Postgres, tệp học liệu R2 và chỉ mục RAG.
- **Phần nhóm tự sửa**. Nhóm yêu cầu tổng hợp hiện trạng. Lượt này chỉ bổ sung nhật ký.
- **Cách kiểm chứng**. Website trả `db.json` và cấu hình mặc định `local-demo`. Danh mục Atlas hosted đọc được. RPC ngân hàng quiz mới trả `404/PGRST202`, còn đường dẫn health RAG của website trả `404`. Đối chiếu các tệp R2 đã nghiệm thu và phần lưu phiên, dữ liệu demo, GLB demo trong mã nguồn.
- **Điều học được**. GitHub Pages phát hành giao diện và dữ liệu mẫu. Thay đổi trong Demo nằm trong trình duyệt. Dữ liệu dùng chung của Bản Cloud nằm trong Supabase, còn tệp đã đưa lên Cloud nằm ở R2.
- **Còn chờ nhóm**. Triển khai ngân hàng quiz mới, lô seed bổ sung và backend RAG với tài liệu đã duyệt theo các bước bàn giao.

## 2026-12-29 · Chế độ dùng trợ lý RAG

- **Công cụ**. Codex, PowerShell và cURL.
- **Prompt chính**. Xác nhận có cần dùng Bản Cloud mới hỏi được trợ lý RAG hay không.
- **Phần AI thực hiện**. Đối chiếu địa chỉ FastAPI cho localhost và điều kiện phiên Supabase của luồng hosted.
- **Phần nhóm tự sửa**. Chưa ghi nhận chỉnh sửa mã trong lượt hỏi đáp.
- **Cách kiểm chứng**. Mã trình duyệt chọn FastAPI local ở cổng 8000 khi chạy trên localhost. Nút RAG ở S01 Cloud yêu cầu phiên sinh viên và URL hosted đã cấu hình. Website hiện trả HTTP 404 cho đường dẫn health RAG.
- **Điều học được**. Bản Demo chạy được trợ lý với backend và chỉ mục cục bộ. Khi phục vụ RAG trên web theo phương án đã chuẩn bị, backend dùng phiên Supabase của sinh viên.
- **Còn chờ nhóm**. Triển khai backend, nạp bộ chỉ mục đã duyệt và kiểm thử luồng hỏi đáp hosted.

## 2026-12-29 · Triển khai RAG cho Bản Demo và Bản Cloud

- **Công cụ**. Codex, Git, Supabase CLI, GitHub Pages, Deno, PostgreSQL qua PGlite, Python, Node.js và Playwright/Edge. Đối chiếu đặc tả và luồng S01 với skill `anatomar-design` và `web-ui-qa`.
- **Prompt chính**. Triển khai để dùng được trợ lý RAG trên cả Bản Demo và Bản Cloud tại vtkh.cloud.
- **Phần AI thực hiện**. Tạo Edge Function `rag-api` đọc 221 mục danh mục giải phẫu công khai, truy xuất ngữ cảnh và gọi Gemini với nguồn có thể mở. Tách hạn mức hai chế độ trong PostgreSQL, xác minh phiên Cloud, kết nối giao diện và phát hành nhánh `dev` qua GitHub Pages.
- **Phần nhóm tự sửa**. Nhóm đăng nhập Supabase CLI bằng tài khoản có quyền triển khai dự án AnatomAR.
- **Cách kiểm chứng**. Deno đạt 5/5 ca, Python 55/55 và Node 25/25. Kiểm tra SQL cục bộ và quyền thực thi RPC hosted. API thật trả lời câu hỏi Demo, câu tiếp nối và câu hỏi bằng phiên Cloud, đồng thời từ chối câu ngoài phạm vi. Edge Chromium 390 × 844 trên website thật nhận HTTP 200 và thấy nguồn ở cả hai chế độ. Phiên Demo gửi yêu cầu công khai, phiên Cloud gửi token Supabase. Đăng xuất Cloud đóng trợ lý. Đã dọn tài khoản và hồ sơ kiểm thử. [Kết quả API](../qa-artifacts/rag-live-20261229/api.json) · [Kiểm tra website](../qa-artifacts/rag-live-20261229/browser.json)
- **Điều học được**. Backend Edge có thể đọc trực tiếp danh mục đã công bố, kiểm soát mức gọi Gemini và dùng chung cho hai chế độ. Nguồn câu trả lời online bám theo mục giải phẫu hiện có của AnatomAR.
- **Còn chờ nhóm**. Bổ sung và duyệt nguồn công khai khi mở rộng phạm vi kiến thức. Đo tải sử dụng trong lớp để điều chỉnh hạn mức.
