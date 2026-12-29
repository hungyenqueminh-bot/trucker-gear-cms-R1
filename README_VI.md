## Phiên quản trị V6.1.3
Đăng nhập một lần trên cùng tên miền. Phiên có hiệu lực 1 giờ và được gia hạn trước mỗi lần bắt đầu nhập hàng loạt. Mở lại trang sẽ khôi phục phiên còn hạn. Giữ tab mở cho tới khi nhập xong vì file đang tải thuộc tab hiện tại. Đăng xuất thu hồi phiên. Khi có lỗi API, Admin hiển thị đường dẫn và mã HTTP để tra cứu. Cập nhật bằng cách đưa toàn bộ mã nguồn vào repo hiện tại rồi chờ deploy Published.

# TRUCKER GEAR V6.1

Bắt đầu với [hướng dẫn cập nhật V6.1](HUONG_DAN_V6_1.md).

# TRUCKER GEAR — American Edition + CMS v5

**Đang dùng TRUCKER GEAR? Hãy đọc UPGRADE_V5_VI.md trước.** Không tạo app mới hoặc đặt lại dữ liệu.


## 1. Những gì có trong bản này

- **V5: Nhập hàng loạt sản phẩm trong Admin bằng Excel (.xlsx) và ZIP ảnh/video.** Xem trước, kiểm tra trùng, thêm/cập nhật theo SKU, lưu theo nhóm. Có file Excel mẫu để tải trực tiếp. Xem UPGRADE_V5_VI.md.

- The Rigs Journal: bài viết theo hãng xe, trang đọc riêng, Admin quản lý nội dung, ảnh, nguồn, bản nháp và link Amazon.


- Trang bán hàng tiếng Anh cho người xem Mỹ, giữ banner Peterbilt/Kenworth, tông than và cam, bộ lọc và tìm kiếm.
- Trang chi tiết sản phẩm riêng, gallery 1–8 ảnh, phóng to, mô tả dài, video MP4 tối đa 15 MB hoặc YouTube, nút Checkout on Amazon và công bố affiliate.
- Trang quản trị tiếng Việt: thêm, sửa, xóa, ẩn/hiện, sắp thứ tự sản phẩm, sửa mô tả và link Amazon Affiliate, tải ảnh sản phẩm.
- Cài đặt chung: Amazon Tracking ID, thay ảnh banner/2 xe, gắn YouTube và Facebook.
- Dữ liệu được lưu trên Netlify Blobs. Bấm lưu trong Admin là cập nhật dữ liệu online; không cần sửa code, push GitHub hay deploy lại mỗi lần.
- Không có mật khẩu mặc định. Khách chỉ đọc danh mục; mọi thao tác sửa/xóa/tải ảnh đều được kiểm tra mật khẩu phía server.

## 2. Triển khai lần đầu (khuyên dùng GitHub + Netlify)

Cần có tài khoản GitHub và Netlify. Không cần cài WordPress. Không cần cài Node hay biết lập trình để làm bằng giao diện web.

### Bước A. Giải nén gói ZIP

Mở thư mục đã giải nén. Ngay bên trong phải thấy:

- public/ (index.html, admin/, assets/)
- netlify/ (functions/, lib/)
- package.json
- netlify.toml
- README_VI.md
- tests/

Đừng tải riêng file index.html hoặc chỉ thư mục public lên Netlify Drop: sẽ không có backend quản trị và lưu ảnh.

### Bước B. Tải bộ mã lên GitHub

1. Truy cập https://github.com/new và đăng nhập.
2. Repository name: trucker-gear-cms. Chọn Private nếu muốn giữ mã nguồn riêng.
3. Create repository.
4. Trong repo trống, chọn uploading an existing file (hoặc Add file → Upload files).
5. Mở thư mục đã giải nén và kéo TOÀN BỘ nội dung bên trong (các thư mục và file) vào trang upload. Không tải file ZIP nguyên vẹn, không để toàn bộ project nằm trong thư mục con.
6. Chọn Commit changes. Kiểm tra package.json và netlify.toml ở cấp gốc.

