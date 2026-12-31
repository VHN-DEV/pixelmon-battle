# Pokémon nào bay, lơ lửng, đi bộ hay bơi trong trận

Căn cứ để xếp một Pokémon mới vào đúng cách di chuyển. Chốt tháng 12/2026. File này chốt *con nào* bay, lơ lửng hay đi bộ; *bay như thế nào* (mười bảy kiểu, nét riêng từng loài, từng tình huống) ở [ke-hoach-bay.md](ke-hoach-bay.md).

## 1. Nguyên tắc đã chốt

1. **Con biết bay thì phần lớn trận đấu ở trên không**, như trong anime, kể cả khi chơi Manual.
2. **Trúng đòn mạnh hoặc chiêu hệ Đất đánh rớt thì nó đi bộ** khoảng 2,5 giây rồi mới cất cánh lại. Bị ngủ thì nằm dưới đất.
3. **Hệ Bay không đồng nghĩa với biết bay, và không có cánh vẫn bay được.** Doduo hệ Bay mà không bay; Dialga, Palkia, Giratina, Arceus không thuộc hệ Bay mà vẫn bay.
4. **Không phải huyền thoại nào cũng bay.** Trong 90 loài huyền thoại và huyền ảo của game, 51 loài bay hoặc lơ lửng (ít nhất ở một dạng), 39 loài chỉ đi bộ hoặc bơi.
5. **Xếp theo game chính trước, anime và Pokédex sau, hệ và ngoại hình sau cùng.** Không tìm được nguồn thì để đi bộ và ghi vào mục 6.

## 2. Năm nhóm và nơi khai báo

| Nhóm | Cách di chuyển | Khai báo ở |
|---|---|---|
| Bay chủ động | Bay gần như cả trận, nhanh hơn đi bộ (mục 5, Tốc độ), bị đánh rớt được | Hệ Bay: tự động. Hệ khác: `PB_OTHER_FLIERS` trong `engine/patches/31-flight/prelude.js` |
| Lơ lửng | Luôn cách mặt đất, nhanh hơn đi bộ theo kiểu bay (mục 5, Tốc độ), không bao giờ bị đánh rớt | `FLOATERS`, `FLOATING_FORMS` trong `src/offline/js/hover.js`; một dạng đứng trên đất trong khi các dạng khác lơ lửng: `STANDING_FORMS` |
| Engine tự nâng | Như lơ lửng, độ cao riêng: Mewtwo, Mew, Rayquaza; Reshiram và Zekrom bay rồi đáp theo kịch bản riêng | Có sẵn trong engine (`hover`, `soar`), không sửa |
| Đi bộ | Không rời mặt đất | Không cần khai báo. Hệ Bay mà đi bộ: `PB_GROUNDED` trong `31-flight/prelude.js` |
| Bơi | Trên sân nước thì bơi hoặc lặn, trên cạn thì đi bộ | `src/offline/js/field-fit.js` (`canSwim`, `canDive`, `runsOnWater`) |

Ghi theo số Pokédex nếu mọi dạng giống nhau, theo mã hình (`0487-0001`) nếu chỉ một dạng.

**Mọi con bay hay lơ lửng còn phải có một kiểu bay** trong `PB_FLIGHT_STYLES` (`engine/patches/31-flight/styles.js`), vì chuồn chuồn, bóng bay, nam châm không bay như chim. Thiếu thì test `flight-styles` nêu tên.

Con bay hoặc lơ lửng mà không thuộc hệ Bay thì ghi thêm vào `AIRBORNE` của `field-fit.js`, để trên sân nước nó bay qua mặt nước.

## 3. Huyền thoại và huyền ảo

Nguồn chính là Scarlet và Violet (**SV**): game cho thấy từng con bay, bơi hay phải đứng trên phao khi ra mặt nước. Ở hai hàng bay và lơ lửng, con có dấu \* là không dựa vào SV, lý do ghi dưới bảng.

