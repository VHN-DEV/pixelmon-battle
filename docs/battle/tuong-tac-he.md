# Tương tác vật lý giữa các hệ, chiêu và sàn đấu

Ghi lại ý tưởng của người dùng và kế hoạch làm từng bước. Mở ngày 23/12/2026.

## 1. Ý tưởng gốc

Người dùng muốn các chiêu tác động lên nhau và lên sàn đấu như vật chất thật. Những ví dụ đã nêu (danh sách còn mở, được phép điều chỉnh và đề xuất thêm cho hợp logic):

- Sóng Surf đi qua thì nước phải rút dần, để lại vũng nước đọng; chiêu phải tương tác với sàn đấu.
- Băng đóng băng nước: các vũng nước, và cả con sóng đang chạy, đóng băng rồi vỡ ra.
- Lửa làm bốc hơi nước **nếu lửa nhiều**; nước dập lửa **nếu nước nhiều**.
- Lửa làm tan băng, đốt cháy cây.
- Nước làm nhão đất.
- Gió làm tắt lửa, hoặc làm lửa lan ra.
- Vật thể có sẵn trên sân (thùng gỗ, tảng đá) có thể bị nước cuốn đi, bị đốt, bị phá hủy.
- Tất cả phải chân thật và chuyên nghiệp. Làm từng bước, không cần làm liền một lượt.

## 2. Nguyên tắc

1. **Nhiều hay ít quyết định kết quả**, không có kiểu chạm là xong. Đốm lửa nhỏ chỉ làm cạn chỗ nông; luồng lửa lớn hoặc đốt lâu mới cạn hẳn.
2. **Chất liệu sàn quyết định phản ứng**: đất và cỏ hút nước nhanh, gạch đá đọng lâu, sàn băng làm nước đông lại, đá nóng làm nước bốc hơi.
3. **Cùng một luật ở mọi sân** và mọi cỡ Pokémon, từ Ribombee đến Wailord.
4. **Đổi luật trận đấu thì nói rõ** với người dùng (ví dụ chiêu Băng chặn được Surf). Chỉ đổi hình thì trận đấu phải ra kết quả y như cũ.
5. **Mỗi bước một commit**, có ảnh trước và sau, có bài kiểm tra, rồi mới sang bước kế.

## 3. Hiện đã có gì

| Tương tác | Trên sân đặc biệt (nước, băng, nham thạch, đá, cỏ, và các sân vẽ liền một bức) | Trên các sân thường |
|---|---|---|
| Băng đóng băng nước | Có, dày mỏng khác nhau, nứt rồi vỡ (bước 12) | Có, chỉ là hình (bước 1) |
| Bão tuyết phủ tuyết lên đất | Có, trừ sân nham thạch (bước 12) | Chưa |
| Lửa làm tan băng, bốc hơi nước | Có | Có, chỉ là hình (bước 1) |
| Lửa đốt cỏ, nước dập lửa | Có, cùng một luật với sân thường (bước 4) | Có, trên sân có cỏ hay lá khô, đảo Battle Royale và Grassy Terrain (bước 4) |
| Nước làm nguội nham thạch | Có | Nước sôi và bốc hơi trên đá nóng (bước 1) |
| Đòn mạnh phá đá, phá băng | Có | Thùng gỗ vỡ khi có cú đánh mạnh ngay cạnh hoặc bị Pokémon văng vào |
| Nước cuốn đồ vật, lửa đốt thùng gỗ | Sân đặc biệt không có thùng gỗ | Có (bước 3) |
| Tảng đá, khối băng, cây, thông, bụi cây: nứt, vỡ, nung đỏ, tan chảy, cháy, đóng băng, nghiêng theo gió, đổ | Có trên sân cỏ, băng, nham thạch (bước 13); sân đá có tảng đá của riêng nó | Có trên 24 sân ngoài trời và hang động (bước 13) |
| Vũng nước nằm sẵn: bốc hơi, đầy lại, đóng băng, tan, dẫn điện, gợn sóng, văng nước | Có trên sân cỏ (bước 13) | Có trên 9 sân (bước 13) |
| Gió dập lửa nhỏ, thổi lửa lớn lan ra | Có (bước 5) | Có (bước 5) |
| Nước làm nhão đất | Có, chỗ đất trống (bước 6) | Có, trên sân đất và cát (bước 6) |
| Điện truyền qua nước | Có, qua hồ và vũng nước (bước 7) | Có, qua vũng nước, bùn ướt, hồ của sân (bước 7) |
| Thời tiết làm nước khô nhanh hay chậm, đóng băng vũng nước, dập lửa hay giúp lửa bén | Có, trừ hồ và sàn băng (bước 8) | Có (bước 8) |
| Sóng cuốn trôi bẫy trên sàn, lửa đốt lưới Sticky Web | Có (bước 9) | Có (bước 9) |
| Phấn và hơi độc nổ khi gặp lửa | Có (bước 10) | Có (bước 10) |
| Tường đá, tường băng chặn lửa, tia nước và sóng | Có (bước 11), ngoài tảng đá sẵn có của sân đá | Có (bước 11) |

