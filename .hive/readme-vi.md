# Khung Hive cho artifact

Hive là tập hợp hợp đồng khai báo cho agent, không phải runtime thực thi. Xem [catalog](config-definitions/catalog.yaml), [invariants](config-definitions/invariants.yaml), [skill artifact](skills/artifact/SKILL.md) và [hướng dẫn tiếng Anh](README.md).

## Cài đặt và thiết lập

Đặt `.hive/` trong workspace và tạo `.hive-config/` thuộc sở hữu dự án. [Cấu hình ví dụ](../.hive-config/project.yaml) và các phase chỉ là điểm khởi đầu, không phải schema nghiệp vụ bắt buộc. Chỉ sao chép ví dụ vào vị trí mới hoặc hợp nhất có chủ đích; không ghi đè cấu hình hiện có. Chọn adapter [GitHub Copilot](adapters/github-copilot.md), [Claude](adapters/claude.md), [Cursor](adapters/cursor.md) hoặc [Kiro](adapters/kiro.md), làm theo cách gọi thủ công và kiểm tra quyền truy cập. Hai skill chuẩn `artifact` và `getting-started` nằm trong `.hive/skills/`; thư mục này không tự cài đặt skill cho nền tảng.

Để bật onboarding knowledge cho dự án mới, sao chép [knowledge.schema.json](defaults/knowledge.schema.json) vào `.hive-config/schema/knowledge.schema.json` và [knowledge-fields.yaml](defaults/knowledge-fields.yaml) vào `.hive-config/fields/knowledge.yaml`. Tạo thư mục cha nếu cần, không ghi đè chỉnh sửa của dự án. Các bản sao phải độc lập và có thể chỉnh sửa, không phải liên kết tới mặc định của framework. Cấu hình [phase knowledge](../.hive-config/phases/knowledge.yaml), delta policy, template và registry trước khi sử dụng.

## Cấu hình dự án

Trong [project.yaml](../.hive-config/project.yaml), `config_root` chọn gốc cấu hình dự án; `sources` trỏ tới `sources.yaml` và `strategies` trỏ tới `strategies.yaml`. Tùy chỉnh đồng bộ `master_boundary`, `changes_boundary`, `render_boundary` với `master.output_path`, `changes.cr_output_path`, `changes.delta_output_path` và `render.output_path` của phase. Các boundary phải tách biệt, không lồng nhau sau khi giải quyết đường dẫn và symlink; `~temp/` luôn nằm trong workspace. Đầu ra bên ngoài cần `allow_external_output` được bật rõ ràng, boundary tương ứng và quyền của nền tảng. Kiểm tra đường dẫn an toàn, đích duy nhất, phần mở rộng và chỉ dùng placeholder `artifact_slug`, `cr_id`, `delta_id` theo catalog.

Dự án sở hữu JSON Schema trong config root: schema quy định kiểu, cấu trúc và trường bắt buộc cho master JSON hoặc YAML. [Phase requirements](../.hive-config/phases/requirements.yaml) mẫu dùng YAML; knowledge dùng JSON. Trong `master.fields`, mỗi `config` trỏ tới file policy; không có `path` thì nạp mọi policy theo thứ tự file, còn `path` chọn một `schema_path` tương ứng. Mỗi field có `resolution.sources` theo thứ tự và `resolution.steps` gồm các action `instruction` hoặc `strategy` theo thứ tự. Giới hạn `max_attempts` bao gồm lần đầu và kiểm tra giới hạn field và phase.

Đăng ký nguồn ngoài trong [sources.yaml](../.hive-config/sources.yaml) và strategy trong [strategies.yaml](../.hive-config/strategies.yaml). Ví dụ đăng ký `project_knowledge` chỉ đọc và `lookup_project_knowledge` qua `framework_ref`; field vẫn phải cho phép nguồn và tham chiếu strategy riêng. Các nguồn dựng sẵn `user_prompt` và `project_context` cũng phải được field cho phép. MCP còn cần `tool_allowlist` của nguồn và quyền thực tế của nền tảng. Đăng ký không cấp quyền; không đưa thông tin xác thực hoặc bí mật vào cấu hình, bằng chứng, prompt, đầu ra hay checkpoint.

## Onboarding và giải quyết field