### Bước C. Kết nối Netlify

1. Truy cập https://app.netlify.com và đăng nhập.
2. Nếu CHƯA có website: Add new project / Add new app → Import an existing project / Import a Git repository → GitHub.
3. Nếu ĐÃ có website TRUCKER GEAR muốn giữ địa chỉ: mở project đó → Project configuration → Developer settings → Continuous deployment → Repository → Link repository (hoặc Link to a different repository).
4. Cấp quyền truy cập repo vừa tạo, chọn trucker-gear-cms rồi nhánh main.
5. Cấu hình đã có sẵn trong netlify.toml:
   - Base directory: để trống (gốc repository).
   - Publish directory: public.
   - Functions directory: netlify/functions.
   - Build command: xem netlify.toml (kiểm tra JavaScript và chạy test).
   - Netlify tự cài @netlify/blobs khi build.
6. Tiếp tục Deploy/Publish. Nếu Netlify hỏi website riêng tư/công khai, chọn public cho trang bán hàng, nhưng không để lộ mật khẩu.
7. Chờ trạng thái Published. Mở đường dẫn .netlify.app thực tế của dự án. Tên miền phụ phụ thuộc khả dụng.

### Bước D. Tạo mật khẩu quản trị (BẮT BUỘC)

1. Vào Project configuration (App settings) → Environment variables.
2. Chọn Add a variable / New variable.
3. Key: ADMIN_PASSWORD
4. Value: tự tạo một mật khẩu NGẪU NHIÊN duy nhất 8–24 ký tự ASCII (chữ, số, ký hiệu không có khoảng trắng). Khuyến nghị 16–24 ký tự và dùng trình quản lý mật khẩu.
5. Đánh dấu sensitive/secret nếu có. Nếu được chọn scope, chọn Functions; ưu tiên giá trị chỉ ở Production. Gói Free có thể không cho đặt scope riêng.
6. Lưu. Vào Deploys → Trigger deploy / Deploy project để áp dụng biến môi trường.
7. KHÔNG điền mật khẩu vào HTML, GitHub, file ZIP, đường dẫn URL hoặc gửi mật khẩu qua chat. Không dùng mật khẩu ví dụ. Đăng nhập chỉ ở HTTPS tên miền chính thức của bạn.

### Bước E. Đăng nhập

Ví dụ (thay bằng domain thực tế):
- Khách: https://TEN-SITE.netlify.app/
- Quản trị: https://TEN-SITE.netlify.app/admin/

Nhập ADMIN_PASSWORD. Lần đầu sẽ thấy sáu mục sản phẩm mẫu. Không dùng lưu trữ trình duyệt để giữ mật khẩu: mỗi khi tải lại trang, bạn cần đăng nhập lại.

## 3. Cách sử dụng hằng ngày

### Nhập hàng loạt sản phẩm

Chọn **Nhập Excel + ZIP** ở trang Sản phẩm. Tải mẫu, điền sheet Products, ghép ảnh theo thư mục, kiểm tra rồi nhập các dòng hợp lệ. Xem hướng dẫn chi tiết trong UPGRADE_V5_VI.md.

### Thêm sản phẩm

1. Đăng nhập /admin/.
2. Bấm + Thêm sản phẩm.
3. Điền tên, danh mục (có thể gõ danh mục mới), mô tả tiếng Anh, link affiliate Amazon.
4. Chọn 1–8 ảnh JPG/PNG/WebP từ máy tính; đổi thứ tự để chọn ảnh bìa, điền mô tả ảnh nếu muốn. Thêm mô tả chi tiết (tối đa 5.000 ký tự) và video MP4/YouTube nếu có.
5. Chọn Hiển thị trên website.
6. Bấm Lưu sản phẩm; đợi thông báo thành công rồi làm mới trang công khai.

### Sửa, ẩn, xóa, sắp thứ tự

