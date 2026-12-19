# Quy ước code

Áp dụng cho mọi code trong `src/`. Mục tiêu: người mới đọc là hiểu, và sửa hay nâng cấp một chỗ mà không làm hỏng chỗ khác.

## Thư mục và tên file

- **Chia thư mục theo chức năng, không theo loại file.** Ví dụ `src/engine/battle/`, `src/adventure/`. Không làm kiểu `src/functions/` hay `src/constants/`.
- **Tên file:** tiếng Anh, `kebab-case`, là danh từ nói rõ nội dung. Ví dụ `damage-calc.js`, `move-table.js`, `beam-clash.js`.
- **Một file chỉ làm một việc.** Vượt khoảng 500 dòng thì cân nhắc tách theo việc con. File dữ liệu thuần thì không giới hạn.
- **Không dùng tên chung chung** như `utils.js`, `misc.js`, `kit.js`, `helpers.js`. Tiện ích dùng chung để trong `src/shared/` và đặt tên theo chủ đề, ví dụ `shared/math/easing.js`, `shared/random/seeded-rng.js`.
- **Mỗi thư mục lớn có một `index.js`** export những gì bên ngoài được dùng. Code bên ngoài chỉ import qua `index.js` đó.

## Tên biến, hàm, hằng số

| Loại | Kiểu viết | Ví dụ |
|---|---|---|
| Biến, tham số | `camelCase` | `activeMon`, `teamIndex` |
| Hàm | `camelCase`, bắt đầu bằng động từ | `computeDamage()`, `applyStatus()`, `loadSpecies()` |
| Giá trị boolean | tiền tố `is` / `has` / `can` / `should` | `isFainted`, `hasMegaEvolved`, `canSwitch` |
| Hằng số | `UPPER_SNAKE_CASE` | `MAX_TEAM_SIZE`, `PIXELS_PER_METRE` |
| Class | `PascalCase` | `BattleState`, `MoveAnimation` |

- **Không viết tắt khó hiểu.** Chỉ dùng những từ viết tắt quen thuộc trong game: `hp`, `xp`, `id`, `dex`, `fx`, `ui`, `rng`, `px`, `ms`.
- **Thay số "magic" bằng hằng số có tên, ghi rõ đơn vị.** Ví dụ `const PIXELS_PER_METRE = 36 / 1.7;`, không viết `36*m/1.7` giữa biểu thức.
- **Tên mang theo đơn vị nếu có:** `durationMs`, `heightPx`, `delayTicks`.

## Ghi chú (comments)

Ghi chú trong code viết bằng **tiếng Anh**, khớp với tên biến và code sẵn có. Tài liệu trong `docs/` và README viết bằng tiếng Việt.

- **Đầu mỗi file:** module này làm gì, ai dùng nó, phụ thuộc chính là gì (2–5 dòng).
- **Mỗi hàm export:** JSDoc gồm mô tả, `@param` kèm kiểu và đơn vị, `@returns`.
- **Trong thân hàm:** giải thích **tại sao**, luật game và công thức. Không lặp lại điều code đã nói rõ.
- **Chỗ khác bản gốc PB Ranked** phải đánh dấu `// PB change: …` để còn so được với bản gốc: `engine/pb-ranked/` cho engine, còn lại là `vendor/pixelmon-battle/` trong lịch sử git (trước commit `aff9e9681` đã xoá nó).
- **Đường tắt có giới hạn:** `// shortcut: <giới hạn>, <khi nào cần nâng cấp>`.

## Tổ chức code

Trong giai đoạn 1–4 của [kế hoạch tái cấu trúc](restructure-plan.md), code cũ chỉ được đổi tên, thêm ghi chú và tách file, để giữ tính năng 100%.
Các quy tắc dưới đây áp dụng cho code cũ từ giai đoạn 5, và áp dụng ngay cho mọi code mới.

- **Một hàm chỉ làm một việc.** Hàm dài khoảng 60 dòng trở lên thì tách các bước con thành hàm riêng có tên.
- **Logic lặp lại từ 2 nơi trở lên thì gom vào một hàm dùng chung.** Không tạo abstraction cho thứ chỉ dùng một lần.
- **Tách dữ liệu ra khỏi logic.** Bảng chiêu, chỉ số, pixel art nằm trong file dữ liệu riêng (`data/`), không viết lẫn trong hàm.
- **Ưu tiên hàm thuần** (cùng input thì cùng output, không đụng DOM hay trạng thái toàn cục) cho luật game, để test được.
- **Import tương đối trong cùng tính năng, import qua `index.js` khi khác tính năng.** Không để import vòng.

## Định dạng

- Prettier, cấu hình trong `.prettierrc`. Chạy `npm run format` trước khi commit.
