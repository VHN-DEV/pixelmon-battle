# Pokémon nào bay, lơ lửng, đi bộ hay bơi trong trận

Căn cứ để xếp một Pokémon mới vào đúng cách di chuyển. Chốt tháng 12/2026.

## 1. Nguyên tắc đã chốt

1. **Con biết bay thì phần lớn trận đấu ở trên không**, như trong anime, kể cả khi chơi Manual.
2. **Trúng đòn mạnh hoặc chiêu hệ Đất đánh rớt thì nó đi bộ** khoảng 2,5 giây rồi mới cất cánh lại. Bị ngủ thì nằm dưới đất.
3. **Hệ Bay không đồng nghĩa với biết bay, và không có cánh vẫn bay được.** Doduo hệ Bay mà không bay; Dialga, Palkia, Giratina, Arceus không thuộc hệ Bay mà vẫn bay.
4. **Không phải huyền thoại nào cũng bay.** Trong 90 loài huyền thoại và huyền ảo của game, 50 loài bay hoặc lơ lửng (ít nhất ở một dạng), 40 loài chỉ đi bộ hoặc bơi.
5. **Xếp theo game chính trước, anime và Pokédex sau, hệ và ngoại hình sau cùng.** Không tìm được nguồn thì để đi bộ và ghi vào mục 6.

## 2. Năm nhóm và nơi khai báo

| Nhóm | Cách di chuyển | Khai báo ở |
|---|---|---|
| Bay chủ động | Bay gần như cả trận, nhanh hơn 25%, bị đánh rớt được | Hệ Bay: tự động. Hệ khác: `PB_OTHER_FLIERS` trong `engine/patches/31-flight/prelude.js` |
| Lơ lửng | Luôn cách mặt đất, tốc độ như đi bộ, không bao giờ bị đánh rớt | `FLOATERS`, `FLOATING_FORMS` trong `src/offline/js/hover.js` |
| Engine tự nâng | Như lơ lửng, độ cao riêng: Mewtwo, Mew, Rayquaza; Reshiram và Zekrom bay rồi đáp theo kịch bản riêng | Có sẵn trong engine (`hover`, `soar`), không sửa |
| Đi bộ | Không rời mặt đất | Không cần khai báo. Hệ Bay mà đi bộ: `PB_GROUNDED` trong `31-flight/prelude.js` |
| Bơi | Trên sân nước thì bơi hoặc lặn, trên cạn thì đi bộ | `src/offline/js/field-fit.js` (`canSwim`, `canDive`, `runsOnWater`) |

Ghi theo số Pokédex nếu mọi dạng giống nhau, theo mã hình (`0487-0001`) nếu chỉ một dạng.

Con bay hoặc lơ lửng mà không thuộc hệ Bay thì ghi thêm vào `AIRBORNE` của `field-fit.js`, để trên sân nước nó bay qua mặt nước.

## 3. Huyền thoại và huyền ảo

Nguồn chính là Scarlet và Violet (**SV**): game cho thấy từng con bay, bơi hay phải đứng trên phao khi ra mặt nước. Ở hai hàng bay và lơ lửng, con có dấu \* là không dựa vào SV, lý do ghi dưới bảng.

| Nhóm | Pokémon |
|---|---|
| Bay chủ động | Articuno, Zapdos, Moltres (Zapdos Galar thì chạy), Lugia\*, Ho-Oh, Latias, Latios, Dialga, Palkia, Giratina thường, Arceus, Shaymin Sky, Tornadus, Thundurus, Landorus, Enamorus, Black và White Kyurem, Yveltal\*, Solgaleo, Lunala, Fezandipiti |
| Engine tự nâng | Mewtwo, Mew, Rayquaza, Reshiram, Zekrom |
| Lơ lửng | Celebi\*, Jirachi, Deoxys, Uxie, Mesprit, Azelf, Giratina Origin, Cresselia, Darkrai, Meloetta Aria, Diancie, Hoopa, Cosmog, Cosmoem, Necrozma, Eternatus, Regidrago, Calyrex, Chi-Yu, Pecharunt, Victini\*, Tapu Koko\*, Lele\*, Bulu\*, Fini\* |
| Đi bộ, SV cho đứng trên phao | Zapdos Galar, Raikou, Entei, Regirock, Regice, Registeel, Groudon, Heatran, Regigigas, Shaymin Land, Cobalion, Terrakion, Virizion, Kyurem thường, Volcanion, Magearna, Zacian, Zamazenta, Kubfu, Urshifu, Regieleki, Glastrier, Spectrier |
| Đi bộ, theo hình dáng và Pokédex | Xerneas, Zygarde, Type: Null, Silvally, Marshadow, Zeraora, Meltan, Melmetal, Meloetta Pirouette (múa trên đất), Miraidon (game chỉ có dạng Low Power), Ting-Lu, Munkidori, Ogerpon, Terapagos, Genesect |
| Bơi | Kyogre, Phione, Manaphy; Keldeo và Suicune chạy trên mặt nước; Koraidon |

\* Lugia: SV cho nó bơi, nhưng nó hệ Bay và phim thứ hai cho nó vừa bay vừa lặn, nên trên cạn thì bay, trên sân nước thì lặn. Yveltal, Celebi, Victini và bốn Tapu không có ở SV: Yveltal hệ Bay, có cánh; các con còn lại nổi trên không trong game gốc của chúng.

## 4. Hệ Bay mà không bay

| Pokémon | Lý do |
|---|---|
| Doduo, Dodrio, Natu, Archen, Vullaby, Zapdos Galar | Không biết bay hoặc chưa biết bay (Pokédex); Doduo và Zapdos Galar phải đứng trên phao ở SV |
| Farfetch'd, Delibird, Hawlucha | Không được dự Sky Battle ở X và Y; đánh bằng cọng hành, bao quà, đòn vật |
| Gyarados | Bơi |
| Silvally (Flying) | Chỉ đổi hệ nhờ đĩa nhớ |