- Sửa: đổi thông tin, đường dẫn, hình ảnh. Ảnh và video không thay đổi sẽ được giữ nguyên.
- Ẩn/Hiện: thay trạng thái hiển thị cho khách, không mất nội dung.
- Xóa: xác nhận; sản phẩm bị loại khỏi danh mục. Ảnh đã tải vẫn được giữ trong Blobs để không làm hỏng ảnh dùng chung.
- ↑ / ↓: thay thứ tự sản phẩm trên trang chủ.
- Tải dữ liệu mới: dùng nếu có cảnh báo xung đột do chỉnh ở hai tab.
- Xuất dữ liệu JSON: bản sao thông tin danh mục và đường dẫn ảnh, không tự tải các tệp ảnh. Để sao lưu ảnh thật, tải các blob riêng từ giao diện Netlify.

### Hình ảnh & cài đặt

Có thể thay banner, Peterbilt/Kenworth, thêm YouTube/Facebook và Amazon Tracking ID. Bấm Lưu cài đặt.

Link sản phẩm riêng được ưu tiên. Nếu để trống, nút dẫn đến trang tìm kiếm Amazon với Tracking ID chung (nếu đã nhập). Dùng link chính thức do Amazon Associates cấp và kiểm tra theo chương trình của bạn trước khi quảng bá.

## 4. Lưu ý vận hành

- Cần có Netlify Functions + Netlify Blobs để quản trị online. Mở index.html trực tiếp trên máy chỉ xem được 6 mẫu ban đầu; admin offline không hoạt động.
- Gói này dùng Netlify Blobs site-wide, dữ liệu được giữ giữa các lần redeploy trên CÙNG project Netlify. Không xóa project nếu chưa sao lưu.
- Dung lượng mỗi ảnh tối đa 2 MB sau nén; hỗ trợ tối đa 250 sản phẩm. Ảnh đã tải có URL công khai, không tải tài liệu riêng tư.
- Các hình ảnh sản phẩm và xe ban đầu là ảnh minh họa AI. Hãy dùng ảnh bạn có quyền sử dụng; không tự sao chép hình ảnh/giá/review Amazon trái điều khoản.
- Trang quản trị một người dùng, bảo vệ bởi mật khẩu máy chủ; không có hệ thống đa tài khoản/khôi phục mật khẩu. Đổi mật khẩu bằng cập nhật biến ADMIN_PASSWORD rồi deploy lại.
- Gói Free có hạn mức credit, request, băng thông, compute và deploy tùy điều khoản của Netlify; kiểm tra Billing/Usage. Không cam kết miễn phí vô hạn.
- Mỗi chỉnh sửa nội dung lưu trực tiếp vào Blobs, không tạo production deploy mới. Các thay đổi mã nguồn mới cần GitHub/redeploy.
- Nếu trang web báo không tải được danh mục, kiểm tra Functions đã deploy, netlify.toml và log của hàm catalog.
- Nếu admin báo chưa cấu hình, kiểm tra ADMIN_PASSWORD, môi trường production và đã redeploy.
- Nếu muốn quay lại phiên bản mã nguồn cũ, Netlify có thể rollback deploy; dữ liệu Blobs không tự quay về phiên bản cũ khi rollback.

## 5. Kiểm thử

Đã chạy 28 kiểm thử Node với kho lưu trữ mô phỏng và bổ sung kiểm tra luồng Excel/ZIP qua DOM/API mô phỏng. Chưa kiểm thử qua trình duyệt thật hoặc tài khoản Netlify/CDN thật; sau triển khai hãy nhập thử 2–5 sản phẩm ẩn trước khi đưa lên trang công khai. 

Tài liệu chính thức: 
https://docs.netlify.com/start/quickstarts/deploy-from-repository/
https://docs.netlify.com/build/git-workflows/repo-permissions-linking/
https://docs.netlify.com/build/functions/environment-variables/
https://docs.netlify.com/build/data-and-storage/netlify-blobs/