Sân đặc biệt nằm ở `src/offline/js/field.js` (`touchGround`). Sân thường: engine patch `09-water-moves` (`floor-water.js`); nó hỏi `battle.pbGroundAt` để biết sàn của sân đặc biệt.

## 4. Các bước

**Bước 1. Nước của Surf trên sàn. Xong ngày 23/12/2026.** Sóng vẽ lại, nước rút dần theo chỗ cao thấp, đọng thành vũng rồi khô; đất còn ẩm. Phản ứng theo loại sàn. Chiêu Băng đóng băng nước, chiêu Lửa làm bốc hơi theo lượng, Pokémon đi qua làm gợn nước. Chỉ là hình, không đổi luật. Sân nổi giữa trời hay biển thì nước chảy khỏi mép sàn. Góc nhìn 2.5D và 3D, sân nước hai tầng, và trận trong Adventure vẫn dùng sóng cũ; từ bước 7, góc nhìn 2.5D cũng có nước đọng trên sàn.

**Bước 2. Con sóng bị đóng băng rồi vỡ.** Đổi luật:
- Chiêu Băng của đối thủ chạm vào sóng, hoặc trúng Pokémon đang cưỡi sóng, mạnh từ khoảng 60% sức con sóng trở lên thì đông được nó. Yếu hơn thì sóng đi tiếp.
- Băng lan từ chỗ trúng ra hai bên, sóng khựng lại, nứt, vỡ thành tảng rơi xuống sàn. Sóng vỡ không gây sát thương nữa, người cưỡi rơi xuống và choáng một lúc.
- Máy (Auto) biết dùng chiêu Băng để đáp trả Surf, như nó đang làm với các tia.

**Bước 3. Đồ vật trên sân. Xong ngày 23/12/2026** (`crates.js` trong patch 57). Đổi luật (thùng gỗ chắn đường đi):
- Sóng nhấc thùng gỗ, cuốn theo trên ngọn sóng, đập vỡ khi sóng đổ hoặc ra khỏi sân. Sóng đóng băng thì thùng kẹt trong băng rồi văng ra cùng băng vỡ. Tảng đá của sân đá đứng vững (trước đây sóng phá được chúng).
- Thùng gỗ trúng đủ lửa thì bắt cháy, cháy 5 giây rồi sụp thành than. Nước đủ nhiều thì dập được, ướt rồi thì khó cháy hơn. Lửa phun ngang qua cũng tính, từng ngụm lửa cộng dồn.
- `ground.js` là chỗ chung: mỗi lần Lửa, Băng, Nước chạm sàn, nó báo cho nước trên sàn, thùng gỗ và các thứ của những bước sau.

**Bước 4. Lửa trên cỏ và lá khô. Xong ngày 23/12/2026** (`blaze.js` trong patch 57). Đổi luật:
- Cỏ và lá khô bắt cháy khi một chỗ nhận đủ lửa; cỏ tươi cần nhiều lửa hơn gỗ. Có ở các sân Wyndon, Route 103, Route 30, Bell Tower, Ilex Forest, đảo Battle Royale, và Grassy Terrain trên mọi sân. Sân cỏ của game chuyển sang dùng chung hệ này.
- Lửa cháy từ giữa lan ra thành vòng, để lại tro; chỗ đã cháy không cháy lại. Nhiều nhất 10 đám cùng lúc.
- Đứng trong lửa thì mất 1/16 máu mỗi giây và có thể bị bỏng (trên sân cỏ trước đây là mỗi 0,75 giây). Hệ Lửa và Pokémon bay không sao. Máy biết lao ra khỏi đám cháy.
- Nước đủ nhiều thì dập được; Surf dập mọi đám lửa nó đi qua. Lửa làm Grassy Terrain mau tàn, và làm cháy thùng gỗ nằm trong đó; thùng đang cháy cũng làm cháy cỏ quanh nó.
- Các chiêu Cỏ khác không để lại gì trên sàn nên không có gì để cháy.

