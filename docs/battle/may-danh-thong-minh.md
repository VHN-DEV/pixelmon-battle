# Máy đánh thông minh

Tài liệu này ghi cách máy điều khiển Pokémon đọc tình huống và chọn cách ứng phó. Nó áp dụng cho Pokémon của máy và cho Pokémon của người chơi khi đang ở chế độ Tự động.

## 1. Ý tưởng gốc (24/12/2026)

- Biết nấp sau tường và né khi tường sắp vỡ.
- Biết lúc nào nên dùng chiêu nào: để né, để dội lại, để hai tia giằng co, hay để dịch chuyển ra sau lưng đối thủ.
- Biết mình kháng hệ của chiêu thì lấy thân đỡ như Arceus trong anime, để áp sát và đánh trúng hơn.
- Đấu đội thì phối hợp: bao vây, dồn đòn vào con đang yếu thế, tung đòn kết hợp.
- Có nhiều lối đánh: tầm xa thì thả diều, tầm gần thì áp sát, hết chiêu thì chạy giữ khoảng cách, biết trốn xuống đất, xuống nước, lên không.
- Tận dụng thế mạnh của mình (tốc độ, phòng thủ, sức mạnh) tùy tình huống.

## 2. Các bước

| Bước | Nội dung                                                                                               | Trạng thái |
| ---- | ------------------------------------------------------------------------------------------------------ | ---------- |
| 1    | Nấp sau tường đá, tường băng (`57-elements/cover.js`, xem [tuong-tac-he.md](tuong-tac-he.md), bước 11) | Xong       |
| 2    | Đọc đòn đang tới và trả lời đúng lúc (`69-battle-wits`)                                                | Xong       |
| 3    | Phối hợp trong đấu đội (`73-teamwork`)                                                                 | Xong       |
| 4    | Lối đánh riêng của từng con, và lẩn trốn (`77-ways-of-fighting`)                                       | Xong       |
| 5    | Đánh bằng cơ thể, giao đấu tay đôi (`96-brawlers`)                                                     | Xong       |

Các bước tiếp theo (tính cách, đỡ đòn thay đồng đội, chiêu kết hợp, ...): [ke-hoach-giong-anime.md](ke-hoach-giong-anime.md).

## 3. Bước 2: đọc đòn và trả lời

Trước bước này, máy né ngay khi đối thủ vừa ra chiêu, tức là quá sớm, và trong trận xếp hạng cú né không làm đòn trượt. Khoảng 9 trên 10 đòn vẫn trúng.

**Nhận ra đòn.** Máy không phải lúc nào cũng đọc được. Tỉ lệ theo cấp của máy: 20%, 35%, 55%, 70%, 90%, 95% (cấp 1 đến 6; trận trong Battle Builder luôn là cấp 5). Pokémon của người chơi ở chế độ Tự động: 80%. Nhận ra rồi vẫn cần 6 đến 14 nhịp phản ứng, nên đòn rất nhanh thì không kịp trả lời. Trong lúc đó nó không tự ra chiêu mới.

**Chọn cách trả lời.** Máy so các cách đang dùng được rồi chọn một, có chút ngẫu nhiên:

| Cách                       | Khi nào                                                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rời khỏi chỗ đó bằng chiêu | Có chiêu ẩn mình hoặc dịch chuyển kịp giờ (Shadow Sneak, Extreme Speed, Aerial Ace, Fly, Dig, Phantom Force...). Đòn trượt, và máy đánh từ sau lưng                                   |
| Bắn trả để giằng co        | Hai đòn gặp nhau được (xem dưới bảng), chiêu của mình kịp bắn ra và mạnh ít nhất 65% so với nó                                                                                        |
| Lấy thân đỡ                | Hệ của mình kháng hoặc miễn nhiễm hệ của chiêu, và còn trên 35% HP (miễn nhiễm thì không cần). Máy lao xuyên qua đòn tới sát đối thủ rồi ra chiêu, kể cả khi chiêu của đối thủ đã tắt |
| Dội lại                    | Có Counter (đòn vật lý), Mirror Coat (đòn đặc biệt) hoặc Metal Burst                                                                                                                  |
| Dựng khiên                 | Có Protect hay chiêu tương tự, dựng lên ngay trước lúc đòn tới                                                                                                                        |
| Nhảy né                    | Lượt lướt đã hồi. Con càng to càng ít chọn cách này. Mewtwo dịch chuyển ra sau lưng đối thủ                                                                                           |
| Gạt bằng tay, đuôi         | Quả cầu không quá mạnh, mình có đòn cơ bản và lượt thủ đã hồi (mục 6)                                                                                                                 |
| Chụp rồi ném               | Đối thủ lao vào đánh gần, mình biết vật và lượt thủ đã hồi (mục 6)                                                                                                                    |
| Thủ                        | Khi các cách trên không dùng được. Không thấy đòn tới thì khiên lên đúng lúc đòn chạm                                                                                                 |
| Đánh đổi                   | Cứ đánh theo ý mình                                                                                                                                                                   |

Mọi thời gian chờ (hồi chiêu, lượt lướt 90 nhịp, lượt thủ) vẫn như cũ.

**Chờ đối thủ ra chiêu trước** (30/12/2026, `pbLetsFoeBegin` trong `77-ways-of-fighting`). Đang dở chiêu của mình thì không né, không giơ khiên, không bắn trả được: đo ra 44% số đòn tới đúng lúc đó. Giờ tới lượt mà đối thủ cũng sắp ra đòn, máy thường giữ chiêu lại 40 đến 80 nhịp, trả lời đòn kia rồi mới đánh.

- **Khi nào:** đối thủ có chiêu sẵn và đang trong tầm, còn mình có sẵn cú lướt, lượt thủ hoặc một chiêu giằng co được. Mỗi đòn của mình chỉ chờ một lần. Không chờ khi đối thủ đang choáng hay khi người chơi đã ra lệnh.
- **Bao nhiêu:** 10%, 20%, 40%, 55%, 75%, 85% theo cấp; Pokémon của người chơi ở chế độ Tự động 65%.
- **Hai con cùng chờ** thì một con ra đòn, nên trận không đứng im.

