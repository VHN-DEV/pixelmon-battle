# Thước đo kích thước Pokémon

Căn cứ để đặt hoặc kiểm tra kích thước một Pokémon trong `engine/patches/02-mon-size/heights.js`. Lập ngày 23/12/2026.

## 1. Lấy số nào

1. **Anime trước** (chốt ngày 21/12/2026): loài nào anime vẽ to hoặc nhỏ hơn Pokédex thì theo anime, ghi ở `PB_ANIME_SCALE`. Các loài phim vẽ ngang nhau thì phải ngang nhau.
2. **Không có số liệu anime thì lấy chiều cao đứng của mô hình 3D**: cột `dung_m` trong [kich-thuoc.csv](kich-thuoc.csv), đủ 1.025 loài, 1.554 dạng.
3. **Cá, rắn và loài thân dài**: số Pokédex (cột `pokedex_m`) là chiều dài cả thân. Thân duỗi thẳng thì so chiều dài nhìn ngang với số này. Thân cuộn hoặc ngóc đầu thì so chiều cao với `dung_m`.

## 2. Nguồn

| Nguồn | Có gì | Dùng để làm gì |
| --- | --- | --- |
| [PokéSprites](https://pokesprites.com/compare-heights) | Đủ Gen 1–9, đặt cạnh nhau và cạnh người, hai chế độ Accurate (mô hình 3D) và Pokédex | Thước đo chính, nguồn của cột `dung_m` |
| Biểu đồ của @ikiro_pkmn | Một ảnh, Gen 1–7, có bóng người | Đối chiếu |
| [HowHeight](https://www.howheight.com/en/characters/pokemon-height-comparison) | Một ảnh SVG đủ 1.025 loài | Chỉ để xem nhanh. Ảnh lấy số Pokédex làm chiều cao, nên Wailord thành cao 14,5 m, dài 26 m |
| [PokeAPI](https://github.com/PokeAPI/pokeapi) | Số Pokédex chính thức | Nguồn của cột `pokedex_m` |

Cần biết về cột `dung_m`:

- PokéSprites ghi rằng số này lấy gần đúng từ mô hình 3D trong game, rồi chỉnh tay những chỗ sai rõ. Ở 1.340 trong 1.554 dạng, hai cột bằng nhau.
- Đo trên biểu đồ @ikiro_pkmn, lấy Wailord dài 14,5 m làm chuẩn, thì khớp: Onix 4,1 m (PokéSprites 4,2 m), Steelix 5,1 m (4,75 m), Mega Steelix 4,9 m (4,75 m), Chikorita 0,63 m (0,55 m). Gen 8–9 chỉ có một nguồn là PokéSprites.
- Số đi theo tư thế trong ảnh Pokémon HOME: Slaking 1,2 m là lúc nằm, Fearow 2 m là lúc giương cánh. Xem ảnh trước khi sửa.

## 3. Cách so với game

- 36 px là 1,7 m. Con nào thấp hơn 0,38 m vẫn được vẽ cao 8 px.
- Đo hàng sprite nhìn sang phải của sheet Idle (hàng thứ ba). Số px trong `heights.js` là chiều cao lớn nhất qua mọi hướng, không so thẳng với biểu đồ được.
- Nhìn ngang lệch thì đặt cạnh hình 3D cùng tỉ lệ, so cả cao lẫn dài. Đừng coi là khớp chỉ vì hướng cao nhất đúng số: Linoone nhìn trước cao 0,5 m, nhìn ngang chỉ 0,25 m.
- Số mét mới trong `heights.js` = số cũ × `dung_m` ÷ chiều cao nhìn ngang hiện tại.

## 4. Kết quả so ngày 23/12/2026

Cho phép lệch 25%, đo trước khi sửa. 77 loài và 3 chim Galar có dòng anime thì theo anime, không so.

| Kết quả | Loài thường | Dạng vùng miền |
| --- | --- | --- |
| Khớp chiều cao khi nhìn ngang | 833 | 43 |
| Nhìn ngang lệch, chỉ khớp ở hướng cao nhất | 71 | 8 |
| Khớp chiều dài thân | 17 | 1 |
| Không khớp | 13 | 2 |
| **Tổng** | **934** | **54** |

- **Mega:** 43 dạng chỉ so bằng số trong bảng, 41 dạng lệch không quá 15%.
- **G-Max:** số của cả 10 dạng trùng biểu đồ, nhưng game không vẽ con nào quá 20 m. Vì vậy 8 dạng từ 24 đến 75 m cao bằng nhau, chỉ Gengar (20 m) và Butterfree (17 m) đúng cỡ. Từ 2026-12-25 game có đủ 33 dạng, 23 dạng thêm sau lấy chiều cao trong Pokédex của game; trong đó Corviknight, Orbeetle (14 m), Eevee (18 m) và Kingler (19 m) đúng cỡ, còn lại cũng cao 20 m.
- **Totem:** Raticate Alola 1,4 m và Marowak Alola 1,7 m lớn có chủ ý, không so.

Xem hình từng con đáng ngờ thì có 28 dạng lệch thật. Đã sửa hết theo biểu đồ, làm hai đợt.

**Đợt 1, 8 dạng quá to:**

| Pokémon | Trước khi sửa | Biểu đồ, cũng là cỡ hiện tại | Số trong `heights.js` |
| --- | --- | --- | --- |
| Steelix | 8,0 m | 4,75 m | 9,2 → 5,47 |
| Mega Steelix | 9,0 m | 4,75 m | 10,5 → 5,52 |
| Cetitan | 4,4 m | 2,8 m | 4,5 → 2,87 |
| Centiskorch | 2,1 m | 1,2 m | 2,4 → 1,34 |
| Chikorita | 0,82 m | 0,55 m | 0,9 → 0,61 |
| Onix | 5,7 m | 4,2 m | 6,6 → 4,86 |
| Gyarados | 5,5 m | 4,15 m | 6,5 → 4,92 |
| Houndstone | 1,8 m | 1,35 m | 2 → 1,51 |

Con cái và các màu khác của Onix, Steelix, Gyarados theo cùng số. Mega Gyarados khi đó cao 5,9 m, biểu đồ 5,15 m, lệch 14% nên giữ nguyên; thân vẽ mới ngày 31/12/2026 đứng đúng 5,15 m.

**Đợt 2 (24/12/2026).** Exeggutor Alola quá to. 19 dạng khác nhỏ hơn hình 3D quá 20% ở cả ba hướng nhìn trước, chếch và ngang (tính gộp cao và dài). Tauros Paldea Blaze và Aqua lệch ít hơn, thêm vào để bốn dạng Tauros cao bằng nhau. Tinkaton cũng được chỉnh lên đúng biểu đồ để không thấp hơn Tinkatuff.

| Pokémon | Trước khi sửa | Biểu đồ, cũng là cỡ hiện tại | Số trong `heights.js` |
| --- | --- | --- | --- |
| Exeggutor Alola | 10,0 m | 7,6 m (Pokédex 10,9 m) | 10,9 → 8,3 |
| Linoone, Linoone Galar | 0,25 m | 0,5 m | 0,5 → 1 |
| Zigzagoon | 0,25 m | 0,4 m | 0,4 → 0,65 |
| Zigzagoon Galar | 0,24 m | 0,4 m | 0,4 → 0,68 |
| Yungoos | 0,23 m | 0,4 m | 0,4 → 0,69 |
| Donphan | 0,71 m | 1,1 m | 1,1 → 1,7 |
| Sealeo | 0,75 m | 1,1 m | 1,1 → 1,62 |
| Walrein | 0,99 m | 1,4 m | 1,4 → 1,98 |
| Electrike | 0,43 m | 0,6 m | 0,6 → 0,83 |
| Whismur | 0,43 m | 0,6 m | 0,6 → 0,84 |
| Tauros | 1,05 m | 1,4 m | 1,4 → 1,87 |
| Tauros Paldea Combat | 1,06 m | 1,4 m | 1,4 → 1,85 |
| Tauros Paldea Blaze | 1,04 m | 1,4 m | 1,4 → 1,88 |
| Tauros Paldea Aqua | 1,13 m | 1,4 m | 1,4 → 1,74 |
| Bouffalant | 1,18 m | 1,6 m | 1,6 → 2,18 |
| Camerupt | 1,47 m | 1,9 m | 1,9 → 2,45 |
| Kingler | 1,01 m | 1,3 m | 1,3 → 1,68 |
| Drednaw | 0,79 m | 1 m | 1 → 1,27 |
| Mawile | 0,46 m | 0,6 m | 0,6 → 0,78 |
| Tinkatuff | 0,53 m | 0,7 m | 0,7 → 0,92 |
| Tinkaton | 0,62 m | 0,7 m | 0,7 → 0,79 |
| Mudkip | 0,3 m | 0,4 m | 0,4 → 0,53 |

Con cái và các màu khác theo cùng số, riêng Camerupt đổi màu là 2,56. Mega Mawile và Mega Camerupt vốn đã khớp nên giữ nguyên.

**Đợt 3 (28/12/2026).** Đo lại 1.024 dạng ở khung hình được giữ lâu nhất của sheet Idle, nhìn ngang: khung cao nhất có thể là lúc vẫy đuôi hay giơ vòi (Linoone, Donphan). 1.015 dạng khớp, tính cả 37 dạng ở mức tối thiểu 8 px. Trong 9 dạng lệch có 3 con sai thật, thêm Basculegion cái lớn hơn con đực.

| Pokémon | Trước khi sửa | Biểu đồ, cũng là cỡ hiện tại | Số trong `heights.js` |
| --- | --- | --- | --- |
| Basculegion cái | dài 3,8 m | dài 3 m, bằng con đực | 3 → 2,4 |
| Cramorant | 0,57 m | 0,8 m | 0,8 → 1,13 |
| Furret | 1,0 m | 0,8 m | 1 → 0,8 |
| Dragapult | 3,0 m | 2,4 m | 3 → 2,4 |

**Bộ ba thời tiết (29/12/2026).** Từ khi Rayquaza duỗi thân ra lúc bay, Groudon và Kyogre trông nhỏ đi bên cạnh nó: 9 m và 13 m đặt cho chúng là chiều cao ở hướng cao nhất, nhìn ngang Groudon chỉ còn 7,8 m, dạng nguyên thủy 11,2 m. Cột anime là số ước lượng của một người hâm mộ ([bài trên X](https://x.com/Godzill60740717/status/1814718966537060538), chỉ đọc được qua máy tìm kiếm), không phải số chính thức.

| Pokémon | Đo thế nào | Trước khi sửa | Anime | Hiện tại |
| --- | --- | --- | --- | --- |
| Groudon | cao, nhìn ngang | 7,8 m | 9,1 m | 9,1 m |
| Kyogre | dài | 9,4 m | 13,7 m | 12 m |
| Rayquaza | dài, lúc duỗi thân | 20,7 m | 15,2 m | 20,7 m |
| Groudon nguyên thủy | cao, nhìn ngang | 11,2 m | 13 m | 13,1 m |
| Kyogre nguyên thủy | dài | 13,6 m | 18,2 m | 16,7 m |
| Mega Rayquaza | dài, không tính râu và dải đuôi | 24 m | 19,8 m | 24 m |

Kyogre chưa đủ dài vì hình của nó có vây rất rộng, dài thêm nữa thì vây rộng quá. Rayquaza giữ nguyên: dài gấp đôi chiều cao Groudon, đúng tỉ lệ Pokédex (7 m và 3,5 m).

Số khác nhau nhưng không phải lỗi:

- Hoa xoè ngang, thấp nhưng rộng: Glimmet, Glimmora.
- Khác tư thế: Slaking (biểu đồ vẽ lúc nằm), Fearow (giương cánh), Sirfetch'd (tính cả cây tỏi tây).
- Đúng theo chiều dài thân: Dondozo, Clodsire, Eternatus, Stunfisk, Eelektrik, Slowpoke Galar, Miraidon (Low Power).
- Đã chỉnh cao có chủ ý, như anime: Ekans, Serperior.
- Đã được vẽ ở mức tối thiểu 8 px: Mimikyu, Diglett Alola, Gimmighoul (Roaming).
- Khác cách tính: Falinks trong game là một con 0,5 m, biểu đồ ghi 0,9 m cho cả hàng.
- Nhìn ngang thấp hơn biểu đồ, nhưng là cá, sâu hay thân nằm dài và đã dài đúng số Pokédex: Barboach, Barraskewda, Finizen, Palafin, Mantine, Poliwag, Lanturn, Seaking, Huntail, Sizzlipede, Grubbin, Wimpod, Sandile, Beldum.
- Nhìn ngang thấp hơn biểu đồ, nhưng tính cả cao lẫn dài thì có ít nhất một hướng trong mức cho phép: các con còn lại của nhóm đó, như Phanpy, Ninetales, Absol, Ponyta Galar, Sandslash Alola, Avalugg Hisui.
