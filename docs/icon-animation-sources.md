# Nguồn icon và hoạt ảnh cho AnatomAR

Đối chiếu nguồn và giấy phép ngày 15/12/2026. Bộ tài nguyên gồm 36 SVG và ba hoạt ảnh MP4 dùng cho danh mục hệ cơ quan, trình xem Atlas và học liệu.

## Icon SVG

### Health Icons — 11 hệ cơ quan

Dùng bản outline 48 × 48 cho thẻ hệ cơ quan. Tên SVG khớp ID trong `db.json`. Các SVG được giữ nguyên nội dung và đặt tại [`assets/icons/body-systems/`](../assets/icons/body-systems/). Health Icons phát hành chúng theo CC0 1.0. [Giấy phép CC0](https://creativecommons.org/publicdomain/zero/1.0/) · [Tệp giấy phép đi kèm](../assets/icons/LICENSE-healthicons.txt) · [Thư mục SVG đã dùng trên GitHub](https://github.com/resolvetosavelives/healthicons/tree/df98bb14d121d5584aa8ea325785fe5fd3f213d9/public/icons/svg/outline/body)

| Hệ cơ quan | Tệp trong dự án | Tệp gốc của Health Icons |
| --- | --- | --- |
| Hệ da | [`integumentary.svg`](../assets/icons/body-systems/integumentary.svg) | `tissue.svg` · Mô |
| Hệ xương | [`skeletal.svg`](../assets/icons/body-systems/skeletal.svg) | `skeleton.svg` · Bộ xương |
| Hệ cơ | [`muscular.svg`](../assets/icons/body-systems/muscular.svg) | `arm.svg` · Cánh tay |
| Hệ thần kinh | [`nervous.svg`](../assets/icons/body-systems/nervous.svg) | `neurology.svg` · Não |
| Hệ nội tiết | [`endocrine.svg`](../assets/icons/body-systems/endocrine.svg) | `thyroid.svg` · Tuyến giáp |
| Hệ tuần hoàn | [`circulatory.svg`](../assets/icons/body-systems/circulatory.svg) | `heart-organ.svg` · Tim |
| Hệ bạch huyết và miễn dịch | [`lymphatic.svg`](../assets/icons/body-systems/lymphatic.svg) | `lymph-nodes.svg` · Hạch bạch huyết |
| Hệ hô hấp | [`respiratory.svg`](../assets/icons/body-systems/respiratory.svg) | `lungs.svg` · Phổi |
| Hệ tiêu hóa | [`digestive.svg`](../assets/icons/body-systems/digestive.svg) | `stomach.svg` · Dạ dày |
| Hệ tiết niệu | [`urinary.svg`](../assets/icons/body-systems/urinary.svg) | `kidneys.svg` · Thận |
| Hệ sinh dục | [`reproductive.svg`](../assets/icons/body-systems/reproductive.svg) | `female-reproductive_system.svg` · Hệ sinh dục nữ |

### Lucide — 25 icon điều khiển và điều hướng

Dùng SVG outline với `viewBox` 24 × 24 cho điều hướng, công cụ học tập và nút Atlas. Tệp tại [`assets/icons/interface/`](../assets/icons/interface/) giữ nguyên nội dung và tên upstream. Lucide dùng giấy phép ISC, kèm thông báo MIT cho các icon kế thừa từ Feather. Giữ tệp giấy phép khi phân phối. [Giấy phép chính thức](https://lucide.dev/license) · [Tệp giấy phép đi kèm](../assets/icons/LICENSE-lucide.txt) · [Thư mục SVG đã dùng trên GitHub](https://github.com/lucide-icons/lucide/tree/be85796d945d8cdbda1a65a811d5ed3fb1dc423f/icons)

| Vị trí sử dụng | Tên SVG |
| --- | --- |
| Điều hướng và tra cứu | `house`, `layers`, `book-open`, `menu`, `search` |
| Học liệu, lớp, tiến độ và quản lý | `files`, `clipboard-list`, `users-round`, `chart-column-increasing`, `box`, `bell`, `settings` |
| Thông tin và thao tác chung | `info`, `check`, `x` |
| Trình xem Atlas và điều khiển phát | `mouse-pointer-2`, `hand`, `zoom-in`, `zoom-out`, `rotate-ccw`, `maximize`, `eye`, `eye-off`, `play`, `pause` |

## Hoạt ảnh minh họa

Các tệp ở [`assets/animations/`](../assets/animations/) được chuyển từ GIF gốc sang MP4 (H.264, không có âm thanh). Khi chuyển đổi, phần trong suốt được ghép lên nền trắng và video có chiều ngang lẻ được thêm một cột nền trắng. Mỗi video có một ảnh xem trước WebP lấy từ khung đầu. Nhãn trong hình giữ nguyên theo bản gốc. Nguồn, tác giả, giấy phép và thông tin chuyển đổi được nhúng trong metadata của từng video.

| Tệp trong dự án | Dùng để quan sát | Tác giả | Giấy phép sử dụng | Nguồn gốc |
| --- | --- | --- | --- | --- |
| [`diaphragmatic-breathing.mp4`](../assets/animations/diaphragmatic-breathing.mp4) · 2,72 giây | Cơ hoành hạ xuống khi hít vào và nâng lên khi thở ra | John Pierce | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Diaphragmatic breathing.gif](https://commons.wikimedia.org/wiki/File:Diaphragmatic_breathing.gif) |
| [`peristalsis.mp4`](../assets/animations/peristalsis.mp4) · 13,70 giây | Sóng co cơ vòng đẩy viên thức ăn dọc ống tiêu hóa | Auawise | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Peristalsis.gif](https://commons.wikimedia.org/wiki/File:Peristalsis.gif) |
| [`action-potential-propagation.mp4`](../assets/animations/action-potential-propagation.mp4) · 12,76 giây | Điện thế hoạt động lan dọc sợi trục, thể hiện qua màng tế bào và đồ thị | John Schmidt (JWSchmidt) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Action potential propagation animation.gif](https://commons.wikimedia.org/wiki/File:Action_potential_propagation_animation.gif) |

Khi hiển thị hoặc phân phối video CC BY-SA, ghi tên tác giả, liên kết nguồn và giấy phép, cùng ghi chú chuyển GIF sang MP4. Nếu công bố bản phái sinh, dùng giấy phép tương thích với CC BY-SA 4.0. [Điều kiện CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

## Vị trí trên web

- Trang chủ, danh mục công khai và khu vực học tập dùng icon hệ cơ quan bên cạnh tên hệ. Thanh điều hướng và công cụ Atlas dùng icon Lucide kèm nhãn điều khiển.
- Ở P02 · Mô hình mẫu, mở Phổi, Dạ dày hoặc Não bộ rồi chọn «Xem hoạt ảnh». Trong khu vực sinh viên, chọn cơ quan tương ứng ở S02 hoặc mở tab «Video / Hoạt ảnh» ở S03. Video mặc định dừng và hiển thị ảnh xem trước, mô tả tiếng Việt và nguồn.
- A04 · Thư viện mô hình đã có ba mục loại **Video** với nguồn và giấy phép. T05 có thể chọn lại các tệp này từ thư viện khi biên soạn học liệu.

## Kiểm tra tệp

Microsoft Edge hiển thị toàn bộ 36 SVG và phát, tạm dừng, tua được cả ba MP4 khi kiểm tra các tệp trực tiếp. FFmpeg giải mã được từng video và đọc được metadata ghi nguồn, tác giả và giấy phép.

Sau khi tích hợp, Chrome kiểm tra icon ở Trang chủ, P01 và S01, công cụ của Atlas 3D, điều hướng Giảng viên và thư viện A04. Cả ba video phát, tạm dừng và tua được trên web, kể cả khi dùng máy chủ Python cục bộ không hỗ trợ tải từng đoạn. Ở 390 px và ở chế độ giảm chuyển động, video hiển thị ảnh xem trước và chờ người xem phát. Khi mô phỏng lỗi tải video, mô tả và nguồn vẫn hiển thị.
