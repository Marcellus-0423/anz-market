# ANZ MARKET

Website khách hàng có danh mục sản phẩm, giỏ hàng, ưu đãi, điểm tích lũy và theo dõi đơn. Danh mục hiển thị giá bán của cửa hàng bằng Ft. Khách có thể điền và sửa thông tin người nhận trước khi xác nhận đơn. Hệ thống lưu đơn thử riêng với đơn thật.

## Dùng trên điện thoại

- Mở trang bằng Safari hoặc Chrome. Chọn **Thêm vào màn hình chính** ở trang chủ hoặc trong tài khoản. Nếu máy không mở hộp cài tự động, làm theo hướng dẫn của trình duyệt.
- Trên iPhone và iPad, mở ANZ MARKET từ biểu tượng vừa thêm trước khi bật thông báo.
- Mở chuông thông báo rồi chọn **Thông báo trên điện thoại**. Bạn có thể chọn trạng thái đơn hàng, ưu đãi hoặc cả hai. Mỗi thiết bị có nút gửi thử và tắt riêng.
- Chạm **Thẻ QR** ở thanh dưới hoặc **Mở thẻ QR** trên trang chủ để đưa thẻ cho nhân viên quét. Có thể chọn **Phóng to mã QR** hoặc đọc mã thẻ bên dưới. Nhân viên có quyền tra cứu có thể mở liên kết từ mã QR, dùng máy quét hoặc nhập mã trong **Tra cứu thẻ thành viên**.
- Trong thẻ thành viên, chạm **Thêm vào Ví Apple** trên iPhone rồi xác nhận **Thêm**. Thẻ Wallet hiển thị đúng mã quét tại quầy, số điểm tại thời điểm lưu và liên kết xem điểm hiện tại. Khi cửa hàng chưa bật phát hành thẻ, khách có thể quét thẻ trên web hoặc chạm **Lưu ảnh QR** để dùng tại quầy.
- Trong **Ưu đãi**, bấm **Dùng mã** để hiện mã QR cho nhân viên quét tại quầy. Mã QR chứa mã phiếu in bên dưới. Để dùng trên web, bấm **Áp vào đơn đặt hàng** hoặc **Chọn mã ưu đãi** khi đặt hàng. Mỗi đơn dùng tối đa một mã đủ điều kiện.
- Mở một đơn đã hoàn tất trong **Đơn hàng** để xem hoặc in phiếu mua hàng cùng số điểm đã cộng.
- Trong **Ví**, chọn **Mua thẻ** và đưa mã cho thu ngân. Khi thu ngân xác nhận, thẻ xuất hiện trong Ví với số dư còn lại ở mặt trước. Chạm vào thẻ muốn xem, rồi chạm đúp hoặc chọn **Lật thẻ** để xem mệnh giá ban đầu và ngày mua. Chọn **Thanh toán** để mở mã QR của thẻ đang xem.

## Chạy trên máy

Yêu cầu Node.js từ 22.13.

1. Cài phụ thuộc bằng npm ci.
2. Chạy npm run build để tạo cấu hình Wrangler.
3. Khởi tạo cơ sở dữ liệu D1 cục bộ từ thư mục dự án.

~~~powershell
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_daffy_mystique.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_natural_sleepwalker.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_remarkable_alex_power.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0003_quiet_lily_hollister.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0004_buckme.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0005_gift_wallet.sql
~~~

4. Chạy npm run dev. Dùng nút đăng nhập để thử tài khoản cục bộ.
5. Thêm sản phẩm, đặt đơn thử rồi chọn **Mô phỏng hoàn tất đơn** ở trang đơn hàng. Điểm mới xuất hiện trong mục **Tích điểm**.

## Cấu hình vận hành

- Dữ liệu sản phẩm nằm trong [lib/market-products.json](lib/market-products.json) và ảnh tương ứng trong [public/market/products](public/market/products). Danh mục, ưu đãi, phí giao hàng và cách tính điểm nằm trong [lib/market.ts](lib/market.ts).
- Khi sẵn sàng nhận đơn, đặt biến môi trường Sites STORE_MODE=live và STORE_MANAGER_EMAILS gồm các email nhân viên, phân cách bằng dấu phẩy. Nhân viên đăng nhập bằng đúng email đã cấu hình và mở **Tài khoản → Quản lý đơn hàng**.
- Sau khi khách đặt, nhân viên xác nhận, cập nhật tình trạng và hoàn tất đơn. Hệ thống cộng điểm một lần khi đơn chuyển sang hoàn tất. Phương thức hiện tại là thanh toán khi nhận hàng.
- **Quầy thẻ quà tặng** nằm trong **Quản lý đơn hàng** và **Ví** của tài khoản nhân viên. Dùng camera điện thoại để mở liên kết QR hoặc dùng máy quét trên ô **Quét mã của khách**. Với mã mua thẻ, xác nhận sau khi đã thu tiền. Với mã thanh toán, nhập tổng hóa đơn rồi xác nhận. Màn hình hiện số đã trả từ thẻ, số còn phải thu và số dư sau giao dịch. Mã thanh toán có hiệu lực năm phút và dùng một lần.
- Bộ thẻ ANZ MARKET gồm 3.000, 5.000, 10.000 và 20.000 Ft. Có thể đặt `GIFT_CARD_DENOMINATIONS` thành danh sách mệnh giá nguyên theo Ft, phân cách bằng dấu phẩy. Chế độ thử cho phép mô phỏng quét thẻ của chính tài khoản đó.
- Web Push dùng khóa VAPID P-256 lưu dưới dạng JWK trong biến bí mật Sites WEB_PUSH_JWK. Giữ khóa này ổn định để các thiết bị đã đăng ký tiếp tục nhận thông báo.
- Trong **Quản lý đơn hàng**, mục **Gửi thông báo ưu đãi** gửi từng mã một lần đến các thiết bị đã chọn nhận ưu đãi. Có thể tiếp tục một đợt gửi đang dở.
- Tài khoản, ưu đãi đã lưu và đơn hàng được tách theo người dùng. Quyền xem website do cài đặt chia sẻ của Sites quản lý.

### Phát hành thẻ Apple Wallet

Đăng ký Pass Type ID và cấp chứng chỉ cho ANZ MARKET trong tài khoản Apple Developer của cửa hàng. Đặt các giá trị sau vào biến bí mật của Site. [Hướng dẫn cấp chứng chỉ của Apple](https://developer.apple.com/help/account/capabilities/create-wallet-identifiers-and-certificates/)

- `APPLE_WALLET_SIGNER_CERT` chứa chứng chỉ Pass Type ID ở định dạng PEM.
- `APPLE_WALLET_SIGNER_KEY` chứa khóa riêng RSA dạng PEM khớp với chứng chỉ. Nếu khóa được mã hóa, đặt thêm `APPLE_WALLET_KEY_PASSPHRASE`.
- Máy chủ đọc Pass Type ID và Team ID từ chứng chỉ, dùng chứng chỉ trung gian WWDR G4 đi kèm. Khi Apple đổi bên ký, có thể cung cấp chứng chỉ trung gian PEM tương ứng qua `APPLE_WALLET_WWDR_CERT`. [Chứng chỉ trung gian Apple](https://developer.apple.com/help/account/certificates/wwdr-intermediate-certificates/)

Mở lại thẻ thành viên sau khi cấu hình. Trên iPhone, kiểm tra bản xem trước trong Ví và quét mã tại quầy bằng tài khoản nhân viên.
