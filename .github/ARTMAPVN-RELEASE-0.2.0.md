# ArtmapVN 0.2.0 — Vietnam Offline Edition

Bản đồ nghệ thuật và chỉ đường xe máy tham khảo, dùng dữ liệu thật OpenStreetMap. Windows/Linux toàn quốc; Android beta cài trực tiếp. Không phải dịch vụ Google Maps, không có giao thông trực tiếp hoặc Street View.

## Tải và dùng

**Android (Oppo, Android 7 trở lên, thiết bị 64-bit ARM):**
1. Tải `ArtmapVN-Android-v0.2.0-beta.apk`, mở tệp và cho phép cài từ nguồn tải này khi Android yêu cầu. Tệp APK được ký khóa kiểm thử (không phải bản Play Store). Khi khóa ký thay đổi, bản sau có thể cần gỡ bản beta trước; sao lưu dữ liệu riêng nếu cần.
2. Mở ArtmapVN. Có sẵn bản đồ chi tiết và định tuyến Hà Nội, bản đồ tổng quan Việt Nam, tìm kiếm các địa chỉ đã được lập bản đồ.
3. Để có bản đồ chi tiết và định tuyến toàn quốc, tải thêm **hai tệp dữ liệu**: `vietnam-mainland-20270101.pmtiles` (~889 MiB) và `ArtmapVN-Vietnam-Routes.tar` (~1 GiB). Không giải nén TAR. Vào **Dữ liệu → Cài bản đồ Việt Nam chi tiết (PMTiles)**, chọn PMTiles đã tải; tiếp theo **Cài định tuyến toàn quốc (TAR)**, chọn TAR đã tải. Ứng dụng kiểm tra SHA-256, sao chép dữ liệu và tải lại giao diện. Cần vài GB dung lượng trống cho tệp tải và dữ liệu đã nhập. Xem `PACKAGE-SIZES.json` để biết dung lượng tải chính xác.
4. Chọn địa điểm, bấm Chỉ đường, nhập điểm xuất phát, chọn Xe máy. Có thể bật GPS khi đứng yên và cho phép vị trí chính xác nếu muốn. GPS là beta, không tự định tuyến lại.

**Windows 10/11 x64:**
- Tải `ArtmapVN-Vietnam-Windows-x64-v0.2.0.zip` (~1.76 GB) và PMTiles dùng chung (~0.93 GB). Giải nén ZIP, đặt `vietnam-mainland-20270101.pmtiles` vào `ArtmapVN/data/`. Bấm `START-ARTMAPVN.cmd`.
- Lần đầu cần Internet để tải runtime Node 24.24.0 và OSRM 26.4.0 chính thức, được kiểm SHA-256. Nếu thiếu Visual C++ x64 Redistributable, cài từ Microsoft. Nên chọn thư mục ngắn, không dấu để tiết kiệm dung lượng staging graph; đọc hướng dẫn trong ZIP.

**Linux x86_64:**
- Tải `ArtmapVN-Vietnam-Linux-x64-v0.2.0.zip` (~1.76 GB) và cùng PMTiles. Giải nén, đặt vào `ArtmapVN/data/`; chạy `sh START-ARTMAPVN.sh` trong thư mục ArtmapVN. Cần curl, GNU tar/xz, sha256sum, glibc tương thích và libtbb/libbz2. Lần đầu tải runtime chính thức; sau đó dùng offline.
- Chỉ cần **một** ZIP theo hệ điều hành và **một** map PMTiles. Không cần APK/TAR của Android hoặc tệp nguồn OSM.

Tất cả nền tảng: không cần API key hay máy chủ chỉ đường bên ngoài. Desktop bind loopback. Không dùng thiết bị khi đang điều khiển xe. Ưu tiên biển báo thực tế.

## Dữ liệu và giới hạn

