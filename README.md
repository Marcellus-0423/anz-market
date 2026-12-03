# ANZ MARKET

Website khách hàng có danh mục sản phẩm, giỏ hàng, ưu đãi, điểm tích lũy và theo dõi đơn. Phiên bản trải nghiệm dùng danh mục và quy tắc giá mẫu bằng Ft. Đơn thử chỉ ghi thông tin mẫu và lưu riêng với đơn thật.

## Chạy trên máy

Yêu cầu Node.js từ 22.13.

1. Cài phụ thuộc bằng npm ci.
2. Chạy npm run build để tạo cấu hình Wrangler.
3. Khởi tạo cơ sở dữ liệu D1 cục bộ từ thư mục dự án.

~~~powershell
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_daffy_mystique.sql
~~~

4. Chạy npm run dev. Dùng nút đăng nhập để thử tài khoản cục bộ.
5. Thêm sản phẩm, đặt đơn thử rồi chọn **Mô phỏng hoàn tất đơn** ở trang đơn hàng. Điểm mới xuất hiện trong mục **Tích điểm**.

## Cấu hình vận hành

- Cập nhật danh mục, giá, ưu đãi, phí giao hàng và cách tính điểm trong [lib/market.ts](lib/market.ts). Hai ảnh minh họa tạo bằng ImageGen nằm trong [public/market](public/market).
- Khi sẵn sàng nhận đơn, đặt biến môi trường Sites STORE_MODE=live và STORE_MANAGER_EMAILS gồm các email nhân viên, phân cách bằng dấu phẩy. Nhân viên đăng nhập bằng đúng email đã cấu hình và mở **Tài khoản → Quản lý đơn hàng**.
- Sau khi khách đặt, nhân viên xác nhận, cập nhật tình trạng và hoàn tất đơn. Hệ thống cộng điểm một lần khi đơn chuyển sang hoàn tất. Phương thức hiện tại là thanh toán khi nhận hàng.
- Tài khoản, ưu đãi đã lưu và đơn hàng được tách theo người dùng. Quyền xem website do cài đặt chia sẻ của Sites quản lý.
