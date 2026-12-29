# Smoke test

Kiểm bằng tay sau mỗi bước của [kế hoạch tái cấu trúc](../docs/restructure-plan.md) (phép kiểm 4.5). Đây là lớp cuối: bắt những gì
máy không thấy, gồm hình vẽ, âm thanh và cảm giác điều khiển. Phần máy kiểm được thì đã nằm trong `npm test`.

## Ảnh chụp trước/sau

```
node tests/smoke/capture.js <thư mục ảnh>/before     # trước khi sửa
node tests/smoke/capture.js <thư mục ảnh>/after      # sau khi sửa
```

Script chụp 3 trang (builder, Royale, Adventure), mỗi trang chụp khi đã tải xong. Lỗi trang nào ném ra thì in kèm.
So từng cặp ảnh: phải giống nhau, trừ những phần vốn ngẫu nhiên (đội bot, đảo Royale).

`node tests/smoke/adventure-battle.js <thư mục ảnh> [--dist]` mở một trận hoang dã trong Adventure (save mới, starter Charmander, gặp Pokémon trong cỏ) và chụp lại. Đây là phần duy nhất của `app.js` mà bản demo chạy nhưng `capture.js` không tới được. Script in ra các nút đang hiện trên màn hình trận và các lỗi trang.

## Danh sách kiểm tay

Chạy `npm run dev`, mở http://localhost:8765, và mở DevTools ở tab Console. Không được có lỗi đỏ nào trong suốt quá trình.

- [ ] **Builder:** danh sách Pokémon hiện đủ, tìm kiếm và bộ lọc hoạt động, mở được thẻ thông tin `i`.
- [ ] **Đội:** chọn 3 Pokémon, đổi chiêu, cho cầm đồ (bật "Vật phẩm bổ trợ" trước), đổi skin; ai có Mega / Primal / G-Max có hình đá ở ô của nó và nút tròn trong trận.
- [ ] **Đấu bot 3v3 (2D):** vào trận, đi lại, dùng chiêu 1–4, đổi Pokémon, Mega Evolve, đánh tới khi có kết quả.
- [ ] **Đấu bot 3D:** như trên nhưng ở chế độ xem 3D.
- [ ] **Doubles, Tag team, Free-for-all, Pick 4:** mỗi thể thức vào trận và đánh khoảng 30 giây.
- [ ] **Custom:** 1 đấu 3 và 3 đấu 1 với số Pokémon mỗi đội khác nhau, chọn trainer và sàn đấu; vào đúng sàn, nút Aim đi hết các đối thủ.
- [ ] **Đổi dạng trong trận:** các Pokémon có dạng riêng (Rotom, Castform, Darmanitan, Giratina, Arceus…) đổi dạng được.
- [ ] **Royale:** tải xong đảo, nhảy dù, đi lại, đánh một trận.
- [ ] **Adventure:** tạo save mới, chọn starter, đi lại, gặp Pokémon hoang dã và bắt, đấu một trainer, lưu, tải lại trang rồi load save.
- [ ] **Âm thanh:** có nhạc và tiếng chiêu.
- [ ] **Build:** `npm run build`, `npm run preview` cho kết quả giống `npm run dev`. `npm run apk` build không lỗi. `npm run pages` không lỗi.