| Nhóm | Pokémon |
|---|---|
| Bay chủ động | Articuno, Zapdos, Moltres (Zapdos Galar thì chạy), Lugia\*, Ho-Oh, Latias, Latios, Kyogre\*, Dialga, Palkia, Giratina thường, Arceus, Shaymin Sky, Tornadus, Thundurus, Landorus, Enamorus, Black và White Kyurem, Yveltal\*, Solgaleo, Lunala, Necrozma Dusk Mane và Dawn Wings\*, Fezandipiti |
| Engine tự nâng | Mewtwo, Mew, Rayquaza, Reshiram, Zekrom |
| Lơ lửng | Celebi\*, Jirachi, Deoxys, Uxie, Mesprit, Azelf, Giratina Origin, Cresselia, Darkrai, Meloetta Aria, Diancie, Hoopa, Cosmog, Cosmoem, Necrozma, Eternatus, Regidrago, Calyrex, Chi-Yu, Pecharunt, Victini\*, Tapu Koko\*, Lele\*, Bulu\*, Fini\* |
| Đi bộ, SV cho đứng trên phao | Zapdos Galar, Raikou, Entei, Regirock, Regice, Registeel, Groudon, Heatran, Regigigas, Shaymin Land, Cobalion, Terrakion, Virizion, Kyurem thường, Volcanion, Magearna, Zacian, Zamazenta, Kubfu, Urshifu, Regieleki, Glastrier, Spectrier, Calyrex Ice Rider\* |
| Đi bộ, theo hình dáng và Pokédex | Xerneas, Zygarde, Type: Null, Silvally, Marshadow, Zeraora, Meltan, Melmetal, Meloetta Pirouette (múa trên đất), Miraidon (game chỉ có dạng Low Power), Ting-Lu, Wo-Chien, Chien-Pao, Munkidori, Ogerpon, Terapagos, Genesect; Mega Mewtwo X (Pokédex: chạy 100 m trong 2 giây; trên sân nước nó lướt qua mặt nước) |
| Bơi | Phione, Manaphy; Keldeo và Suicune chạy trên mặt nước; Koraidon |

\* Lugia: SV cho nó bơi, nhưng nó hệ Bay và phim thứ hai cho nó vừa bay vừa lặn, nên trên cạn thì bay, trên sân nước thì lặn. Kyogre: SV cũng cho nó bơi, nhưng trong anime (loạt Advanced Generation, tập 98) nó bay giữa cơn bão rồi lặn xuống biển, và bản nguyên thủy bay trong phim Hoopa. Người dùng chốt ngày 30/12/2026: trên cạn nó bay như bơi trong không khí; trên sân nước nó ở dưới nước là chính, thỉnh thoảng mới bay lên (`finnedTakesOff` trong `field-data.js`). Yveltal, Celebi, Victini và bốn Tapu không có ở SV: Yveltal hệ Bay, có cánh; các con còn lại nổi trên không trong game gốc của chúng. Necrozma Dusk Mane và Dawn Wings mang thân Solgaleo và Lunala nên bay như hai con đó. Calyrex Ice Rider và Shadow Rider cưỡi ngựa nên đi bộ, dù Calyrex một mình thì lơ lửng (`STANDING_FORMS` trong `hover.js`).

## 4. Hệ Bay mà không bay

| Pokémon | Lý do |
|---|---|
| Doduo, Dodrio, Natu, Archen, Vullaby, Zapdos Galar | Không biết bay hoặc chưa biết bay (Pokédex); Doduo và Zapdos Galar phải đứng trên phao ở SV |
| Farfetch'd, Delibird, Hawlucha | Không được dự Sky Battle ở X và Y; đánh bằng cọng hành, bao quà, đòn vật |
| Gyarados | Bơi |
| Squawkabilly xanh dương, vàng, trắng | Con xanh lá bay (SV), nhưng hình đang dùng tạm của ba màu này chỉ vẽ nó đứng khép cánh. Có hình nó bay thì bỏ khỏi `PB_GROUNDED` |
| Silvally (Flying) | Chỉ đổi hệ nhờ đĩa nhớ |