**Bước 5. Gió. Xong ngày 23/12/2026** (`wind.js` trong patch 57). Các chiêu là gió: Aeroblast, Air Cutter, Blizzard, Fairy Wind, Gust, Heat Wave, Hurricane, Icy Wind, Max Airstream, Ominous Wind, Petal Blizzard, Razor Wind, Silver Wind, Twister, Defog, Sandstorm, Tailwind, Whirlwind. Sức gió theo sức mạnh của chiêu. Đổi luật:
- Gió đủ mạnh so với đám lửa thì thổi tắt nó. Đám lửa to hơn thì bùng lên, ngả theo gió và bén sang chỗ có cỏ phía cuối gió, có thể tới chân đối thủ. Heat Wave là gió nóng nên không dập lửa.
- Thùng gỗ đang cháy cũng vậy: mới bén thì tắt, cháy to thì cháy nhanh hơn và tàn lửa bay sang thứ đứng gần phía cuối gió.
- Chỉ là hình: khói, hơi nước và bụi bay theo gió; mặt nước (vũng nước, hồ) gợn sóng chạy xuôi gió.
- Chiêu bị ngắt giữa chừng thì không có gió; đánh trượt thì gió vẫn thổi.

**Bước 6. Đất nhão. Xong ngày 23/12/2026** (`mud.js` trong patch 57). Đổi luật:
- Mọi chiêu Nước làm ướt sàn theo lượng nước; Surf làm ướt đẫm mọi chỗ nó đi qua. Đất trống hay cát đủ ướt thì thành bùn; gạch, đá, gỗ và chỗ có cỏ thì không.
- Đi bộ trong bùn chậm hơn, nhiều nhất 30%, cả khi máy điều khiển lẫn khi tự lái. Lướt và né không chậm. Pokémon bay hay lơ lửng, hệ Nước và hệ Đất không bị chậm.
- Bùn tự khô: sau Surf khoảng 12 giây thì đi lại bình thường. Lửa làm khô ngay chỗ nó cháy, Băng làm bùn đông cứng.
- Cỏ ướt cần nhiều lửa hơn mới cháy, ướt đẫm thì gấp 4.
- Hình (góc nhìn 2D, và 2.5D từ bước 7): mặt bùn sần, bóng khi còn ướt, dấu chân lớn nhỏ theo cỡ Pokémon, bùn bắn lên khi bước; bãi biển là cát ướt màu cát.

