# TRUCKER GEAR — Nâng cấp v3: trang chi tiết sản phẩm

## QUAN TRỌNG: nâng cấp app hiện có, đừng tạo app mới

Bản này dựa trên mã nguồn TRUCKER GEAR CMS ban đầu. Giữ nguyên:
- Netlify site (tên miền truckergear.netlify.app)
- Netlify Blobs site-wide store tên `trucker-gear-content-v1`
- key `catalog`, các key ảnh cũ, ADMIN_PASSWORD và ID các sản phẩm.
- Hình ảnh xe, bảng màu, logo, danh mục, cấu hình Tracking ID và link affiliate.

Không xóa store, không reset dữ liệu mẫu, không xóa app cũ, không upload riêng public/ vào Netlify Drop. Không test ghi/xóa dữ liệu bằng preview trên app thật.

### 1. Sao lưu trước
1. Mở https://truckergear.netlify.app/admin/ và đăng nhập.
2. Bấm Xuất dữ liệu JSON. Giữ file đó làm bản sao danh mục (chỉ chứa đường dẫn ảnh/video, không phải bản sao ảnh/video thực tế).
3. Nếu có thể, vào Netlify → app truckergear → Manage → Blobs (hoặc Data & Storage → Blobs) và tải sao lưu dữ liệu `trucker-gear-content-v1` để tránh mất hình ảnh.
4. Kiểm tra website thực tế đang dùng đúng store, /api/catalog, /api/image và cấu trúc gói cũ. Nếu app đã được Agent thay đổi khác với mã gốc, cần tích hợp phần nâng cấp vào code hiện tại thay vì ghi đè toàn bộ.

### 2. Nếu app kết nối repository GitHub
1. Giải nén ZIP này.
2. Vào **repository ĐANG kết nối với truckergear** (Netlify → Manage → Build and deploy, kiểm tra repository).
3. Cập nhật các file bên dưới theo đúng thư mục (không tạo repository mới).
4. Commit một lần toàn bộ thay đổi cùng nhau. Nếu upload qua GitHub web, giữ đúng cây thư mục, xác nhận có cả file mới. Nếu upload lỗi thiếu thư mục, dùng công cụ GitHub Desktop hoặc Agent của Netlify để cập nhật.
5. Chờ Netlify build/deploy bản mới. Kiểm tra Published và đúng live app truckergear.
6. Vào /admin/, đăng nhập bằng ADMIN_PASSWORD đã thiết lập; kiểm tra các sản phẩm cũ vẫn đủ, link và ảnh vẫn đúng.
7. Mở một sản phẩm đang có, thêm ảnh, nhập mô tả dài hoặc video rồi bấm Lưu; kiểm tra bên ngoài.

Các file v3 đã thay đổi/thêm:
- package.json, netlify.toml
- public/assets/storefront.js, public/assets/style.css, public/assets/product.js (mới)
- public/product.html (mới)
- public/admin/index.html, public/admin/admin.js, public/admin/admin.css
- netlify/lib/core.mjs
- netlify/functions/catalog.mjs, upload.mjs, video.mjs (mới), video-upload.mjs (mới)
- tests/catalog.test.mjs, tests/storefront.test.mjs, tests/product.test.mjs (mới)
- README_VI.md, UPGRADE_VI.md

Giữ nguyên seed.mjs, store name, ảnh static và các file khác nếu app đã có sửa đổi riêng.
Không quay lui rồi lưu bằng admin phiên bản cũ: validator cũ có thể loại bỏ trường ảnh/video/mô tả mới.

### 3. Nếu app được quản lý bằng Netlify Agent (không dùng GitHub)
Mở chính app truckergear, chọn New version. Nếu có khả năng đính kèm mã nguồn/ZIP, gửi bản v3 cho Agent, kèm lời nhắc bên dưới. Không tạo app mới.

"Integrate the attached Trucker Gear v3 enhancement into THIS existing live project, not a new app. Preserve the actual existing site-wide Blobs store name and catalog key, all products, media, stored Amazon links, settings, product IDs, secret ADMIN_PASSWORD, and homepage design. Add product detail pages when users click a photo or product name. Add 1–8 reorderable images, a detailed English description, optional uploaded MP4 review (max 15 MB, chunked upload) or YouTube embed, plus a Checkout on Amazon link and the disclosure ‘As an Amazon Associate I earn from qualifying purchases.’ Keep existing cards and links. Backward-compatible reading and validation for old single-image products is required. Do not seed, reset, delete or overwrite stored production data. Do not hardcode or print the password. Run tests and preview the UI without modifying the live catalog. Show me the proposed changes so I can publish the updated version."

Nếu không có đính kèm, vẫn có thể dùng câu lệnh như yêu cầu cho Agent cập nhật dự án, nhưng kết quả sẽ do Agent thực thi chứ không đảm bảo giống chính xác gói v3.

### 4. Sử dụng bản nâng cấp mỗi ngày
- Vào /admin/ → Sửa sản phẩm hoặc Thêm sản phẩm.
- Nhập mô tả ngắn (hiện ở card và đầu trang), mô tả chi tiết tối đa 5.000 ký tự.
- Chọn nhiều ảnh từ máy tính; tổng số 1–8 ảnh. Ảnh đầu tiên là ảnh bìa. Dùng ←/→ để đổi thứ tự, Xóa để bỏ ảnh; chỉ dùng ảnh có quyền sử dụng. Ảnh JPG/PNG/WebP tối đa 2 MB sau khi nén.
- Nguồn video: Không có video / Tải video MP4 / Dán liên kết YouTube.
- MP4 tối đa 15 MB; dùng định dạng H.264/AAC để tương thích tốt. Nếu video lớn, dùng YouTube (Public hoặc Unlisted và cho phép nhúng). Không bật autoplay tự động khi mở trang.
- Điền Amazon Affiliate Link của đúng sản phẩm. Nếu bỏ trống, trang chi tiết sẽ hiển thị Find on Amazon dẫn đến kết quả tìm kiếm, không giả vờ chuyển đến checkout của một sản phẩm cụ thể.
- Bấm Lưu sản phẩm, đợi tải từng ảnh/video và thông báo thành công. Lần sau không cần deploy khi cập nhật nội dung.
- Click ảnh/tên ở website để mở trang chi tiết; URL riêng có dạng /product.html?id=...
- Ảnh và video đã tải được giữ trong Blobs khi bỏ khỏi sản phẩm (không xóa vật lý để tránh làm hỏng liên kết khác). Chỉ đăng nội dung bạn muốn công khai.

### 5. Kiểm thử / giới hạn
Đã chạy 11 kiểm thử Node và kiểm tra tải/đọc một video MP4 thực tế qua API mô phỏng lưu trữ, gồm byte range. Chưa xác minh trên môi trường Netlify sản xuất. Môi trường kiểm thử không có Chromium chạy được; chưa kiểm tra trực quan trong trình duyệt. Netlify Free có hạn mức storage, bandwidth, function requests, compute; YouTube thích hợp cho video dài để giảm băng thông. Bản v3 yêu cầu deploy đầy đủ Functions, không chỉ HTML.
