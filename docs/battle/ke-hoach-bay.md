# Kế hoạch: mỗi Pokémon bay theo cách của nó

Lập ngày 25/12/2026, đã duyệt cùng ngày. **Đã làm cả mười bước** (đủ mười bảy kiểu, các tình huống và chế độ chơi ở mục 7, nét riêng ở mục 5 và mười hai loài ở mục 6). Kết quả đo ở mục 9. Nối tiếp [bay-luon.md](bay-luon.md): file đó chốt *con nào* bay hay lơ lửng, file này chốt *bay như thế nào*.

Phạm vi: 221 loài (286 dạng) ở trên không từ trước, và 12 loài từng bị xếp đi bộ mà đáng lẽ phải ở trên không (mục 6).

## 1. Vì sao bây giờ trông như bị treo

Tỉ lệ thời gian đo trên 40 trận máy tự đấu (chín loài ở trên không, thêm Gengar đi bộ để so); độ cao và độ nghiêng đo trên các đoạn quay thử 4 giây:

| Hiện tượng | Số đo |
|---|---|
| Độ cao gần như không đổi | Pidgeot 13 đến 17 px, Charizard 17 đến 24 px. Không lần nào vọt lên hay bổ nhào |
| Bay ngang và bay lùi như người đi bộ, mặt luôn quay về đối thủ | Charizard 28% thời gian tự do, Pidgeot 31% |
| Đứng yên một chỗ giữa trời | Lugia 18% thời gian tự do, Rayquaza 34%, Magnezone 39% |
| Thân không nghiêng khi rẽ | Nghiêng nhiều nhất 0,08 radian (khoảng 5 độ), mắt không thấy. Chim thật nghiêng 25 đến 35 độ |
| Mọi loài dùng chung một cách | Latios, Butterfree, Magnezone đều đi theo cùng một công thức, chỉ khác tốc độ |

**Thời gian trong trận** quyết định phải sửa ở đâu: con bay chỉ tự do di chuyển 26 đến 39% thời gian, **40 đến 60% là đang ra chiêu**, 10 đến 16% đang đi bộ vì bị đánh rớt. Chỉ sửa lúc tự do thì phần lớn trận vẫn như cũ. Bản nháp đầu tiên của tôi mắc đúng lỗi này, và cho mọi con bay như chim.

## 2. Nguyên tắc

1. **Đường bay, độ cao, tư thế thân là ba thứ riêng.** Mỗi kiểu bay có số riêng cho từng thứ.
2. **Bay ngang không phải lúc nào cũng sai.** Chim, dơi, máy bay phản lực, rồng rắn phải bay về phía mặt nó nhìn. Ong, chuồn chuồn, hồn ma, máy, siêu năng lực thì trượt ngang, bay lùi được.
3. **Không đổi sức mạnh:** không cộng sát thương, HP. (Về tốc độ, từ 29/12/2026 con bay nhanh hơn con đi bộ, mỗi loài một khác: [bay-luon.md](bay-luon.md), mục 5.) Bay lượn không được thành cách né miễn phí: khi có chiêu đang nhắm tới, con bay giữ độ cao, trừ khi nó né thật.
4. **Lớn thì chậm và rộng, nhỏ thì nhanh và gấp**, tính theo chiều cao thân, không ghi tay từng loài.
5. **Không dựng thêm bộ điều khiển thứ hai.** Một bảng kiểu bay và năm công thức đường bay, đặt trong `engine/patches/31-flight/`. Độ cao đi qua hai biến engine đã có sẵn cho từng con (`alt9`, `hoverZ`).
6. **Bản 2D trước, 2.5D sau.** Trận trong Adventure chạy engine gốc của trang nên không nhận được thay đổi này.

## 3. Mười bảy kiểu bay

Căn cứ: **P** là lời Pokédex, **T** là động vật thật, **A** là cảnh anime đọc được, **S** là tôi suy ra từ hình dáng vì chưa có nguồn.

### Nhóm A. Bay tới trước, rẽ thành vòng cung

Không đứng yên, không trượt ngang. Rẽ thì nghiêng thân; đổi độ cao lấy tốc độ: lao xuống nhanh lên, vọt lên chậm lại.