**Bước 7. Điện truyền qua nước. Xong ngày 23/12/2026** (`shock.js` trong patch 57; đề xuất đầu tiên người dùng chọn). Đổi luật:
- Chiêu Điện trúng Pokémon đang đứng trong nước thì chạy tiếp qua chỗ nước nối liền: xa 30 + 0,6 × sức mạnh của chiêu (Thunderbolt 84, Thunder 96 đơn vị). Đất khô và băng chặn nó lại.
- Những con khác đứng trong cùng chỗ nước cũng bị giật: khoảng 40% chiêu ở gần, giảm còn 20% ở cuối tầm. Mỗi lần dùng chiêu chỉ truyền một lần. Đồng đội cũng bị, như với Surf; con ra chiêu thì không.
- Đứng trong vũng nước thì chịu chiêu Điện nặng hơn 25%. Hồ của sân đặc biệt giữ luật cũ, nặng hơn 50%.
- Tia điện đánh trượt vẫn rơi xuống nước cạnh mục tiêu: 1/6 giây sau, nó giật mục tiêu nếu con đó chưa ra khỏi nước. Cú đấm, cú cắn trượt thì không.
- Pokémon đang bay hay lơ lửng không bị; hệ Đất, Volt Absorb, Lightning Rod theo luật sẵn có của game. Con khổng lồ chạm mép nước là bị, dù giữa thân ở chỗ khô.
- Máy thích dùng chiêu Điện hơn khi mục tiêu đứng trong nước, trừ khi đồng đội của nó cũng đang đứng trong nước.
- **Lặn không tránh được điện (thêm ngày 24/12/2026).** Trước đây con đang lặn trong hồ không hề hấn gì. Nay chiêu Điện đặc biệt đánh trúng nó như khi nó nổi (hồ vẫn tính 1,5 lần); điện lan từ con khác hoặc từ tia đánh trượt cũng tới nó, theo mức ở trên. Bóng nó loé vàng dưới nước, khoảng 1/4 giây sau nó bật lên trong cột nước.
  - Không áp dụng: chiêu Điện đánh bằng thân (Thunder Punch), con lặn hệ Đất, và con trốn bằng chiêu Dig.
  - Surf và Whirlpool cũng đánh trúng con đang lặn và lôi nó lên ngay, sát thương như khi nó nổi.
  - Đối thủ đang tung chiêu Điện, động đất, Surf hoặc Whirlpool thì không ai lặn xuống nữa.
  - Máy: xem [may-danh-thong-minh.md](may-danh-thong-minh.md), phần trốn dưới nước.
- Nước tính cho luật này: vũng của Surf, vũng do chiêu Nước khác để lại, bùn và sàn ướt đẫm (từ 30%), hồ của sân. Nước còn hay cạn tính theo nhịp trận đấu, không theo lúc vẽ, nên máy nào cũng ra kết quả giống nhau.

**Bước 8. Thời tiết góp phần. Xong ngày 24/12/2026** (`weather.js` trong patch 57; đề xuất thứ hai người dùng chọn). Dùng thời tiết sẵn có của game. Đổi luật:
- Mưa: vũng nước, bùn và sàn ướt không khô nữa cho tới khi tạnh; vũng nhỏ do chiêu Nước khác để lại nằm lâu gấp đôi. Lửa trên cỏ tự tắt, đám nhỏ trong chưa tới một giây, đám to nhất khoảng 3 giây; thùng gỗ đang cháy cũng tắt dần. Cỏ và gỗ cần gấp đôi lửa mới bén.
- Nắng gắt: nước và bùn khô nhanh gấp 3, vũng nhỏ cạn trong nửa thời gian, băng trên sàn tan dần (sàn băng thì không). Cỏ và gỗ chỉ cần 60% lửa đã bén, cỏ cháy lâu hơn 40%.
- Mưa đá, tuyết: vũng nước đông dần từng mảng trong khoảng 4 giây, nên điện không truyền qua nữa; bùn đông cứng nhanh gấp 4. Đám lửa nhỏ tắt, đám to vẫn cháy.
- Bão cát không đổi gì. Hồ của sân có quá nhiều nước nên không đông, không cạn. Mưa một mình không biến đất khô thành bùn.
- Hình: giọt mưa gợn vòng trên mặt nước, hơi nước mỏng bốc lên dưới nắng và từ đám lửa gặp mưa.

**Bước 9. Sóng cuốn bẫy, lửa đốt lưới. Xong ngày 24/12/2026** (`traps.js` trong patch 57; đề xuất thứ ba người dùng chọn). Đổi luật:
- Sóng của Surf chạy dọc cả sân nên cuốn bẫy của cả hai bên, kể cả bẫy đội mình đã đặt bên sân đối thủ, như Defog: Spikes, Toxic Spikes, Stealth Rock, Sticky Web. Bẫy đã trôi thì mất hẳn.
- Bẫy nào trôi lúc mép trước của sóng tới đúng chỗ nó. Sóng bị đóng băng giữa đường thì bẫy ở phía trước còn nguyên. Sóng quá thấp không cuốn được gì; đá lơ lửng cao hơn mặt sóng thì ở lại.
- Chiêu Lửa đi qua hay nổ gần đốt được Sticky Web (của Ariados và Galvantula), chỉ cần khoảng một nửa số lửa làm bén thùng gỗ; cỏ cháy và thùng gỗ cháy bên cạnh cũng làm lưới bén. Mưa thì cần gấp đôi lửa, nắng gắt cần ít hơn (bước 8). Lưới vừa bén là không giữ chân ai nữa; lửa của nó nhỏ, không gây sát thương và không lan ra cỏ.
- Máy cân nhắc bẫy trước khi dùng Surf: thích hơn khi bẫy nằm bên mình, bớt thích khi bẫy của mình nằm bên đối thủ; bên nào chỉ còn một Pokémon thì không tính.
- Hình: gai, đá, mảnh lưới bị nhấc lên rồi lộn nhào trong mặt sóng; lửa chạy dọc từng sợi tơ. Ở 2.5D bẫy mất dần theo mép nước, không vẽ các mảnh trong sóng.