## 5. Độ cao, bóng, tư thế

- **Độ cao bay:** 15 px, hoặc 40% chiều cao thân nếu con đó lớn. Lơ lửng: 12 px, hoặc 30% chiều cao thân. Đây là độ cao gốc: mỗi kiểu bay lên xuống quanh nó theo cách riêng (`height` trong `PB_FLYING`, `31-flight/movement.js`), và về lại gần nó khi ra đòn cận chiến hay khi có đòn đang bay tới, để chiêu vẫn trúng như cũ. Dialga bay 15 px trông như đang đứng, vì thân nó cao hơn 70 px.
- **Khi ra chiêu:** nhiều chiêu của engine vẽ cho loài đi bộ, vừa bắt đầu đã đặt con dùng xuống đất (Origin Pulse, Water Spout). Con đang bay thì chiêu đặc biệt và chiêu trạng thái không kéo nó xuống nữa (`pbKeepsItsHeight`). Chiêu nào cần nó ở độ cao khác thì ghi `hoverTarget`: Hydro Pump của Kyogre hạ nó xuống vũng nước rồi giữ ở đó tới khi tia nước tắt. **Chiêu đánh bằng thân** (Body Slam, Earthquake) thì cần nó dưới đất: nó rơi xuống thành một đường cong, 100 px trong 10 nhịp, thay vì biến từ trên không xuống đất trong một nhịp (`pbComesDown`). Chỉ hình đổi: chiêu vẫn thấy nó ở đúng độ cao chiêu đã đặt, nên trúng lúc nào, trúng ai vẫn như cũ.
- **Bóng:** con nào cũng có, nằm ở vị trí thật trên mặt đất. Càng lên cao bóng càng nhỏ và mờ (mất 20% ở độ cao bay, nhiều nhất 60%), tính theo độ cao bay của chính con đó. Bóng mờ quá thì mắt không nhận ra là đang bay.
- **Tư thế khi bay** (`engine/patches/29-stand-in-poses/prelude.js`): có `Hover` thì dùng `Hover`; không có thì dùng `Walk` nếu `Walk` là vỗ cánh hoặc lướt; `Walk` là bước chân thì dùng `Idle` và ghi con đó vào `PB_WALKS_ON_LEGS`. Phải mở sheet ra xem mới biết.
- **Độ nghiêng, hướng nhìn, đường bay** đi theo kiểu bay (`PB_FLYING`); né, chao đảo, rơi, cất cánh, ngất cũng vậy (`PB_SITUATIONS` trong `31-flight/situations.js`).

### Tốc độ: mỗi loài một khác

Người dùng chốt ngày 29/12/2026: con bay phải nhanh hơn con đi bộ, và mỗi con một tốc độ, như trong anime. Tốc độ trên sân là tích của bốn thứ:

1. **Chỉ số Speed** của loài. Mức thấp nhất là 0,65 (`least` trong `PB_PACE`, patch 80). Mức 0,85 của engine làm 751 trong 1789 dạng đi nhanh bằng nhau; nay chỉ còn các con có Speed dưới 43.
2. **Kích thước:** con lớn bước dài hơn (patch 38).
3. **Kiểu bay**, so với chính nó khi đi bộ (`pace` trong `PB_FLYING`): phản lực 1,6; thần cưỡi mây 1,45; chim săn, dơi, rồng rắn 1,4; chim nhỏ, chim thần, siêu năng lực tinh nghịch 1,35; lướt êm, khổng lồ 1,3; ong, siêu năng lực trang nghiêm, bơi trong không khí, hồn ma 1,25; máy, bướm 1,2; trôi theo gió 1,1.
4. **Số riêng của loài**, thay cho số của kiểu, khi Pokédex tả rõ tốc độ (`pace` trong `PB_TOUCHES`):

