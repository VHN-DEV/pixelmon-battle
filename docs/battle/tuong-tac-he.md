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
| Băng đóng băng nước | Có, thành tảng băng đứng lên được | Có, chỉ là hình (bước 1); đông được cả con sóng Surf (bước 2) |
| Lửa làm tan băng, bốc hơi nước | Có | Có, chỉ là hình (bước 1) |
| Lửa đốt cỏ, nước dập lửa | Có | Chưa |
| Nước làm nguội nham thạch | Có | Nước sôi và bốc hơi trên đá nóng (bước 1) |
| Đòn mạnh phá đá, phá băng | Có | Thùng gỗ và bia mộ vỡ khi có cú đánh mạnh ngay cạnh hoặc bị Pokémon văng vào |
| Nước cuốn đồ vật, lửa đốt thùng gỗ | Chưa | Chưa |
| Gió, bùn | Chưa | Chưa |

Sân đặc biệt nằm ở `src/offline/js/field.js` (`touchGround`). Sân thường: engine patch `09-water-moves` (`floor-water.js`); nó hỏi `battle.pbGroundAt` để biết sàn của sân đặc biệt.

## 4. Các bước

**Bước 1. Nước của Surf trên sàn. Xong ngày 23/12/2026.** Sóng vẽ lại, nước rút dần theo chỗ cao thấp, đọng thành vũng rồi khô; đất còn ẩm. Phản ứng theo loại sàn. Chiêu Băng đóng băng nước, chiêu Lửa làm bốc hơi theo lượng, Pokémon đi qua làm gợn nước. Chỉ là hình, không đổi luật. Sân nổi giữa trời hay biển thì nước chảy khỏi mép sàn. Góc nhìn 2.5D và 3D, sân nước hai tầng, và trận trong Adventure vẫn dùng sóng cũ.

**Bước 2. Con sóng bị đóng băng rồi vỡ. Xong ngày 23/12/2026** (`frozen-wave.js` trong patch 09). Đổi luật:
- Chiêu Băng của đối thủ chạm vào sóng, hoặc trúng Pokémon đang cưỡi sóng, mạnh từ 60% sức con sóng trở lên thì đông được nó. Yếu hơn thì chỉ có vài mảnh băng văng ra, sóng đi tiếp; hai chiêu yếu cộng lại cũng đủ (mỗi lần ra chiêu tính một lần).
- Băng lan từ chỗ trúng ra hai bên, sóng khựng lại, nứt, vỡ thành tảng rơi xuống sàn (khoảng 0,7 giây). Sóng vỡ không gây sát thương nữa, người cưỡi rơi xuống và choáng gần 1 giây.
- Máy (Auto) biết dùng chiêu Băng đủ mạnh để đáp trả Surf, 60% số lần nó có sẵn chiêu.
- Góc nhìn 2.5D và 3D theo cùng luật nhưng chỉ thấy mảnh băng văng, không thấy bức tường băng. Các loài có kiểu Surf riêng không dùng con sóng chung này (ví dụ Wailord) thì chưa bị đóng băng.

**Bước 3. Đồ vật trên sân.** Đổi luật (thùng gỗ chắn đường đi):
- Sóng nhấc thùng gỗ, cuốn theo, đập vỡ khi sóng đổ. Bia mộ và tảng đá đủ nặng thì đứng vững.
- Thùng gỗ trúng đủ lửa thì bắt cháy, sụp thành than; gặp nước thì tắt.

**Bước 4. Lửa trên cỏ và cây.** Sân thường có cỏ cũng bắt cháy như sân cỏ. Chiêu hệ Cỏ còn trên sàn (dây leo, cỏ, hạt giống) cháy khi gặp lửa. Sóng đi qua dập hết lửa trên đường.

**Bước 5. Gió.** Gió mạnh thổi tắt lửa nhỏ nhưng làm lửa lớn lan theo chiều gió. Gió xua khói, sương, hơi độc; làm gợn mặt nước.

**Bước 6. Đất nhão.** Sàn đất hay cát ngấm nhiều nước thành bùn: đi chậm hơn, để lại dấu chân, khô dần. Pokémon bay và hệ Nước, hệ Đất không bị chậm.

## 5. Đề xuất thêm, chờ người dùng chọn

| Đề xuất | Vì sao hợp lý |
|---|---|
| Điện lan theo vũng nước, trúng cả những con đang đứng chung vũng | Nước dẫn điện. Sân nước của game đã cộng sát thương Điện cho mục tiêu đứng dưới nước |
| Thời tiết góp phần: mưa làm vũng nước lâu khô và lửa mau tắt, nắng gắt thì ngược lại, tuyết làm nước đông | Engine đã có sẵn thời tiết |
| Sóng cuốn trôi bẫy trên sàn (Spikes, Toxic Spikes, Stealth Rock) | Sóng đi sát mặt sàn |
| Phấn và hơi độc bén lửa thì bùng cháy | Chiêu Powder trong game gốc nổ khi gặp lửa |
| Tường đá, tường băng chặn được sóng và lửa | Sân đá của game đã cho tảng đá chặn chiêu bắn xa |

## 6. Kiểm tra ở mỗi bước

- Sàn đất, gạch, băng, đá nóng, cỏ, sân nước, đảo Battle Royale; ba cỡ sân.
- Pokémon nhỏ nhất và khổng lồ; đấu đơn, Doubles; điện thoại dọc và ngang.
- Thời gian vẽ so với bản cũ, đo trên cùng một máy.
- Trận mẫu (`tests/golden`): bước chỉ đổi hình phải giữ nguyên kết quả.