**Bước 10. Phấn và hơi độc bén lửa. Xong ngày 24/12/2026** (`dust.js` trong patch 57; đề xuất thứ tư người dùng chọn). Đổi luật:
- Sleep Powder, Spore, G-Max Befuddle, Pollen Puff và Poison Gas để lại một đám phấn hoặc khí quanh mục tiêu, kể cả khi chiêu trượt; chiêu bị ngắt sớm thì không. Đám mây lắng dần trong khoảng 6,7 giây. Đám của Pollen Puff thưa hơn, của G-Max Befuddle rộng hơn.
- Lửa chạm vào đâu là cả đám nổ từ chỗ đó: chiêu Lửa, cỏ cháy, thùng gỗ cháy hay một đám khác vừa nổ. Vụ nổ cũng là lửa nên đốt tiếp cỏ, lưới, thùng gỗ.
- Ai đứng trong đám đều dính, kể cả đồng đội và chính người phun lửa: đám đặc nhất lấy 1/8 máu ở giữa, 1/16 ở rìa, đám càng loãng càng nhẹ; hệ Lửa chịu một nửa. Vụ nổ hất văng ra và có thể gây bỏng (nhiều nhất 30%). Còn dưới một phần tư thì chỉ phụt lửa, không gây sát thương.
- Nước làm đám mây rơi xuống, sóng của Surf nuốt hẳn, mưa làm nó lắng nhanh hơn, gió cuốn nó đi và xé mỏng.
- Máy thích dùng chiêu Lửa hơn khi mục tiêu đứng trong đám còn đặc, và tránh khi chính nó hay đồng đội đứng trong đó.
- Hình: phấn lấp lánh hoặc khí tím lơ lửng; lửa bùng từ chỗ chạm thành một quả cầu lửa cuộn lên, nguội từ trắng sang cam rồi rách ra thành khói, lửa của khí độc viền tím. Ở 2.5D vụ nổ vẽ bằng hạt lửa và khói.

**Bước 11. Tường đá, tường băng. Xong ngày 24/12/2026** (`walls.js` và `cover.js` trong patch 57; đề xuất cuối người dùng chọn). Đổi luật:
- Stone Edge, Rock Tomb dựng tường đá, Avalanche, Icicle Crash dựng tường băng: các cột chiêu trồi lên không vỡ hết mà đứng lại khoảng 10 giây giữa hai bên, sát trước mục tiêu, kể cả khi chiêu trượt. Đứng sát nhau quá thì không có chỗ cho tường. Nhiều nhất hai bức một lúc.
- Tường chặn lửa và tia nước bay thấp hơn nó, của cả hai bên. Chiêu ăn mòn tường theo sức của chính nó so với chiêu đã dựng tường: lửa làm tan băng nhanh gấp đôi, đá chịu lửa gấp đôi. Phần chiêu còn thừa khi tường vỡ đi tiếp tới mục tiêu. Hệ khác (Điện, Cỏ, ...) vẫn đi qua; con bay cao hay khổng lồ bắn qua đầu tường.
- Sóng của Surf rẽ quanh tường, ai đứng sau thì khô; sóng mạnh hơn hẳn thì đập vỡ tường. Con sóng đã đóng băng cũng chặn được như tường.
- Không ai đi xuyên tường. Bị ném vào, lao vào bằng đòn cận chiến, hoặc đòn Giác đấu, Đất, Đá đánh sát bên thì tường vỡ; Earthquake phá mọi bức. Băng để lại vũng nước, nắng gắt làm nó tan sớm.
- Máy biết dùng tường: thấy lửa hay sóng tới thì chạy ra sau tường (vòng qua đầu tường nếu cần), đứng yên ở đó và bắn trả chiêu tường không cản; tường sắp vỡ thì nhảy sang bên trước. Tường không đủ sức cản thì nó không nấp. Giữa các đòn, con yếu hệ hoặc còn ít máu đứng gần tường. Bên tấn công ít dùng chiêu bị tường cản. Pokémon người chơi tự lái, hay đang được bảo tung chiêu, thì không tự nấp.
- Ở 2.5D tường và con sóng tách đôi vẽ như bản 2D.