| Loài | So với đi bộ | Pokédex |
|---|---|---|
| Pidgeot, Talonflame, Dragonite | 1,75 | Mach 2; 500 km/h; vòng quanh trái đất trong 16 giờ |
| Skarmory | 1,7 | Hơn 300 km/h dù mặc giáp sắt |
| Tapu Koko | 1,65 | Nhanh tới mức mắt không theo kịp |
| Rayquaza, Tornadus | 1,6 | Trông như sao băng; 320 km/h |
| Crobat, Ninjask, Escavalier | 1,5 | Mọc thêm hai cánh để bay nhanh hơn; rất khó nhìn thấy; bay vòng quanh với tốc độ cao |
| Dreepy | 1,4 | Bay nhanh trên biển |
| Metang | 1,35 | Hơn 100 km/h |
| Pidgeotto | 1,2 | Lượn vòng chậm |

Engine gốc cho bay và đi **cùng một tốc độ**. Con số "nhanh hơn 25%" từng ghi ở đây không còn đúng từ khi engine tính tốc độ theo chỉ số Speed.

### Bay êm, không chao đảo

- **Mắt nhìn đâu:** giữa hai đòn phần lớn chỉ có chưa tới nửa giây. Con có cánh chỉ quay đi bay khi đòn sau còn hơn 30 nhịp (nửa giây), còn không thì nhìn đối thủ và lướt theo đà (`PB_LOOKS`). Trước đây lần nào nó cũng quay đi rồi quay lại, trông như xoay tròn.
- **Đường bay** theo ý engine đã làm mượt (`pbWantsOf`): các bước lách trái phải là của con đi bộ.
- **Nghiêng thân** theo cú rẽ kéo dài, không theo từng cú lệch nhỏ, nhiều nhất khoảng 20 độ. Chim thật nghiêng 25 đến 35 độ, nhưng trong trận con bay rẽ liên tục nên nghiêng tới mức đó trông như chao đảo.
- **Trúng đòn** thì chao một nhịp; loạt đòn liên tiếp không làm nó lắc lại từ đầu.

### Vệt gió ở đầu cánh

Con bay nhanh gấp 1,5 lần đi bộ trở lên (Pidgeot, Talonflame, Dragonite, Skarmory, Crobat, Latias, Latios và các con phản lực) để lại vệt gió trắng sau đầu cánh khi bay hết tốc lực; con có cánh nào bổ nhào hoặc lướt qua đối thủ cũng có (`PB_STREAMS`, patch 31).

- **Đầu cánh** tìm từ chính pixel của khung hình đang vẽ (`pbTipsOn`): điểm xa nhất hai bên ở nửa trên thân; nhìn ngang thì chỉ thấy một cánh. Không lấy điểm sát đầu, vì đó là mào.
- **Vệt** là một hình vẽ liền, nằm sau thân, tan trong gần nửa giây. Không dùng hạt rời: 2.5D rải hạt ra quanh thân nên vệt bị đứt.
- Con có vệt mờ riêng (Ninjask, Tapu Koko) thì không có vệt gió.

### Bổ nhào ra đòn tay rồi lướt qua

Chim và rồng có cánh, chim thần, loài phản lực, dơi, loài lướt êm (`passes` trong `PB_FLYING`) tới lượt ra đòn tay thì lao nhanh xuống (20 nhịp trước đó), đánh xong **lướt qua đối thủ và vút lên**, rồi mới vòng lại (`PB_PASS`, patch 31). Loài lơ lửng (Mew, hồn ma, bóng bay) và loài nặng thì không.

- **Lướt qua bên phải của mình**, lệch khoảng 25 độ: hai con chim lao vào nhau sẽ lướt qua nhau ở hai bên. Qua đối thủ 70 px thì hết, nhiều nhất một giây.
- **Phải xuống thấp trước khi vào chiêu:** có chiêu tự nâng con đánh lên rồi mới lao xuống; vào chiêu từ trên cao thì nó lướt qua đầu đối thủ mà không trúng.
- Nhiều chiêu tự đẩy con đánh bật lùi khoảng 100 px; nó vẫn lướt qua từ chỗ đó.
- **Không lướt** khi: đang bị trúng đòn hoặc bị đánh rơi, đối thủ đang choáng (nó đánh tiếp), người chơi đang tự lái. Trong lúc lướt vẫn né và đỡ được, nhưng không ra đòn.
- Ninjask, Yanmega, Escavalier thì lượn vòng nhanh quanh đối thủ, luôn cùng một chiều (`pbPathOnRound`).