Gọi [getting-started](skills/getting-started/SKILL.md) để thu thập knowledge từng phần, mỗi lần một câu hỏi cụ thể. Lần khởi tạo đầu không được phụ thuộc master knowledge chưa tồn tại. Dùng nguồn được phép, xác thực từng field và lưu bằng chứng an toàn. Thiếu bằng chứng hoặc xung đột làm field bị chặn và run chuyển sang `needs_human`; hỏi con người làm rõ, không tự bịa. Chỉ bỏ field tùy chọn khi con người xác nhận, không còn xung đột và schema cho phép. Không bỏ qua field bắt buộc hoặc xung đột.

Chỉ lưu tiến độ an toàn trong `~temp/<user-scope>/<run-id>/` khi đã xác minh khả năng ghi checkpoint bền vững và khôi phục. Tiếp tục từ checkpoint hợp lệ trong cùng user scope và field, giữ các field đã giải quyết không bị ảnh hưởng; hỏi con người chọn nếu có nhiều run phù hợp. Kiểm tra thay đổi config và schema, chặn field bị ảnh hưởng để xem xét; không dựng lại trạng thái thiếu từ chat hoặc chạy lại action có kết quả không chắc chắn. Chi tiết trong [lifecycle](workflow/lifecycle.yaml).

## Phê duyệt, apply và khôi phục

`master/` là trạng thái JSON hoặc YAML hiện hành duy nhất; `changes/` chứa change request (CR) và delta; `generated/` chứa Markdown sinh ra. Bản nháp hoặc delta không phải master. Khi tạo mới dùng dấu mốc master vắng mặt tường minh; khi cập nhật dùng revision hiện tại. Onboarding knowledge đã tồn tại phải đề xuất CR/delta mới, không ghi đè trực tiếp.

Đưa snapshot delta bất biến cho người có thẩm quyền phê duyệt. Kiểm tra lại phê duyệt, base và toàn bộ phụ thuộc xác thực; kiểm tra candidate đầy đủ theo schema, tham chiếu và quy tắc liên trường. Xung đột hoặc thay đổi base phải dừng apply và yêu cầu delta cùng phê duyệt mới. Trước khi ghi, xác minh quyền, isolation, guarded atomic apply hoặc khôi phục đầy đủ, bản ghi thao tác bền vững và cập nhật CR an toàn theo [publish](workflow/publish.yaml). Nếu chưa biết khả năng nào, dừng và hỏi con người hoặc tìm công cụ đã được xác minh. Khi apply thất bại hoặc bị gián đoạn, kiểm tra bằng chứng bền vững và đối soát kết quả thực tế dưới guard cần thiết; không báo thành công hay tự apply lại khi kết quả chưa chắc chắn.

Chỉ build Markdown khi có yêu cầu, từ master hiện tại đã kiểm tra và template cấu hình, không từ bản nháp. Cấu hình ignore `/generated/` và `/~temp/`; từ chối Markdown đã được Git theo dõi hoặc khi không xác định được trạng thái, không tự thay đổi Git index. Apply không tự build hoặc dọn dẹp. Sau apply đã xác minh, có thể ghi master provenance bên ngoài master tại `changes/provenance.json`; registry ánh xạ master path tới danh tính artifact, revision kết quả, CR/delta đã apply, digest và operation. Chỉ dọn dẹp khi được yêu cầu hoặc có policy rõ ràng, với isolation đã xác minh: giữ phase CR chưa hoàn tất, delta chưa apply, CR được record master provenance tham chiếu và run đang hoạt động hoặc bị chặn. Không suy ra điều kiện từ nội dung master hoặc record bị thiếu. Chỉ xóa change đủ điều kiện và không thay đổi master. Hive không tự tạo Git commit.

## Kiểm thử và giới hạn

Từ gốc dự án, cài dependencies Node.js và chạy:

```sh
npm install
npm test
```

Runtime và test dùng TypeScript; `npm run typecheck` chạy `tsc --noEmit`, còn `npm test` chạy cả hai file test qua `tsx`.

Các test kiểm tra file khai báo, liên kết cục bộ và runtime Node.js, không chứng minh hành vi agent, quyền công cụ hay atomicity. Agent conformance là công việc riêng của Task 7; khả năng chưa có điều kiện kiểm tra vẫn chưa được xác minh.