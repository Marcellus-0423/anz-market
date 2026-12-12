# Ghép thẻ ANZ MARKET với Nexdo Seller

Đây là giao diện mà ANZ MARKET đã chuẩn bị để phía Nexdo Seller triển khai. Phạm vi gồm hồ sơ thành viên và mã thẻ tại cửa hàng. Đơn hàng, điểm, ưu đãi và thẻ quà tặng trên web giữ nguyên theo tài khoản ANZ MARKET.

## Bật kết nối

| Biến máy chủ trong Sites | Giá trị |
| --- | --- |
| `NEXDO_SELLER_URL` | Đường dẫn HTTPS gốc dành cho ANZ, ví dụ `https://seller.example.test/anz`. Thay bằng địa chỉ thật, không kèm tham số hay thông tin đăng nhập. |
| `NEXDO_SELLER_TOKEN` | Khóa riêng của cửa hàng. Đặt dưới dạng bí mật, giới hạn quyền đọc và cập nhật hồ sơ thành viên ANZ. |

Để trống các biến khi Seller chưa sẵn sàng. Khách vẫn có thể kiểm tra định dạng mã ngay trên thiết bị hoặc đăng ký mới. Website chỉ gửi mã để tra cứu khi có đủ cấu hình và khách đã đăng nhập. Thử cả hai yêu cầu dưới đây trên hệ thống thử nghiệm trước khi bật cho khách thật.

Cả hai yêu cầu dùng `POST`, `Content-Type: application/json` và `Authorization: Bearer <NEXDO_SELLER_TOKEN>`. Máy chủ ANZ tự gắn thông tin đăng nhập. Thời gian chờ mỗi yêu cầu là 8 giây. Máy chủ không theo chuyển hướng. Không ghi mã thẻ, token hoặc hồ sơ vào nhật ký.

## 1. Tra cứu trước khi khách xác nhận

`POST /members/lookup`

~~~json
{
  "accountId": "web-123",
  "accountEmail": "an@example.test",
  "cardCode": "0001234567890"
}
~~~

- `accountId` là định danh tài khoản web ổn định. `accountEmail` lấy từ phiên đăng nhập, độc lập với email liên hệ mà khách có thể sửa.
- `cardCode` luôn là chuỗi để giữ số 0 ở đầu. Website bỏ khoảng trắng, chuyển thành chữ hoa và nhận 4–32 ký tự A–Z, 0–9 hoặc dấu gạch nối ở giữa. Mã giới thiệu và mã thẻ quà tặng của ANZ được dành riêng. Camera đọc Code 128, Code 39, EAN-13, EAN-8, ITF và QR chứa mã hoặc đường dẫn thẻ ANZ dạng `/#quan-ly/<mã>`.
- Seller phải kiểm tra quyền sở hữu trước khi trả hồ sơ. Với thẻ chưa liên kết, đối chiếu email đăng nhập với email đã xác minh tại quầy hoặc dùng phương thức xác minh tương đương. Nếu chưa xác minh được, trả HTTP 403 và hướng dẫn khách xác minh tại quầy. Mã thẻ riêng lẻ không đủ làm bằng chứng.
- Khi thẻ đã gắn với một tài khoản, kiểm tra theo định danh ổn định. Không cho phép đổi chủ bằng cách thay email. Lần tra cứu không tạo liên kết và không cập nhật hồ sơ.

Trả HTTP 200 sau khi xác minh thành công.

~~~json
{
  "verifiedAccountId": "web-123",
  "customerId": "nx-456",
  "cardCode": "0001234567890",
  "linkToken": "opaque-short-lived-ticket",
  "profile": {
    "name": "Nguyễn An",
    "phone": "+36 30 000 0001",
    "email": "an@example.test",
    "birthdayDay": 14,
    "birthdayMonth": 7
  }
}
~~~

`customerId` là định danh khách hàng ổn định của Seller, kiểu chuỗi tối đa 128 ký tự. `verifiedAccountId` phải khớp với tài khoản vừa được xác minh. Seller cấp `linkToken` ngẫu nhiên, tối đa 2.048 ký tự, thời hạn ngắn, ràng buộc với cửa hàng, tài khoản, khách hàng, mã thẻ và phiên bản hồ sơ. Các trường liên hệ còn thiếu có thể trả `null`. Website dùng tên và email đăng nhập để gợi ý nếu thiếu, các mục khác để trống.

## 2. Xác nhận và lưu thông tin khách đã kiểm tra

`POST /members/confirm`

~~~json
{
  "accountId": "web-123",
  "accountEmail": "an@example.test",
  "cardCode": "0001234567890",
  "linkToken": "opaque-short-lived-ticket",
  "profile": {
    "name": "Nguyễn Minh An",
    "phone": "+36 30 000 0001",
    "email": "an@example.test",
    "birthdayDay": 14,
    "birthdayMonth": 7
  }
}
~~~

- Lần đầu, Seller kiểm tra lại `linkToken` và các ràng buộc, rồi ghi liên kết và thay đổi trong cùng giao dịch. Mỗi tài khoản liên kết với một khách hàng duy nhất, mỗi mã thẻ thuộc một tài khoản duy nhất.
- Khi khách chỉnh sửa sau khi liên kết, ANZ gửi `customerId` thay cho `linkToken`. Seller chỉ chấp nhận khi bộ `accountId`, `customerId` và `cardCode` đã liên kết khớp nhau.
- Tên và email liên hệ là bắt buộc. Điện thoại có thể là chuỗi rỗng. Ngày và tháng sinh cùng có giá trị hoặc cùng là `null`. Chỉ ghi năm trường này. Giữ nguyên năm sinh, điểm và các dữ liệu khác của Seller.
- Nếu nhận lại cùng một yêu cầu đã xử lý thành công, trả lại đúng kết quả đã lưu. Không ghi đè một thay đổi mới hơn bằng lần gửi lại cũ. Website chỉ lưu liên kết ở D1 sau khi nhận được xác nhận thành công.

Trả HTTP 200 cho cả hai trường hợp.

~~~json
{
  "verifiedAccountId": "web-123",
  "customerId": "nx-456",
  "cardCode": "0001234567890"
}
~~~

Thẻ trên web sẽ dùng mã cửa hàng thay cho mã web đã phát trước đó. Nếu khách đã lưu ảnh mã vạch cũ, hãy lưu lại ảnh từ **Thẻ điểm** sau khi liên kết.

## Lỗi và kiểm thử

| Phản hồi từ Seller | Xử lý trên web |
| --- | --- |
| 403 hoặc 404 | Không tiết lộ hồ sơ. Khách kiểm tra lại mã và email hoặc nhờ nhân viên hỗ trợ. |
| 409 hoặc 410 | Khách quét lại vì hồ sơ thay đổi hoặc mã xác nhận đã hết hạn. |
| 401, 429, 5xx, chuyển hướng, quá thời gian hoặc sai cấu trúc | Báo chưa thể kết nối, giữ dữ liệu web hiện tại. |

Chạy `npm run build` rồi `node --test scripts/test-member-link.mjs`. Bộ kiểm thử chạy Worker đã build với D1 tạm thời và Seller giả lập. Khi ghép thật, dùng thẻ thử để kiểm tra quyền sở hữu, sửa một trường, xác nhận rồi đối chiếu trên cả Seller và ANZ. Thử thêm một tài khoản khác để kiểm tra trường hợp từ chối liên kết trùng.
