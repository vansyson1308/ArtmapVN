# ArtmapVN — Bản đồ & tuyến xe máy Việt Nam (offline)

**CÀI ĐẶT (Windows/Linux x64)**
1. Tải ZIP đúng hệ điều hành và tệp bản đồ chung `vietnam-mainland-20270101.pmtiles` (~889 MiB).
2. Giải nén toàn bộ ZIP. Đặt tệp PMTiles (giữ nguyên tên) vào thư mục `ArtmapVN/data/`.
3. Windows: nhấp đúp `START-ARTMAPVN.cmd`. Linux: trong thư mục ArtmapVN, chạy `sh START-ARTMAPVN.sh`.
4. Lần đầu cần Internet để tải runtime Node/OSRM chính thức, có kiểm tra SHA-256. Không cần tài khoản hoặc API key. Sau khi cài xong, dữ liệu bản đồ và chỉ đường được xử lý cục bộ.
5. Giữ cửa sổ chạy. Nhấn Ctrl+C để thoát. Nếu Windows có đường dẫn chứa dấu, app cần thêm dung lượng tạm tương đương bộ định tuyến. Đường dẫn ngắn không dấu giúp tránh việc sao chép tạm.

**KHÁM PHÁ & CHỈ ĐƯỜNG**: Tìm địa danh hoặc tọa độ → Chỉ đường → nhập điểm đi → Xe máy → Tìm đường. Dữ liệu bản đồ Protomaps/OSM ngày 01/01/2027, mức zoom 0–15, phạm vi vùng đất liền và lân cận, không phải mô tả ranh giới lãnh thổ. Chỉ mục Việt Nam gồm 26.594 địa danh OSM và 76.997 địa chỉ/điểm trường đại học có dữ liệu, không phải danh bạ đầy đủ hoặc xác minh mọi số nhà. Tuyến xe máy là ước tính, có thể không khả dụng trên đảo/đường chưa liên thông hoặc chưa có trong dữ liệu. Không có giao thông trực tiếp, tự định tuyến lại, Street View hoặc giọng nói. GPS beta chưa thử nghiệm ngoài thực địa. Luôn tuân thủ biển báo; không thao tác khi đang lái xe.

Tệp nguồn `vietnam-270101.osm.pbf` chỉ dành cho tái dựng dữ liệu ODbL, không cần tải để sử dụng app. Xem RELEASE-START.md nếu lỗi cài đặt.

# ArtmapVN Vietnam Offline Edition — Windows/Linux x64
1. Download the ZIP matching your operating system. Also download the shared **vietnam-mainland-20270101.pmtiles** map asset (about 889 MiB).
2. Extract the entire ZIP to a new writable folder. Create the `data` folder inside the extracted `ArtmapVN` folder if needed; place the PMTiles file in that folder, keeping its exact filename.
3. Windows 10/11 x64: double-click START-ARTMAPVN.cmd. Linux x86_64: run `sh START-ARTMAPVN.sh`. Official pinned Node/OSRM runtimes download on first launch and are cached; after setup the map and routes work locally. No API keys or public route services. See RELEASE-START.md for runtime prerequisites.
4. The launcher checks the exact map size and SHA-256. Windows installations with accented/long paths need additional temporary disk space for the verified OSRM staging copy; choose an ASCII path, such as C:\ArtmapVN, to avoid staging. Keep launch window open; Ctrl+C stops the services.
5. Search a named place in Vietnam or enter coordinates and choose another location for motorcycle directions.
Map snapshot 2027-01-01, z0–15; broad mainland and neighboring-area coverage, not all offshore areas. National search uses the named OSM gazetteer (26,594 entries, 2026-12-31) plus currently visible POIs; the national explicitly mapped index has 76,997 address/university/alias entries, not a complete national address database. The local OSRM routing source is a 2027-01-01 regional extract, with separate native graph for Windows/Linux. Modeled routes are not road-verified and may be unavailable where source connectivity is lacking. No live traffic, automatic reroute, Street View or voice navigation; GPS beta remains unverified in the field. Never operate while riding. Follow road signs.