| Kiểu | Bay thế nào | Thân và cánh | Căn cứ |
|---|---|---|---|
| **1. Chim săn, rồng có cánh** | Lượn vòng quanh đối thủ ở trên cao, tới lượt đánh thì bổ nhào, đánh xong vọt lên lại | Vỗ khi lên, dang cánh khi lượn, thu mình khi bổ nhào; nghiêng mạnh nhất | P: Swellow lượn vòng rồi lao dốc đứng, Mandibuzz lượn vòng, Salamence lượn khắp trời. A: đánh từ trên xuống |
| **2. Lướt êm** | Vòng rất rộng, thoải, lên xuống từ từ, gần như không vỗ cánh | Nghiêng nhẹ và lâu | P: Wingull lướt như tàu lượn, Togetic ở trên không mà ít vỗ cánh, Noctowl và Rowlet bay không tiếng động |
| **3. Chim nhỏ** | Từng đợt: vỗ gấp vọt lên, khép cánh rơi nhẹ, đường bay nhấp nhô; đổi hướng nhanh | Vỗ liên tục, nghiêng ít | P: Spearow phải vỗ cánh ngắn thật nhanh mới ở được trên không. T: chim nhỏ |
| **4. Chim thần** | Chậm, uy nghi: đứng cao vỗ vài nhịp lớn, rồi lướt một vòng thật rộng qua sân | Cánh lớn, nhịp chậm; nghiêng chậm | P: Lugia chỉ khẽ vỗ cánh đã thổi bay nhà. S: phần còn lại |
| **5. Phản lực** | Phóng thẳng, vòng cung lớn và mượt, tốc độ đều, không nhấp nhô | Không vỗ cánh; mũi chúi theo hướng bay, có vệt gió khi nhanh | P: Latios gập tay lại thì nhanh hơn máy bay phản lực, Celesteela bay qua trời với tốc độ cao |

### Nhóm B. Vừa bay tới vừa lượn sang hai bên

| Kiểu | Bay thế nào | Thân và cánh | Căn cứ |
|---|---|---|---|
| **6. Dơi** | Dích dắc, rẽ gấp bất ngờ, không lượn vòng, không lướt | Vỗ suốt; nghiêng giật theo từng cú rẽ | P: Zubat dò đường bằng sóng âm, Crobat bay nhanh mà khó dừng. T: dơi vỗ cánh liên tục |
| **7. Bướm** | Chậm, lơ mơ, đổi hướng thất thường, thân nảy lên theo từng nhịp vỗ | Vỗ suốt; lắc nhẹ hai bên | P: Butterfree bay chuyền từ hoa này sang hoa khác. T: bướm bay thất thường để tránh kẻ săn |
| **8. Rồng rắn** | Uốn chữ S qua lại, lên xuống như sóng; lúc chờ thì cuộn mình tại chỗ | Thân nghiêng theo sóng | P: Rayquaza khi bay trông như sao băng. S: đường uốn, từ thân dài |

### Nhóm C. Đứng yên rồi phóng, trượt được mọi hướng

| Kiểu | Bay thế nào | Thân và cánh | Căn cứ |
|---|---|---|---|
| **9. Ong, chuồn chuồn** | Treo im, vụt đi một đường thẳng, dừng khựng, lại treo; bay ngang và lùi được | Cánh rung suốt; chúi về phía lao | P: Yanma dừng đột ngột và rẽ giữa không trung rất giỏi, Vikavolt làm đối thủ rối bằng đường bay nhào lộn. T: chuồn chuồn rẽ 90 độ trong khoảng ba nhịp cánh |
| **10. Máy, nam châm, đá** | Đường thẳng, tăng tốc và phanh đều, rẽ góc vuông; không nhấp nhô | Luôn thẳng đứng, **không nghiêng**; vài con xoay tròn | P: Magnemite nổi nhờ phản trọng lực, Magnezone hay bị nhầm là UFO, Baltoy vừa đi vừa xoay |
| **11. Siêu năng lực, trang nghiêm** | Lơ lửng rất tĩnh, rồi trượt êm một mạch và dừng êm | Đứng thẳng, hơi ngả về phía trượt | P: Claydol nổi bằng siêu năng lực, Sigilyph bay bằng siêu năng lực. S: phần còn lại |
| **12. Siêu năng lực, tinh nghịch** | Vòng nhỏ, lượn lên lượn xuống, thỉnh thoảng nhào một vòng, quanh quẩn gần đối thủ | Nghiêng nhiều, đổi nhanh | P: Tapu Koko bay nhanh tới mức mắt không theo kịp. S: phần còn lại |