**Bước 12. Mặt nước đóng băng, dày và mỏng. Xong ngày 25/12/2026** (`field-ice.js`, `field-storm.js`; người dùng đề nghị). Đổi luật ở sân nước, hồ bơi và lỗ nước của sân băng:
- Chiêu Băng đặc biệt đóng băng mặt nước suốt đường nó bay, trúng hay trượt cũng vậy: tia thì một dải thẳng, gió lạnh (Icy Wind, Frost Breath, Powder Snow...) thì một dải loe ra. Trước đây chỉ có một vòng nhỏ quanh con bị trúng.
- Blizzard của mọi loài tạo một trận bão tuyết quét từ phía người dùng sang hết sân trong khoảng 1,5 giây: cả mặt nước đông lại, tuyết phủ đất, đảo, bục và bè. Tuyết nằm khoảng 15 giây rồi tan dần; lửa và nước làm tan sớm hơn. Ở sân nham thạch không có.
- **Dày hay mỏng:** chiêu mạnh hơn thì băng dày hơn; gần bờ dày, ngoài sâu mỏng; đông chồng nhiều lần thì dày thêm. Băng của Blizzard rộng mà mỏng. Băng mỏng tan trước (của Blizzard sau 8 đến 20 giây, của Ice Beam sau 20 đến 45 giây), chỗ có Pokémon đang đứng thì tan sau.
- **Vỡ:** băng dày 1 chịu được 190 kg, dày gấp đôi thì chịu gấp bốn. Con nặng hơn mức đó đi qua thì băng nứt rồi vỡ, càng quá sức càng nhanh, nhảy xuống thì vỡ nhanh hơn. Đòn đánh trúng băng cũng làm nứt và vỡ, chiêu càng mạnh lỗ càng to; động đất, Surf, Whirlpool làm vỡ nhiều chỗ. Con bay không làm vỡ. Lớp băng có sẵn của sân băng vẫn như cũ, chỉ đòn nổ mạnh mới thủng.
- **Con đang lặn** thì chờ dưới băng khi bão còn thổi, bão ngớt thì phá băng ngoi lên.
- Máy thấy băng dưới chân nứt quá nửa thì nhảy sang chỗ chắc, cú đạp chân làm vỡ luôn chỗ cũ. Người chơi tự lái thì phải tự tránh.
- Sát thương các chiêu không đổi.

