# TRUCKER GEAR V4 — THE RIGS JOURNAL

## Nội dung mới
- Giữ nguyên trang chủ, sản phẩm, gallery ảnh, video review và Amazon Affiliate của V3.
- Mục The Rigs hiện có thêm thẻ bài viết, phân loại theo hãng xe, trang chi tiết riêng, nguồn tham khảo và bài liên quan.
- Ba bài mẫu tiếng Anh: Peterbilt 379/389, Kenworth W900, văn hóa xe đầu dài Mỹ.
- Admin có mục "Bài viết — The Rigs": thêm, sửa, xóa, ẩn/xuất bản, đổi thứ tự, lọc, tìm kiếm, chọn hoặc upload ảnh bìa, thêm nguồn và nút Amazon Affiliate tùy chọn.
- Mỗi bài tối đa 16.000 ký tự, 100 bài cho toàn bộ kho theo giới hạn hiện tại. Tên hãng/chuyên mục do bạn tự nhập; danh mục trên website tự xuất hiện khi có bài công khai.
- Dữ liệu bài viết lưu riêng với danh mục sản phẩm: cùng site-wide Blobs store cũ `trucker-gear-content-v1`, key mới `rig-articles-v1`. Không thay key `catalog`, không reset dữ liệu cũ. Không tạo store mới.
- Login vẫn dùng mật khẩu riêng `ADMIN_PASSWORD`, 8–24 ký tự ASCII, không khoảng trắng. Các Netlify Functions ưu tiên process.env (Node.js) với fallback Netlify.env. Không có mật khẩu mặc định.

## Nâng cấp app hiện tại
1. Sao lưu từ Admin bằng Xuất dữ liệu JSON; sao lưu ảnh/video ở Netlify Blobs nếu có thể. Nếu đang dùng V4, bấm Xuất bài viết JSON ở mục Bài viết để sao lưu nội dung.
2. Mở đúng App Netlify đang chạy. Kiểm tra repo GitHub liên kết (Manage -> Build and deploy). Đảm bảo app đang sử dụng bộ mã TRUCKER GEAR gốc/V3 và store đúng tên. Nếu Agent đã sửa code riêng, tích hợp những thay đổi dưới đây, không ghi đè mù quáng.
3. Giải nén gói V4. Cập nhật file vào chính repo hiện tại theo đúng đường dẫn; commit toàn bộ thay đổi trong một lần để tránh tốn Credits. KHÔNG upload ZIP nguyên vẹn. Không xóa App.
4. Chờ bản deploy Published. Nếu hết Credits Netlify cần chờ chu kỳ mới hoặc chọn gói phù hợp; không thể cập nhật khi production deploy bị tạm dừng.
5. Mở /admin/ và dùng mật khẩu cũ của app đó. Nếu app mới, đặt biến ADMIN_PASSWORD ở Keys and secrets (Production/Functions) và deploy sau khi lưu biến.
6. Vào The Rigs trên trang công khai. Kiểm tra danh mục sản phẩm cũ vẫn đủ. Không thử ghi/xóa dữ liệu trong Deploy Preview sử dụng chung Blobs production.

Các file riêng V4 thay đổi/thêm so với V3:
- package.json, netlify.toml
- public/index.html, public/article.html (mới)
- public/assets/style.css, public/assets/rigs.js (mới), public/assets/rig-seed.js (mới)
- public/admin/index.html, public/admin/admin.js, public/admin/admin.css, public/admin/rig-admin.js (mới)
- netlify/lib/core.mjs, netlify/lib/rig-seed.mjs (mới)
- netlify/functions/articles.mjs (mới), catalog.mjs, upload.mjs, video-upload.mjs
- tests/articles.test.mjs (mới), tests/rigs-ui.test.mjs (mới), tests/rig-admin.test.mjs (mới)
- UPGRADE_V4_VI.md

Giữ toàn bộ file V3 còn lại. Nếu App đang chạy bản cũ hơn V3, hãy tích hợp đầy đủ V3 và V4 trong một lần, xác minh dữ liệu và cấu hình trước.

## Đăng bài
1. /admin/ → Bài viết — The Rigs → + Thêm bài viết.
2. Nhập tiêu đề, hãng hoặc chuyên mục (ví dụ Freightliner), dòng xe, đoạn giới thiệu.
3. Dán nội dung bằng tiếng Anh cho khách Mỹ. Bạn có thể viết tiếng Việt nếu muốn.
4. Dùng dấu xuống dòng trống cho đoạn văn. Ví dụ:
   ## A long-hood legacy
   Your paragraph.

   ### What makes it special
   - First feature
   - Second feature
5. Chọn ảnh bìa có sẵn hoặc upload ảnh ngang riêng (JPG/PNG/WebP). Chỉ dùng ảnh có quyền sử dụng.
6. Có thể thêm nguồn dạng "Tên nguồn | https://..." mỗi dòng một nguồn; tối đa 5.
7. Có thể nhập link Amazon Affiliate và tên nút; thông báo hoa hồng xuất hiện khi có link. Không nhập giá hay đánh giá nếu không được xác minh.
8. Nếu chưa sẵn sàng, bỏ chọn Xuất bản và Lưu. Khi sẵn sàng chọn Đăng hoặc bật Xuất bản trong form.
9. Mở Website → The Rigs → Stories from the road; bấm ảnh hoặc tiêu đề để đọc.

Mỗi khi lưu nội dung qua Admin, dữ liệu tự hiển thị; không cần push GitHub hoặc deploy lại. Ảnh cũ không bị xóa vật lý; tránh ảnh hưởng đường dẫn dùng chung. Bản nháp chỉ có trong Admin; ảnh đã upload có đường dẫn khó đoán nhưng có thể truy cập công khai nếu biết URL, vì vậy không upload ảnh riêng tư.

## Kiểm tra và giới hạn
Đã chạy 17 nhóm kiểm thử tự động, gồm API lưu bài viết, quản lý bản nháp, quyền ghi, ảnh, liên kết, lọc bài và định dạng nội dung; kiểm tra không thay đổi catalog sản phẩm. Chưa xác minh trên App Netlify thật và chưa kiểm tra giao diện bằng trình duyệt.