**Đòn nào giằng co được.** Tia với tia, và tia hoặc cầu với cầu. Trong 243 kiểu tia và cầu, 105 kiểu không chặn được trên đường bay, ví dụ Dark Pulse thường là vòng sóng quanh mình, chỉ thành tia khi gặp tia. Lúc chiêu rời tay cũng khác số engine ghi: Aura Sphere ghi 22 nhịp, thật ra 51 đến 62. Vì vậy cả hai điều này được đo sẵn vào bảng `69-battle-wits/lets-go.js`. **Thêm hoặc đổi một chiêu tia, cầu thì đo lại:** `node tools/battle-wits/lets-go-probe.js` (khoảng 40 giây).

**Đo được gì** (30/12/2026, 9 trận 3 đấu 3, cùng đội hình và hạt giống, trước → sau):

| | Trước | Sau |
|---|---|---|
| Đòn đánh trúng | 52% | 40% |
| Tia trúng | 36% | 25% |
| Cầu trúng | 45% | 32% |
| Cận chiến trúng | 58% | 58% |
| Đòn gặp đòn, giằng co | 7% | 11% |
| Độ dài trận | 136 giây | 164 giây |

Trận dài hơn khoảng 20%, vẫn dưới giới hạn 240 giây.

**Luật mới cho cả hai bên:**

- Né đúng lúc thì đòn trượt: đòn tới trong vòng 36 nhịp sau cú né của người chơi hoặc của phần này sẽ hụt (cú né tự có của engine: 26 nhịp). Chiêu bắn kéo dài vẫn có thể quét trúng phần cuối. Earthquake, Surf, chiêu luôn trúng và Psychic thì không nhảy né được.
- Đang ẩn mình hoặc dịch chuyển bằng chiêu thì đòn bắn ra từ trước đó trượt.
- Pokémon đang lấy thân đỡ không bị khựng và chỉ bị đẩy lùi một phần ba. Sát thương vẫn tính như thường.

Pokémon mà người chơi tự lái, hoặc đã được ra lệnh dùng chiêu nào, thì máy không tự làm các việc trên.

**Hình ảnh.** Khi lấy thân đỡ, trước thân hiện một vành sáng màu hệ của nó, đòn đập vào đó rồi vỡ sang hai bên (`pbShrugOff`).

## 4. Bước 3: phối hợp trong đấu đội

Áp dụng khi mỗi bên có hai con cùng đứng trên sân (Doubles và Tag team). Engine đã có sẵn phần giữ hai con cùng đội không đứng chồng lên nhau và không đứng chắn đường bắn của nhau. Bước này thêm:

| Việc               | Cách làm                                                                                                                                                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chọn đối thủ       | Ưu tiên con còn dưới 40% HP, con đang ngủ, đóng băng hoặc phải nghỉ lấy sức, con đang nhắm vào đồng đội sắp gục (dưới 35% HP), và con mà đồng đội đang đánh. Con mà đòn của đồng đội sắp hạ (dưới 12% HP) thì nhường, quay sang con kia. Có chuyện mới là xem lại ngay, không đợi hết lượt như cũ |
| Theo người chơi    | Đồng đội của người chơi ưu tiên đánh con mà người chơi đang nhắm                                                                                                                                                                                                                                  |
| Bao vây            | Khi cùng đánh một con, hai con vòng về hai phía của nó, kể cả cú nhảy lùi sau khi ra chiêu                                                                                                                                                                                                        |
| Ra đòn cùng lúc    | Đồng đội vừa bắt đầu ra đòn thì con kia vào đòn luôn, sớm hơn lượt của nó tối đa 60 nhịp. Đối thủ chỉ có một lượt lướt nên khó né cả hai. Lúc đó hiện chữ "TOGETHER!"                                                                                                                             |
| Dọn đường cho nhau | Chuộng chiêu nước khi đồng đội có chiêu điện, chuộng phấn khi đồng đội có chiêu lửa, gọi mưa hay nắng khi hợp với đồng đội và tránh gọi khi nó làm yếu đồng đội                                                                                                                                   |
| Chớp thời cơ       | Đối thủ vừa đứng vào vũng nước hoặc đám phấn thì đổi ngay sang chiêu điện hoặc lửa, trừ khi đồng đội cũng đang đứng trong đó                                                                                                                                                                      |

**Luật mới cho cả hai bên:** đòn của một đối thủ đứng sau lưng, trong khi mình đang quay mặt về đối thủ khác, khó nhận ra hơn nhiều: tỉ lệ đọc được đòn chỉ còn 35% so với bình thường (`PB_WITS.behind`). Vì vậy bao vây mới có ý nghĩa. Luật này cũng có ở trận Free-for-all.

**Đo được gì.** Cho đội biết phối hợp đấu với đội không biết trong 64 trận: thắng 31, thua 33, trong khi hai đội cùng không phối hợp là 32–32. Phối hợp thấy rõ trên sân: đứng hai phía đối thủ 37% thời gian cùng đánh một con (trước là 25%), nhắm con yếu hơn 90% số đòn (trước là 83%). Nhưng nó chưa làm đội mạnh hơn. Đứng chờ đồng đội trước khi ra đòn đã thử và bỏ, vì không có tác dụng gì.

Phần này không cộng thêm sát thương. Máy có nhận ra lúc nên ra đòn cùng nhau hay không cũng theo cấp, cùng tỉ lệ như ở bước 2. Pokémon của người chơi vẫn chỉ nhắm và ra chiêu theo ý người chơi. Ở chế độ Tự động, riêng bước đi của nó cũng biết vòng sang phía đối diện đồng đội.

## 5. Bước 4: lối đánh riêng

Trước đây giữa hai đòn, Pokémon bốc thăm bước đi: vòng quanh, tiến, lùi, đứng yên. Giờ cứ khoảng một giây nó cân lại thế trận (chiêu đang sẵn của mình và của đối thủ với tới đâu, ai nhanh hơn, ai sẽ gục trước nếu đổi đòn) rồi chọn một lối đánh. Sức mạnh, phòng thủ, khắc hệ và HP còn lại đều nằm trong phép tính "ai gục trước".

