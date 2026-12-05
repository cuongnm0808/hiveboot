# Hive Boots

[English](README.md) | Tiếng Việt

Hive Boots là framework hỗ trợ **Data Spec-Driven Development (DSDD)**.
Framework giúp dự án khai báo rõ context cần thiết dưới dạng dữ liệu có cấu
trúc, sau đó phối hợp AI và con người để giải quyết, kiểm tra và duy trì dữ
liệu đó trong suốt vòng đời dự án.

## Ý tưởng DSDD

Thay vì chỉ dựa vào tài liệu tự do để lưu context dự án, mỗi dự án định nghĩa
các properties cần dùng cùng quy tắc tương ứng trong các đặc tả có cấu trúc.
JSON và YAML lưu dữ liệu dự án có thẩm quyền; khi cần, Markdown có thể được
sinh ra như một dạng trình bày dễ đọc.

Mỗi dự án tự chọn các phase và định nghĩa field, schema, nguồn dữ liệu, policy,
đầu ra và tiêu chí nghiệm thu phù hợp với từng phase. Không có danh sách phase
bắt buộc hoặc bộ properties dùng chung cho mọi dự án.

## AI đồng hành cùng con người giải quyết context

AI hỗ trợ con người giải quyết các properties cần thiết cho phase hiện tại.
AI có thể tham khảo bằng chứng được phép, đặt câu hỏi tập trung, đề xuất giá
trị và kiểm tra theo schema cùng policy của dự án. Con người làm rõ thông tin
còn thiếu, xử lý xung đột và phê duyệt thay đổi.

Nếu thiếu bằng chứng hoặc có thông tin mâu thuẫn, field vẫn ở trạng thái chưa
được giải quyết và cần con người xác nhận; AI không được tự bịa giá trị. Thay
đổi chỉ trở thành dữ liệu có thẩm quyền sau khi được kiểm tra hợp lệ và có
phê duyệt cần thiết từ con người.

## Hive Boots hỗ trợ quy trình như thế nào

1. **Định nghĩa** schema, field, workflow phase và policy do dự án sở hữu.
2. **Giải quyết** properties của phase hiện tại dựa trên bằng chứng được phép
   và trao đổi tập trung với con người.
3. **Kiểm tra** dữ liệu được đề xuất cùng các phụ thuộc theo quy tắc đã cấu
   hình.
4. **Xem xét và áp dụng** thay đổi đã được phê duyệt vào dữ liệu JSON hoặc
   YAML có thẩm quyền.
5. **Sinh** bản trình bày Markdown từ dữ liệu đã kiểm tra khi được yêu cầu.

Thư mục `.hive/` cung cấp các hợp đồng khai báo, schema, workflow, agent skill
và adapter. Mỗi dự án sở hữu cấu hình vận hành trong `.hive-config/` và có thể
tùy chỉnh cấu hình theo các phase riêng. Hive Boots cũng bao gồm runtime
Node.js cục bộ và installer để thiết lập các file framework.

## Bắt đầu nhanh

Installer yêu cầu Node.js 20+, npm, kết nối mạng và quyền truy cập repository
GitHub. Tại thư mục gốc của dự án muốn cài Hive, chạy:

```sh
npx github:cuongnm0808/hiveboot init
```

Sau đó làm theo hướng dẫn adapter của agent đã chọn và định nghĩa cấu hình
thuộc dự án cùng các phase cần dùng. Việc cài đặt thiết lập các file framework;
nó không tạo đầy đủ cấu hình dự án, không cấp quyền cho agent và không bảo đảm
agent phát hiện hoặc tuân thủ hướng dẫn.

## Phát triển và kiểm thử

Cài dependencies và chạy các bộ kiểm thử trong repository này:

```sh
npm install
npm test
npm run test:installer
```

`npm test` chạy typecheck TypeScript và các kiểm thử TypeScript.
`npm run test:installer` chạy kiểm thử installer.

Trong getting-started, agent tìm tên dự án trong thông tin workspace và hỏi
bạn xác nhận hoặc sửa tên đó. Nếu không tìm thấy tên phù hợp, agent hỏi bạn
trước khi tiếp tục. Sau khi xác nhận tên và ghi context checkpoint an toàn,
kiểm tra checkpoint trước khi resume bằng lệnh chạy trong workspace chứa
checkpoint:

```sh
node .hive/scripts/validate-checkpoint.cjs \
  /path/to/workspace/~temp/alice/run-1/checkpoint.json \
  --workspace /path/to/workspace \
  --scope alice --run-id run-1 --kind context
```

Lệnh kiểm tra shape, identity và đường dẫn scoped; nó chỉ đọc dữ liệu. Lệnh
không chứng minh độ bền khi ghi, tính xác thực của digest hay tính an toàn khi
chạy lại action. Nếu lệnh không khả dụng hoặc kiểm tra thất bại, dừng và xử lý
lỗi trước khi resume.

Khi AI agent chạy Getting Started trong một project bất kỳ đã cài Hive, agent
chạy script local trên bằng Node.js để kiểm tra checkpoint do workflow Hive của
project đó tạo dưới `<workspace>/~temp/<scope>/<run-id>/checkpoint.json`.
Installer đặt validator độc lập cùng schema vào `.hive/scripts/` và
`.hive/schemas/`, nên không cần tải package hoặc truy cập mạng để chạy. Script
chỉ kiểm tra schema, identity và đường dẫn của checkpoint, không kiểm tra cấu
hình project.

Nếu có nhiều workspace, chạy lệnh riêng cho từng checkpoint cần resume; mỗi
lần phải truyền đúng workspace root, user scope, run ID và đường dẫn checkpoint
của workspace đó. Không dùng kết quả validate của workspace này để resume
checkpoint thuộc workspace khác.

## Tài liệu

- [Hướng dẫn thiết lập và workflow của framework](.hive/readme.vi.md)
- [Framework setup guide in English](.hive/README.md)
- [Getting-started skill](.hive/skills/getting-started/SKILL.md)

## Phạm vi và giới hạn

Các hợp đồng khai báo và kiểm thử cục bộ của Hive mô tả workflow mong đợi;
chúng không chứng minh một nền tảng AI cụ thể sẽ thực thi workflow, có quyền
truy cập nguồn dữ liệu hay có thể thực hiện mọi thao tác filesystem an toàn.
Việc đăng ký source hoặc strategy không tự cấp quyền truy cập. Hãy tuân thủ
yêu cầu phê duyệt của con người và quyền của nền tảng; không đưa thông tin xác
thực hoặc bí mật vào dữ liệu dự án, bằng chứng, prompt hay file được sinh ra.
