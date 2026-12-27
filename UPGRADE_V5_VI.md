# TRUCKER GEAR V5 — Nhập Excel + ZIP

## 1. Nâng cấp app đang dùng (không tạo app mới)

Bản này lấy TRUCKER GEAR V4.2 làm nền: giữ trang bán hàng, gallery kéo thả, trang chi tiết sản phẩm, bài viết The Rigs, quản trị mật khẩu 8–24 ký tự và lưu trữ Netlify Blobs.

1. Mở Admin hiện tại > Sản phẩm > Xuất dữ liệu JSON; xuất bài viết JSON trong The Rigs. Sao lưu thêm các ảnh/video trực tiếp từ Netlify Blobs nếu cần bản phục hồi đầy đủ. Lưu bản mã nguồn GitHub hiện tại (commit cũ).
2. Giải nén gói TRUCKER_GEAR_V5_Netlify.zip. Bên trong có public/, netlify/, tests/, package.json, netlify.toml, README_VI.md và hướng dẫn này.
3. Mở repository GitHub ĐANG kết nối đúng app TRUCKER GEAR. Nếu bạn có sửa riêng mã nguồn sau V4.2, so sánh và hợp nhất trước khi thay thế; không ghi đè những tùy chỉnh đó.
4. Add file > Upload files; kéo nội dung trong thư mục đã giải nén vào gốc repository, bao gồm cả các thư mục. Không tải file ZIP nguyên vẹn hoặc lồng project vào thư mục con. Commit changes vào nhánh Netlify đang theo dõi (thường là main). Nếu GitHub báo tệp chưa được thay thế, kiểm tra lại nội dung thư mục public/admin và netlify/lib.
5. Trên app Netlify hiện tại, chờ production deploy chuyển sang Published/Live. Giữ nguyên tên miền, biến ADMIN_PASSWORD, thiết lập build và app cũ. Bản này dùng cùng tên kho và khóa dữ liệu Blobs với V4.2; không có thao tác xóa hoặc khởi tạo lại danh mục. Nếu deploy đang paused vì hạn mức credit, cần khôi phục khả năng deploy trước khi mã mới có hiệu lực.
6. Mở trang /admin/ của domain thực tế. Đăng nhập, tải lại trang nếu chưa thấy nút Nhập Excel + ZIP. Không thiết lập thêm mật khẩu mới nếu mật khẩu hiện tại vẫn hoạt động.

Các file được thay đổi/thêm so với V4.2: public/admin/index.html, admin.js, admin.css, bulk-core.js, bulk-admin.js, templates/TRUCKER_GEAR_Bulk_Import.xlsx; netlify/lib/core.mjs; package.json; netlify.toml; tests/bulk.test.mjs; README_VI.md và hướng dẫn này. Có thể cập nhật riêng các file trên nếu chắc chắn đang dùng V4.2 và muốn giữ những tùy chỉnh mã nguồn khác.

## 2. Nhập hàng loạt

1. Admin > Sản phẩm > Nhập Excel + ZIP.
2. Bấm Tải mẫu Excel. Có thể dùng lại file mẫu TRUCKER_GEAR_Bulk_Import.xlsx đã nhận trước đó; không đổi tên sheet Products hoặc các tiêu đề.
3. Trong Products, mỗi dòng là một sản phẩm; sử dụng tối đa 100 dòng/lần. Vi du và Huong dan không được nhập tự động. Điền tên, danh mục, mô tả tiếng Anh; dùng SKU duy nhất gồm chữ/số/dấu gạch nối (1–80 ký tự). Dán URL Amazon thực tế dưới dạng văn bản, không dùng công thức hay link có chữ hiển thị thay cho URL.
4. Đặt ảnh/video trong thư mục riêng cho từng sản phẩm, điền image_folder bằng tên thư mục tương ứng. Một ví dụ:

   Images/
     GB50/
       01.jpg
       02.jpg
       03.png
       review.mp4
     TOPDC/
       01.webp
       02.jpg

   Nén thư mục Images thành Images.zip; chấp nhận cả ZIP có thư mục sản phẩm nằm trực tiếp ở gốc. Không nén thêm một thư mục cha khác (ví dụ Files/Images/GB50). Chọn ZIP tiêu chuẩn không mã hóa, không ZIP64. Nên dùng tên thư mục/file ASCII, đánh số 01–08. Ảnh được sắp theo tên tự nhiên; ảnh số nhỏ nhất là ảnh bìa.