## 5. Độ cao, bóng, tư thế

- **Độ cao bay:** 15 px, hoặc 40% chiều cao thân nếu con đó lớn. Lơ lửng: 12 px, hoặc 30% chiều cao thân. Dialga bay 15 px trông như đang đứng, vì thân nó cao hơn 70 px.
- **Bóng:** con nào cũng có, nằm ở vị trí thật trên mặt đất. Càng lên cao bóng càng nhỏ và mờ (mất 20% ở độ cao bay, nhiều nhất 60%), tính theo độ cao bay của chính con đó. Bóng mờ quá thì mắt không nhận ra là đang bay.
- **Tư thế khi bay** (`engine/patches/29-stand-in-poses/prelude.js`): có `Hover` thì dùng `Hover`; không có thì dùng `Walk` nếu `Walk` là vỗ cánh hoặc lướt; `Walk` là bước chân thì dùng `Idle` và ghi con đó vào `PB_WALKS_ON_LEGS`. Phải mở sheet ra xem mới biết.

## 6. Chưa xác nhận được

| Pokémon | Đang để | Điều cần biết |
|---|---|---|
| Genesect | Đi bộ | Chỉ bay ở dạng gập người High-Speed Flight; game chưa có hình đó. Có hình thì cho dạng đó bay |
| Zygarde Complete | Đi bộ | Chưa thấy nguồn chính thức cho bay |
| Ting-Lu, Munkidori, Ogerpon, Terapagos; Wo-Chien, Chien-Pao, Okidogi (chưa có trong game) | Đi bộ | Trang SV không ghi rõ trên mặt nước chúng làm gì |

## 7. Thêm một Pokémon mới

1. Tra trang SV ở mục 9: "Fly" thì bay hoặc lơ lửng, "Swim" thì bơi, đứng trên phao thì đi bộ.
2. Không có ở SV thì xem danh sách Sky Battle, rồi Pokédex, rồi anime.
3. Phân biệt bay với lơ lửng: có cánh, hoặc được tả là bay nhanh, bay xa thì **bay**; chỉ nổi tại chỗ, trôi nhẹ thì **lơ lửng**. Trong trận, khác nhau ở chỗ con bay nhanh hơn và bị đánh rớt được.
4. Khai báo ở nơi ghi trong mục 2. Con bay thì xem thêm `Hover` và `Walk` của nó (mục 5).
5. Chạy `node --test tests/patches/flight.test.js tests/patches/stand-in-poses.test.js tests/field/field-rules.test.js`. Huyền thoại chưa được xếp nhóm thì test thứ nhất báo lỗi và nêu tên.
6. Chụp một trận thật để nhìn. Cho bay thêm một loài là đổi cách đánh của nó, nên phải ghi lại trận mẫu: `npm run golden:record`.
7. Thêm nó vào bảng ở mục 3 hoặc 4.

## 8. Các cơ chế di chuyển khác

Đối chiếu với bản thiết kế "Hệ thống cơ chế di chuyển" (12/2026). Phần lớn đã có, nên không dựng thêm một hệ thống chung chồng lên engine.

| Cơ chế | Trong game |
|---|---|
| Vị trí mặt đất tách khỏi độ cao | Có: `x`, `y` là chỗ đứng, `z` là độ cao, `sink` là độ chìm |
| Bay nhanh hơn lơ lửng | Có: đang bay thì nhanh hơn 25%, né xa hơn |
| Chui xuống đất | Có, qua chiêu Dig: đang ở dưới đất thì chiêu thường trượt, Earthquake vẫn trúng |
| Bơi, lặn để né, trồi lên | Có trên sân nước: `field.js`, `field-swim.js` |
| Đi bằng bóng | Có: Shadow Sneak, Phantom Force, Shadow Force. Thân chìm vào vũng bóng, vũng bóng trườn tới đối thủ, rồi Pokémon trồi lên đánh; con đang bay hay lơ lửng cũng vậy |
| Cổng không gian | Có: vòng của Hoopa (`hyperspace-hole.js`) bẻ hướng đòn, cứu đồng đội, gọi huyền thoại. Hoopa không tự chui qua vòng, đúng như trong phim |
| Dịch chuyển tức thời | Có trong một số chiêu, và ở cú né của boss Mewtwo |
| Trườn, bò, nhảy | Có sẵn trong sheet `Walk` của từng loài |
| Lớp Movement Profile, máy trạng thái chung | Không làm: engine đã có trạng thái riêng, thêm một lớp nữa là hai nơi cùng điều khiển một Pokémon |

Hai chỗ bản thiết kế ghi khác nguồn: Palkia được xếp "đi trên mặt đất" và Hoopa "đi bộ", nhưng SV cho cả hai bay qua mặt nước.

## 9. Nguồn

- [Serebii: di chuyển trên mặt nước ở Scarlet và Violet](https://www.serebii.net/scarletviolet/swim.shtml): nguồn chính.
- [Serebii: Sky Battle ở X và Y](https://www.serebii.net/xy/skybattles.shtml): những con đánh được trên không.
- [PokéAPI](https://pokeapi.co): lời tả Pokédex của mọi phiên bản. Latios bay nhanh hơn máy bay phản lực; Cresselia bay qua trời đêm; Suicune chạy khắp mặt đất; Keldeo chạy trên mặt nước.
- [Bulbapedia: Genesect](https://bulbapedia.bulbagarden.net/wiki/Genesect_(Pok%C3%A9mon)): dạng High-Speed Flight.