| Lối          | Khi nào                                                                 | Nó làm gì                                                                                                 |
| ------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Thả diều     | Với xa hơn đối thủ, và không bị bỏ quá xa về tốc độ                     | Đứng ở chỗ chỉ mình đánh tới, đối thủ tiến thì lùi, bị áp quá sát thì lướt ra. Chuộng chiêu tầm xa        |
| Áp sát       | Đối thủ với xa hơn                                                      | Chạy vào chỗ đối thủ khó đánh, đang bị bắn thì chạy ngoằn ngoèo                                           |
| Đánh rồi rút | Nhanh hơn 1,35 lần mà không thắng thế, hoặc nhanh hơn 1,1 lần mà lép vế | Lao vào đánh rồi ra khỏi tầm. Chuộng chiêu ra đòn nhanh                                                   |
| Ép sân       | Đang thắng thế, nhờ đòn mạnh hoặc thân dày; con đánh xa thì không bao giờ | Dồn đối thủ, không nhường chỗ                                                                             |
| Đấu tay đôi  | Ngang nhau                                                              | Vòng quanh ở tầm đánh tốt nhất của mình                                                                   |
| Rút lui      | Hết chiêu, hoặc chỉ còn chiêu yếu mà chiêu mạnh sắp hồi (trong 90 nhịp) | Chạy giữ khoảng cách và để dành lượt cho chiêu mạnh. Chiêu mạnh còn lâu mới hồi thì đánh bằng thứ đang có |

**Mỗi con một lối đánh theo bộ chiêu của nó** (01/01/2027; người dùng: Hoopa là con tấn công tầm xa, không cần áp sát; con đánh với nó phải biết cách áp sát). Con có từ 60% sức đánh nằm ở chiêu với xa từ 140 px là **con đánh xa** (`PB_WAYS.shooter`, `pbFightsFromAfar`), còn lại là **con đánh gần**. Nguyên nhân cũ: con đánh xa đang thắng thế thì chuyển sang "Ép sân" và tự chạy tới chỗ đối thủ.

- **Con đánh xa** giữ khoảng cách cả khi đang thắng, lùi nhanh hơn, không lao vào đấm đá và không đợi con chỉ biết đánh gần ra chiêu trước. Bị áp sát thì lướt ra sớm hơn, xa hơn, về phía trống. Đối thủ nhanh tới mức không thoát được thì nó đứng lại đánh chứ không chạy vô ích.
- **Con đánh gần** gặp con đánh xa thì luôn áp sát: chạy đón đầu chứ không chạy theo đuôi, và lao nhanh hơn lúc con kia đang bận bắn.
- **Chọn chỗ đứng** (`pbGoesRound`): khoảng 20 nhịp một lần nó so các chỗ quanh đối thủ: còn bao nhiêu chỗ tới mép sân, mặt đất ở đó đi nhanh hay chậm (`pbPaceAt` trong `field.js`), vũng nước, lửa, bùn có lợi cho chiêu của ai. Chỗ khác tốt hơn rõ thì vòng qua đó, nhờ vậy không bị dồn vào góc.
- **Kết liễu:** trong các chiêu thừa sức hạ đối thủ (gấp 1,5 lần HP nó còn) thì chuộng chiêu không thể trượt hoặc ra nhanh.
- **Hoopa** còn có vòng để giữ khoảng cách: đối thủ áp sát mà không đang dở chiêu thì rơi qua vòng và hiện ra cách đó 300 px, không mất máu, 10 giây một lần (`sendOff` trong `src/offline/js/hyperspace-hole.js`).
- **Hoopa trả chiêu về cho người tung** (`redirect`, 01/01/2027): 10 tick sau khi đối thủ bắt đầu một chiêu bắn xa (`E.isShot`, chiêu tia, và `FLIES_TOO`), một vòng mở trước mặt Hoopa, một vòng mở sau lưng đối thủ. Cả chiêu đi qua: hình, hạt, vết trên đất, từng đòn một, và hiệu ứng kèm theo (đóng băng, giảm chỉ số, lú lẫn) rơi vào chính người tung, tính bằng sức của người đó. 8 giây một lần, không phải chờ lượt triệu hồi. Không trả được: chiêu từ trên trời hay quanh người (`FLIES_NOT`: Thunder, Eruption, Psychic…), đòn cận chiến, và chiêu hệ Thường, Giác đấu vốn không đụng được Hoopa.
  - **Đối thủ rút kinh nghiệm:** bị trả một lần rồi thì lúc vòng sẵn sàng nó chỉ còn thích chiêu bắn xa bằng 0,35 lần (`PB_WAYS.sentBack`), nên tìm cách áp sát hoặc đợi vòng nghỉ.
- **Đo được gì** (mỗi cặp 10 trận một chọi một, cấp 5, cùng hạt giống, trước → sau):

| Cặp | Thắng | Khoảng cách giữa hai con (trung vị, px) | Thời gian sát nhau dưới 70 px |
|---|---|---|---|
| Alakazam – Machamp | 5–5 → 7–3 | 92 → 97 | 36% → 29% |
| Blastoise – Snorlax | 2–8 → 6–4 | 95 → 88 | 34% → 37% |
| Gengar – Scizor | 0–10 → 2–8 | 78 → 94 | 44% → 36% |
| Gardevoir – Alakazam | 10–0 → 10–0 | 126 → 151 | 18% → 8% |
| Charizard – Machamp | 3–7 → 4–6 | 82 → 91 | 44% → 41% |
| Venusaur – Garchomp | 2–8 → 3–7 | 96 → 76 | 32% → 42% |
| Hoopa Unbound – Garchomp | 7–3 → 6–4 | 161 → 160 | 8% → 9% |
| Hoopa – Machamp (không dùng vòng) | 10–0 → 10–0 | 130 → 119 | 22% → 27% |

  Khoảng cách không tăng ở mọi cặp vì con đánh gần cũng khôn lên. Chỉ cho một bên luật mới (56 trận): bên đánh xa thắng 27 khi chỉ nó có, 17 khi chỉ bên đánh gần có. Hoopa có vòng, 42 trận với 14 đối thủ: khoảng cách trung vị 101 → 113 px, sát nhau 29% → 26%.