### Rượt đuổi trên không

Hai con có cánh (những kiểu có `passes`) gặp nhau thì thỉnh thoảng đuổi nhau quanh sân 2,5 đến 4 giây trước khi lao vào nhau (`PB_TAIL`, `pbTailStep` trong `80-lively-pace/air-chase.js`), dù cách đánh của chúng là gì.

- **Ai đuổi ai:** con đang bay ra xa hơn thì chạy, thường là con vừa lướt qua xong; con kia bám đuôi, cách khoảng 60 px. Con nào chậm hơn thì cả hai theo tốc độ của con đó, nhanh gấp 1,7 lần bình thường.
- **Đường bay:** vòng quanh sân, lượn sang hai bên, lên xuống theo sóng 40 đến 80 px tùy cỡ thân; con sau đi lại đúng đường lên xuống đó sau một phần tư giây.
- **Kết thúc:** hơn nửa giây cuối hai con tách ra, xuống thấp, quay lại lao vào nhau. Nghỉ 7 đến 12 giây mới có lượt sau.
- **Con sau bắn hai phát** (`pbTailShoots`, `PB_TAIL.shots`), khi đã ở ngay sau lưng con trước. Bắn theo hệ của chiêu bắn mà nó có (trừ hệ Thường, và trừ hệ không ăn thua với đối thủ); không có chiêu bắn mà là hệ Bay thì quạt ra lưỡi gió; không có cả hai (Drakloak) thì chỉ đuổi. Lửa, rồng, bóng tối, ma là luồng lửa theo màu hệ; điện là cầu tóe sét; gió và lá là lưỡi cong; còn lại là cầu có đuôi (`PB_TAIL_SHOTS`).
- **Con trước né được khoảng 7 trên 10 phát:** nó lách về phía giữa sân theo kiểu né của loài nó, phát bắn vụt qua phía bên kia. Trúng thì mất khoảng 1,5 đến 4% máu, không bao giờ gục vì phát này, và vẫn đuổi tiếp. Bắn không tốn năng lượng, như cú đánh nhanh.
- **Con trước có thể lật ngược thế cờ** (`pbTriesTrick`, `PB_TRICKS`, 29/12/2026), như máy bay chiến đấu: nó làm con sau bay vọt qua, rồi bám đuôi và bắn lại. Khoảng một phần ba số cuộc đuổi có đổi vai.
  - **Chỉ khi có sơ hở thật** (`pbSeesOpening`): con sau vừa bắn trượt, hoặc bám quá sát không kịp hãm; hai con bay gần cùng hướng (không thì con sau bay chéo đi mất chứ không vượt lên trước); phía trước còn chỗ, chưa sắp hết cuộc đuổi, và nó chưa kiệt sức. Máy cấp thấp thì hay bỏ lỡ sơ hở (`sees`). Mỗi con thử nhiều nhất một lần trong một cuộc đuổi.
  - **Ba cách, chọn cách dễ thành nhất với chính nó và đối thủ đó** (`pbTricksOf`): *phanh gấp* (`brakes`: ngửa thân, xòe cánh, vọt lên cho con kia lao qua bên dưới; hợp khi con kia nặng hoặc bám rất sát), *lộn vòng* (`loops`: lộn ngửa một vòng rồi đáp sau lưng; chỉ khi bay ngang màn hình), *vòng gắt* (`circles`: xoay một vòng hẹp mà con kia không theo kịp; hợp với con nhỏ xoay nhanh). Loài khổng lồ quay chậm chỉ biết phanh, và không lừa được chim nhỏ. Không cách nào đủ khả năng thành công (`least`) thì thôi không thử.
  - **Có thể hỏng:** con sau nhìn ra thì hãm lại, vẫn ở phía sau và bắn ngay một phát. Miếng nào con kia đã thấy trong trận thì lần sau khó lừa hơn (`learns`), nên cả trận không lặp mãi một miếng.
  - Đổi vai xong cuộc đuổi kéo dài thêm cho đủ khoảng 2 giây, và con vừa bị lừa cũng có quyền thử lật lại một lần.
