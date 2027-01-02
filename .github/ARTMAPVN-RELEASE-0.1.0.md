# ArtmapVN 0.1.0 — Hanoi Offline Edition

**Bản đồ thật. Nét vẽ Việt.** Bản phát hành đầu tiên kết hợp bản đồ nghệ thuật, tìm địa danh tiếng Việt và định tuyến xe máy cục bộ.

## Chọn đúng gói tải
- **Windows x64:** tải `ArtmapVN-Hanoi-Windows-x64-v0.1.0.zip`, giải nén toàn bộ, mở thư mục ArtmapVN, nhấp đúp `START-ARTMAPVN.cmd`.
- **Linux x86_64:** tải `ArtmapVN-Hanoi-Linux-x64-v0.1.0.zip`, giải nén toàn bộ, chạy `sh START-ARTMAPVN.sh` trong thư mục ArtmapVN.

Lần đầu cần Internet để tải hai runtime chính thức, có kiểm tra SHA-256. Những lần sau dùng cache, bản đồ và tuyến đường cục bộ. Không cần tài khoản, API key, npm install. Windows cần Microsoft Visual C++ x64 runtime nếu chưa có; Linux cần các thư viện hệ thống OSRM tương thích. Đọc START-HERE.txt và RELEASE-START.md.

## Trải nghiệm
- Bảy phong cách từ dữ liệu địa lý thật qua Ezu/WASM: Atlas, Màu nước, Nét chì, In Riso, Kính màu, Sơn mài và Mực tàu.
- Tìm địa danh không dấu/có dấu, lưu điểm, lập hành trình; định tuyến xe máy trung tâm Hà Nội và màn hình chỉ dẫn từng bước ở khung điện thoại.
- Thử ngay: 40 Hai Bà Trưng → Đại học Giao thông vận tải (cổng 3 Cầu Giấy).
- Biến hành trình thành tác phẩm cá nhân và xuất PNG 1×/2×, có ghi công nguồn rõ ràng.

## Chất lượng & phạm vi
Hai gói Windows/Linux có đồ thị định tuyến native riêng, đã được kiểm thử giải nén sạch, chạy thật, tuyến đường 6,1 km / 11 bước và xuất tranh PNG trong Chromium. Đây là **ứng dụng desktop chạy trong trình duyệt cục bộ**, không phải APK/iOS và chưa thử GPS ngoài thực địa. Chỉ định tuyến xe máy trung tâm Hà Nội, không có giao thông trực tiếp, Street View, tự tính lại tuyến hay dẫn đường bằng giọng nói. GPS theo tuyến là tính năng thử nghiệm. Không thao tác điện thoại khi đang chạy xe; tuân theo biển báo và điều kiện thực tế.

Dữ liệu PMTiles Protomaps/OSM ngày 01/01/2027; nguồn PBF routing OSM/Geofabrik 31/12/2026. Dữ liệu địa lý ODbL, phần mềm MIT/Apache-2.0, ghi công nguồn và giấy phép kèm trong gói. Hai SHA-256 được cung cấp trong `SHA256SUMS.txt`.

**Phạm vi kiểm thử engine:** 11/12 job native R18 thành công; riêng job macOS bị runner GitHub hủy hai lần trước khi có log kiểm thử. Mã native và workflow engine không thay đổi so với R11 đã đạt 12/12. Chủ dự án đã chốt phát hành chỉ Windows/Linux; không cung cấp gói hay cam kết hỗ trợ macOS lần này. Web, docs và cả hai gói ứng dụng Windows/Linux đều qua CI thực tế.

[Kiểm thử gói phát hành thật (Windows/Linux)](https://github.com/vansyson1308/ArtmapVN/actions/runs/53263656941).

English: platform-specific portable local web release, bundled Hanoi offline basemap and central Hanoi motorcycle graph. First launch downloads verified official runtimes; subsequently offline. Manual maneuver preview and experimental GPS, not road-tested. See START-HERE.txt / RELEASE-START.md for setup and limitations.