**Tính cả sân đấu** (25/12/2026): khi cân thế trận và chọn chiêu, máy tính mức sân cộng hay trừ cho từng hệ. Con kia đang ở dưới nước thì nó bớt dùng chiêu Lửa, trên cỏ thì chuộng chiêu Cỏ (`pbFieldTimes`, mức lấy từ `damageFactor` của `field.js`).

Bị dồn tới mép sân thì nó lượn dọc mép chứ không đâm vào góc. Ở Battle Royale, mép vòng đấu cũng tính như mép sân: không lùi ra ngoài vòng, và lỡ ở ngoài thì chạy vào trước rồi mới đánh tiếp.

**Tốc độ và rượt đuổi** (`80-lively-pace`, 25/12/2026). Người dùng thấy Pokémon di chuyển chậm, trận thiếu kịch tính và không có màn truy đuổi. Đo ra thì đúng: theo tỉ lệ vẽ (36 px là 1,7 m), chúng chỉ đi khoảng 2 m mỗi giây, và con nặng mất hơn nửa giây mới đạt đủ tốc độ.

- **Chạy:** mọi Pokémon đi nhanh gấp 1,7 lần và lấy đà nhanh gấp 3, kể cả khi người chơi tự lái, ở cả Free-for-all và Battle Royale. Chỉ số Speed, kích thước, bùn và tê liệt vẫn tính như cũ, trừ mức thấp nhất hạ từ 0,85 xuống 0,65 (29/12/2026) để các con chậm không đi nhanh bằng nhau. Con đang bay còn nhanh hơn, theo kiểu bay và loài ([bay-luon.md](bay-luon.md), mục 5).
- **Tốc độ riêng của loài chạy bộ** (29/12/2026, `PB_RUNNERS` trong patch 80): loài nào Pokédex có tả tốc độ thì nhân thêm một số, từ 0,8 đến 1,35, cho mọi dạng của nó. Loài không được tả giữ đúng chỉ số Speed. Khi loài đó đang bay thì tính theo kiểu bay, không tính số này.

| Loài | Nhân | Pokédex |
|---|---|---|
| Arcanine, Galarian Zapdos | 1,35 | 10.000 km trong một ngày đêm; hơn 290 km/h |
| Doduo, Electrike | 1,35 | Hơn 100 km/h; mắt người không theo kịp |
| Raikou, Manectric, Zeraora, Suicune, Whirlipede | 1,3 | Nhanh như sét (ba con đầu); lao đi cùng gió bấc; hơn 100 km/h |
| Absol, Grovyle, Frogadier, Accelgor, Pheromosa, Mega Mewtwo X | 1,25 | Nhanh như gió; không ai đuổi kịp trong rừng; nhanh vô song; Mewtwo X chạy 100 m trong 2 giây |
| Rapidash, Entei, Zebstrika, Garchomp, Chansey, Wimpod | 1,2 | Rapidash 240 km/h; hai con cuối chạy trốn rất nhanh |
| Espathra, Linoone, Dracovish, Greninja, Infernape, Lycanroc, Tauros, Feraligatr, Keldeo, Virizion, Archeops, Scolipede, Furret, Combusken, Froakie | 1,15 | Espathra 190 km/h; Linoone 100 km/h; Dracovish 65 km/h |
| Ponyta, Dugtrio, Kangaskhan, Furfrou, Toedscool; Cyclizar | 1,1; 1,05 | Toedscool 50 km/h; Cyclizar 110 km/h khi chở người |
| Quagsire, Carracosta, Crabominable, Mudbray | 0,9 | Chậm chạp |
| Dodrio, Omastar, Shelgon, Bibarel | 0,85 | Dodrio "không chạy nhanh bằng Doduo"; vỏ quá nặng; chậm khi lên cạn |
| Slowpoke, Slugma, Sandygast, Arctozolt, Magikarp; Aerodactyl khi ở dưới đất | 0,8 | "Chậm không tưởng"; tuyệt chủng vì quá chậm; Aerodactyl đi bộ yếu và chậm |

- **Rượt đuổi:** khi một con giữ khoảng cách (thả diều, đánh rồi rút, rút lui) mà con kia thì không, thỉnh thoảng cả hai cùng chạy hết sức trong 1,5 đến 3 giây, bụi tung sau gót, và tạm giữ đòn khoảng một giây. Con đuổi kịp thì đánh ngay; con chạy thì nhìn theo hướng chạy, tới lượt mới quay lại đánh. Sau đó cả hai nghỉ lấy hơi 1,5 đến 3 giây. Người chơi tự lái mà bỏ chạy thì máy cũng đuổi theo. Lệnh của người chơi luôn được làm ngay. Từ 26/12/2026 chỉ có rượt đuổi sau khi một trong hai con đã đánh trúng con kia: trước đó 45% số trận có một con chạy lại gần rồi bỏ chạy ngay lúc mới ra sân, trông như bỏ trận. Hai con có cánh thì đuổi nhau trên không, dù cách đánh của chúng là gì: xem "Rượt đuổi trên không" trong bay-luon.md.
- **Người chơi tự lái** (26/12/2026): Pokémon nhìn theo hướng cần lái, thả cần hay ra chiêu thì quay lại phía đối thủ (`pbSteersTo`). Trước đó nó luôn nhìn đối thủ nên trông như đi lùi.
- **Giới hạn:** lúc rượt đuổi không chạy quá 4,2 px mỗi nhịp, để cú lướt vẫn nhanh hơn. Thử đi nhanh gấp 2 lần thì đòn hụt nhiều hơn và có trận hết giờ.
- **HP giữ nguyên.** Ý ban đầu là tăng HP để bù cho trận nhanh hơn, nhưng đo trên 14 cặp trận 3 đấu 3 (cùng đội hình, cùng hạt giống) thì trận dài 107 giây so với 111 giây trước đó, HP mất mỗi phút cũng gần như cũ: khoảng 60% thời gian là lúc ra chiêu, và lúc rượt đuổi hai bên tạm giữ đòn.
- **Sân rộng hơn** (người dùng thích sân to, và chạy nhanh gấp 1,7 lần thì sân cũ thành chật). Trận 2D rộng 1200, 1440 hoặc 1680 px tuỳ con cao nhất, trước là 720, 960 và 1200 (`ARENA_GROWTH_2D` trong `main.js`, cộng vào ba cỡ của `02-mon-size`); Free-for-all rộng 630, 840 hoặc 1050 px mỗi cạnh, trước là 420, 630 và 840 (`FFA_GROWTH_2D`: ít hơn, vì cả bốn con lúc nào cũng phải ở trong khung hình). Sân đá dài quá 1000 px có 10 tảng đá thay vì 5. Đo 8 cặp trận 3 đấu 3: 116 giây trên sân cũ, 133 giây trên sân mới, gần bằng 128 giây khi Pokémon còn đi chậm; đòn đầu tiên trúng muộn hơn khoảng 3 giây.
- **Lỗi cũ lộ ra:** khi các chiêu khác đang hồi, máy vẫn dùng chiêu đang bị Disable khoá; nhịp cũ tình cờ che mất. Giờ chiêu bị khoá không còn được coi là sẵn sàng (`54-mewtwo-moves`).

