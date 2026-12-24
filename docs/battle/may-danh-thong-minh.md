# Máy đánh thông minh

Tài liệu này ghi cách máy điều khiển Pokémon đọc tình huống và chọn cách ứng phó. Nó áp dụng cho Pokémon của máy và cho Pokémon của người chơi khi đang ở chế độ Tự động.

## 1. Ý tưởng gốc (24/12/2026)

- Biết nấp sau tường và né khi tường sắp vỡ.
- Biết lúc nào nên dùng chiêu nào: để né, để dội lại, để hai tia giằng co, hay để dịch chuyển ra sau lưng đối thủ.
- Biết mình kháng hệ của chiêu thì lấy thân đỡ như Arceus trong anime, để áp sát và đánh trúng hơn.
- Đấu đội thì phối hợp: bao vây, dồn đòn vào con đang yếu thế, tung đòn kết hợp.

## 2. Các bước

| Bước | Nội dung                                                                                               | Trạng thái |
| ---- | ------------------------------------------------------------------------------------------------------ | ---------- |
| 1    | Nấp sau tường đá, tường băng (`57-elements/cover.js`, xem [tuong-tac-he.md](tuong-tac-he.md), bước 11) | Xong       |
| 2    | Đọc đòn đang tới và trả lời đúng lúc (`69-battle-wits`)                                                | Xong       |
| 3    | Phối hợp trong đấu đội                                                                                 | Chưa làm   |

## 3. Bước 2: đọc đòn và trả lời

Trước bước này, máy né ngay khi đối thủ vừa ra chiêu, tức là quá sớm, và trong trận xếp hạng cú né không làm đòn trượt. Khoảng 9 trên 10 đòn vẫn trúng.

**Nhận ra đòn.** Máy không phải lúc nào cũng đọc được. Tỉ lệ theo cấp của máy: 20%, 35%, 55%, 65%, 75%, 85% (cấp 1 đến 6). Pokémon của người chơi ở chế độ Tự động: 60%. Nhận ra rồi vẫn cần 6 đến 14 nhịp phản ứng, nên đòn rất nhanh thì không kịp trả lời.

**Chọn cách trả lời.** Máy so các cách đang dùng được rồi chọn một, có chút ngẫu nhiên:

| Cách                       | Khi nào                                                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rời khỏi chỗ đó bằng chiêu | Có chiêu ẩn mình hoặc dịch chuyển kịp giờ (Shadow Sneak, Extreme Speed, Aerial Ace, Fly, Dig, Phantom Force...). Đòn trượt, và máy đánh từ sau lưng                                   |
| Bắn trả để giằng co        | Đòn tới là tia hoặc cầu năng lượng, và chiêu của mình mạnh ít nhất 65% so với nó                                                                                                      |
| Lấy thân đỡ                | Hệ của mình kháng hoặc miễn nhiễm hệ của chiêu, và còn trên 35% HP (miễn nhiễm thì không cần). Máy lao xuyên qua đòn tới sát đối thủ rồi ra chiêu, kể cả khi chiêu của đối thủ đã tắt |
| Dội lại                    | Có Counter (đòn vật lý), Mirror Coat (đòn đặc biệt) hoặc Metal Burst                                                                                                                  |
| Dựng khiên                 | Có Protect hay chiêu tương tự, dựng lên ngay trước lúc đòn tới                                                                                                                        |
| Nhảy né                    | Lượt lướt đã hồi. Con càng to càng ít chọn cách này. Mewtwo dịch chuyển ra sau lưng đối thủ                                                                                           |
| Thủ                        | Khi các cách trên không dùng được                                                                                                                                                     |
| Đánh đổi                   | Cứ đánh theo ý mình                                                                                                                                                                   |

Mọi thời gian chờ (hồi chiêu, lượt lướt 90 nhịp, lượt thủ) vẫn như cũ.

**Luật mới cho cả hai bên:**

- Né đúng lúc thì đòn trượt: đòn tới trong vòng 36 nhịp sau cú né của người chơi hoặc của phần này sẽ hụt (cú né tự có của engine: 26 nhịp). Chiêu bắn kéo dài vẫn có thể quét trúng phần cuối. Earthquake, Surf, chiêu luôn trúng và Psychic thì không nhảy né được.
- Đang ẩn mình hoặc dịch chuyển bằng chiêu thì đòn bắn ra từ trước đó trượt.
- Pokémon đang lấy thân đỡ không bị khựng và chỉ bị đẩy lùi một phần ba. Sát thương vẫn tính như thường.

Pokémon mà người chơi tự lái, hoặc đã được ra lệnh dùng chiêu nào, thì máy không tự làm các việc trên.

**Hình ảnh.** Khi lấy thân đỡ, trước thân hiện một vành sáng màu hệ của nó, đòn đập vào đó rồi vỡ sang hai bên (`pbShrugOff`).

## 4. Kiểm tra

- `tests/patches/battle-wits.test.js`: chọn cách nào, đúng lúc nào, và luật né.
- Cho máy tự đấu với chính nó rồi so với bản trước: tỉ lệ trúng, số lần giằng co, độ dài trận. Một cảnh dàn sẵn là chưa đủ.
- Trận mẫu (`tests/golden`) đổi hết khi sửa phần này. Tắt phần này đi (`reads` về 0, bỏ luật né) mà khớp lại bản ghi cũ thì mới được ghi lại.