### Nhóm D. Trôi

| Kiểu | Bay thế nào | Thân và cánh | Căn cứ |
|---|---|---|---|
| **13. Trôi theo gió** | Không tự lái gắt: trôi chậm, lên từ từ, chìm từ từ; bị đánh thì bay dạt xa hơn về mặt hình | Đung đưa như quả bóng | P: Drifblim chỉ trôi nên có thể tới bất cứ đâu, Hoppip trôi theo gió, Chimecho cưỡi gió, Koffing nhẹ hơn không khí |
| **14. Bơi trong không khí** | Đẩy một nhịp, trôi theo đà, chậm dần, lại đẩy | Mantine nghiêng vây; sứa co bóp rồi xòe | P: Mantine lấy đủ đà thì bay lên khỏi mặt nước. S: Frillish, Jellicent, Nihilego |
| **15. Hồn ma** | Trượt thấp, êm, đổi hướng không cần đà; mờ đi khi lướt nhanh, hiện rõ khi dừng | Không vỗ, không nghiêng như máy bay; vạt dưới trễ lại phía sau. Vật đặc thì không mờ: kiếm, đèn, tách trà, vỏ ve, Pecharunt | P: Haunter lặng lẽ rình trong bóng tối, Duskull xuyên tường, Shedinja bay mà cánh không động đậy |

### Nhóm E. Nặng và cưỡi mây

| Kiểu | Bay thế nào | Thân và cánh | Căn cứ |
|---|---|---|---|
| **16. Khổng lồ không cánh** | Lơ lửng vững, khởi động chậm, dừng chậm, không lượn vòng; tới gần như một khối nặng | Gần như không nghiêng; nhịp lên xuống rất chậm | S: chưa tìm được nguồn tả cách bay của Dialga, Palkia, Arceus |
| **17. Thần cưỡi mây** | Cưỡi mây lao thành đường cong lớn, đổi hướng thì mây kéo theo | Người thẳng, mây ngả về sau | P: Tornadus nửa dưới là mây, lao qua trời 320 km/giờ |

**Reshiram và Zekrom** giữ kịch bản bay rồi đáp riêng của engine; chỉ nhận phần nghiêng thân của kiểu 4.

## 4. Từng loài thuộc kiểu nào

Đã kiểm bằng máy: đủ 223 loài, không loài nào thiếu hay nằm ở hai kiểu. Skin theo loài gốc. Bảng chưa kể mười hai loài cho lên không ở mục 6.