**Bước 13. Vật thể trên sân: đá, băng, cây, cỏ cao, vũng nước. Xong ngày 25/12/2026** (engine patch `82-arena-things`; người dùng đề nghị). Hình tự vẽ bằng mã (`pictures.js`), mỗi vật một dáng; không tìm được bộ hình miễn phí nào vừa đúng góc nhìn vừa có đủ hình cháy, tan, vỡ. Bảng sân nào có gì nằm ở `PB_ARENA_THINGS`, `PB_FIELD_THINGS` (`things.js`): 2 đến 5 vật trên sân nhỏ, nhiều gấp đôi trên sân lớn, không đứng chỗ Pokémon ra sân, trên nước, nham thạch hay dải giữa sân. Nhà thi đấu và sân có vạch kẻ thì để trống. Đổi luật:
- Vật thể **chắn đường đi**. Pokémon tự vòng qua; con cao hơn vật khoảng 1,7 lần thì giẫm nát. Bụi cây thì đi xuyên qua được, lá rung và rụng.
- **Tảng đá, khối băng và cây chặn chiêu bắn thẳng** (từ 01/01/2027, trước đó không chặn gì; `walls.js` của patch 57, `things.js` của patch 82). Áp dụng cho cả hai bên, mọi hệ: tia, đạn, luồng hơi bay thẳng thì dừng ở vật, hiện chữ "THE ROCK TOOK THE HIT!", và làm hỏng vật gấp 1,6 lần một đòn đánh sát bên. Vật vỡ thì phần chiêu còn thừa đi tiếp. Không chặn được: chiêu không thể trượt (Aura Sphere, Swift), chiêu từ trên trời hay quanh người (Thunder, Psychic, Leaf Storm, danh sách `PB_ROUND_THINGS`), chiêu Max, chiêu riêng của huyền thoại (quá lớn so với tảng đá), đòn cận chiến. Con cao hơn vật 1,25 lần, hoặc to ngang hơn hẳn vật, thì không nấp được; con bay cao hoặc khổng lồ bắn qua đầu. Đã thử mọi chiêu bắn xa với một tảng đá ở giữa (488 cặp chiêu và loài, 01/01/2027). Tường do chiêu dựng lên (bước 11) vẫn chỉ chặn lửa và nước. Máy dùng chỗ nấp thế nào: [may-danh-thong-minh.md](may-danh-thong-minh.md).
- Chiêu trúng mục tiêu đứng cạnh, hoặc bay ngang qua, thì vật cũng trúng. **Sát thương theo bảng khắc hệ**: tảng đá là hệ Đá, khối băng hệ Băng, cây hệ Cỏ, nhân với sức của chiêu và độ gần. Đá nứt dần theo ba mức rồi mới vỡ; cây trụi lá dần rồi mới đổ. Earthquake lay mọi vật trên sân. Pokémon bị ném vào cũng làm hỏng, con càng to và nhanh càng mạnh.
- **Lửa**: đốt cây từ phía lửa tới, cây cháy thành than trong 4 đến 9 giây và làm cháy cỏ quanh đó, nước dập được. Đá bị nung thì đỏ lên; gặp nước hay băng lúc còn nóng thì bốc hơi, nứt, có khi vỡ. Băng tan nhỏ dần rồi để lại vũng nước, nắng gắt cũng làm nó tan; chiêu Băng vá nó lại.
- **Băng** phủ sương giá lên cây, không làm cây gãy; cây đã đông cứng thì đòn sau dễ làm vỡ tan gấp hơn hai lần. **Sét** làm cây bén lửa. **Gió** làm cây nghiêng và cuốn lá đi. **Surf** cuốn khối băng theo rồi đập vỡ, còn đá và cây thì đứng vững.
- Cây đổ về phía bị đánh, để lại gốc; vật đã hỏng thì không mọc lại trong trận. Cây đổ và mảnh đá vỡ nằm lại đó tới hết trận (từ ngày 30/12/2026).
- **Cỏ cao** (`grass.js`) mọc thành vạt trên 5 sân cỏ và rừng cùng sân cỏ: che chân Pokémon đứng trong đó, rẽ và rạp xuống khi có con đi qua, rạp theo gió. Đòn đánh phạt nó còn gốc rạ, lửa ăn lan từ khóm này sang khóm khác tới hết vạt, bị đóng băng thì vỡ vụn. Chỉ là hình, không cản đường, không giúp né đòn.
- **Vũng nước** (`puddles.js`) nằm sẵn trên 9 sân cỏ, rừng, hang đá và núi tuyết cùng sân cỏ. Mỗi vũng là một mảnh nhỏ của nước Surf (`PbFlood`) nhưng không tự khô. Lửa làm bốc hơi nhiều hay ít tùy ngọn lửa to hay nhỏ, phần còn lại dồn về giữa thành vũng nhỏ hơn; cạn hẳn thì để lại đất ẩm rồi khô dần. Chiêu Nước và mưa làm đầy lại, nắng gắt làm cạn từ từ. Băng làm nó đông cứng, khoảng 15 giây sau thì tan; trên sân tuyết thì ngược lại, nó là mảng băng, lửa làm tan rồi đông lại. **Đứng trong vũng nước thì chiêu Điện trúng nặng hơn 1,25 lần và lan sang con khác cùng đứng trong đó** (luật của bước 7, nay có nước ngay từ đầu trận); máy biết và chuộng chiêu Điện hơn khi đối thủ đứng trong nước. Bước qua thì nước gợn, đòn mạnh làm nước văng, Surf tràn qua thì vũng vẫn còn. Không cản đường, không làm chậm.
- Máy đi vòng qua vật thể, không bị kẹt; trận dài như trước (đo 18 trận có và không có vật thể).
- Góc nhìn 3D cho mỗi vật một tấm thẻ phẳng. Trận trong Adventure chạy engine gốc nên không có.

