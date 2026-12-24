# Kế hoạch: sáu ý mới theo đúng thế giới Pokémon trong anime

Lập ngày 24/12/2026, bước 1 đã xong. Tiếp nối [may-danh-thong-minh.md](may-danh-thong-minh.md) và [tuong-tac-he.md](tuong-tac-he.md).

## 1. Nguyên tắc

1. **Có cảnh trong anime thì theo cảnh đó.** Không có thì theo Pokédex hoặc game chính, và ghi rõ là suy ra. Ý nào trái với anime thì sửa hoặc bỏ.
2. **Không cộng sát thương, HP hay tốc độ.** Các ý này đổi cách đánh, không đổi sức mạnh.
3. **Luật chung cho cả hai bên.** Máy được làm gì thì Pokémon của người chơi cũng được. Con mà người chơi tự lái thì máy không tự làm thay.
4. **Người xem phải hiểu chuyện gì vừa xảy ra:** mỗi luật mới có hình và một dòng chữ ngắn.
5. **Mỗi bước một commit:** có bài kiểm tra, ảnh, số đo; làm bản 2D trước rồi tới 2.5D.

## 2. Đối chiếu sáu đề xuất với anime

| Đề xuất ban đầu | Trong anime | Quyết định |
|---|---|---|
| Tính cách | Có. Infernape hóa cuồng khi Blaze bùng lên, Snorlax lười nhưng vào trận thì rất mạnh, Charizard từng ngủ giữa trận | Giữ. Không làm phần cãi lời huấn luyện viên |
| Đỡ đòn thay đồng đội | Có. Chimchar tự lao ra chặn Fire Blast cho Turtwig (DP051) | Giữ, làm theo cảnh này |
| Hai con đánh trúng cùng lúc thì đối thủ choáng | Không thấy. Anime cho hai chiêu **nhập làm một**: xoáy nước nhiễm điện của Pikachu và Piplup, giáp sét của Pikachu và Swellow (AG100) | **Đổi** thành chiêu kết hợp |
| Đòn cận chiến không với tới con bay cao | Chỉ đúng một nửa. Pikachu vẫn nhảy lên đánh được Swanna, nhưng đòn rất nhẹ rồi bị hất rơi xuống (BW, trận Skyla) | **Đổi**: bay vọt lên trong chốc lát; con nhanh nhẹn vẫn nhảy tới được |
| Hệ Đất tự chui xuống trốn | Trong các trận tìm được, chui đất là chiêu Dig được gọi tên | **Thu hẹp**: chỉ các loài vốn sống dưới đất |
| Surf đánh trúng con đang lặn | Cảnh rõ nhất là **điện**: Pikachu ném Milotic xuống hồ rồi phóng Thunder qua nước, Milotic gục (AG111) | **Mở rộng**: điện là chính, thêm Surf và Whirlpool |

## 3. Các bước

### Bước 1. Dưới nước không còn an toàn tuyệt đối

**Vì sao làm trước:** nhỏ nhất, và đang là chỗ thiếu logic. Trong game điện đã truyền qua nước, nhưng con đang lặn ngay trong nước đó lại không hề hấn gì.

- **Điện (xong 24/12/2026, luật cụ thể ở [tuong-tac-he.md](tuong-tac-he.md), bước 7):** chiêu Điện đánh vào nước gần chỗ con đang lặn thì nó bị giật và phải trồi lên. Càng xa càng nhẹ, xa quá thì không sao. Mức tính vẫn là mức đang có của sân nước (chiêu Điện lên con ở dưới nước: 1,5 lần).
- **Surf và Whirlpool (xong 24/12/2026):** trúng con đang lặn và lôi nó lên, sát thương như khi nó nổi. Các chiêu Nước khác, kể cả Muddy Water, vẫn lướt qua trên đầu nó. Phần này lấy từ game chính, chưa tìm được cảnh anime.
- **Các chiêu khác:** vẫn hụt như hiện nay, trừ Earthquake.
- **Phục kích (xong 24/12/2026, luật cụ thể ở [may-danh-thong-minh.md](may-danh-thong-minh.md), phần 5):** Quagsire của Crasher Wake lần theo gợn sóng để ngắm Turtwig từ dưới nước rồi bắn (DP083). Con đang lặn bơi tới bên hông hoặc sau lưng đối thủ rồi mới trồi lên ra chiêu.
- **Máy (xong):** không lặn khi đối thủ có chiêu Điện sẵn sàng. Thấy bóng đối thủ dưới nước thì dùng chiêu Điện hoặc động đất đang sẵn; không có thì chờ nó trồi lên, không phí chiêu.
- **Hình (xong):** tia sét lan trên mặt nước, bóng đen dưới nước giật mình, rồi con đó bật lên trong cột nước.

### Bước 2. Tính cách