5. enabled = TRUE để hiển thị; FALSE hoặc để trống để lưu ẩn. Khuyến nghị nhập thử ở trạng thái ẩn.
6. youtube_url nhận URL HTTPS YouTube hoặc ID video 11 ký tự; video_file nhận tên file MP4 trong thư mục ảnh. Chỉ chọn một nguồn. MP4 tối đa 15 MB, ưu tiên YouTube khi video dài. Mỗi ảnh gốc tối đa 20 MB và được nén nếu vượt 2 MB; sử dụng ảnh có quyền sử dụng.
7. Chọn Excel và ZIP ngay trong hộp thoại > Kiểm tra dữ liệu. Bảng xem trước hiển thị từng dòng, SKU, danh mục, số ảnh, ảnh bìa, video, trạng thái và lỗi. File ảnh được giải nén & kiểm tra thực tế ở bước nhập. Các dòng có lỗi không được lưu.
8. Mặc định các SKU hoặc tên sản phẩm đã có sẽ bị bỏ qua để tránh trùng. Nếu muốn cập nhật sản phẩm cũ, chép SKU đang hiển thị dưới tên sản phẩm trong Admin vào cột sku, tích Cho phép cập nhật sản phẩm có SKU trùng, rồi kiểm tra lại. Cập nhật sẽ thay nội dung bằng Excel, các ô trống cũng có thể xóa dữ liệu cũ. Để trống image_folder khi cập nhật nếu muốn giữ ảnh hiện tại; ZIP không bắt buộc nếu tất cả các dòng cập nhật giữ ảnh và không có MP4 mới. Khi cả hai trường video trống, liên kết video cũ bị xóa. Không xóa dữ liệu nếu bạn chỉ muốn thêm mới: giữ tùy chọn cập nhật ở trạng thái tắt.
9. Bấm Nhập X sản phẩm và xác nhận. Mỗi nhóm 5 sản phẩm được ghi trực tiếp vào kho dữ liệu hiện tại; sản phẩm mới thêm cuối danh sách, sản phẩm cập nhật giữ vị trí cũ. Không cần deploy lại sau khi nhập. Đợi thông báo hoàn tất và kiểm tra trang công khai.
10. Nếu nhập bị gián đoạn, các nhóm đã xác nhận lưu vẫn được giữ. Không nhập lại mù quáng: bấm Kiểm tra dữ liệu để lấy danh mục mới nhất, xử lý lỗi/ảnh hỏng, tiếp tục nhập (mặc định bỏ qua SKU đã có). Các file đã upload nhưng chưa gắn vào danh mục có thể còn trong Blobs.

## 3. Giới hạn và lưu ý

- Mỗi lần 100 sản phẩm; cả catalog tối đa 250. Dữ liệu JSON catalog tối đa 2 MB. Excel .xlsx tối đa 10 MB; ZIP tối đa 250 MB, tối đa 300 MB tổng dung lượng giải nén. Chia thành nhiều lô nhỏ nếu ảnh/video lớn.
- Dùng trình duyệt Chrome hoặc Edge mới. Excel và ZIP được xử lý trên máy người dùng, không gửi nguyên file lên server; từng ảnh/file video và nhóm dữ liệu mới được gửi qua các API xác thực hiện có. Không tải file mật khẩu hay tài liệu riêng tư vào ZIP.
- Mỗi ảnh sau nén tối đa 2 MB, 1–8 ảnh/sản phẩm. Việc dùng nhiều ảnh/video phát sinh băng thông, lưu trữ và request Functions/Blobs theo hạn mức gói Netlify. Khuyến nghị nhập thử 2–5 sản phẩm trước.
- Xuất JSON vẫn có sẵn để sao lưu thông tin. Bản này KHÔNG bổ sung xuất .xlsx từ kho dữ liệu; file mẫu được cung cấp để nhập.
- Nếu chưa thấy nút mới, kiểm tra production deploy thực sự đã Published và trang /admin/ thuộc đúng app. Nếu lỗi API, kiểm tra Functions, Blobs, ADMIN_PASSWORD và log Netlify. Giữ nguyên app; không reset kho dữ liệu.
- Không dùng ảnh không có quyền sử dụng, không điền Affiliate link giả. Mẫu gốc không chứa tracking ID cá nhân.

## 4. Kiểm thử

28 kiểm thử tự động Node đã chạy thành công (gồm 22 kiểm thử tính năng V4.2, 6 kiểm thử chức năng bulk). Luồng Admin được kiểm thử bổ sung bằng DOM và API mô phỏng, đọc chính file mẫu .xlsx, ZIP nhiều ảnh, MP4, thêm/ẩn/cập nhật, bỏ qua SKU trùng và dừng giữa nhóm do ảnh lỗi. Chưa kiểm thử bằng trình duyệt thật hoặc trên app/Netlify CDN thực tế trong lần này. Sau deploy, chạy thử lô nhỏ trước.