| Kiểu | Loài |
|---|---|
| 1. Chim săn, rồng có cánh (26) | Charizard, Pidgeotto, Pidgeot, Fearow, Aerodactyl, Dragonite, Skarmory, Swellow, Flygon, Salamence, Staravia, Staraptor, Honchkrow, Tranquill, Unfezant, Archeops, Braviary (cả Hisui), Mandibuzz, Hydreigon, Tornadus Therian, Talonflame, Noivern, Corviknight, Kilowattrel, Bombirdier, Iron Jugulis |
| 2. Lướt êm (17) | Noctowl, Togetic, Togekiss, Xatu, Gligar, Gliscor, Wingull, Pelipper, Altaria (cả Mega), Tropius, Swanna, Emolga, Rowlet, Dartrix, Cramorant, Flamigo, Fezandipiti |
| 3. Chim nhỏ (21) | Pidgey, Spearow, Hoothoot, Murkrow, Taillow, Swablu, Starly, Chatot, Pidove, Ducklett, Rufflet, Fletchling, Fletchinder, Pikipek, Trumbeak, Toucannon, Oricorio, Rookidee, Corvisquire, Squawkabilly, Wattrel |
| 4. Chim thần (10) | Articuno, Zapdos, Moltres (cả Articuno và Moltres Galar), Lugia, Ho-Oh, Yveltal, Lunala, Necrozma Dawn Wings, Reshiram, Zekrom |
| 5. Phản lực (7) | Latias, Latios (cả Mega), Mega Salamence, Drakloak, Dragapult, Celesteela, Roaring Moon |
| 6. Dơi (6) | Zubat, Golbat, Crobat, Woobat, Swoobat, Noibat |
| 7. Bướm (10) | Butterfree, Venomoth, Beautifly, Dustox, Masquerain, Mothim, Volcarona, Vivillon, Frosmoth, Tapu Lele (Pokédex: vừa bay lượn vừa rắc phấn) |
| 8. Rồng rắn (6) | Rayquaza (cả Mega), Giratina Origin, Tynamo, Eelektrik, Eelektross, Thundurus Therian |
| 9. Ong, chuồn chuồn (16) | Beedrill (cả Mega), Scyther, Ledyba, Ledian, Yanma, Yanmega, Ninjask, Volbeat, Illumise, Vibrava, Combee, Vespiquen, Vikavolt, Cutiefly, Ribombee, Naganadel |
| 10. Máy, nam châm, đá (26) | Magnemite, Magneton, Magnezone, Porygon, Porygon2, Porygon-Z, Unown, Lunatone, Solrock, Baltoy, Claydol, Glalie, Beldum, Metang, Bronzor, Bronzong, Rotom năm dạng máy, Klink, Klang, Klinklang, Cryogonal, Minior, Cosmoem, Kartana, Sandy Shocks, Iron Moth |
| 11. Siêu năng lực, trang nghiêm (14) | Mewtwo, Deoxys, Cresselia, Sigilyph, Solosis, Duosion, Reuniclus, Diancie, Hoopa, Tapu Bulu, Tapu Fini, Necrozma (cả Ultra), Calyrex, Rabsca |
| 12. Siêu năng lực, tinh nghịch (16) | Mew, Celebi, Jirachi, Rotom thường, Uxie, Mesprit, Azelf, Shaymin Sky, Victini, Meloetta, Klefki, Tapu Koko, Cosmog, Poipole, Flittle, Scream Tail |
| 13. Trôi theo gió (14) | Gastly, Koffing, Weezing, Hoppip, Skiploom, Jumpluff, Castform, Chimecho, Chingling, Drifloon, Drifblim, Carnivine, Floette Eternal, Comfey |
| 14. Bơi trong không khí (7) | Mantine, Kyogre, Mantyke, Frillish, Jellicent, Nihilego, Chi-Yu |
| 15. Hồn ma (23) | Haunter, Misdreavus, Mismagius, Shedinja, Shuppet, Duskull, Dusknoir, Froslass, Darkrai, Yamask, Lampent, Chandelure, Honedge, Doublade, Aegislash, Phantump, Sinistea, Polteageist, Poltchageist, Sinistcha, Dreepy, Flutter Mane, Pecharunt |
| 16. Khổng lồ không cánh (11) | Dialga, Palkia, Giratina thường, Arceus, Solgaleo, Necrozma Dusk Mane, Black và White Kyurem, Eternatus, Regidrago, Landorus Therian, Enamorus Therian |
| 17. Thần cưỡi mây (4) | Tornadus, Thundurus, Landorus, Enamorus |

Tổng các hàng lớn hơn 221 vì tám loài có các dạng thuộc nhiều kiểu, ví dụ Salamence và Mega Salamence.

## 5. Nét riêng của từng loài

Chỉ làm khi Pokédex tả rõ. Không vẽ sheet mới. Khai báo theo số Pokédex ở `PB_TOUCHES` trong `engine/patches/31-flight/touches.js`: loài nào cần đường bay, độ cao hay vệt để lại khác kiểu của nó thì thêm một dòng.