- **Trong lúc đuổi không con nào dùng chiêu**, và huấn luyện viên của máy cũng chưa gọi chiêu. Một con trúng đòn mạnh hay rơi xuống đất thì cả hai thôi đuổi.
- **Không có** khi: chưa con nào trúng đòn của con kia, một con đang dồn sức, người chơi đang tự lái hoặc vừa gọi chiêu, trận đôi, Battle Royale.

### Vỗ cánh rồi lướt

Con lớn không vỗ cánh liên tục. Nó vỗ **hai nhịp chậm, lướt, vỗ một nhịp, lại lướt**; chỉ con nhỏ và côn trùng mới vỗ suốt. Trước đây engine chạy sheet liên tục nên Lugia vỗ 5 nhịp mỗi giây.

| Cách bay | Pokémon | Căn cứ |
|---|---|---|
| Vỗ ít, lướt nhiều | Lugia, Ho-Oh, Articuno, Zapdos, Moltres, Yveltal, Lunala; Charizard, Dragonite, Salamence, Altaria, Aerodactyl, Archeops, Noivern, Hydreigon, Iron Jugulis, Roaring Moon; Pidgeotto, Pidgeot, Fearow, Noctowl, Swellow, Wingull, Pelipper, Staravia, Staraptor, Honchkrow, Tranquill, Unfezant, Swanna, Rowlet, Dartrix, Xatu, Cramorant, Braviary, Mandibuzz, Talonflame, Corviknight, Kilowattrel, Bombirdier, Flamigo, Skarmory, Togetic, Togekiss, Fezandipiti; Gligar, Gliscor, Mantine, Emolga | Pokédex: Gliscor bay vòng quanh trái đất mà không vỗ cánh lần nào, Aerodactyl dang cánh lướt, Wingull và Altaria nương luồng khí, Rowlet lướt không tiếng động, Togetic ít vỗ cánh, Emolga dang màng lướt đi, Lugia chỉ khẽ vỗ cánh đã thổi bay nhà. Các con còn lại xếp theo cỡ, như chim thật |
| Vỗ liên tục | Butterfree, Beautifly, Masquerain, Ninjask, Yanma, Volcarona, Vivillon, Zubat, Golbat, Crobat, Woobat, Noibat, Flygon, Tropius; chim nhỏ như Pidgey, Spearow, Hoothoot, Taillow, Starly, Murkrow, Chatot, Oricorio | Pokédex: Spearow phải vỗ cánh ngắn thật nhanh mới ở được trên không, Tropius vỗ lá để bay, Flygon vỗ cánh tung cát |
| Không vỗ cánh | Latias, Latios, Dialga, Palkia, Giratina, Arceus, Solgaleo, Kyurem, Rayquaza, bốn vị thần mây, Drifblim, Minior | Không có cánh, hoặc sheet không vẽ vỗ cánh |