- Bản đồ Protomaps từ snapshot 2027-01-01, zoom 0–15, vùng chữ nhật đất liền và vùng lân cận: 102.05–109.75 E, 8.25–23.45 N. Không phải định nghĩa biên giới và không bao phủ hết vùng biển/đảo.
- 34 tên đơn vị cấp tỉnh hiện hành có vị trí tham chiếu từ OSM; không tuyên bố độ chính xác ranh giới. 76.997 địa chỉ/cơ sở được lập bản đồ gồm các alias Hà Nội đã đối chiếu; không phải danh mục đầy đủ hoặc xác nhận số nhà hiện hành.
- Desktop OSRM 26.4.0, Android Valhalla Mobile 0.6.6 với đồ thị Valhalla 3.9.3; định tuyến xe máy bảo thủ loại đường cấm đã gắn thẻ. Dữ liệu có thể thiếu, lỗi hoặc cũ. Không giao thông trực tiếp, tự đổi tuyến, dẫn đường bằng giọng nói hay Street View.
- Tệp `vietnam-270101.osm.pbf` là nguồn dữ liệu OSM tùy chọn **chỉ dành cho tái tạo đồ thị**, không cần tải để dùng ứng dụng. Snapshot Geofabrik 2027-01-01T21:22Z. © OpenStreetMap contributors — ODbL 1.0. Protomaps, Natural Earth. Mã nguồn ArtmapVN/Ezu MIT/Apache-2.0; các giấy phép phụ thuộc và Valhalla được kèm `ArtmapVN-OpenSource-Licenses.zip`, nguồn và hướng dẫn tái tạo trong repo. Bản đồ gốc [Protomaps](https://docs.protomaps.com/basemaps/downloads), [OSM copyright](https://www.openstreetmap.org/copyright), [Geofabrik Vietnam](https://download.geofabrik.de/asia/vietnam.html).

## Bằng chứng QC
- Windows/Linux: chính hai gói x64 build từ `2b71d21212dcc5f81948c6c0fb95e16bd2cb3fd4`, [run 53334416203](https://github.com/vansyson1308/ArtmapVN/actions/runs/53334416203) đạt kiểm SHA toàn bộ 75 member, hai lượt giải nén và khởi động offline thực, 34/34 mẫu tỉnh thành có dữ liệu bản đồ/tìm kiếm/tuyến xe máy và 3 tuyến liên tỉnh, Chrome thực hiện tuyến Hà Nội 6.079,9 m/11 bước, tuyến thứ hai và xuất tranh PNG; không có HTTP bên ngoài từ browser. 34 mẫu đại diện không phải kiểm thử mọi điểm.
- Android APK từ `a985b05eb38b2e30b51bf2ddd7f1970455d854ae`, [run 53335185889](https://github.com/vansyson1308/ArtmapVN/actions/runs/53335185889): cài APK trên emulator Android 15, vẽ ô địa lý thật, kiểm đủ chỉ mục gzip, tìm địa chỉ và chỉ đường Hà Nội, GPS giả lập, nhập hai gói qua luồng kiểm SHA, kiểm 34 tuyến đại diện native và tuyến dài Hà Nội–TP.HCM. Không phải thử trên Oppo vật lý hoặc xác minh đi xe thực tế.
- Tag nguồn hợp nhất `7ce2453f7e57086093668f45470991d1e2f0d20c` ([PR #2](https://github.com/vansyson1308/ArtmapVN/pull/2)). Hai build ở các commit cha được kiểm tra tương đương đúng phạm vi mã nguồn từng nền tảng; so với desktop head chỉ có MainActivity.java và OfflineSmokeTest.java Android thay đổi. Bản 0.1.0 vẫn được giữ nguyên.
- `SHA256SUMS.txt` và `PACKAGE-SIZES.json`: danh sách kích thước và mã kiểm tra của các tài sản được phát hành.

## English quick start

Desktop: download your platform ZIP plus the common PMTiles file, extract ZIP, place map inside `ArtmapVN/data/`, launch script. Official runtime download on first desktop start; cached runs offline. Android beta: install the signed APK on ARM64/x86_64 Android 7+, import PMTiles and Valhalla route TAR through Data menu. This is modelled routing and an emulator-tested beta, not field-validated real-road navigation.