| Loài | Nét riêng |
|---|---|
| Archeops | Phải chạy lấy đà mới cất cánh (nửa giây, có bụi chân); ra bóng thì đứng dưới đất |
| Scyther | Hiếm khi dang cánh: bay sát đất, chỉ bật lên khi sắp ra đòn |
| Vibrava | Cánh chưa lớn, mỗi lần chỉ bay được quãng ngắn: cứ hai giây lại đáp nửa giây |
| Pelipper | Trên sân nước thì lướt sát mặt nước |
| Baltoy | Xoay tròn suốt lúc di chuyển: sheet của nó đã vẽ sẵn, không thêm gì |
| Solrock | Xoay quanh tâm (sheet đã vẽ sẵn), sáng lên khi di chuyển |
| Klink, Klang, Klinklang | Vẫn quay bánh răng như sheet, bay thẳng băng (kiểu 10 đã có) |
| Ninjask, Tapu Koko | Lúc phóng để lại bóng mờ, mắt khó theo |
| Cresselia | Để lại vệt sáng phía sau |
| Volcarona | Rắc vảy lửa khi bay |
| Volbeat, Illumise | Bay thành hình; hai con cùng phe thì vẽ chung một hình |
| Gastly | Gió mạnh thổi dạt đi, khói loãng ra (chỉ là hình) |
| Flittle | Ngón chân chỉ cách đất hơn 1 cm: hạ thấp hẳn, không để ở độ cao chung |
| Minior | Định bỏ chạy thì rơi bịch xuống đất, nằm nửa giây rồi mới nổi lên lại; nhiều nhất tám giây một lần, không làm khi đang bị nhắm đánh |
| Sigilyph | Luôn bay theo một vòng cố định quanh đối thủ, chỉ rời vòng khi ra đòn |
| Ninjask, Yanmega, Escavalier | Cũng lượn vòng quanh đối thủ, nhanh (29/12/2026; trước đó phóng từng đoạn như các con ong khác) |

## 6. Loài từng xếp sai

Danh sách của Serebii về Scarlet và Violet ghi "Fly" khi qua mặt nước. Lơ lửng chỉ là hình: luật trúng chiêu hệ Đất không đổi.

| Quyết định | Loài | Căn cứ |
|---|---|---|
| **Cho lên không** | Cottonee, Whimsicott, Flabébé, Floette, Florges (kiểu 13); Glimmet, Glimmora, Carbink (kiểu 10); Tadbulb (kiểu 14); Flapple (kiểu 9) | Serebii ghi "Fly"; Pokédex: Flapple bay bằng cánh vỏ táo, Tadbulb nổi nhờ điện |
| **Cho lên không** | Munna (kiểu 13), Escavalier (kiểu 9) | Pokédex: Munna luôn lơ lửng, Escavalier bay vòng quanh với tốc độ cao; Escavalier có sẵn sheet bay |
| **Vẫn đi bộ** | Metagross, Gengar, Jigglypuff, Probopass | Serebii ghi "Fly", nhưng sheet của Metagross và Gengar vẽ bước chân. Trên sân nước chúng đã bay qua |
| **Vẫn đi bộ** | Garchomp, Golurk, Dragonair | Pokédex nói bay được, nhưng ở Scarlet và Violet hai con đầu phải đứng phao, Dragonair thì bơi |
| **Chưa đủ căn cứ, để nguyên** | Musharna, Elgyem, Beheeyem, Orbeetle, Vanillite, Vanilluxe, Drampa | Beheeyem có một câu Pokédex tả "trôi trên ruộng lúa mì"; các con khác chỉ có hình dáng |

## 7. Trong từng tình huống