- **Nhịp vỗ:** càng lớn càng chậm, như chim thật: `24 + 0,4 × chiều cao thân` tick. Lugia một nhịp khoảng 1 giây, Wingull nửa giây. Lướt dài bằng 3 nhịp; đứng tại chỗ thì ngắn đi một nửa.
- **Vỗ theo đường bay:** đang vọt lên hay cất cánh thì vỗ, đang hạ xuống thì lướt; chim nhỏ vỗ gấp lúc lên, gần như ngừng lúc rơi; côn trùng vỗ suốt.
- **Độ cao:** vỗ thì thân nâng lên, lướt thì hạ dần, mỗi phía 8% chiều cao thân.
- **Đang ra chiêu** thì giữ nguyên nhịp vỗ của chiêu đó.
- **Khai báo** (`engine/patches/31-flight/prelude.js`): `PB_WINGBEATS` ghi các khung của một nhịp vỗ, khung cuối là khung dang cánh để lướt. Phải mở sheet bay ra xem từng khung; bỏ khung cất cánh và hạ cánh (Roaring Moon có), không thì thân giật xuống đất. Không ghi thì nó vỗ liên tục.
- **Rayquaza** uốn lượn thay cho vỗ cánh (`engine/patches/84-rayquaza-flight`): những khung mà sheet vẽ nó cuộn thành một khối thì trận đấu vẽ trực tiếp, đầu và tay là hình gốc, thân chạy theo đường đầu vừa đi qua nên rẽ thì đuôi văng theo sau khoảng nửa giây. Đang di chuyển thì đầu, cổ, thân duỗi thẳng một hàng (`PB_RQ_FLIES`), đứng yên hay tụ lực thì ngẩng cổ, thân buông xuống đung đưa (`PB_RQ_WAITS`), phun lửa hay tia (Shoot) thì há miệng mà thân vẫn lượn. Dragon Ascent: nó tự bay vút lên rồi mới giao sang phim lúc dựng đứng trong hào quang, và ra khỏi phim cũng vậy (`PB_DA_LIVE`). Shiny và skin Altcolor cũng vậy. **Mega Rayquaza** (`mega.js`, theo phim) dài hơn, bụng đen có ngọc hồng, mỗi khớp bốn vây viền vàng ngả về sau; râu từ sừng và từ hàm, hai dải gấp khúc ở gốc gai đuôi cũng vẽ trực tiếp. Mỗi râu hàm có đúng 4 cặp vòng, cách đều theo độ dài nhìn thấy (`PB_RQ_RINGS`). Hàng lông vũ sau hàm do `tools/sprites/rayquaza-flight.js` vẽ vào sheet Front (`MEGA_LIMBS`); hai tay dài ba vuốt vẽ trực tiếp, đung đưa theo nhịp thân từ vai xuống cổ tay (`PB_RQ_MEGA_ARMS`, `PB_RQ_SWINGS`). Râu, lông và dải đuôi chỉ phát sáng khi nó dùng chiêu (`glow`). Trận trong Phiêu lưu chạy engine gốc của trang nên vẫn là khối cuộn cũ.
- Không có `Hover` mà `Walk` là bước chân thì ghi vào `PB_FLIGHT_SHEETS` tên sheet khác có vẽ nó bay. Ghi kèm số khung nếu chỉ một phần sheet là bay: `FlapAround` vừa vỗ vừa xoay tròn nên chỉ lấy hai khung đầu; Tranquill lấy khung 0 và 1 của `Attack`; Xatu lấy khung 0, 3, 5 của `Shoot`; Rowlet dùng cả `Shake`. Phải xem đủ 8 hướng, và tránh `Hop` vì sheet đó đã vẽ sẵn độ cao cú nhảy.
- Không sheet nào có vẽ nó bay thì vẽ thêm `Hover`. Emolga là con đầu tiên: `tools/sprites/emolga-glide.js` giữ đầu, đuôi, chân của khung `Idle` 2 và vẽ màng căng từ tay xuống chân, 5 hướng, 3 hướng còn lại là ảnh lật. Tấm shiny tô bằng `tools/sprites/shiny-sheets.js`.

## 6. Chưa xác nhận được

