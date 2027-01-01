# Cập nhật TRUCKER GEAR V6.1.4
1. Trong Admin hiện tại, xuất JSON sản phẩm và bài viết. Giữ lại mã commit GitHub đang hoạt động. JSON lưu thông tin và đường dẫn, không chứa bản sao các file ảnh hoặc MP4.
2. Giải nén ZIP trên máy tính. Mở đúng repository và nhánh production đang kết nối với project Netlify hiện tại. Chọn Add file → Upload files và kéo toàn bộ nội dung của thư mục đã giải nén. Kiểm tra public/, netlify/, tests/, package.json và netlify.toml nằm ngay ở gốc repo. Commit changes.
3. Theo dõi deploy của chính project đó đến khi Published. Dữ liệu gắn với project Netlify và kho Blobs trucker-gear-content-v1. Giữ ADMIN_PASSWORD đang dùng. Nếu tiến trình bị paused, xem trạng thái trong Netlify trước khi thử deploy lại.
4. Mở /admin/, đối chiếu tổng số sản phẩm và thử mở một SKU cũ có ảnh hoặc video. Chọn Quản lý danh mục để thêm nhóm con rồi lưu. Khi sửa một sản phẩm, nhập thương hiệu, chọn nhóm con và giá tham khảo USD nếu có nguồn được phép dùng. Sản phẩm cũ có thể để trống các trường mới.
5. Mở All gear. Thử lọc nhóm con rồi chọn Price: Low to High. Sản phẩm chưa có giá nằm cuối danh sách theo cả hai chiều. Khi lọc theo khoảng giá, chỉ hiện sản phẩm có giá trong khoảng. Most Popular tính từ lượt bấm Amazon của phiên duyệt hiện tại.
6. Excel + ZIP giữ nguyên mẫu 12 cột V5. Có thể thêm tiêu đề price, brand, subcategory, featured vào cuối sheet Products. Giá dùng số USD (ví dụ 49.90), featured dùng TRUE/FALSE. Ô bổ sung trống giữ thông tin tương ứng khi cập nhật SKU. Kiểm tra bản xem trước rồi mới nhập. Các cột V5 vẫn theo quy tắc cập nhật ghi trong Admin.

Giới hạn đang áp dụng: 250 sản phẩm, 100 dòng cho mỗi lần nhập. Bản này dùng API Netlify Functions nên cần deploy qua repository kèm thư mục netlify. Tải ZIP lên như một trang HTML tĩnh sẽ thiếu backend. Nếu cần quay lại giao diện cũ, khôi phục commit cũ. Rollback mã nguồn không hoàn tác dữ liệu đã chỉnh trong Admin.

Trong Admin → Sản phẩm, giữ tay nắm ⠿ và thả tại vạch màu để lưu thứ tự. Khi tìm kiếm hoặc lọc danh mục, các sản phẩm ngoài kết quả giữ nguyên vị trí. Trên cửa hàng, chọn All gear → Sort by → Catalog order để xem thứ tự đã lưu.