| Tình huống | Bây giờ | Sẽ làm |
|---|---|---|
| **Đang bắn chiêu** (chiếm nhiều thời gian nhất) | Khựng lại, treo im tới hết chiêu | Còn đà thì trôi thêm một đoạn ngắn rồi mới dừng, bằng biến đà có sẵn của engine; thân trả về thẳng từ từ; cánh vẫn vỗ, lơ lửng vẫn nhấp nhô. Chỗ chiêu bắn ra không đổi |
| **Đánh cận chiến** | Trượt thẳng tới ở độ cao cũ | Nhóm A bổ từ trên xuống, đánh xong vọt lên; nhóm C phóng thẳng; nhóm D trôi tới. Phải về độ cao của đối thủ trước khi chạm, vì vài chiêu lao chỉ trúng khi lệch dưới 24 px |
| **Bị nhắm bắn** | Đứng ở độ cao cũ | Giữ độ cao, đường bay vẫn tiếp tục |
| **Né** | Mọi con cùng một cú lộn | Hình theo kiểu: chim nghiêng cánh lách, dơi gập hướng, máy trượt ngang, hồn ma mờ đi, bóng bay bị gió đòn đẩy dạt. Quãng né và thời gian không đổi |
| **Trúng đòn nhẹ** | Khựng | Chao một nhịp rồi lấy lại thăng bằng; máy thì rung; bóng bay dạt đi |
| **Bị đánh rớt** | Rơi thẳng | Con có cánh vừa rơi vừa xoay, chạm đất có bụi. Thời gian đi bộ 2,5 giây giữ nguyên |
| **Cất cánh lại** | Nổi lên như thang máy | Nhún chân, vỗ mạnh vài nhịp, vọt chéo về phía trước |
| **Ra khỏi bóng, thu về** | Hiện ra ở mặt đất rồi nổi lên | Bay thẳng ra từ bóng |
| **Ngủ, đóng băng** | Con bay rơi xuống, con lơ lửng thì không | Con lơ lửng ngủ thì hạ thấp và lặng, đóng băng thì rơi. Luật không đổi |
| **Tê liệt, dưới 20% HP** | Như thường | Vỗ gượng, thấp hơn, chao đảo |
| **Gục** | Rơi | Rơi theo kiểu: chim xoáy xuống, máy tắt rồi rơi thẳng, bóng bay xì xuống từ từ |

Bảng số của từng kiểu nằm trong `PB_SITUATIONS` ([situations.js](../../engine/patches/31-flight/situations.js)). Những điều chốt thêm khi làm:

- **Chim lớn và rắn không xoay vòng khi rơi**, chỉ nghiêng hẳn sang một bên: Lugia quay tròn trông như chong chóng.
- **Con gục chạm đất trong vòng hơn một giây**, vì khoảng 80 nhịp sau khi gục nó bị thu về bóng. Còn ở trên không thì chưa nằm xuống.
- Engine cũ để con gục trắng toát (kẹt chớp trúng đòn) tới khi thu về; nay chớp tắt như thường. Sửa này áp cho mọi Pokémon.
- **Thu về bóng** không phải đổi: tia đỏ đã nhắm đúng chỗ nó đang bay.

### Theo chế độ chơi

- **Manual:** đi đúng hướng cần lái, không có quán tính rẽ, vì trễ tay lái là khó chịu. Chỉ độ cao, độ nghiêng và cánh theo kiểu bay. Thả cần thì nó bay quanh chỗ đó theo kiểu của nó (`idles` trong bảng `PB_FLYING`): chim, dơi, bướm, rồng rắn lượn hình số 8 nhỏ, ong phóng qua phóng lại, bóng bay và hồn ma trôi chậm; chim thần, máy, siêu năng lực trang nghiêm và khổng lồ đứng yên tại chỗ. Bẻ lái lại là đi ngay.
- **Doubles, Tag team, Free-for-all, Battle Royale:** lượn quanh đối thủ đang nhắm; engine vốn đã tách đồng đội ra, đo thấy chồng lên nhau dưới 1,5% thời gian. Hai con cùng kiểu cùng phe không nhấp nhô trùng nhịp (`pbPlaceOf`).
- **Ba cỡ sân:** vòng lượn không vượt mép sân; đo thấy sát mép dưới 3% thời gian tự do.
- **Sân nước, băng, dung nham:** độ cao tính từ mặt nước; con vừa lặn vừa bay (Lugia) theo luật lặn đã có. Con đi bộ chỉ lướt qua mặt nước (Gengar, Metagross) không có kiểu bay riêng, vẫn lướt như cũ.
- **Sân có đá, cây, vật cản:** cao hơn 10 px thì bay qua, thấp hơn thì vòng tránh (luật sẵn có của engine).
- **Thế giới của Giratina:** cùng cách bay, trong mép sân của thế giới đó.
- **Bị chiêu đưa lên quá cao** (Dragon Ascent, Hydro Pump bắn từ trên cao): hết chiêu thì bay tiếp từ chỗ đó và hạ xuống ngay, kể cả khi đang bị nhắm bắn.
- **Camera và thanh HP:** con to và cao nhất đứng sát mép trên vẫn nằm trọn trong khung, ở điện thoại dọc, ngang và máy tính.
- **2.5D:** thẻ phẳng vẽ bằng chính hình của bản 2D nên có đủ độ nghiêng, dáng và độ cao. Trận trong Adventure vẫn bay kiểu cũ, vì chạy engine gốc của trang (mục 2).