| Pokémon | Đang để | Điều cần biết |
|---|---|---|
| Genesect | Đi bộ | Chỉ bay ở dạng gập người High-Speed Flight; game chưa có hình đó. Có hình thì cho dạng đó bay |
| Zygarde Complete | Đi bộ | Chưa thấy nguồn chính thức cho bay |
| Musharna, Elgyem, Beheeyem, Orbeetle, Vanillite, Vanilluxe, Drampa | Đi bộ | Chỉ có hình dáng, và một câu Pokédex tả Beheeyem "trôi trên ruộng lúa mì" |
| Metagross, Gengar, Jigglypuff, Probopass | Đi bộ; bay qua mặt nước | SV ghi "Fly", nhưng sheet của Metagross và Gengar vẽ bước chân. Có sheet lơ lửng thì xét lại |
| Garchomp, Golurk, Dragonair | Đi bộ | Pokédex nói bay được, nhưng ở SV hai con đầu phải đứng phao, Dragonair thì bơi |
| Lugia trong phim thứ hai | Vỗ nhẹ mà lực, chậm, rồi lướt | Theo trí nhớ của người làm game; không tìm được bài viết nào tả cảnh này |
| Ting-Lu, Munkidori, Ogerpon, Terapagos, Wo-Chien, Chien-Pao, Okidogi | Đi bộ | Trang SV không ghi rõ trên mặt nước chúng làm gì |

## 7. Thêm một Pokémon mới

1. Tra trang SV ở mục 9: "Fly" thì bay hoặc lơ lửng, "Swim" thì bơi, đứng trên phao thì đi bộ.
2. Không có ở SV thì xem danh sách Sky Battle, rồi Pokédex, rồi anime.
3. Phân biệt bay với lơ lửng: có cánh, hoặc được tả là bay nhanh, bay xa thì **bay**; chỉ nổi tại chỗ, trôi nhẹ thì **lơ lửng**. Trong trận, khác nhau ở chỗ con bay nhanh hơn và bị đánh rớt được.
4. Khai báo ở nơi ghi trong mục 2. Con bay thì xem thêm `Hover` và `Walk` của nó, và chọn vỗ liên tục hay vỗ rồi lướt (mục 5).
5. Chọn một trong mười bảy kiểu ở [ke-hoach-bay.md](ke-hoach-bay.md) mục 3 theo Pokédex, con vật thật và anime, không theo hệ, rồi ghi số Pokédex vào `PB_FLIGHT_STYLES`. Chỉ khi Pokédex tả một nét riêng thật rõ mới thêm một dòng vào `PB_TOUCHES` (`31-flight/touches.js`, mục 5 của kế hoạch).
6. Chạy `node --test tests/patches/flight.test.js tests/patches/flight-styles.test.js tests/patches/flight-movement.test.js tests/patches/stand-in-poses.test.js tests/field/field-rules.test.js`. Huyền thoại chưa được xếp nhóm thì test thứ nhất báo lỗi và nêu tên; con chưa có kiểu bay thì test thứ hai.
7. Chụp một trận thật để nhìn. Cho bay thêm một loài là đổi cách đánh của nó, nên phải ghi lại trận mẫu: `npm run golden:record`.
8. Thêm nó vào bảng ở mục 3 hoặc 4, và bảng kiểu bay ở mục 4 của kế hoạch.

## 8. Các cơ chế di chuyển khác

Đối chiếu với bản thiết kế "Hệ thống cơ chế di chuyển" (12/2026). Phần lớn đã có, nên không dựng thêm một hệ thống chung chồng lên engine.

| Cơ chế | Trong game |
|---|---|
| Vị trí mặt đất tách khỏi độ cao | Có: `x`, `y` là chỗ đứng, `z` là độ cao, `sink` là độ chìm |
| Bay nhanh hơn đi bộ | Có, mỗi loài một tốc độ (mục 5, Tốc độ); con bay chủ động còn né xa hơn |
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
- Chim lớn vỗ chậm và hay lướt, chim nhỏ vỗ liên tục: [Morphology, velocity and intermittent flight in birds](https://umimpact.umt.edu/en/publications/morphology-velocity-and-intermittent-flight-in-birds/), [phys.org: nhịp vỗ cánh theo cân nặng](https://phys.org/news/2024-06-frequency-birds-insects-whales-body.html).
- [Pokémon Database: Lugia](https://pokemondb.net/pokedex/lugia), [veekun: Gliscor](https://veekun.com/dex/pokemon/Gliscor/flavor): lời tả Pokédex về cách bay.