Trong anime, hai con cùng loài vẫn có thể khác tính nhau. Người dùng chốt: tính cách **ngẫu nhiên từng con**, không theo loài.

| Tính cách | Cách đánh | Khi sắp gục | Giống ai trong anime và Pokédex |
|---|---|---|---|
| Nóng nảy | Lao vào, ít thủ, bám con vừa đánh mình | Càng hung, không rút | Primeape, Gyarados (Pokédex) |
| Kiêu hãnh | Đấu tay đôi, thích lấy thân đỡ và bắn tia đối đầu, ít trốn | Đứng lại đánh tới cùng | Lucario (Pokédex) |
| Điềm tĩnh | Chờ sơ hở, né và phản đòn nhiều | Rút ra, tính lại | Tra khi làm |
| Ranh mãnh | Đánh lén, vòng ra sau lưng, dùng chiêu ẩn mình | Trốn rồi đánh úp | Tra khi làm |
| Thong thả | Ít di chuyển, đứng chịu đòn, ra đòn nặng | Tỉnh hẳn, chủ động lao vào | Snorlax (anime) |
| Nhút nhát | Giữ xa, trốn sớm | Chạy và nấp, bị dồn vào góc mới liều | Tra khi làm |

- **Cách làm:** mỗi tính cách chỉ dịch các ngưỡng đã có trong `PB_WAYS`, `PB_WITS`, `PB_TEAM`. Không thêm bộ não thứ hai.
- **Bốc thăm:** mỗi con nhận một tính cách khi vào trận, theo số ngẫu nhiên của trận, và giữ nguyên tới hết trận.
- **Cho người chơi biết:** vì nhìn loài không đoán được nữa, tính cách phải hiện ra ở bảng chọn Pokémon hoặc cạnh tên, bằng một biểu tượng nhỏ.
- **Hình:** khi tâm trạng đổi thì hiện biểu tượng nhỏ kiểu anime trên đầu (gân nổi, giọt mồ hôi), khoảng một giây.
- **Không làm:** cãi lời hay ngủ giữa trận như Charizard hồi đầu. Người chơi sẽ thấy khó chịu.

### Bước 3. Đỡ đòn thay đồng đội

Cảnh gốc: Turtwig che cho Chimchar đang kiệt sức. Sau đó Chimchar tự lao ra chặn Fire Blast bay tới Turtwig, dù không ai ra lệnh, và lửa trên người nó bùng lên. Nó hệ Lửa nên chịu được chiêu đó.

- **Khi nào:** Doubles và Tag team; đồng đội còn dưới 35% HP, đòn tới đủ sức hạ nó, mình đứng đủ gần để kịp, và mình chịu được đòn đó.
- **Ai hay làm:** con kháng hệ của đòn, con thân dày, con kiêu hãnh hoặc thong thả. Con ranh mãnh và nhút nhát hiếm khi làm.
- **Luật:** con đỡ nhận đủ sát thương, tính theo hệ của chính nó. Tốn lượt lướt nên không đỡ liên tục được. Chiêu quét cả sân (Earthquake, Surf) thì không đỡ thay được.
- **Người chơi:** đồng đội do máy điều khiển cũng biết đỡ cho Pokémon của bạn.
- **Hình:** lao vào giữa, quầng sáng chặn đòn (dùng lại `pbShrugOff`), chữ "PROTECTED!".
- **Kiểm tra đầu tiên:** engine đánh theo mục tiêu chứ không theo vật cản, nên phải thử xem đổi mục tiêu giữa đường có làm hỏng chiêu nào không.

### Bước 3b. Khiên xoáy (Counter Shield)

Người dùng đã chọn làm. Cảnh gốc: trận với Fantina, Buizel nằm xoay tròn phun Water Gun, Chimchar xoay tròn phun Flamethrower, thành lá chắn quanh mình.

- **Ai:** con có chiêu Nước hoặc Lửa dạng luồng đang sẵn sàng, và đủ nhỏ, nhanh để xoay người.
- **Luật:** một cách trả lời đòn nữa trong `69-battle-wits`. Chặn hoặc gạt đòn bắn tới; đứng sát thì bị quất trúng, sát thương không vượt quá chính chiêu đó. Tốn chiêu và phải chờ hồi như thường.
- **Hình:** các luồng nước hoặc lửa xoắn quanh thân, đòn tới văng ra ngoài.

### Bước 4. Chui xuống đất

- **Ai:** chỉ loài sống dưới đất hoặc đào hang theo Pokédex, ví dụ họ Diglett, Drilbur, Sandshrew, Onix, Trapinch, Gible, Sandile. Rhyperior, Groudon, Landorus thì không. Danh sách chốt theo nguồn khi làm.
- **Luật:** chỉ để trốn và đổi chỗ, không gây sát thương. Thời gian như lặn dưới nước: nhiều nhất 2,5 giây, rồi chờ 6 giây.
- **Sàn:** chỉ đất, cát và cỏ. Không đào được trên đá lát, băng, nước, nham thạch.
- **Cách khắc chế:** Earthquake đánh trúng. Lucario cảm nhận được khí của Chimchar dưới đất rồi bắn Aura Sphere hất nó lên (trận Maylene, DP068), nên Lucario cũng làm được như vậy.
- **Hình:** ụ đất chạy trên mặt sàn, để người chơi đoán được nó đang ở đâu.

