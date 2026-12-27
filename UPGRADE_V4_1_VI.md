# TRUCKER GEAR V4.1 — Ảnh xe mở bài viết

Hai thẻ xe Peterbilt 379/389 và Kenworth W900 trong THE RIGS giờ là liên kết toàn thẻ. Bấm ảnh, tên xe hoặc Read full story để mở đúng bài viết tương ứng. Các thẻ bài viết bên dưới vẫn mở bài riêng như V4.

- Mặc định mở bài mẫu Peterbilt 379/389 hoặc Kenworth W900 theo ID.
- Nếu bài mặc định bị ẩn hoặc xóa, mở bài đã xuất bản đầu tiên cùng hãng. Có thể đổi thứ tự bài trong Admin. Nếu chưa có bài nào được xuất bản về hãng đó, trang thông báo chưa có bài.
- Mọi chỉnh sửa bài viết, ảnh bìa, nguồn, affiliate vẫn thực hiện trong Admin, không cần sửa code. Không thay đổi mật khẩu, kho sản phẩm, ảnh, video hoặc dữ liệu bài viết đã lưu.

Nếu đã chạy V4, sao lưu và cập nhật các file: public/index.html, public/assets/style.css, public/assets/rigs.js, netlify/lib/core.mjs, package.json, tests/articles.test.mjs và tests/rigs-ui.test.mjs. Commit cùng lúc vào repo GitHub đang liên kết với App. Đợi Published. Không tạo lại App. Nếu chưa lên V4, dùng cả gói này và đọc UPGRADE_V4_VI.md.

19 bài kiểm thử tự động đạt, gồm điều hướng ảnh và tên xe, bài mặc định, fallback cùng hãng, loại bản nháp. Chưa xác minh chạy thực tế trên Netlify.
