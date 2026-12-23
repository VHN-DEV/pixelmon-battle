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
- Số mét mới trong `heights.js` = số cũ × `dung_m` ÷ chiều cao nhìn ngang hiện tại.

## 4. Kết quả so ngày 23/12/2026

So 930 loài chưa có dòng anime, cho phép lệch 25%: 903 loài khớp theo chiều cao, 16 loài khớp theo chiều dài thân, 11 loài không khớp. 43 dạng Mega chỉ so bằng số trong bảng: 41 dạng lệch không quá 15%. Dạng vùng miền và G-Max chưa so.

Xem hình từng con đáng ngờ của cả hai nhóm sau thì còn 8 dạng lệch thật. **Chờ duyệt, chưa sửa:**

| Pokémon | Game vẽ cao | Biểu đồ | Số trong `heights.js` |
| --- | --- | --- | --- |
| Steelix | 8,0 m | 4,75 m | 9,2 → 5,47 |
| Mega Steelix | 9,0 m | 4,75 m | 10,5 → 5,52 |
| Cetitan | 4,4 m | 2,8 m | 4,5 → 2,87 |
| Centiskorch | 2,1 m | 1,2 m | 2,4 → 1,34 |
| Chikorita | 0,82 m | 0,55 m | 0,9 → 0,61 |
| Onix (lệch nhẹ) | 5,7 m | 4,2 m | 6,6 → 4,86 |
| Gyarados (lệch nhẹ) | 5,5 m | 4,15 m | 6,5 → 4,92 |
| Houndstone (lệch nhẹ) | 1,8 m | 1,35 m | 2 → 1,51 |

Số khác nhau nhưng không phải lỗi:

- Khác tư thế: Slaking (biểu đồ vẽ lúc nằm), Fearow (giương cánh), Sirfetch'd (tính cả cây tỏi tây).
- Đúng theo chiều dài thân: Dondozo, Clodsire, Eternatus, Stunfisk, Eelektrik.
- Đã chỉnh cao có chủ ý, như anime: Ekans, Serperior.
- Đã được vẽ ở mức tối thiểu 8 px: Mimikyu.