### Bước 5. Chiêu kết hợp của hai đồng đội

| Kết hợp | Nguồn | Tác dụng |
|---|---|---|
| Xoáy nước nhiễm điện: Whirlpool hoặc cột nước, cộng chiêu Điện | Pikachu và Piplup | Nhốt đối thủ, dễ gây tê liệt |
| Lốc lửa: chiêu gió cộng chiêu Lửa | Suy ra từ luật gió thổi bùng lửa đã có | Giữ chân đối thủ, dễ gây bỏng |
| Giáp sét: chiêu Điện đánh vào đồng đội đang bay | Pikachu và Swellow, AG100: gạt được Solar Beam, phá Light Screen | Che cả hai trước một đòn, đòn kế phá được màn chắn |

- **Luật:** hai chiêu gặp nhau trong khoảng nửa giây thì nhập làm một. Sát thương bằng tổng hai chiêu, phần thưởng là hiệu ứng.
- **Máy:** dùng lại phần "ra đòn cùng lúc" (`pbStrikesNow`). Giáp sét phải hiếm, mỗi trận nhiều nhất một lần.
- **Hình:** phần tốn công nhất. Mỗi kết hợp có hình riêng, làm từng cái một.

### Bước 6. Bay vọt lên cao

- **Luật:** con bay chủ động có thể vọt lên cao khoảng 2 giây rồi phải chờ khoảng 8 giây. Trên đó nó không dùng được đòn cận chiến; muốn đánh thì phải bổ nhào xuống, và lúc đó ai cũng đánh trúng nó.
- **Với tới nó:** chiêu bắn xa vẫn trúng. Con nhỏ và nhanh nhảy lên đánh được nhưng nhẹ hơn, như Pikachu với Swanna. Con nặng như Snorlax, Torterra thì không nhảy tới.
- **Kéo nó xuống:** Smack Down, Thunder và đòn mạnh đánh rớt nó, theo luật rớt đã có trong [bay-luon.md](bay-luon.md).
- **Vì sao làm sau cùng:** dễ làm hệ Bay mạnh quá. Đo thấy lệch thì giảm thời gian, vẫn lệch thì bỏ.

## 4. Đo và kiểm tra ở mỗi bước

- Bài kiểm tra cho từng luật; sáu trận mẫu; cả bộ kiểm tra trong trình duyệt.
- Cho máy tự đấu, mỗi cặp hai lượt đổi bên, có và không có luật mới. Tỉ lệ thắng của nhóm được lợi (con biết lặn, con đào đất, con bay) không được lệch quá 5 điểm phần trăm. Độ dài trận không được đổi quá 10%.
- Thử trên con nhỏ nhất và lớn nhất (Ribombee, Wailord), cả ba cỡ sân.

## 5. Người dùng đã chốt (24/12/2026)

1. **Chiêu kết hợp không cộng sát thương:** bằng tổng hai chiêu, phần thưởng là hiệu ứng.
2. **Tính cách ngẫu nhiên từng con**, không theo loài.
3. **Có làm khiên xoáy**, sau bước 3.

## 6. Nguồn

Đã đọc trang gốc:

- AG111, Thunder qua nước: https://pokemondungeon.com/pokemon-s08e19-eight-aint-enough/
- DP083, Quagsire phục kích: https://pokemondungeon.com/pokemon-s11e31-a-crasher-course-in-power/
- AG100, giáp sét: https://pokemondungeon.com/pokemon-s08e08-solid-as-a-solrock/
- Trận Skyla, Pikachu và Swanna: https://www.serebii.net/anime/epiguide/bestwishes/729.shtml
- Trận Fantina, khiên xoáy và Dig: https://pokemondungeon.com/pokemon-s11e50-shield-with-a-twist/

Mới đọc qua đoạn tóm tắt của công cụ tìm kiếm, vì trang không cho đọc tự động. Xem lại cảnh gốc trước khi vẽ:

- DP051, Chimchar chặn Fire Blast: https://pokemon.neoseeker.com/wiki/Glory_Blaze
- DP068, Lucario cảm nhận con dưới đất: https://bulbapedia.bulbagarden.net/wiki/DP068
- Xoáy nước nhiễm điện: https://www.thegamer.com/pokemon-anime-best-collaboration-moves/
- Tính cách Infernape, Snorlax, Charizard, Lucario, Primeape, Gyarados: trang của từng con trên Bulbapedia