**Câu giờ chờ chiêu mạnh nhất** (`83-gather-power`, 25/12/2026). Pokémon sắp thua thì chạy khỏi đối thủ cho tới khi chiêu mạnh nhất dùng lại được, rồi quay lại tung ra, như cảnh né tránh câu giờ trong anime. Mỗi con một lần mỗi trận.

- **Khi nào:** còn từ 1/4 máu trở xuống, đối thủ còn nhiều máu hơn rõ rệt, và chiêu đang sẵn không bằng 70% chiêu mạnh nhất. Chỉ khi chiêu đó sắp hồi (dưới 4 giây), không phải chiêu tự hạ gục mình. Máy nhận ra hay không là theo cấp.
- **Chờ gì:** thời gian hồi của chiêu, và đủ năng lượng khi trận có luật năng lượng. Chiêu không mạnh hơn và không hồi nhanh hơn, cái được chỉ là thời gian.
- **Lúc đó:** nó không ra đòn nhưng vẫn né, giơ khiên, lặn được. Ánh sáng màu hệ của chiêu tụ vào người, vòng dưới chân khép dần, loé lên khi chiêu đã sẵn. Đối thủ là máy thì đuổi ép tới.
- **Không có nút bấm.** Người chơi ở Manual tự lái cho Pokémon chạy và tự bấm chiêu, nên nút chỉ làm hộ một việc đã làm được; người dùng thấy nó thừa và không hợp thế giới Pokémon. Ở Auto, Pokémon của người chơi tự câu giờ, và thôi ngay khi được ra lệnh.
- **Đo được gì:** 50 trận đơn, một con còn 24% máu và vừa dùng hết chiêu: thắng 32% khi biết câu giờ, 24% khi không. Chờ khoảng 4 giây, dùng được chiêu 30 trên 35 lần, trúng 25.

**Bắn từ xa** (`38-size-logic`, `77-ways-of-fighting`, 29/12/2026). Tầm chiêu của engine tính cho sân rộng 440 px, còn sân của ta từ 1100 px trở lên: Ice Beam chỉ bắn được từ 74 px nên trông như cận chiến.

- **Tầm:** chiêu bắn xa (tia, đạn, luồng hơi: danh sách `PB_SHOTS`) với tới ít nhất 180 px, con nào dùng cũng vậy; con to với xa hơn vì tính từ mép thân. Đòn cận chiến, chiêu nổ quanh mình (Discharge, Dazzling Gleam), chiêu âm thanh và chiêu hút máu giữ tầm cũ.
- **Hình vẽ:** tia tự dài theo tầm (`pbBeamLength`). Chiêu có quãng bay riêng ngắn hơn thì khi bắn từ xa được vẽ to lên vừa đủ để tới nơi, đứng gần thì giữ cỡ cũ (`PB_DRAWN_TO`, `pbScaleFrom`). Thêm chiêu bắn xa mới thì thử ở 180 px.
- **Máy lùi ra rồi mới bắn** (`pbGainsRoom`): tới lượt bắn mà đối thủ ở gần hơn 70% tầm thì nó lùi hoặc lướt ra trước, chờ tối đa 55 nhịp. Không chờ khi đang ép sân hay áp sát, khi đối thủ đang choáng hoặc đóng băng, hay khi người chơi đã ra lệnh.
- **Phiêu lưu không đổi**, vì trận ở đó chạy engine gốc của trang.

**Lẩn trốn.** Con đang giữ khoảng cách hoặc đang lép vế còn biết trốn:

- **Dưới nước** (sân nước): con biết lặn tìm chỗ nước sâu gần đó mà lặn, khi còn đủ lâu mới tới lượt mình. Đang lặn mà đối thủ ra chiêu thì nó bơi ngầm ra xa, chờ đòn qua mới trồi lên, không giơ khiên theo phản xạ để rồi lộ mình. Riêng động đất (Earthquake, Magnitude), Surf, Whirlpool và chiêu Điện đặc biệt vẫn đánh trúng dưới nước, nên nó không nằm yên, và không lặn để trốn khi đối thủ đang có sẵn chiêu như vậy. Ngược lại, thấy đối thủ ở dưới nước thì máy đổi sang chiêu đánh trúng được dưới đó; không có thì chờ con kia trồi lên rồi mới ra chiêu. Trước đây máy hay tự nhảy lên né đúng lúc đòn tới.
- **Dưới đất, trên không, trong bóng tối:** lúc lép vế nó chuộng Dig, Fly, Bounce, Phantom Force, Shadow Force hơn 1,7 lần.
- **Đang bay** thì không tự đáp xuống nghỉ cánh.
- **Sau tảng đá, khối băng, cây** (01/01/2027, `pbWaitsBehind`, `57-elements/cover.js`; người dùng chọn): xem mục dưới.