## 8. Các bước

Mỗi bước là một commit, có kiểm tra và ảnh trước sau.

1. **Bảng kiểu bay** cho đủ mọi loài, kèm bài kiểm tra: thêm Pokémon bay mới mà quên xếp kiểu thì báo lỗi. Chưa đổi gì trên màn hình.
2. **Làm mẫu năm con**, mỗi nhóm một con, đủ cả lúc ra chiêu: Salamence (chim săn), Crobat (dơi), Magnezone (máy), Drifblim (trôi), Dialga (khổng lồ). **Dừng ở đây cho bạn xem** và chỉnh cảm giác trước khi làm hàng loạt.
3. **Nhóm A** (79 loài, kiểu 1 đến 5): dùng lại phần dùng được của bản nháp.
4. **Nhóm B** (kiểu 6 đến 8).
5. **Nhóm C** (kiểu 9 đến 12).
6. **Nhóm D và E** (kiểu 13 đến 17).
7. **Các tình huống** ở mục 7: né, trúng đòn, rơi, cất cánh, ra bóng, ngủ, yếu, gục.
8. **Nét riêng** ở mục 5 và **mười hai loài** ở mục 6.
9. **Chế độ, sân, 2.5D:** Manual, bốn chế độ đông người, sân nước, thế giới Giratina, bản thẻ phẳng 2.5D.
10. **Khép lại:** đo cân bằng, ghi lại sáu trận mẫu, cập nhật [bay-luon.md](bay-luon.md).

## 9. Thế nào là xong

| Kiểm | Đạt khi |
|---|---|
| Nhóm A và B bay về phía mình nhìn | Từ 95% thời gian tự do trở lên (nay 58 đến 78% ở các con đã đo) |
| Nhóm A không treo im | Dưới 3% thời gian tự do, trừ chim thần |
| Mười bảy kiểu khác nhau thật | Xem phim che tên, phân biệt được các nhóm; số đo đường đi, độ cao, độ nghiêng của các kiểu không trùng nhau |
| Cân bằng | Tỉ lệ thắng của nhóm con bay lệch không quá 5 điểm phần trăm, độ dài trận không quá 10%. Mốc hiện tại, 64 trận: thắng 51%, trung bình 50 giây |
| Chiêu vẫn trúng như cũ | Tỉ lệ trúng của chiêu lên con bay lệch không quá 5 điểm |
| Cỡ | Đúng ở con nhỏ nhất và lớn nhất, cả ba cỡ sân |
| Điện thoại | Không tụt khung hình so với trước |
| Bộ kiểm tra | Bài về bay, tư thế, cách đánh, sân; sáu trận mẫu ghi lại và lặp lại được |

**Kết quả đo ở bước 10**, bản trước kế hoạch so với bản hiện tại, cùng cặp đấu, cùng hạt ngẫu nhiên, máy tự đấu với con đi bộ. Lượt đầu 242 trận chia đều mười bảy kiểu; lượt sau thêm 192 trận, chủ yếu nhóm A.

| Kiểm | Trước | Nay | Đạt? |
|---|---|---|---|
| Tỉ lệ thắng, mười bảy kiểu chia đều | 49,4% | 48,6% (lệch −0,8 ± 2,7 điểm) | Đạt |
| Tỉ lệ thắng riêng nhóm A, 244 trận của hai lượt | 42,6% | 42,2% sau khi sửa (lệch −0,4 ± 2,8 điểm); trước khi sửa 36,3% | Đạt |
| Tỉ lệ thắng các nhóm còn lại, 190 trận | 51,8% | 51,1% | Đạt |
| Độ dài trận | 43,9 giây | 44,9 giây (+2%) | Đạt |
| Đòn trúng con bay | 80,3% (đòn xa), 76,3% (cận chiến) | 77,9%, 74,9% | Đạt |
| Nhóm A bay về phía mình nhìn, lúc thật sự tự do (lượt sau) | 64 đến 86% | 87 đến 94% | **Gần đạt**, mốc là 95%. Còn thiếu vì nó quay về phía đối thủ khi sắp ra đòn, và cần vài nhịp để quay lại |
| Nhóm A treo im, trừ chim thần | 6 đến 13% | dưới 0,5% | Đạt |
| Thời gian vẽ một khung, Salamence đấu Volcarona, trên máy tính | 14,6 ms | 14,9 ms | Đạt trên máy tính; chưa đo trên điện thoại thật |