**Đã xong 13 bước.** Các đề xuất ở mục 5 đã làm hết.

**Dung nham của Groudon. Xong ngày 30/12/2026** (`engine/patches/92-legends-aura/lava.js`). Trong Mega Evolution Special III, Groudon nguyên thủy đi tới đâu để lại đường dung nham sôi tới đó.

- Groudon đứng trong dung nham; khi đi, từng dòng tràn ra trước theo hướng nó đi. Nền nó đi qua nóng chảy, rồi vỏ đen khép dần, khe nứt sáng lâu nhất, nguội hẳn sau 5,5 giây (dạng nguyên thủy 9 giây và rộng hơn). Nguội rồi thì thành nền đá đen, ở lại tới hết trận.
- Băng tan, vũng nước bốc hơi, tường băng chảy. Trên sân nước, nền đá nó tạo ra cũng phủ dung nham.
- **Đứng trong dung nham còn nóng thì đau:** cứ 1,5 giây mất 1/120 máu, 2% bị bỏng, và đi chậm hơn 20%. Lớp vỏ đen đã khép gần kín (còn khoảng 2 giây nữa là nguội) thì đi qua được. Không sao cả: hệ Lửa, Groudon, đồng đội của Groudon, con đang bay hay lơ lửng. Sát thương nhỏ hơn lửa cỏ nhiều (1/16) vì Groudon đánh sát, đối thủ đứng trong dung nham khoảng một phần tư trận, phần lớn là lúc đang ra chiêu.
- **Máy biết tránh:** đi men theo mép dung nham, đang đứng trong đó thì lao ra lối gần nhất, và ra khỏi đó rồi mới bắn (`pbRoundLava`, `pbLavaWayOut`, `pbGainsRoom`). Sắp ra đòn tay thì nó chấp nhận bước vào.
- Trên sàn băng và tuyết, cây sát dòng dung nham cháy thành than (cây cháy không làm đau ai). Trên các sàn khác, cỏ và cây không cháy theo, vì lửa cỏ làm đau người đứng trong đó.

**Hư hỏng trên sân giữ đến cuối trận. Xong ngày 30/12/2026** (engine patch `99-lasting-damage`; người dùng yêu cầu: trước đó sân tự lành dần).

- Vết cháy, vết nứt, hố, vết cày không mờ đi nữa. Các sân có vết riêng (cứ vài giây xóa bớt một vết) cũng thôi xóa. Gạch đá của tường Stone Edge và của tảng đá vỡ nằm lại.
- Đòn nặng đánh trúng con đang đứng trên đất luôn để lại dấu, kể cả trên những sân trước đây không có vết nào.
- Chỉ những thứ ngoài đời cũng tự mất thì mới hết: nước khô, sương giá và băng tan, bùn khô, ánh sáng của vết nóng tắt đi. Vết màu lạnh hay sáng (nước, sương) được coi là loại này, xem `pbMarkLasts`.
- Xoay điện thoại giữa trận: các vết chung vẫn còn; riêng những vết mà sân tự đóng thì mất, vì sân được dựng lại theo chiều mới.
- Trận trong Adventure chạy engine gốc nên vẫn như cũ.

## 5. Đề xuất thêm

Chưa có đề xuất mới.

## 6. Kiểm tra ở mỗi bước

- Sàn đất, gạch, băng, đá nóng, cỏ, sân nước, đảo Battle Royale; ba cỡ sân.
- Pokémon nhỏ nhất và khổng lồ; đấu đơn, Doubles; điện thoại dọc và ngang.
- Thời gian vẽ so với bản cũ, đo trên cùng một máy.
- Trận mẫu (`tests/golden`): bước chỉ đổi hình phải giữ nguyên kết quả.