**Chờ hồi chiêu sau tảng đá và cây.** Con đánh xa chưa tới lượt (hoặc chiêu chưa hồi, chưa đủ năng lượng, hay đang đợi đối thủ ra chiêu trước) thì lướt hoặc chạy ra sau một vật gần đó, đứng yên ở đó, tới lượt thì bước ra bắn.

- **Khi nào:** đối thủ có sẵn một chiêu bắn thẳng mà vật đó chặn được, và chưa tới gần hơn 75 px. Chỗ nấp cách không quá 220 px và không xa đối thủ hơn 1,35 lần tầm chiêu của mình, để bước ra là bắn được. Vật sắp vỡ, đang cháy, hoặc thấp hơn mình nhiều thì không nấp.
- **Bước ra** (`pbStepsOut`): chính tảng đá đó cũng chặn chiêu của nó, nên nó bước sang bên trước, tối đa 45 nhịp. Đối thủ nấp thì nó cũng vòng qua như vậy để có đường bắn.
- **Thấy chiêu đang bay tới** thì mọi con của máy, đánh xa hay đánh gần, đều biết chạy ra sau tảng đá, như đã biết chạy ra sau tường.
- **Con đánh gần không chờ ở đó:** nó phải áp sát. Người chơi tự lái thì tự tìm chỗ nấp; đã ra lệnh thì Pokémon làm ngay.
- **Đo được gì** (đấu 3 – 3, sân Steven's Cave và Forest Clearing): mỗi trận nấp 3 đến 6 lần, tảng đá và cây đỡ hộ 2 đến 3 đòn, trận dài như trước, không trận nào kẹt. Cho một bên biết nấp, bên kia không: 88 trận, bên biết nấp thắng 41. Vậy là đánh có bài bản hơn chứ không mạnh hơn: mỗi lần nấp đỡ được đòn nhưng cũng mất nhịp.

**Đánh liều lúc sắp hết giờ** (01/01/2027, `77-ways-of-fighting/bold.js`; người dùng chọn). Hết giờ thì bên còn nhiều HP hơn thắng (Free-for-all: nhiều điểm hơn). Trong 45 giây cuối, bên đang thua từ 10% HP của một con trở lên không còn gì để mất:

- Nó không chạy, không nấp, không câu giờ, không đợi đối thủ ra chiêu trước; ra đòn dày hơn (chờ nhiều nhất 20 nhịp) và chuộng chiêu mạnh nhất. Con đánh xa vẫn giữ tầm bắn, con đánh gần lao vào. Né và thủ vẫn như thường.
- Lúc bắt đầu hiện chữ "ALL OR NOTHING!", mỗi bên một lần trong trận. Bên đó gỡ lại được thì thôi đánh liều.
- Không mạnh hơn: chỉ đổi cách đánh. Pokémon người chơi đang ra lệnh thì không tự làm vậy. Battle Royale không có đồng hồ này nên không áp dụng.
- **Đo được gì:** 40 trận bắt đầu ở 46 giây cuối, một bên còn 45% HP, bên kia 60%: bên đang thua gỡ được 15 trận khi biết đánh liều, 10 trận khi không, cùng hạt giống.

**Phục kích từ dưới nước** (sân nước và hồ bơi, `77-ways-of-fighting/ambush.js`). Con biết lặn sắp tới lượt thì lặn xuống, bơi vòng qua chỗ nước sâu tới bên hông hoặc sau lưng đối thủ, nằm chờ ở đó, rồi lao lên ra chiêu:

- Nó chờ tới lượt mình và chờ đối thủ nhìn sang hướng khác, nhưng không quá 45 nhịp. Trước khi lao lên, mặt nước sủi bọt 14 nhịp: người xem và đối thủ có dấu hiệu để nhận ra.
- Không làm khi đối thủ đang có sẵn chiêu đánh trúng dưới nước, khi không có đường nước sâu nào tới đó, hoặc khi người chơi đang tự lái hay đã ra lệnh. Đường bơi do `src/offline/js/field-ambush.js` tìm. Ở hồ bơi, đòn cận chiến vẫn đi theo cách lao dưới nước đã có từ trước.
- **Đối thủ mất dấu:** nó đứng nhìn quanh chỗ con kia vừa lặn xuống. Theo cấp, có khi nó nhận ra bóng đen và nhìn theo (cấp 1 là 5%, cấp 3 là 20%, cấp 6 là 50%); lúc đó nó tránh ra xa và không bị bất ngờ.
- **Bị bất ngờ:** nếu lúc đòn bắt đầu mà đối thủ đang nhìn hướng khác thì hiện chữ "AMBUSH!" và dấu "!" trên đầu nó. Nó chỉ đọc được đòn bằng 35% bình thường, không tự nhảy né, thế thủ không tự bật lên, và khựng 24 nhịp mới ra chiêu của mình. Người chơi tự điều khiển thì vẫn né và thủ được như thường.
- **Lugia săn mồi từ dưới nước**, như trong phim: nó chọn cách này nhiều gấp ba con khác, 1,5 giây sau đã lặn lại được (con khác 6 giây), và ở xa chỗ nước sâu 200 đơn vị cũng bay tới đó mà lặn. Đo trên sân nước: 12% thời gian ở dưới nước (trước là 1,7%), 17 đòn lao lên trong 4 trận (trước là 2). Danh sách loài: `DEEP_HUNTERS` trong `src/offline/js/field-fit.js`.
- Sát thương của đòn phục kích không tăng.

**Đánh nhau dưới nước** (sân nước và hồ bơi, `src/offline/js/field-below.js`; người dùng đề nghị và chỉnh lại 25/12/2026). Khi trên sân chỉ còn một chọi một và cả hai cùng lặn thì chúng đánh nhau dưới đó. Khung hình vẫn nhìn từ trên mặt nước (`field-below-view.js`): hai bóng đen, chiêu loé mờ qua làn nước, đảo và bục che bớt. Thỉnh thoảng một chiêu lọt lên khỏi mặt nước.

- Hai con đánh nhau theo luật thường: thấy nhau, ra đủ chiêu, thủ, né. Không con nào nấp hay phục kích được nữa. Chúng chỉ bơi ở chỗ nước sâu, chân đảo chặn đường; loài bay thì bơi chứ không bay.
- **Chiêu lọt lên:** đòn trúng đầu tiên quyết định, 25%, chiêu mạnh từ 90 trở lên thì 50%. Lúc đó nước bắn thành cột và chiêu hiện rõ trên mặt. Các đòn khác chỉ làm mặt nước phồng lên và sủi bọt.
- **Loài hệ Lửa không lặn.** 53 loài lặn được, không loài nào thuộc hệ Lửa; con hệ Lửa cũng không xuống nước. (Trong phim Charizard từng bơi dưới nước, ở tập “Those Darn Electabuzz!”; ở đây chưa làm.)
- **Chiêu Lửa dưới nước** (vài loài lặn có biết: Slowbro, Eelektross, Dragonair, Dragonite): lửa tắt, chỉ còn quầng ấm mờ, nước sôi dọc đường đi, bọt và hơi nước bốc lên, không bao giờ cháy trên mặt nước. Sát thương còn một nửa như khi đánh con đang bơi. Cách vẽ này là suy luận theo Scald, chưa tìm thấy cảnh nào trong phim.
- **Chiêu Điện** mạnh gấp rưỡi như khi đánh con đang bơi, tia sét chạy lan trên mặt nước.
- **Chiêu Băng** không lọt lên, vì lọt lên sẽ làm đóng băng mặt hồ.
- **Chiêu từ trên trời** (Thunder, Draco Meteor, Rock Slide, Rock Tomb, Icicle Crash) và Water Spout: gom sức dưới nước, sau đó vọt lên và giáng xuống từ trên cao.
- Sát thương không đổi so với đánh trên mặt nước.
- Kéo dài 5 đến 7 giây (26/12/2026, trước là 8 đến 12), rồi cả hai lao vọt lên khỏi mặt nước. Lên sớm hơn khi một con gục, bị đóng băng hay đổi người, khi có cảnh Mega/Gigantamax, hoặc khi một con dùng chiêu cần mặt nước hay bầu trời: Surf, Muddy Water, Whirlpool, Dive, Dig, Fly, Bounce, Sky Attack, Sky Drop, Dragon Ascent, Blizzard và các chiêu gọi thời tiết.
- **Con kia tự lặn theo:** thấy đối thủ chủ động lặn quá 20 nhịp thì 65% nó lặn theo, kể cả khi vừa lặn né xong. Nó chỉ quyết một lần cho mỗi lần đối thủ lặn, và không lặn theo con chỉ lặn để né đòn. Sau khi ngoi lên, 10 giây sau mới có thể đuổi nhau xuống lần nữa. Pokémon của người chơi cũng vậy, kể cả khi tự lái, vì từ trước tới giờ việc lặn vẫn do Pokémon tự làm.
- Chưa có ở các sân vẽ liền một bức có hồ nước, ở lỗ nước của sân băng, và ở Doubles khi còn đủ bốn con.

Khi trận đấu bật luật năng lượng, chiêu chưa đủ năng lượng cũng tính là chưa sẵn: cạn năng lượng thì rút lui, đối thủ cạn thì ép tới.

Mỗi lần cân thế trận, máy có nhận ra hay không là theo cấp (`PB_WAYS.sees`: cấp 1 là 30%, cấp 3 là 75%, cấp 6 là 100%); không nhận ra thì bước theo kiểu bốc thăm cũ. Pokémon của người chơi ở chế độ Tự động, hoặc lúc đứng chờ lệnh, cũng đi như vậy (80%). Người chơi tự điều khiển bước đi thì không bị ảnh hưởng.

**Đo được gì.** Cho bên có lối đánh đấu với bên không có, mỗi cặp đấu hai lượt đổi bên, 120 trận: thắng 61, thua 59, gây 50,9% tổng sát thương. Vậy là máy đánh có bài bản hơn chứ chưa mạnh hơn. Khác biệt nằm ở cách di chuyển: thời gian đến lượt mà còn ngoài tầm giảm từ 8,1% xuống 6,9%, ra được nhiều đòn hơn 5%. Phần này không cộng sát thương.

## 6. Bước 5: đánh bằng cơ thể (30/12/2026)

Ngoài chiêu, một số Pokémon đánh bằng tay chân, sừng, đuôi như trong anime. Mẫu là [tập 29](https://www.serebii.net/anime/epiguide/indigo/029.shtml), giải đấu của các Pokémon hệ Giác đấu: Primeape đỡ hết cú đá này tới cú đá khác của Hitmonlee rồi đánh trả, Machop tóm chân Primeape, quay vòng và ném đi.

**Ai đánh được.** Mười con mới, dùng tư thế trong sprite của chính nó: Primeape, Hitmonlee, Hitmonchan, Hitmontop, Heracross, Sceptile, Infernape, Lucario, Greninja, Hawlucha, cùng Mega, con cái và màu khác của chúng. Mỗi con có ba đòn (`PB_BW_STRIKES`). Những con đã có đòn cơ bản từ trước (`24-basic-attacks`: Blaziken, Mewtwo, Pikachu, Garchomp, ...) cũng giao đấu được, cả Incineroar và Machamp, có đòn theo sheet từ patch 108 và 116. Giữa hai chiêu, chúng đấm đá đối thủ bất kỳ như luật đòn cơ bản đã có.

**Giao đấu tay đôi** (`bout.js`). Khi cả hai con đều có đòn cơ bản và cách nhau không quá 150 px, thỉnh thoảng cả hai cùng quyết định giao đấu:

1. Cả hai không ra chiêu mới. Rảnh tay là lao vào nhau.
2. Thay phiên đánh 3 đến 5 đòn. Bên kia giơ tay đỡ, hoặc cũng đánh ra và hai nắm đấm chạm nhau (35%). Các đòn này không mất máu.
3. Đòn cuối lọt qua. Hoặc bên kia chụp được (60%, hiện chữ "CAUGHT!"), quay vòng rồi ném đi. Chỉ Primeape, Machamp, Heracross, Lucario, Hawlucha, Incineroar biết chụp, và chỉ chụp được con to không quá 1,5 lần mình. Incineroar không quay vòng mà nhấc bổng đối thủ rồi ngửa người quật ra sau, Machamp nâng đối thủ qua đầu rồi ném ra sau lưng (`throws` trong đòn cơ bản của nó), miễn là sau lưng còn 80 px sân trống. Close Combat kiểu túm rồi quật cũng bị chụp như mọi đòn khác.

**Gạt cầu và chụp đòn** (`parries.js`). Hai cách trả lời đòn mới, xếp cạnh né, thủ và giằng co trong bảng ở mục 3:

- **Gạt:** quả cầu vừa tới thì con đó đấm, đá, quật cánh hoặc đuôi vào nó. Cầu văng xéo sang bên rộng chỗ hơn, nảy một lần rồi nổ, hiện chữ "SWATTED AWAY!". Không ai mất máu. Con nào có đòn cơ bản cũng gạt được. Tia thì không gạt được.
- **Chụp:** đối thủ lao vào bằng chiêu cận chiến (Close Combat, High Jump Kick, Dragon Claw, ...) thì con biết vật đứng thủ thế, chụp lấy, quay vòng rồi ném. Cú ném mất máu bằng một đòn cơ bản. Chỉ sáu con biết chụp kể trên, và chỉ khi đang đứng dưới đất. Không chụp được con ma, con quá to, chiêu bay lên hay ẩn mình rồi mới đánh (Fly, Phantom Force, ...). Vine Whip và Power Whip quất từ xa nên chỉ chụp được khi đối thủ đã ở gần.
- **Chỉ đòn yếu:** đòn được so như khi hai chiêu giằng co (sức mạnh, chỉ số, cùng hệ). Gạt và chụp được đòn không mạnh hơn một cú đánh 120 của chính nó. Quá mức đó thì phải né hoặc thủ. Gạt được ưu tiên hơn né và giằng co, nhưng không phải lần nào cũng chọn.
- **Giá:** đúng bằng một lần thủ. Dùng chung lượt chờ 180 nhịp và năng lượng của khiên, làm đúng lúc thì được trả lại như khiên. Người chơi tắt tự thủ thì Pokémon không tự gạt, tự chụp.
- High Jump Kick bị chụp thì không tính là đá hụt, nên con đá chỉ mất máu vì cú ném.

**Luật giữ công bằng.** Cả lượt giao đấu chỉ mất máu bằng đúng một đòn cơ bản, dù dài bao nhiêu. Ai ra đòn trước là ngẫu nhiên. Một đòn từ bên ngoài đánh trúng, hoặc người chơi ra lệnh, là dừng ngay. Lệnh của huấn luyện viên máy thì chờ hết lượt. Chế độ Tự động của người chơi theo cùng luật, chế độ Thủ công thì không bao giờ tự giao đấu.

**Đo được gì.** 6 trận 3 đấu 3 giữa các con kể trên, máy cấp 5, cùng đội hình và hạt giống: mỗi trận khoảng 5 lượt giao đấu (8% thời gian), gần 2 lượt kết thúc bằng chụp và ném. Trận dài 88 giây, không có giao đấu là 87 giây. Đấu với đội không có đòn cơ bản thì không có lượt giao đấu nào.

Gạt và chụp, cùng cách đo: trong 10 trận giữa các con kể trên có 37 lần chụp được đòn của đối thủ (8 lần chụp hụt, không mất máu lúc đó) và 5 lần gạt cầu. Trận dài 90 giây, không có hai động tác này là 92 giây. Trong 8 trận với đội hay bắn cầu (Gengar, Gardevoir, Mewtwo, Blastoise, Delphox, Decidueye) có 10 lần gạt: Moonblast, Aura Sphere, Shadow Ball. Trận dài 94 giây so với 97 giây.

Thêm một con: thêm ba đòn vào `PB_BW_STRIKES`. Khung hình trúng đòn là khung có vệt trắng hoặc vàng, thường trễ hơn khung engine ghi, nên phải nhìn sprite.

## 7. Kiểm tra

- `tests/patches/battle-wits.test.js`: chọn cách nào, đúng lúc nào, và luật né. `tests/patches/teamwork.test.js`: chọn đối thủ, bao vây, ra đòn cùng lúc, dọn đường. `tests/patches/ways-of-fighting.test.js`: chọn lối đánh, con đánh xa và con đánh gần, chọn chỗ đứng, kết liễu, bước đi, lẩn trốn, chờ sau tảng đá, đánh liều cuối giờ, phục kích và mất dấu. `tests/patches/arena-things.test.js`: tảng đá, băng, cây chặn chiêu nào, và con đánh xa nấp rồi bước ra bắn. `tests/builder/hoopa-rings.test.js`: Hoopa đẩy đối thủ áp sát ra xa, trả chiêu bắn xa về cho người tung. `tests/patches/lively-pace.test.js`: tốc độ chạy và rượt đuổi. `tests/patches/gather-power.test.js`: khi nào câu giờ, chờ gì, khi nào thôi. `tests/patches/brawlers.test.js`: khi nào giao đấu, chụp và ném, mất máu một lần. `tests/field/field-ambush.test.js`: đường bơi vòng.
- Cho máy tự đấu với chính nó rồi so với bản trước: tỉ lệ trúng, số lần giằng co, độ dài trận. Một cảnh dàn sẵn là chưa đủ.
- Trận mẫu (`tests/golden`) đổi hết khi sửa phần này. Tắt phần này đi (`reads` về 0, bỏ luật né) mà khớp lại bản ghi cũ thì mới được ghi lại. Phối hợp chỉ được làm đổi các trận nhiều hơn hai con trên sân: Doubles, Tag team và Free-for-all.