Trước khi sửa, nhóm A thắng ít hơn 6,4 ± 2,9 điểm vì nó mải lượn vòng: cần lùi ra hay áp vào vẫn lượn, và chỉ rời vòng khi đòn đã sẵn sàng nên mất thời gian quay đầu. Nay nó rời vòng 20 tick (1/3 giây) trước khi ra đòn, và khi cần tiến hay lùi thì lượn ít đi tới 70% (`pbPathInCurves` trong `31-flight/movement.js`). Sát thương, tốc độ và tầm đánh không đổi. Đo thêm riêng tám loài kiểu phản lực, 64 trận: lệch +9 ± 6,5 điểm. Các dòng còn lại của bảng đo trước khi sửa; riêng phần bay về phía mình nhìn và treo im của nhóm A đã đo lại, không đổi.

## 10. Rủi ro và chỗ chưa chắc

- **Con bay thành khó trúng hoặc quá mạnh.** Đo thấy lệch thì thu nhỏ đường lượn trước, không đụng sát thương.
- **Hình vẽ chỉ có tám hướng**, nên nghiêng quá tay sẽ thấy răng cưa. Độ nghiêng chốt ở bước 2 bằng mắt.
- **Kiểu 4, 11, 12, 16 dựa nhiều vào suy ra.** Bạn nhớ cảnh anime nào thì nói, tôi theo cảnh đó.
- **Chưa đọc được Bulbapedia và Fandom** vì hai trang chặn truy cập tự động, nên các cảnh anime lấy từ Serebii và Pokémon Dungeon, chủ yếu là trận của chim.
- **Bước "Bay vọt lên cao"** trong [ke-hoach-giong-anime.md](ke-hoach-giong-anime.md) là một *luật* mới, khác với kế hoạch này (chỉ là hình và đường đi). Làm sau, dùng lại phần vọt lên và bổ nhào ở đây.

## 11. Đề xuất thêm, không nằm trong kế hoạch

1. **Gió đẩy con trôi:** Tailwind, Hurricane làm nhóm 13 dạt đi thật.
2. **Đội hình:** hai con bay cùng phe lượn song song trong Doubles.
3. **Vòng chào chiến thắng:** thắng trận thì bay một vòng quanh sân, như chim trong anime.
4. **Tiếng cánh** theo cỡ: vỗ trầm của chim thần, vo ve của ong.

## 12. Nguồn

- Pokédex mọi phiên bản: [PokéAPI](https://github.com/PokeAPI/pokeapi).
- Ai bay, bơi, đứng phao ở Scarlet và Violet: [Serebii](https://www.serebii.net/scarletviolet/swim.shtml).
- Trận trên không trong anime: Serebii [BW 728](https://www.serebii.net/anime/epiguide/bestwishes/728.shtml) và [729](https://www.serebii.net/anime/epiguide/bestwishes/729.shtml), Pokémon Dungeon [AG100](https://pokemondungeon.com/pokemon-s08e08-solid-as-a-solrock/).
- Chim lượn nghiêng 25 đến 35 độ: [nghiên cứu của Đại học Swansea](https://cronfa.swansea.ac.uk/Record/cronfa45287/Download/0045287-29102018182650.pdf). Đổi độ cao lấy tốc độ: [Đại học Manchester](https://www.manchester.ac.uk/about/news/why-birds-speed-up-to-slow-down-the-physics-of-landing/), [Nature](https://link.springer.com/10.1038/s41586-022-04861-4).
- Bướm bay thất thường: [PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12381587/), [SICB](https://sicb.org/?p=32602). Chuồn chuồn rẽ gấp: [SICB](https://sicb.org/?p=38743). Dơi, côn trùng, chim vỗ cánh: [Journal of Experimental Biology](https://cob.silverchair.com/jeb/article/219/7/920/17778/Flapping-wing-aerodynamics-from-insects-to).
