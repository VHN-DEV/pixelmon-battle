# Nâng cấp một Pokémon bằng sheet trong docs/smash

Cách đã làm với Lugia, Mewtwo, Talonflame, Pikachu, Fennekin, Decidueye, Blaziken, Braixen, Blastoise, Chandelure, Delphox, Garchomp, Gengar, Mawile, Absol, Corviknight, Gardevoir, Typhlosion, Zoroark, Zeraora, Lucario, Iron Valiant, Tinkaton, Scolipede, Lopunny, Meowscarada, Incineroar, Luxray, Purrloin, Snorlax, Eevee, Snivy, Meowth, Machamp, Reuniclus, Shadow Lugia, Gecqua, Sceptile, Hypno và Genesect (tháng 12/2026), viết lại để làm tiếp cho các Pokémon khác có sheet. Những sheet còn thiếu có link trong `docs/smash/can-tai.txt`.

Các sheet nằm trong `docs/smash/`: `da-them/` là những tấm đã đưa vào game, `chua-them/` là những tấm chưa làm. Các công cụ nằm trong `docs/smash/tools/`.

## 1. Nguyên tắc đã chốt

1. **Một bản duy nhất, không tách skin.** Skin riêng chỉ có một hướng nhìn và trông kém cân đối hơn hình PMD.
2. **Thân PMD giữ cho lúc đứng, đi, bay.** Tư thế của sheet chỉ dùng cho đòn đánh thường và chiêu.
3. **Hiệu ứng của sheet thành hiệu ứng riêng cho chiêu con đó đang có** (chốt ngày 2026-12-23, lúc làm Mewtwo). Con khác dùng chiêu đó vẫn thấy hiệu ứng cũ. Hình nào trong sheet không hợp với chiêu nào nó đang có thì **tạo chiêu mới** cho hình đó, miễn là hợp với anime Pokémon (người dùng chốt lại ngày 2026-12-29; trước đó đòi con đó phải học được chiêu ấy, nên vài hình bị bỏ phí). Lugia làm trước quy tắc này nên có 16 chiêu mới (patch 21); ngày 2026-12-24 thêm hiệu ứng riêng cho sáu chiêu cũ không hợp với nó (patch 70: Dragon Rush, Brave Bird, Thunder Wave, Water Pulse, Hurricane, Reflect), các chiêu cũ còn lại giữ nguyên.
4. **Dùng hết sheet.** Mỗi hàng của sheet phải có chỗ dùng, hoặc có lý do bỏ ghi ở mục 8.
5. **Chiêu mới chỉ thêm cho chế độ dựng đội**, không thêm vào Adventure.
6. **Skin cùng dáng (Shadow, shiny…) được đổi màu theo**, không cắt lại. Skin có sheet riêng (Shadow Mewtwo) thì cắt từ sheet đó, nhưng vẫn là skin.
7. **Màu hiệu ứng theo anime, không theo sheet.** Sheet vẽ Shadow Ball màu xanh, Psycho Cut vàng và xanh ngọc, Drain Punch xanh dương; trong anime chúng là tím đen, trắng viền hồng tím, và xanh lá. Đổi màu lúc cắt (mục 5).

## 2. Các bước

| Bước | Việc | Kiểm tra xong bằng |
|---|---|---|
| 1 | Xem sheet, lập bảng "hàng nào dùng vào đâu" (mục 3) | Không còn hàng nào chưa có chỗ |
| 2 | Cắt tư thế, đổi màu (mục 4) | Xem bảng xếp tư thế đủ hướng, đủ màu |
| 3 | Cắt hiệu ứng thành atlas (mục 5) | Xem ảnh atlas, không dính viền và chữ |
| 4 | Đòn đánh thường (mục 6) | `tests/patches/basic-attacks.test.js` |
| 5 | Hiệu ứng riêng và chiêu mới (mục 7) | Test kiểu `tests/patches/mewtwo-moves.test.js`, ảnh cũ và mới của từng chiêu (`so-chieu.js`) |
| 6 | Ghi nguồn trong `docs/ghi-cong.md`, chuyển sheet từ `chua-them/` sang `da-them/`, chạy `npm test`, commit | Tất cả test qua |

Công cụ có sẵn (chạy từ thư mục gốc của dự án, cách dùng ghi ở đầu mỗi file):

| File trong `docs/smash/tools/` | Để làm gì |
|---|---|
| `do-khung.js` | Dò khung `[x, y, w, h]` của từng hình trong một vùng sheet, kèm ảnh phóng to có viền đỏ |
| `xep-tu-the.js` | Xếp các hàng tư thế đã cắt lên nền xanh để soi lỗi cắt và màu |
| `chup-chieu.js` | Chụp một chiêu trong trận thật ở từng tick (có shiny, có skin) |
| `so-chieu.js` | Chụp hiệu ứng cũ và mới của một chiêu, xếp trên dưới, tám thời điểm từ đầu đến cuối |
| `dai-phim.js` | Chụp nhiều chiêu của nhiều loài thành dải phim, bằng bản engine nào cũng được |
| `dau-thu.js` | Cho bot đánh 8 trận: chiêu nào được dùng, gây bao nhiêu sát thương, có lỗi không. Nhận tên loài giữ chiêu, hoặc tên các chiêu cách nhau bằng dấu phẩy |
| `tim-engine.js` | Tìm một đoạn chữ trong engine (file nén một dòng), in kèm phần xung quanh |

**Chụp chiêu lửa.** Lửa (patch 34) chỉ cháy tiếp khi trận được vẽ. Công cụ tự vẽ trận phải vẽ cách một tick một lần như `so-chieu.js`, nếu không ảnh sẽ có lửa treo giữa trời mà trong trận không có. `dai-phim.js` chỉ vẽ ở những tick được chụp, nên đừng dùng nó để xét hình lửa.

## 3. Đọc sheet

Các sheet của XxAlexsmashxX theo bộ đòn Smash: Attacks, Tilt, Smash, Aerial, B, Grab, Taunt, Rolling, Guarding, Win, Final Smash. Bên phải thường còn khung cỡ lớn và hiệu ứng để riêng.

Lugia đã chia như sau:

| Phần của sheet | Dùng làm |
|---|---|
| Attacks, Tilt, Down Tilt, Up Tilt, Aerial, Down + A | Đòn đánh thường |
| Rolling, khung lượn cỡ lớn | Né và lao tới |
| Final Smash, các chiêu B, Smash, Up + A, Grab | Chiêu mới |
| Guarding | Safeguard, Reflect (kính vàng, cao hơn) |
| Taunt | Tiếng kêu của Psychic Noise và Whirlwind |
| Win | Tư thế thắng (tự chạy nếu có tư thế tên `Win`) |

Xem kỹ hình trước khi đặt tên chiêu. Hàng "xoáy thân" của Lugia từng bị hiểu nhầm là tia bắn, thật ra là thân Lugia xoay và lao tới.

## 4. Tư thế

Mẫu: `tools/sprites/lugia-smash.js` (một sheet), `mewtwo-smash.js` (ba sheet, có skin vẽ riêng), `talonflame-smash.js` (loài của web, sheet tô màu phẳng khác PMD), `pikachu-smash.js` (dạng chỉ khác chóp đuôi: vẽ lại đúng phần đó) và `blastoise-smash.js` (sheet vẽ to hơn PMD hai lần rưỡi: bỏ viền, thu nhỏ, rồi vẽ lại viền và mắt). Chép thành file mới cho loài mới, rồi sửa bảng khung, bảng `POSES`, màu nền và màu mắt. Phần chung (cắt, xếp hướng, viền, ghi file) nằm ở `tools/sprites/smash-poses.js`.

- **Nơi lưu:** một dex riêng có đuôi `s` (`0249s`), gồm `public/baked2/<dex>s/<Tư thế>.png`, `public/baked2/<dex>s.json` (điểm đầu, tay, bóng), bản `shiny/`, và bảng khung trong `public/adventure/anims.json` (loài của `species.json`) hoặc `public/assets/sprites/anims.json` (loài của web).
- **Nối vào loài:** thêm một dòng trong `PB_EXTRA_POSES` ở `engine/patches/25-sheet-art/prelude.js`. Từ đó chiêu gọi được `f.play('TênTưThế')`.
- **Hướng:** engine cần 8 hàng hướng. Tư thế vẽ ngang dùng cho DownRight và Right, lật lại cho Left và DownLeft. Bốn hướng còn lại lấy khung PMD của một động tác gần giống (`pmd`). Tư thế nhìn thẳng (`viewer`) dùng cho cả 8 hướng.
- **Màu:** sheet dùng màu PMD bị làm tròn xuống bội số của 8. `lugia-smash-colours.js` học bảng màu bằng cách so từng điểm ảnh của hình PMD thường với hình shiny hoặc Shadow. Cách này chỉ đúng khi các bản đó vẽ giống nhau từng điểm ảnh; công cụ báo lỗi nếu khác kích thước.
- **Sheet tô màu phẳng, không theo PMD** (Talonflame): lập bảng đổi từng màu sang màu PMD. Màu nào PMD tô hai sắc sáng tối thì chọn sắc theo điểm ảnh bên cạnh (`shaded`).
- **Viền:** engine vẽ viền 1 px quanh thân. Không viền quanh vệt, nước, băng, đất. Vệt mờ của cú đánh vẽ cùng màu với thân thì khai báo ở `smear` của hàng đó.
- **Điểm đầu** phải nằm ở mỏ hoặc miệng trong **mọi** khung, vì lửa và tia bắn ra từ đó. Khung nhắm mắt, há mỏ hay nhìn từ sau lưng dễ bị dò nhầm sang cánh hoặc đuôi, nên xem lại từng khung. Chiêu mọc ra từ chỗ khác (quả cầu trên chóp đuôi của Pikachu) thì thêm điểm mốc riêng (`tail`) và đọc bằng `user.pt('tail')`; dạng không có tư thế sẽ không có điểm này.
- **Không chạy hai công cụ cắt tư thế cùng lúc.** Chúng cùng ghi lại hai file `anims.json`, chạy chồng nhau là hỏng bảng.
- **Đang bay hay đang đứng:** chỉ đặt `flying` khi hình PMD của loài vẽ sẵn thân cao hơn mặt đất. Talonflame thì engine tự nâng lên, đặt thêm sẽ bay quá cao. Khung vẽ chân duỗi thẳng chỉ hợp lúc đứng, nên chiêu dùng được ở cả hai nơi cần hai khung (`pbTfHold`).
- **Cỡ thật:** tư thế mới dùng chung cỡ của loài trong `engine/patches/02-mon-size/heights.js`. Đừng thêm dex có đuôi `s` vào đó. Nếu khung của sheet vẽ to hoặc nhỏ hơn PMD thì chỉnh lúc cắt, nếu không Pokémon sẽ phình ra rồi co lại mỗi khi đổi dáng. Khung bay cỡ lớn và khung xoắn mình của Lugia vẽ to gấp rưỡi: `shrink` trong `tools/sprites/sheets.js` thu chúng lại theo `LARGE_SCALE` (0,7). Cách đo: so chiều dài từ đầu đến đuôi và số điểm ảnh thân với Hover/Idle cùng hướng. Nhớ cả hình thân nằm trong tấm hiệu ứng (`spin`), không chỉ tấm tư thế. Sheet của Mewtwo vẽ cao 52 px, PMD 31 px, nên mọi tư thế thu theo đúng một tỉ lệ (`SCALE`). `tests/sprites/smash-poses.test.js` so từng khung với Idle để bắt lỗi phình, co và lệch chân: loài mới thêm test như vậy.
- **Mega và dạng khác** dùng chung hàm chiêu với bản thường, nên tư thế phải cùng tên, cùng số khung và đánh trúng ở cùng một khung (`tools/sprites/mewtwo-megas.js`). Tư thế nào không có hình thì chạy tư thế thay (`PB_MT_STAND_INS`).
- **Mega riêng của một skin** (Shadow Mega Mewtwo X): trong `public/adventure/species.json`, nó là skin của Mega (`skinOf: "mewtwomegax"`), tên `skin` trùng với skin của bản thường. Con đang mặc skin đó mà cầm đá thì tự tiến hoá thành nó.
- **Đứng hay lơ lửng** khai báo ở `src/offline/js/hover.js` (`FLOATERS`, `STANDING_FORMS`). Dạng đứng trên đất phải có `Walk` bước chân thật, nếu không nó sẽ trượt đi.

**Tên tư thế không được trùng tên engine đang dùng.** Engine tự chạy bất kỳ động tác nào nó biết tên, nên đặt `Roar`, `RearUp` hay `Stomp` sẽ làm đổi chiêu cũ. Trước khi đặt, tra cả hai dạng: `tim-engine.js 'anims.TênTưThế'` và `tim-engine.js '"TênTưThế"'`.

## 5. Hiệu ứng

Mẫu: `tools/sprites/mewtwo-smash-fx.js`; phần chung ở `smash-fx.js`. Nó cắt các mảnh thành `public/assets/fx/<tên>.png` và `.json`, mỗi mảnh là `[x, y, w, h, tâm x, tâm y]`. Mỗi mảnh chọn được màu cần giữ (`only`), màu cần bỏ (`skip`), màu đổi (`recolour`) và viền nhiều lớp từ ngoài vào (`rim`).

**Cỡ hiệu ứng** tính theo thân người dùng, để nó to so với thân đúng như trên sheet: `pbMtScale` là `bodyH / 38` vì sheet vẽ Mewtwo cao 52 px và trận vẽ Pokémon cao 1,37 lần `bodyH`. Hiệu ứng mọc trên người đối thủ (băng của Ice Punch) thì theo cỡ đối thủ.

Pokémon rất nhỏ (Fennekin cao 7 đơn vị, `scale` 0,385) thì cỡ theo thân làm hiệu ứng bé tới mức không thấy. Những gì rời khỏi người nó (quả cầu, ngôi sao, vụ nổ) lấy cỡ engine cho một con nhỏ như vậy: `pbEffectScale(f.spec, {})` của patch 39, không bao giờ dưới 0,7 (mẫu: `pbFkSize` trong `60-fennekin-moves`).

**Đừng thu nhỏ rồi lại phóng to.** Mảnh thường được cắt thu nhỏ theo tỉ lệ của thân. Mảnh nào vẽ to hơn trên sheet (to theo đối thủ như rễ cây, cơn lốc, bóng bị ghim; hay vòng nở ra) mà cắt kiểu đó thì lộ những khối pixel to thô. Cắt nó đúng cỡ sheet (`scale: 1`) rồi thu lại lúc vẽ (`PB_DC_FINE` trong `58-decidueye-moves`). Muốn hiệu ứng rộng ra thì thêm nhiều mảnh (nhiều lá, nhiều vòng gió), đừng phóng một mảnh. Cú nổ trúng đối thủ to cũng vậy: `pbBlStrikes` trong `59-blastoise-moves` thả năm vòng bọt nở lệch nhịp quanh Snorlax. Nhớ chụp cả đối thủ to lẫn đối thủ tí hon (Ribombee).

**Chỗ sheet vẽ kiểu bàn cờ** (cách một chấm một chấm, nghĩa là trong một nửa) thu nhỏ hay xoay đều ra sọc nhiễu. Lấp kín lúc cắt (`filled`, với đám khói chấm thưa là `hazy` trong `decidueye-smash-fx.js`) rồi cho mờ bằng `alpha`, và đừng xoay mảnh đó: lật hoặc xoay nửa vòng thôi.

Trong engine: `const FX = pbFxAtlas('<tên>')`, rồi dùng các hàm của `engine/patches/25-sheet-art/fx-atlas.js`:

| Hàm | Vẽ gì |
|---|---|
| `pbFxFrame(list, t, ticks)` | Chọn khung, chạy lặp |
| `pbFxOnce(list, u)` | Chọn khung, chạy một lần (`u` từ 0 đến 1) |
| `pbFxPieceAt(ctx, piece, at, k, …)` | Vẽ một mảnh, có xoay, mờ, lật |
| `pbFxBeam(ctx, from, to, k, …)` | Vẽ tia: phần ở miệng, thân lặp, phần đầu tia |
| `pbFxBurst(b, frames, at, …)` | Vụ nổ hay bắn tung một lần rồi tự mất |
| `pbFxToward(hướng)` | Góc xoay và lật để mảnh hướng về một phía mà không bị lộn ngược |
| `pbFxFireAt(ctx, piece, at, k, …)` | Như `pbFxPieceAt`, nhưng mảnh cháy thành lửa mềm (patch 34). Visual phải có `pbFlame: 'fire'` |
| `pbFxDrawnWith(atlas)` | Cho hai hàm `visual` và `burst` dùng sẵn atlas đó |

Đặt tâm của quả cầu ở giữa, tâm của tia trên đường tia, tâm của cột và cơn lốc ở giữa cạnh dưới.

**Quả cầu tích tụ** phải ở trước miệng, không che đầu, và to dần đều từ một chấm. **Tia** vẽ từ `user.pt('head')` nên dính miệng; khung tư thế phải đứng yên lúc bắn (`pbLsHold`).

**Lửa của sheet** vẽ thành lưỡi nhọn cứng, nên lửa cháy trên đất, vụ nổ và lửa bùng lên đều vẽ bằng `pbFxFireAt`. Lớp lửa bọc quanh thân lúc lao đi thì giữ nét vẽ của sheet cho rõ hình (con chim lửa của Flare Blitz), tới lúc tắt mới chuyển sang `pbFxFireAt` để nó cháy tàn. Ngôi sao 大 của Fire Blast (Fennekin) cũng vậy: cho cháy thì nó thành một cục đỏ, giữ nét vẽ và thả lửa cháy phía sau (`pbTfPuffs`) mới ra hình. Lửa ma xanh thì cho hạt `pbFlame: 'blue'`. Đừng cho lửa mờ dần bằng `alpha`: vàng trộn với nền nâu ra xanh ô liu. Vệt lửa để lại phía sau đặt ở `layer: 'ground'`, nếu không nó che mất con đang lao.

**Dãy khung "nhỏ → nở → vỡ"** là vòng đời của một vòng (hay một sóng), không phải hoạt ảnh lặp. Đừng dán một vòng vào thân rồi lặp mấy khung giữa: hãy thả nhiều vòng dọc đường bay, mỗi vòng chạy trọn dãy khung một lần và đứng yên chỗ nó sinh ra. Khi đó tự nhiên có vòng nhỏ ở mỏ, vòng rộng quanh thân, vòng vỡ sau đuôi. Nửa xa của vòng vẽ sau thân, nửa gần vẽ trước thân, nhờ vậy thấy thân chui qua vòng. Mẫu: `pbLsRing`, `pbLsRingTrail` trong `engine/patches/21-lugia-moves/close-moves.js`.

## 6. Đòn đánh thường

Phần chung ở `engine/patches/24-basic-attacks/prelude.js`. Cho loài mới:

1. Tạo file `basic-attacks.js` trong patch của loài (mẫu: `engine/patches/54-mewtwo-moves/basic-attacks.js`), gồm danh sách đòn: `{ anim, type, power, hits: [[khung, phần sát thương, lực đẩy]] }`. Tổng phần sát thương của một đòn phải bằng 1.
2. Trong file đó, thêm dex của loài, skin và Mega vào `PB_BASIC_ATTACKS`; thêm file vào `engine/patches/index.js`.

Các lựa chọn của một đòn:

| Trường | Nghĩa |
|---|---|
| `air`, `ground` | Chỉ dùng khi đang bay, hoặc khi đang đứng |
| `up` | Ưu tiên khi đối thủ ở cao hơn |
| `push` | Ưu tiên khi chiêu kế tiếp cần khoảng cách |
| `reach` | Tầm đánh riêng, đánh tại chỗ. Đừng để xa hơn hẳn các đòn khác: máy sẽ luôn chọn nó trước khi kịp áp sát. Quả cầu lửa nhỏ của Talonflame để 95 thì bị vậy, 60 mới đều. Tia điện nhảy của Pikachu cũng 60 |
| `effect` | Hiệu ứng thêm lúc trúng (băng, gió…) |
| `starts` | Hiệu ứng chạy từ lúc bắt đầu đòn (lửa phụt sau lưng, quả cầu bay đi) |
| `fx`, `sfx`, `cat` | Kiểu tia lửa, âm thanh, vật lý hay đặc biệt |

`reach` đặt cạnh `strikes` là tầm chung của loài (mặc định 60, Talonflame nhỏ nên 40, Pikachu 34). Tầm ngắn không sao: `pbBaStand` cho nó đứng sát hơn trước đối thủ khổng lồ, có test giữ điều đó. `quick` là tư thế cho lúc né và lao tới. Máy tự quyết định lúc đánh: áp sát thì thỉnh thoảng đánh kể cả khi chiêu đã sẵn sàng, đang hồi chiêu thì lao vào đánh. Cú đánh nhanh có sẵn của engine (tên "Tackle" trong thống kê) cũng dùng các đòn này khi với tới (`pbBaJab`).

## 7. Hiệu ứng riêng và chiêu mới

### Hiệu ứng riêng cho chiêu có sẵn

Mẫu: `engine/patches/54-mewtwo-moves/`, `55-talonflame-moves/` và `56-pikachu-moves/`. Bảng `PB_MT_LOOKS` ghi tên chiêu và hàm vẽ. `pbWithOwnLooks` gắn hàm đó vào chiêu của mọi Mewtwo lúc engine dựng loài; tên, sức mạnh, tầm, thời gian hồi và tác dụng giữ nguyên. Loài mới: lập bảng của nó, rồi thêm một dòng `PB_OWN_LOOKS['<4 số đầu của dex>'] = <bảng>`.

- **Diễn trên chiêu gốc, hoặc viết lại.** Chiêu gốc đã hợp (luồng lửa, cơn gió) thì để nó chạy bằng `plain` và chỉ thay tư thế, thêm mảnh của sheet: `pbTfActed`, kèm `<hàm>.pbOwnSize = false` để patch 39 vẫn chỉnh cỡ phần engine vẽ. Không hợp thì viết lại cả chiêu.
- **Nhiều chiêu cần diễn thì lập bảng**, đừng viết từng hàm: `PB_PK_ACTS` trong `56-pikachu-moves/acted-looks.js` ghi, cho mỗi lần chiêu gốc đổi dáng, tư thế và khung nào của sheet thay vào. Gần 60 chiêu của Pikachu chỉ tốn mỗi chiêu một dòng. Loài khác dùng lại `pbPkActing(bảng, hàm hỏi nó có tư thế chưa)`; Decidueye (`58-decidueye-moves/acted-looks.js`) còn có bảng `PB_DC_ADDS` thêm mảnh của sheet vào đúng tick của chiêu gốc. Trước khi lập bảng, cho chiêu gốc chạy vài lần với xúc xắc khác nhau: chiêu đánh nhiều lần (Fury Attack, Bullet Seed, Air Slash) đổi dáng lúc nhiều lúc ít, nên đừng gắn tư thế nghỉ vào một số thứ tự cố định. Chiêu gốc về `Idle` sớm trong khi đòn còn chạy thì ghi tư thế cho cả `Idle` đó.
- **Lao tới đánh:** dùng lại `pbTfRush` (patch 55, có `runs` cho con chạy dưới đất) và `pbMtCloseIn` (patch 54).
- **Mạnh đúng như cũ.** Test so sát thương và tác dụng với chiêu gốc của engine, rồi cho mọi skin và Mega chạy trọn từng chiêu. Phần chung của test ở `tests/browser/duels.js`, mẫu là `tests/patches/talonflame-moves.test.js`. Chiêu đổi sức mạnh theo tình huống phải thử cả hai trường hợp (Temper Flare mạnh gấp đôi sau khi chiêu trước hỏng).
- **Phải có ảnh cũ và mới** của từng chiêu (`so-chieu.js`), vì đây là đổi hình của chiêu có sẵn.
- **Đối chiếu với anime.** WikiDex có ảnh từng chiêu theo tập (`Archivo:EP1135 Mewtwo usando …`), tra được qua API của nó. Bulbapedia và Fandom chặn đọc tự động.
- **2.5D chọn hiệu ứng theo tên chiêu** (`MOVES3D_V2`): chiêu có trong bảng đó giữ hiệu ứng 2.5D cũ, chỉ có tư thế là mới. Chiêu không có trong bảng, và chiêu mới, thì hiện hình 2D. Khi hiệu ứng 2.5D cũ lệch nhịp hoặc khác hẳn bản riêng (vòng sao Swift còn quanh Eevee khi đòn đã trúng; Light Screen của Gardevoir không có tấm kính): đặt `<hàm vẽ>.drawnFlat = true` thì 2.5D hiện hình 2D của riêng loài đó, loài khác không đổi; mẫu ở cuối `89-gardevoir-moves/prelude.js`. Trước khi kết luận là lệch nhịp, chụp với trận chạy đúng một tick mỗi khung hình: Chrome chụp ảnh vẽ chậm hơn 8 tick một khung, và khi đó 2.5D ném thêm một quả cầu bù từ tay, máy thường không thấy.
- **Trận trong Adventure không đổi**: nó chạy engine gốc của web, không có patch nào của mình.
- **Trả một chiêu về hình cũ:** xoá dòng của nó trong `PB_MT_LOOKS`.

### Chiêu mới

**Chọn chiêu.** Lấy danh sách chiêu loài đó học được (trang learnset của pokemondb.net, đủ các thế hệ), bỏ những chiêu engine đã có (`tim-engine.js 'name:"Brine"'`), rồi chọn chiêu hợp với hình nhất. Nếu hình là tia nước thì tìm chiêu nước dạng tia.

**Sức mạnh.** Lấy đúng hệ, loại và sức mạnh của game. Tầm và thời gian hồi (tính bằng tick, 60 tick là 1 giây) thì lấy theo chiêu engine cùng cỡ. Chiêu mới của Lugia: sức mạnh 40 hồi 120, 60 hồi 200 đến 240, 80 hồi 270 đến 330, chiêu trạng thái hồi 480 đến 900.

**Nơi viết.** Mẫu: `engine/patches/21-lugia-moves/`.

1. Tạo patch mới với một "loài giữ chiêu" ẩn (`pbLugiaMoves`), mỗi chiêu là một generator `function*(b, user, target, move, helpers)`.
2. Khai báo patch trong `engine/patches/index.js`.
3. Thêm chiêu vào `MOVES` và `GIVE` của `tools/species/add-engine-moves.js`, rồi chạy nó. Dạng và skin của loài nhận theo. Bộ chiêu mặc định là chiêu đặc trưng trong anime (người dùng chọn, 2026-12-29): muốn chiêu mới có mặt trong đó thì ghi tên nó vào danh sách của loài ở `tools/species/anime-moves.js`, rồi chạy `tools/species/set-defaults.js` (chạy lại bao nhiêu lần cũng được, loài không đổi thì giữ nguyên).

**Hàm dùng lại được:**

| Hàm | Ở đâu | Dùng cho |
|---|---|---|
| `pbLmChargedBeam` (`drawOrb`, `hold`) | patch 07 `beam-moves.js` | Tia có tích tụ, có giằng co |
| `pbLmChargedOrb` (`hold`) | patch 07 `orb-moves.js` | Quả cầu tích tụ rồi ném |
| `pbLsPlay`, `pbLsHold` | patch 21 `prelude.js` | Chạy một tư thế theo khung, hoặc giữ một khung |
| `pbLsCarry`, `pbLsLift` | patch 21 | Nhấc đối thủ lên |
| `pbLsSplash` | patch 21 | Nước bắn tung |
| `pbMwFlashCannon` (`look`), `pbAbAirSlash` (`look`), `pbLsHurricane` (`holds`) | patch 71, 86, 70 | Flash Cannon, Air Slash, Hurricane bằng hình, màu và tư thế của loài khác; mẫu là `PB_CK_CANNON`, `PB_CK_SLASHES` (patch 87) |
| `pbPkThunderbolt`, `pbDxPsybeam`, `pbDxDazzlingGleam`, `pbGgHypnosis`, `pbAbFutureSight` (tham số cuối là bảng `look`), `pbGgTaunt` (tham số cuối là hàm diễn cảnh chọc tức) | patch 56, 64, 64, 66, 86, 66 | Thunderbolt, Psybeam, Dazzling Gleam, Hypnosis, Future Sight, Taunt bằng hình, màu và tư thế của loài khác; mẫu ở `89-gardevoir-moves/mind-looks.js` và `cast-looks.js` |
| `pbDcShadowSneak`, `pbEvSwift`, `pbEvReflect`, `pbLsLift`, `pbDisable` (tham số cuối là bảng `look`), `pbTeleport` (tham số cuối là hàm vẽ lúc biến đi và hiện lại) | patch 58, 114, 114, 21, 54, 54 | Shadow Sneak, Swift, Reflect và Light Screen, Telekinesis, Disable, Teleport bằng hình, màu và tư thế của loài khác; mẫu ở `89-gardevoir-moves/night-looks.js`, `light-looks.js` và `learned-looks.js` |

Cờ của chiêu: tia cần `beam: true, pbEngineBeam: true` để giằng co được với tia khác, quả cầu cần `projectile: true`. Chiêu trạng thái cần hàm `utility` cho máy biết khi nào đáng dùng.

## 8. Điều đã biết về engine, và lỗi đã gặp

**Trạng thái phải dọn sạch.** Chiêu có thể bị ngắt ở bất kỳ tick nào (bị choáng, bị hạ, đổi con). Mọi thay đổi trên Pokémon (`alpha`, `sink`, `freezeFrame`, `underground`, `z`) phải trả lại trong `finally` hoặc trong visual tự dọn. Test ngắt chiêu ở tick 12, 30 và 50 để bắt lỗi này.

| Lỗi hoặc điều lạ | Cách xử lý |
|---|---|
| Quả cầu hiện lại ở miệng sau khi đã trúng | `state.k = 0` sau lúc bay (đã sửa trong `orb-moves.js`) |
| Lặn xuống mà chân đi trước | Dùng hình thân xoay, đầu chúc xuống, cắt ngang mặt nước |
| Cột nước trông cứng và không dính miệng | Bắt đầu từ `user.pt('head')`, ghép nhiều dải lệch nhau và thêm bọt |
| Ảnh chụp thấy tia lệch đầu | Xem tên trên thanh máu trước: tia có thể là của đối thủ |
| `b.applyStatus` | Tham số đầu là trận: `b.applyStatus(b, f, 'par')` |
| `f.stages` | Là `undefined` cho tới khi chỉ số thay đổi lần đầu |
| Tự gọi chiêu trong test bị lỗi | Tăng `user.actionSerial` trước khi gán `user.action` |
| Đẩy đối thủ ra sân (Whirlwind) | Dùng cơ chế của Dragon Tail: `rkDragOut`, `rkDragBy`, `rkDragUse`. Chỉ chạy trong `stepRanked`, không chạy trong `b.step` |
| Đòn tóm trượt khi đối thủ Guard | Đúng luật của engine (`rkNoGrab`) |
| Hai file prelude dùng chung hằng số | Hàm gọi được từ mọi file, `const` thì phải khai báo ở file đứng trước |
| `find` của một edit | Phải xuất hiện đúng một lần trong engine, nếu không thì build báo lỗi |
| Test trên Windows báo `EBUSY` lúc đóng Chrome | Gọi `server.stop()` trước `chrome.close()` |
| Pokémon đứng im khi tung chiêu mượn | Chiêu đòi tư thế của loài gốc (`SpAttack` của Pelipper...) mà loài mượn không có. Patch `29-stand-in-poses` chọn tư thế gần nhất (bảng `PB_STAND_IN_POSES`). Gặp tên tư thế mới còn thiếu thì thêm vào bảng đó |
| Pokémon về dáng đứng im trong khi đòn còn đang diễn ra (đá còn rơi, đất còn nứt) | Chính chiêu của engine cho về `Idle` quá sớm. Patch `30-acted-moves`, file `moves.js`: thêm mã chiêu kèm dáng và số tick (`Charge` lúc gom lực, `Shoot` lúc đòn tới). Xem bằng `docs/smash/tools/dai-phim.js`. Đổi dáng có thể dời gốc tia (`pt('head')`), nên phải so lại sát thương trước và sau |
| Đo nhầm chiêu trùng tên | Một loài có thể có hai chiêu cùng tên từ hai nguồn. Khi đo thì lấy chiêu theo mã (`engine.moveObj(id)`), đừng tìm theo tên |
| Tia nước vẽ đẹp nhưng xuyên qua tia đối thủ | Nó chỉ là hình vẽ. Muốn giằng co thì phải có tia thật của engine (`x5`) đứng sau: `pbJetBeam` và `pbJetFlow` trong patch `27-hydro-pump-clash` |
| Mega đứng im cho tới lúc đánh trúng | Tư thế thay bị giữ ở một khung. `pbMtStandIn` giờ cho nó chạy dần tới khung đánh |
| Hạt màu bị trắng xoá trên nền sáng | Hạt mặc định cộng sáng vào nền. Thêm `shape: 'px', add: false` |
| Ảnh so sánh bị nháy trắng che mất hiệu ứng | Do chiêu trúng hệ yếu. `so-chieu.js` cho đối thủ thành hệ Lửa để tránh |
| Giằng co hay không tuỳ ai bắn trước | Đã sửa trong patch 04: độ lệch giữa hai tia đo từ cả hai phía, lấy số nhỏ hơn |
| Hiệu ứng đẹp trên sân sáng nhưng hỏng trên sân tối | Chụp lại các chiêu lửa và gió trên sân nền nâu, không chỉ sân cỏ |
| Lửa hoặc điện vẽ bằng `pbDrawFire` bị xỉn màu hổ phách | Màn hình đang tối đi (`b.dimT`), và `ctx.globalAlpha` không có tác dụng với hàm này. Cho `b.dimT = 0` lúc lao đi, độ trong suốt ghi thẳng vào bảng màu |
| Thanh ảnh kéo dài và thân hiện cùng lúc khi trúng đòn | Lúc trúng, trận đứng hình vài tick. Cho vệt kéo dài chỉ sống vài lần vẽ và ẩn thân (`user.alpha = 0`) đúng những tick đó |
| Dáng của Counter và Mirror Coat không đổi | Luật xếp hạng cho nó đứng chờ bằng dáng của engine, chỉ khi bị đánh mới gọi tới chiêu. Muốn chụp thì phải cho đối thủ đánh nó một đòn |
| Lửa phụt ra từ cánh | Điểm đầu của khung đó sai (mục 4) |
| `royale-auto`, `field-change`, `map-data` rớt khi chạy nhiều nhóm test cùng lúc | Máy quá tải: `royale-auto` đợi theo khung hình, hai test kia vốn chạy lâu. Chạy riêng từng file trước khi kết luận là lỗi. `buff-items` cũng có thể hết giờ tải trang vì lý do này |
| Hai phiên cùng làm hai Pokémon, sửa chồng lên file chung (`smash-poses.js`, `anims.json`, `index.js`) | Xem `git status` ngay trước khi sửa file chung, chia số patch từ đầu, và chỉ commit dòng của mình. Phiên khác có thể `git add` cùng lúc: dựng commit bằng một index riêng (`GIT_INDEX_FILE`) |
| Ảnh bóng của người dùng (`afterimage`) đứng trước đối thủ dù `y` nhỏ hơn | Ảnh bóng được vẽ cùng lớp với chủ của nó, không theo `y` của ảnh. Muốn nó đứng ngay sau lưng đối thủ thì giao cho đối thủ: `target.afterimage(màu, tick, { a, i, r, … })` với hình và khung của người dùng (Shadow Sneak của Decidueye) |
| Chiêu bay lên rồi lao xuống nhưng vẫn ở dáng đứng | Engine không đổi dáng trong suốt chiêu (Sky Attack), bảng diễn phải tự chia theo tick |
| Thu nhỏ một sheet vẽ kỹ thì con vật thành cục đen | Viền đen của sheet bị tính thêm một lần nữa khi thu nhỏ. Bóc viền ngoài trước, thu nhỏ, rồi vẽ lại viền dày 1 điểm (`drawing`, `outlined` trong `tools/sprites/braixen-smash.js`) |
| Tia và luồng lửa phải ra từ đầu gậy, không phải từ miệng | Tư thế cầm gậy ghi điểm `tip`; tư thế ngắm có cờ `aims` để điểm `head` cũng là đầu gậy, khi đó tia của engine tự bắn ra từ đó |
| Chiêu diễn theo bảng cứ kẹt ở tư thế đầu (Agility) | Chiêu đó nằm trong patch `30-acted-moves`: các dáng là do patch 30 đặt, và patch 30 ngừng khi thấy dáng đã bị thay. Ghi cả chiêu vào một ô của bảng, chia theo tick: `[{ 0: [...], 14: [...] }]` |
| Tư thế nhìn từ bên không hiện (Sunny Day) | Chiêu cho Pokémon quay mặt ra trước, mà hàng đó là hình PMD. Dùng một tư thế vẽ cho người xem (`viewer`, như `Win`) |
| Chụp 2.5D thấy lửa vây đối thủ đứng lạc cạnh người dùng | Hai con đứng đúng cùng một hàng ngang thì khung 2.5D gắn hình đó nhầm vào thẻ của con kia. Đặt lệch nhau khoảng 14 px rồi chụp |
| Dải lửa mảnh thành một mảng lửa | Đừng cho dải mảnh cháy bằng `pbFlame`. Giữ nét vẽ của dải, thả lửa cháy ở phía sau |
| Chụp chiêu bị treo hẳn lúc tia sắp tắt | `pbFxBeam` lặp mãi khi độ dài hoặc cỡ bằng 0. Tia ngắn hơn vài điểm ảnh thì đừng vẽ |
| Đánh thường chỉ ra vài đòn trong trận thử | Máy chọn đòn khắc hệ đối thủ (thử với hệ Thường thì toàn đòn Giác Đấu). Cho đối thủ một hệ trung tính với mọi đòn rồi mới đếm |
| `Sucker Punch` luôn báo hỏng khi chụp | Nó chỉ trúng khi đối thủ đang ra đòn: cho đối thủ bắt đầu một chiêu trước |
| Lửa của loài có lửa không phải màu cam (Chandelure) | Mảnh cắt đổi sang tím rồi cho cháy bằng `pbFlame: 'purple'`. `pbTfPuffs`, `pbFireBlastBurst` nhận thêm màu. Chỗ lửa cam do engine vẽ (vòng lửa giữ mục tiêu của Fire Spin): cho nó cháy bằng ngọn lửa `ghostly`, nhận màu cam mà vẽ ra tím (`pbChTrap`) |
| Bản shiny có lửa khác màu (Chandelure: thân cam, chiêu vẫn tím) | Cắt thêm atlas `-shiny` chỉ đổi màu các mảnh là lửa (`BURNS`), để mọi màu lửa của mỗi bản vào một bảng (`PB_CH_FIRES`), chọn theo `user.rkShiny`. Chiêu của engine thì bọc lại để đổi cả ngọn lửa, quầng sáng, tia lửa và đèn (`pbChInItsColour`) |
| `chup-chieu.js` chụp ra hình cũ của chiêu | Gọi chiêu bằng mã pool thì công cụ lấy chiêu gốc của engine. Gọi bằng tên chiêu Pokémon đang mang, hoặc dùng `so-chieu.js` |
| Bức tường lửa (Heat Wave) vỡ thành từng cụm khi ghép bằng mảnh của sheet | Xếp các bầu nhiên liệu đứng sát nhau dọc theo cung (`pbChDrawFuel`), lửa sống tự liền thành tường. 2.5D không có lửa sống (`ctx.fuel` trống) thì mới vẽ mảnh |
| Vòng sáng vẽ nét mảnh của sheet phóng to thành các nét đứt | Giữ cỡ gần 1, để các khung của nó tự nở ra |
| Test tư thế báo cánh tay dài thò dưới mặt đất | Đúng là hình vẽ như vậy. Giá trị thứ tư của khoảng cỡ trong `smash-poses.test.js` là mức thấp nhất cho riêng loài đó |
| Chiêu riêng kết thúc sớm mà không báo lỗi gì | Engine nuốt lỗi trong hàm của chiêu (thiếu một hằng số là đủ). So tổng số tick, tick trúng đòn, sát thương và chuỗi dáng với bản của engine (`engine.moveObj(id)`) cho mọi chiêu của loài, đừng chỉ xem ảnh |
| Đá trúng địch nhưng chân chìa ra sau (Double Kick) | Chiêu gốc quay lưng lại rồi đá hậu như Jolteon. Cho nó quay lại mỗi tick bằng `face()`, xong trả lại cả `ang` lẫn `dir` (`pbBzTurnsTo`, patch 62). Đừng lật bằng `sx` âm: hàm vẽ bóng báo lỗi |
| Chiêu của chính loài đó (Close Combat, Stone Edge) mỗi lần đổi dáng một kiểu, bảng diễn theo thứ tự bị lệch | Ghi bảng theo tên dáng của engine: `{ Walk: ..., Kick: [lần 1, lần 2] }` (`pbPkNextAct`, patch 56) |
| Lửa của sheet vẽ nửa trong suốt đè lên thân thành màu xám xanh | Vẽ đậm hẳn hoặc không vẽ. Song sắt của Fire Spin vẽ đậm vẫn thấy con vật qua các khe |
| Mega đứng thẳng trong khi đang lao đi | Hình thay thế (`PB_MT_STAND_INS`) không có dáng bay. Ghép thêm tư thế cùng tên cho Mega từ các khung sheet có vẽ (`BlazeSpin`, `FireRoll`, `BraveDive` trong `MEGA_POSES`, `blaziken-smash.js`) |
| Lửa ở chân của Mega Blaziken lại cháy ở tay | Điểm `foot` tìm theo màu, mà lửa ở cổ tay cùng màu đỏ với bàn chân. Chỉ tìm ở phần dưới tâm thân |
| Mega không theo bảng hiệu ứng riêng của nó | Lúc tiến hoá engine đưa cho Mega đúng danh sách chiêu của bản thường (`Yja`), chỉ thay chiêu nào Mega có bản vẽ riêng. Vì vậy `PB_OWN_LOOKS['0655m']` không bao giờ được đọc: để một bảng cho cả hai, chọn tư thế lúc ra chiêu (`pbDxIsMega`) |
| Chiêu engine vẽ riêng cho loài đó cầm thêm một cây gậy thứ hai | Tư thế của sheet đã có gậy. Chỗ engine vẽ gậy thì hỏi tư thế trước (`pbDxStick`, `edits.js` của patch 64) |
| Chiêu engine phát lại cùng một dáng mỗi tick (Brutal Swing), bảng diễn theo thứ tự trôi hết ngay từ đầu | Ghi bảng theo tên dáng của engine: `{ Hop: {...}, Swing: {...} }`, chia theo tick bên trong |
| Vừa đánh trúng đã về dáng đứng (Dragon Rage, Rock Smash) | Engine cho về Idle ngay lúc đó. Thêm một ô nữa ở cuối bảng: ô đó nhận luôn lần phát Idle cuối cùng |
| Lốc cát quanh Wailord vỡ thành ô vuông to | Mảnh của sheet không vẽ quá 2 lần cỡ gốc. Đối thủ to hơn thì xếp nhiều cơn cạnh nhau (`pbGcWhirl`, patch 65) |
| Chui lên dưới đối thủ khổng lồ thì bị nó che mất | Cho chui lên ở `y` lớn hơn đối thủ một chút (`pbGcDig`) |
| Chụp Spikes, Stealth Rock chỉ thấy đứng im | Ngoài lúc chụp cũng vậy: hai chiêu này chỉ dùng được khi đứng bên sân đối thủ. Dời cả hai con sang nửa sân đó rồi chụp |
| Bản sao sạch để chạy test báo thiếu hình, `Unexpected end of JSON input` | Bản sao có sẵn `anims.json` trong `assets/sprites` và `adventure` nên cả hai thư mục không được nối. Nối riêng từng thứ bên trong hai thư mục đó |
| Đòn hệ Ma không bao giờ ra trong trận thử | Snorlax hệ Thường miễn nhiễm, máy bỏ qua đòn đó. Thử thêm với loài khác |
| Tư thế quay lưng hay quay mặt ra trước có ngọn lửa lạ ở tay (Gengar) | Các hàng đó mượn khung PMD, mà `Strike` của Gengar trong PMD là cú đấm lửa. Xem hàng 0 và 4 của tấm PMD trước khi mượn, rồi thay khung có lửa (`FIERY` trong `gengar-smash.js`) |
| Đánh sát thì đối thủ che mất lưỡi, hoặc đối thủ khổng lồ che cả người đánh | Hai con ngang hàng thì con có `y` lớn hơn được vẽ trước. Cho người đánh đứng thấp hơn đối thủ 2 điểm ngay lúc ra đòn (`pbGgBefore`, patch 66) |
| Đánh liên tiếp nhiều cú thì quầng sáng của cú đánh che mất động tác | Bỏ `fx` ở các cú phụ, chỉ để ở cú cuối (Lick của Gengar) |
| Will-O-Wisp của loài có lửa màu khác | `pbFkWillOWisp` (patch 60) nhận một bảng riêng: số ngọn, độ rộng vòng, màu lửa, hình vẽ (`PB_GG_WISPS`, patch 66) |
| Đòn thường đánh trúng từ rất xa so với cỡ con đó | Bảng đòn thường thiếu `reach` thì lấy 60 px, tầm cánh của Lugia. Con cỡ người đặt 32–40 |
| Tư thế vung có vệt mờ thì thân nhảy khỏi bóng ở đúng khung đó | Điểm giữa thân lấy nhầm mảng màu khác to hơn (đốm vàng trên hàm Mawile, không phải váy). Chỉ rõ điểm đó trên sheet cho khung ấy (`dress` trong `mawile-smash.js`) |
| Hiệu ứng riêng gây sát thương nhiều hơn hoặc ít hơn chiêu gốc | `b.hit` chia phần sát thương cho `move.rkPerUse` nếu chiêu có số đó. Nhân các phần của mình với `move.rkPerUse ?? 1` (Flash Cannon của Mawile) |
| Bảng diễn tư thế lúc đúng lúc lệch | Bảng dạng mảng đếm theo số lần engine gọi `play`, mà số lần này đổi theo khoảng cách ở vài chiêu (Brutal Swing, Payback). Với chúng, viết bảng theo tên tư thế của engine: `{ Hop: …, Swing: … }` |
| Con vật tự dưng làm tư thế của sheet khi đang tung chiêu chưa hề đụng tới | Tên tư thế trùng với tên engine tự gọi (`Stomp`, `Lunge`). Trước khi đặt tên, tìm `"Tên"` và `anims.Tên` trong bản engine đã đóng gói; Absol dùng `PawStomp`, `LongLeap` |
| Hiệu ứng trong `pbMtCloseIn` báo `undefined` | Tham số `fx` của `draw` ở đó là atlas của Mewtwo. Mảnh của mình lấy thẳng từ atlas của mình (`PB_AB_FX.mind`), nhớ xem `ready` trước |
| Hiệu ứng trắng không thấy đâu trong ảnh so chiêu | Sân đầu tiên của `so-chieu.js` là sân tuyết. Chụp thêm ở sân cỏ, và cho mảnh trắng một viền màu một điểm ảnh (`rimmed` trong `absol-smash-fx.js`) |
| Dấu vết của cú đánh bị chớp sáng lúc trúng đòn che mất | `fx: 'spark'` chớp rất to. Dùng `fx: 'normal'`, phóng to dấu vết và cho nó sống lâu hơn cú chớp (Slash của Absol) |
| Chiêu dùng lại `pbTfThrowBlades` chí mạng nhiều hơn chiêu gốc | Hàm đó mặc định `highCrit: true` vì viết cho Razor Wind. Chiêu khác ghi `highCrit: false` trong `blow` (Air Slash của Absol) |
| Loài bay làm tư thế đứng dưới đất mà chân treo lơ lửng | Con đang bay giữ độ cao cả lúc ra đòn. Đặt `f.hoverTarget = -1` suốt tư thế đó để nó đáp xuống (`pbCkAlights`, danh sách `PB_CK_STANDS` ở patch 87); engine tự cho nó bay lại khi xong đòn |
| Tia ở 2.5D bắn ra từ giữa thân, không phải ở mỏ hay miệng | Có từ trước, gặp ở mọi loài: thẻ phẳng của 2.5D không có điểm đầu, `kit.head` trong `src/view3d/moves/kit.js` chỉ ước lượng theo bán kính. Chưa sửa; thấy rõ nhất ở loài đầu vươn xa như Corviknight |
| Quả cầu ở 2.5D bám vào chỗ khác (lửa đuôi) hoặc biến mất lúc giằng co | 2.5D dò quả cầu trong hình vẽ 2D: hình tròn gần thân nhất, rộng 5 đến 96 px kể cả quầng sáng (`focus` trong `src/view3d/moves/arch.js`). Cho hình vẽ của quả cầu `pbBall: () => ({ x, y, r })`, và `pbAside: true` cho hình đi kèm không phải quả cầu. Làm mẫu: Focus Blast trong patch 15 (30/12/2026) |
| Test so sát thương báo Air Slash "0" ở lần xui nhất | Bản hai lưỡi của engine có lúc trượt hẳn. Bỏ qua phép so đó (`MISSES` trong test của Absol và Corviknight) |
| Test nói bản riêng mạnh bằng bản chung, mà đánh thật lại lệch | `compareLooks` chỉ đo ở 90 px trên Slowbro. Tia của engine đẩy mục tiêu ra khỏi tầm nên con ở xa hoặc nhẹ chịu ít hơn; Hyper Beam riêng dồn 38% vào nhịp đầu nên mạnh hơn tới 40% (sửa 31/12/2026: `pbBlHyperBeam`, patch 59). Chép luật tầm của engine thì xem patch 67 có đổi luật đó không: Expanding Force riêng của Mewtwo và Delphox trượt từ 110 px. Đo ở 60, 120, 180 px trên Slowbro, Pikachu, Ribombee, rồi thêm chiêu vào `OWN` của `tests/patches/even-power.test.js` |
| Chiêu nhiều nhịp trúng đủ khi ở gần, hụt dần khi ở xa | Nhịp đầu đẩy lùi đối thủ (khoảng 12 px mỗi nhịp) nên các nhịp sau với không tới. Thêm tên chiêu vào `PB_PUSH_LAST` (patch 67): cả lực đẩy dồn vào nhịp cuối. Đạn hay vòng sóng còn phải bay đủ xa (tầm chiêu 180 px cộng thêm chừng 80) và chiêu phải chờ viên cuối tới nơi mới kết thúc. Dark Pulse, Air Slash, Lava Plume và Pay Day đã sửa vậy cho mọi con (31/12/2026) |
| Ánh sáng hay vật sáng vẽ sau lưng con vật bị xám đi | `b.dimT` làm tối cả lớp `depth`. Vẽ nó ở lớp `top`, đặt cao hơn đầu cho khỏi che thân (mặt trăng của Moonblast, patch 89) |
| Ánh sáng không nổi trên thân trắng | Gom sáng ở bàn tay thay vì quanh thân, và cho thêm mảnh có màu bay ra (chùm sao của Dazzling Gleam, patch 89) |
| Bảng hiệu ứng ở `prelude.js` báo `Cannot access … before initialization` | Các tệp nạp lần lượt, `prelude.js` trước. Hiệu ứng ghi trong bảng phải là `function`, không phải `const` (`pbGvFirePunch`) |
| Chiêu diễn bằng tư thế mới lại kém bản cũ | Thay cái cũ thì phải so từng chiêu trước: `so-chieu.js` ở hai khoảng cách, xa và sát. Chỉ giữ chiêu nào cái mới hơn rõ (trước đó nó đứng im, hoặc ra đòn sớm hay muộn hơn lúc trúng). Groudon và Kyogre nguyên thủy làm 46 chiêu, giữ 16 (patch 90) |
| Tia bắn ra từ miệng há thấp thì trượt đối thủ đứng sát | Con rất to cúi xuống, miệng thò qua đầu đối thủ. Hyper Beam của Groudon nguyên thủy từ 494 còn 67 sát thương. Chiêu dạng tia của loài khổng lồ giữ tư thế ngửa của PMD |
| Hai lệnh chụp ảnh không bao giờ xong | Máy ngủ giữa chừng thì Chrome treo luôn. Bọc lệnh bằng `timeout 100`, dừng rồi chạy lại |

**Hàng của sheet Talonflame không dùng.** Intro và các quả Poké Ball, Damage, Lose, Crouch, Jump, Walk, Stand (engine và PMD đã có), khung lục giác xanh của Protect (engine tự vẽ), đĩa tròn của Defog (patch tự vẽ), các hàng vẽ lặp lại, hình Fletchling và chim khác, tranh cỡ lớn.

**Hàng của sheet Pikachu không dùng.** Intro, Damage, các hàng Stand và Crouch (PMD đã có), các khung vẽ lặp lại, khung bị hỏng của lần thắng thứ hai, tranh cỡ lớn, vệt kéo dài dựng đứng (là vệt nằm ngang xoay đi), ván lướt sóng màu hồng (Surf của engine có ván riêng).

**Hàng của sheet Fennekin không dùng.** Intro và các quả Poké Ball, Damage, Lose, Stand, Crouch, Walk, Run, Jump (engine và PMD đã có), các hàng vẽ lặp lại, tranh cỡ lớn và biểu tượng, các mảnh giống hệt sheet Talonflame (cơn xoáy lửa, luồng lửa ở miệng: dùng thẳng atlas `talonflame-smash`).

**Hàng của sheet Decidueye không dùng.** Intro và các quả Poké Ball, Damage, Lose, Stand, Crouch, Walk, Jump (engine và PMD đã có), các khung sọc mờ một nửa (engine tự làm mờ), các hàng vẽ lặp lại, tranh cỡ lớn, các bộ phận để rời, các màu khác cùng hình Incineroar và Primarina, viên ngọc xanh lá (không rõ là gì), mũi tên vàng, mũi tên hướng trái, cánh cung xanh dương và rễ xanh lá (cùng hình với cái đã dùng, chỉ khác màu hay hướng), cú lao ma có sẵn thân bên trong. Cột sáng xanh lá là Grass Pledge. Lúc đầu nó chỉ thành cột sáng của Grassy Terrain vì Decidueye không có chiêu đó; theo nguyên tắc 3 mới, từ ngày 2026-12-29 nó cũng là chiêu mới Grass Pledge (số liệu lấy theo Water Pledge của engine).

**Hàng của sheet Braixen không dùng.** Intro và các quả Poké Ball, Damage, Lose, Stand, Crouch, Jump, Run thường (engine và PMD đã có), các hàng bám mép, vỡ khiên, đi xe, bơi, các hàng vẽ lặp lại, các màu khác, tranh cỡ lớn, hình đối thủ. Mặt trời nhỏ, ngôi sao viền hồng và ngọn lửa bùng giống hệt sheet Fennekin: dùng thẳng atlas `fennekin-smash`. Cột sáng của Sunny Day engine tự vẽ. Hai dải lửa quấn quanh cán chổi dính liền với thân trên sheet nên patch vẽ lại (`pbBxDrawRibbons`); cột lửa xoắn của Fire Spin cũng vẽ như vậy, vì hình trên sheet kéo to quanh đối thủ lớn thì thành khối vuông, lửa tím dưới chân thì dùng lửa cháy của patch 34.

**Hàng của sheet Delphox không dùng.** Intro và các quả Poké Ball, Damage, Lose, Stand, Crouch, Walk, Run (engine và PMD đã có; các khung đi và chạy còn thiếu tay, vì tay vẽ rời), mũ phù thuỷ (Delphox không đội mũ), các khung Protect vẽ lặp lại, tia mảnh giữ đối thủ của Mega (Psychic của Mega engine đã vẽ riêng với hai ngọn đuốc), các hàng vẽ lặp lại, tranh cỡ lớn. Mặt trời nhỏ, ngôi sao cháy và tấm chắn sáng giống hệt sheet Fennekin, vòng sáng và phi tiêu sáng giống hệt sheet Braixen: dùng thẳng hai atlas đó. Cột lửa phun từ đất chìm mất trong lửa của Blast Burn, nên thành đòn đánh thường `StickPlant`.

**Hàng của sheet Garchomp không dùng.** Stand, bốn khung chạy chậm và Damage (engine và PMD đã có), bóng trắng của Intro và Final Smash, mấy khung bám mép ở "Other moves", khung lao vào tường (chiêu lao dừng ở đối thủ, không dừng ở tường), các hàng vẽ lặp lại, tranh cỡ lớn. Cục đất, tảng đá, lốc cát và vòng gió vẽ dính vào thân thì bóc ra khỏi tư thế, engine vẽ lại từ atlas. Tảng đá của Smash đổi sang xanh sáng cho Stone Edge theo anime, bản nâu gốc dùng cho đòn đánh thường `RockUpper`. Cú lao trên không của sheet (B + trái/phải) chỉ có vòng gió, nên con rồng ánh sáng của Dragon Rush vẽ mới theo tập 759.

**Hàng của sheet Gengar không dùng.** Stand, Running, Damage (engine và PMD đã có), bám tường (Wall jump), Intro, các khung sọc mờ và viền trắng lúc hiện ra (engine tự làm mờ), bóng trắng và bản Mega phóng to gấp đôi trong Final Smash, các hàng vẽ lặp lại, các bản đổi màu thu nhỏ, tranh cỡ lớn. Quả cầu bóng tối cũng không dùng: người dùng chọn giữ Shadow Ball cũ của Gengar (17/12/2026). Vũng bóng tối vẽ nhìn ngang thành một vạch nên patch vẽ lại thành vũng nằm trên sân (`pbGgDrawPool`), đĩa tròn trơn của Final Smash cũng bỏ. Quầng lửa, chất nhờn và tia sáng vẽ dính vào thân thì bóc ra khỏi tư thế; riêng bóng tối quấn quanh vuốt, nắm đấm và cái lưỡi thì giữ lại. Cánh bóng tối nổ dưới đất thử cho Explosion thì chỏi với lửa vàng của engine, nên dùng cho Phantom Force.

**Hàng của sheet Mawile không dùng.** Stand, Walk, bốn khung đầu của Damage (engine và PMD đã có), Intro và các quả Poké Ball, vết cắn trắng (engine tự vẽ dấu va chạm), vệt quét đỏ (chỉ có một khung), các hàng tám hướng ở góc phải (là chính hình PMD), khung Mega duy nhất ở Final Smash (Mega Mawile dùng tấm riêng của nó: có đủ năm hiệu ứng, không diễn tư thế của sheet), hình nhỏ và các bản đổi màu ở góc dưới phải, tranh cỡ lớn. Gió vẽ màu tím thì đổi sang hồng tiên, Flash Cannon vẽ xanh ngọc thì đổi sang bạc theo anime. Iron Head, Crunch, Fire Fang, Sucker Punch và Swords Dance giữ nguyên, vì web đã vẽ chúng cho chính cặp hàm của Mawile.

**Hàng của sheet Absol không dùng.** Stand, Walk, Lose, phần lớn Damage (engine và PMD đã có), Intro và các quả Poké Ball, khung lục giác của Protect (engine tự vẽ), gió xám (cùng hình với gió băng), tia lửa trắng và đỏ, bụi chạy (engine đã có bụi), hàng phi nước đại vẽ theo nét khác, bóng xanh, hình nhỏ đổi màu, tranh cỡ lớn, hình đối thủ. Mega Absol chỉ có một khung ngồi nên dùng tấm riêng của nó, chỉ lấy tư thế thắng trận. 26 khung Mega Absol Z cũng không dùng, vì game đã có tấm riêng chi tiết hơn. Lưỡi cong hồng của Psycho Cut đổi sang xanh da trời cho Air Slash. Night Slash, Psycho Cut, Sucker Punch, Megahorn và Razor Wind giữ nguyên, vì web đã vẽ chúng cho chính Absol.

**Hàng của sheet Corviknight không dùng.** Stand, Walk, các khung quay người cỡ nhỏ (engine và PMD đã có), Intro và các quả Poké Ball, viên tinh thể xanh của khiên (engine tự vẽ khiên), các hàng giống hệt nhau vẽ lại ở bên phải, biểu tượng, hình đối thủ. Lốc xoáy, vòng gió, cú xoay và các lưỡi gió giống từng điểm ảnh với sheet Talonflame: dùng thẳng atlas `talonflame-smash`. Flash Cannon để trắng ánh xanh nhạt, Steel Beam đổi sang trắng tím theo anime, vì sheet vẽ cả hai cùng màu xanh ngọc. Steel Beam là chiêu engine đã có (Registeel), thêm vào danh sách chiêu dựng đội của Corviknight và tốn nửa máu như trong game.

**Hàng của sheet Gardevoir không dùng.** Stand, Crouch, Walk (engine và PMD đã có), Intro và các quả Poké Ball, bóng trắng của B + lên lúc ở trên không và bóng nằm (đã có bóng trắng đứng cho cú dịch chuyển), các hàng giống nhau (túm, Smash, Tilt lật ngược, thân của Tilt lên, các bản vẽ lại ở bên phải), Mega Stone và bóng của Mega (engine có cảnh Mega riêng), nắm đấm xanh dương vẽ dính vào tay (bóc ra, engine vẽ nắm đấm theo màu lửa, băng, điện), Ralts và Kirlia ở Win, hình đối thủ, tranh cỡ lớn. Final Smash của sheet vẽ Mega Gardevoir, nên năm tư thế ở đó thành của Mega. Moonblast, Psyshock và Future Sight web đã vẽ riêng cho Gardevoir, nhưng vẽ lại, vì hai chiêu đầu có ngay trên sheet và hố đen của sheet hợp với chiêu thứ ba; Mystical Fire giữ nguyên, chỉ đổi tư thế.

**Ba sheet Gardevoir thêm sau (31/12/2026).** Sheet thứ hai của XxAlexsmashxX và hai sheet của PurpleShadow738 ("my versions", "wip 2") vẽ lại cùng một Gardevoir, nên tư thế cắt thêm vào đúng bộ `0282s`, hiệu ứng thêm vào đúng atlas cũ. Từ đó có thêm 13 đòn đánh thường (Mega bốn), hiệu ứng riêng cho Shadow Ball, Shadow Sneak, Light Screen, Reflect, Swift, Charge Beam, Dazzling Gleam và Future Sight, và năm chiêu engine đã có mà Gardevoir chưa mang trong danh sách dựng đội: Confusion, Disarming Voice, Disable, Telekinesis, Teleport (game cho nó học đủ cả năm). Bộ mặc định giữ nguyên. Không dùng: Stand, Walk, Jump, Intro và các quả Poké Ball, nét vẽ lúc dịch chuyển (đã có bóng trắng), các hàng túm và lăn lộn, các bản đổi màu, tranh lớn, các hàng vẽ lặp lại, hàng Mega của "my versions" (cùng hình, chỉ thêm bàn chân), thân nằm trong quả cầu (vẽ đĩa tròn trơn quanh tư thế thay cho nó), kim tím và sao bốn cánh, vụ nổ tím và vàng đỏ quanh tay của "wip 2", nắm đấm xanh và cam (engine tự vẽ nắm đấm theo hệ), hình thoi tím, khung cuối của sóng hoa. Vòm sáng hồng của sheet đã thử cho Expanding Force nhưng vòm của engine đẹp hơn, nên chiêu đó chỉ đổi tư thế.

**Hai sheet Gardevoir nữa và một sheet MUGEN (31/12/2026).** "v5.0" và "WIP 3" của PurpleShadow738 được so từng khung với bốn sheet đã dùng: chỉ thêm được vệt lửa theo cú vung tay (`palm.fire`) và cú chống tay bật người (`Handspring`), nên có thêm hai đòn đánh thường. Phần còn lại là khung cũ lệch vài pixel, quả cầu năng lượng tô màu khác, thẻ bài, hình đối thủ. Sheet MUGEN mà PurpleShadow738 đăng lại không dùng: thân cao khoảng 195 px, nét mượt, thu về 30 px thì nhòe, sheet không có hiệu ứng nào, và tác giả gốc chưa rõ là ai. Bốn hình mặc quần áo cũng không dùng.

**Hàng của sheet Typhlosion và Typhlosion Hisui không dùng.** Stand, Crouch, Walk, Sleep và bảng PMD năm hướng (engine và PMD đã có), Intro, các quả Poké Ball và bóng trắng, khung chuyển của Taunt (chỉ lấy lúc cổ tắt lửa, làm dáng kiệt sức của Overheat và Blast Burn), các hàng vẽ lặp lại, các quả cầu và bản đổi màu khác, hình đùa với huấn luyện viên, tranh cỡ lớn. Hai sheet là một bộ hình tô hai bộ màu, nên lửa cắt một lần từ sheet thường; ma trơi, quả cầu bóng tối và vòng lửa tím cắt từ sheet Hisui. Quả cầu lửa xoắn và luồng lửa đặc không hợp với chiêu nào nó đang có, nên thành hai chiêu mới Incinerate và Inferno. Fire Blast giữ hình chữ 大 của anime, không lấy quả cầu lửa.

**Hàng của sheet Zoroark không dùng.** Stand, phần lớn Crouch (engine và PMD đã có), Intro và các quả Poké Ball, các bản đổi màu lúc trúng đòn, hình mẫu Lucario, cú đá ngược soi gương, các hàng vẽ lặp lại (Tilt, Taunt 1, Final Smash), vệt mờ chéo và dọc (xoay vệt mờ nằm ngang bằng `tilt`), khung quay trái, Zorua đi một mình (đã có ở Win và cú cắn thò ra từ bờm), khung nước bắn thứ ba, nửa thân, tranh cỡ lớn, ảnh mẫu Night Daze và Night Slash. Night Daze web đã vẽ riêng cho Zoroark theo phim: giữ nguyên, chỉ đổi tư thế và thêm vòm đêm. Final Smash của sheet là Fury Swipes, engine chưa có, nên thành chiêu mới. Zoroark vốn không mang Thunderbolt và Substitute trong danh sách chiêu dựng đội dù học được: thêm vào, vì sheet vẽ Raikou phóng điện và con búp bê. Sheet "in progress" (dfjoi1x) chỉ có những khung sheet này cũng có.

**Zoroark cải trang (Illusion) thì không có tư thế của sheet.** Trong trận dựng đội nó mang hình, tên và hệ của con cuối đội cho tới khi trúng đòn, nhưng `f.spec.dex` vẫn là `0571`, nên `PB_OWN_LOOKS` và `PB_BASIC_ATTACKS` vẫn tìm thấy nó. Mỗi hình vẽ riêng vì thế đi qua `pbZrOpenly`: đang cải trang thì diễn đúng như engine, để không lộ. Muốn chụp chiêu của chính nó trong trận thật thì phải đánh trúng nó trước; `so-chieu.js` dựng đội một con nên không gặp.

**Biến thành con khác giữa chiêu là một tư thế, không đổi sprite.** `RaikouForm`, `EnteiForm`… nằm trong bộ tư thế của Zoroark, nên cỡ thân, chỗ trúng đòn và lúc bị cắt ngang vẫn là của nó. `pbZrTurns` thêm ánh hồng tím quanh thân trong những khung còn là bóng sáng.

**Xoay hình thì giữ nguyên `f.ang`.** `f.face()` đổi cả hướng nhìn lẫn `f.ang` mà chiêu của engine còn dùng để đi tiếp. Vệt mờ chỉ vẽ nằm ngang, nên `pbZrBlurs` quay mặt sang trái hoặc phải, trả lại `f.ang`, rồi mới nghiêng bằng `f.tilt`.

**Counter đứng thế bằng hình của engine cho tới khi trúng đòn.** Engine giữ nguyên chiêu trong lúc chờ, nên bảng diễn chỉ chạy từ lúc đó.

**Hàng của hai sheet Zeraora không dùng.** Walk, Crouch, Stand và bảng PMD (engine và PMD đã có), Intro và các quả Poké Ball, các hàng vẽ lặp lại hoặc soi gương (hai sheet trùng nhau nhiều hàng), các đầu vẽ rời, tranh cỡ lớn, vệt mờ chéo (xoay vệt mờ nằm ngang bằng `tilt`). Hai vòng cung sét úp và ngửa nằm cạnh thân lúc nhảy và lúc giậm xuống, nên dùng cho Bounce và đòn thường AirStomps. Không làm chiêu mới Supercell Slam từ hai vòng cung đó: không tìm được bản game nào cho Zeraora học chiêu này. Final Smash là Plasma Fists. Fury Swipes thì Zeraora học được, dùng lại chiêu của Zoroark với móng của nó (`PB_ZR_SWIPES`).

**Điện của mỗi loài một màu.** Sét của Pikachu vàng, của Zeraora trắng viền xanh nhạt như trong phim. Các hàm vẽ sét ở patch 56 nhận bảng màu (`PB_PK_YELLOW`, `PB_ZE_BLUE`), và cú trúng đòn có `fx: 'blueelec'` bên cạnh `'elec'` của engine: quên nó thì hình xanh mà tia nổ lúc trúng vẫn vàng. Chiêu nào vẫn để engine vẽ thì đổi màu ngay lúc vẽ bằng `pbZeInBlue` (`95-zeraora-moves/blue-ink.js`): chiêu chạy y nguyên, chỉ màu vàng thành xanh. Hiệu ứng riêng của 2.5D đọc hàm đổi màu ở `pbTint` của hiệu ứng (`src/view3d/moves/space.js`), nên loài khác chỉ cần gán `pbTint` là đủ. Phần đổi màu dùng chung là `pbRecolouring(hàm đổi màu)` ở `recolour.js` cùng thư mục: Ivy Cudgel của Ogerpon lấy màu mặt nạ bằng nó (patch 128).

**Quả cầu sét to thì vẽ dưới thân.** Vẽ ở lớp `top` là che mất Pokémon đang ra đòn. `pbZeBallBursts` vẽ quả cầu dưới mọi con (`PB_ZE_UNDER`), thêm một lớp mờ ở trên để thấy tia sét phủ lên thân. Đừng dùng lớp `ground` cho chiêu đã có hiệu ứng riêng ở 2.5D: 2.5D ẩn hình 2D của những chiêu đó nhưng chừa lớp `ground` và những hình lớp `depth` nằm sát sau lưng con đang đánh (`y` cách nó không quá 1), nên hai hiệu ứng chồng lên nhau. Quả cầu của Wild Charge vì vậy lùi ra 1,5.

**Luồng điện quanh người theo patch 92, nhưng bớt cho con nhỏ.** Số tia và độ dài của Zekrom đặt lên Zeraora là che kín thân: chỉ để hai tia ngắn, và tia đánh xuống đất chỉ vẽ phía sau (`aura.js`).

**Tìm mắt bằng tròng mắt, không bằng màu trắng.** Mắt trắng của Zeraora có nhiều sắc trắng khác nhau, lại giống màu răng và tia sáng: lấy điểm trắng có tròng xanh ngay bên cạnh. Khung nhắm mắt hay quay lưng thì ghi toạ độ miệng bằng tay.

**Hàng của sheet Lucario không dùng.** Stand, Crouch, Walk (engine và PMD đã có), các bản vẽ lại trên không của hàng B, khung chụp X-quang và khung sao, khung đóng băng lúc trúng đòn, các hàng lặp lại ở bên phải, Lose, tranh cỡ lớn. Sheet chỉ vẽ thân, không vẽ hiệu ứng, còn engine đã vẽ riêng cho Lucario phần lớn chiêu của nó. Vì vậy không có hình vẽ mới nào: cả 73 chiêu (trừ Sleep Talk) giữ nguyên hiệu ứng, chỉ diễn bằng dáng của sheet.

**Chiêu có hai bản vẽ.** Bảng `S5e` của engine cho Lucario (và Pikachu, Charizard, Snorlax…) hai bản vẽ của vài chiêu, mỗi lần dùng chọn ngẫu nhiên. Đặt `globalThis.RK_ALT_FORCE` là `'old'` hoặc `'new'` để xem từng bản. Trong một bản lại có thể có nhiều cách đánh (`r5`: Close Combat đánh dồn hoặc vật một cái, Bone Rush đánh dồn hoặc nhảy bổ): đổi số hạt giống của trận để gặp đủ. Cách đánh khác nhau mà vào cùng một dáng thì phân biệt bằng nhịp: đòn dồn đổi dáng sau 9 nhịp, nên phần từ nhịp 10 trở đi chỉ cú vật mới tới (`PB_LC_ACTS`).

**Chiêu mà patch 30 diễn theo nhịp thì bảng dáng cũng ghi theo nhịp.** Agility và Follow Me có `opening` ở `30-acted-moves/moves.js`: engine không đổi dáng giữa chừng nữa, nên phần thứ hai của danh sách tới lúc chiêu gần xong mới chạy.

**Quả cầu to thì giữ trước hai lòng bàn tay, đừng để ở hông.** Ở hông chỉ hợp với quả cầu nhỏ (Shadow Ball). Aura Sphere, Flash Cannon, Focus Blast, Water Pulse và Hyper Beam lớn dần tới che cả thân. Chỗ đặt quả cầu tuỳ chiêu: điểm giữa hai tay (`rh`, `lh`) hoặc miệng (`head`), nên khung nào tung chiêu thì cả ba điểm đều đặt ở lòng bàn tay (`paws(…, true)`).

**Vệt mờ của bản shiny phải lệch thân một chút màu.** Vệt trùng đúng màu thân thì bị đo thành thân, và test cỡ báo khung phình ra.

**Chụp ảnh thì phải tắt đỡ đòn của đối thủ.** Con đứng yên vẫn tự đỡ (`noAutoGuard`), hình bị che và sát thương còn một phần ba. `so-chieu.js` và `chup-chieu.js` đã tắt sẵn. Trong `chup-chieu.js` phải gọi chiêu bằng tên (Pokémon mang chiêu đó trong trận) thì mới ra hình vẽ riêng; gọi bằng mã chiêu là ra hình gốc của engine.

**Dáng cuộn tròn dùng hình nhìn ngang cho cả tám hướng.** Cuộn tròn thì nhìn từ phía nào cũng như nhau, còn Tumble của PMD ở hướng quay mặt ra là một con nằm ngửa (Rollout, Gyro Ball trông như bị ngã).

**Hàng của sheet Iron Valiant không dùng.** Walk (PMD đã có), hàng đánh ra sau lưng trên không, hai hàng Up air và Psycho Cut, Final Smash và các hàng ở bên phải (vẽ lặp lại), nắm đấm sáng của Close Combat và luồng sáng của Spirit Break, vương miện và tinh thể Terastal (trò chơi không có Terastal), cột sáng lúc ra sân và các quả Poké Ball (trận đấu có cảnh ra sân riêng), các phần thân và đầu vẽ rời, các Pokémon khác trong hàng mẫu.

**Chiêu engine đã vẽ riêng cho chính con đó thì để nguyên.** Spirit Break, Close Combat và Psycho Cut của Iron Valiant có sẵn lưỡi kiếm sáng vẽ lên hai tay của hình PMD. Diễn bằng dáng của sheet (tay cầm sẵn một lưỡi kiếm) là thấy hai bộ kiếm chồng lên nhau.

**Hiệu ứng thêm vào chiêu của engine thì chờ lúc trúng.** Nhịp trúng của Throat Chop, Liquidation và Low Kick tuỳ đối thủ đứng gần hay xa, nên hiệu ứng ghi theo nhịp cố định thì nổ sớm hoặc muộn. `pbIvAtBlow` vẽ đúng lúc đối thủ mất máu.

**Protect mới phải đứng lâu bằng bản gốc.** Đếm số nhịp `user.protecting` bật, so với chiêu của engine (`iron-valiant-moves.test.js`): dựng vòm chậm hơn vài nhịp là che chắn lâu hơn, tức là mạnh hơn.

**Con mang vũ khí to hơn người thì canh giữa theo thân, không theo cả hình.** Búa của Tinkaton lớn hơn nó, vung sang bên nào là trọng tâm cả hình lệch sang bên đó, và nó nhảy qua nhảy lại khi đánh. `tinkaton-smash.js` lấy trọng tâm của riêng cô bé (tóc, mặt, chân) cho mọi dáng.

**Điểm bàn tay đặt vào giữa vũ khí.** Engine vẽ băng của Ice Hammer, ánh sáng gom lực và vuốt lên hai điểm `lh` và `rh`. Để theo phần nhô ra phía trước thì băng phủ hai đầu người; đặt cả hai vào giữa đầu búa thì băng bọc đúng cây búa. Rock Smash và Slam gom lực trên điểm đầu (`head`), nên lúc Tinkaton giơ búa lấy đà điểm đó cũng dời sang búa, ánh sáng khỏi che mặt nó.

**Đặt cạnh bản cũ rồi mới thay.** Đám mây ẩu đả có sao, tim và kẹo của sheet Tinkaton trùng với của Mawile. Thử cho Play Rough của nó thì chớp trắng lúc trúng che gần hết cảnh, còn bản web vẽ riêng (mây hồng, thấy rõ nó vung búa) dễ xem hơn, nên giữ bản web.

**Phim thử một chọi một không có Stealth Rock.** Đối thủ chỉ có một con thì luật của game cho chiêu này trượt, và phim chỉ thấy nó đứng 20 nhịp. Không phải lỗi của dáng.

**Hàng của sheet Tinkaton không dùng.** Walk (PMD đã có), các hàng ở bên phải (vẽ lặp lại, hoặc không cầm búa), vương miện và tinh thể Terastal cùng con dao phay (trò chơi không có Terastal), bóng trắng và các quả Poké Ball (trận đấu có cảnh ra sân riêng), hình lớn và các bản đổi màu ở góc dưới, đám mây ẩu đả (Play Rough giữ bản của web). Dáng vung búa nặng không dùng cho Gigaton Hammer: engine đã vẽ chiêu đó riêng cho Tinkaton, bám theo búa của hình PMD từng khung; sheet chỉ thêm gió dưới chân và khói lúc búa đập xuống.

**Xem con đó dùng chiêu trong anime trước khi vẽ theo sheet.** Scolipede của Roxie phun Toxic thành một luồng tím có vòng sáng bao quanh, Sludge Bomb là quả bùn **nâu**, và Rock Tomb bắt đầu bằng quả cầu trắng tụ giữa hai đầu sừng. Sheet chỉ có luồng độc và quả bùn tím, nên màu bùn đổi lúc cắt, vòng sáng và quả cầu vẽ thêm bằng code.

**Điểm bàn tay của con không có tay.** Scolipede đánh bằng sừng và đuôi: `rh` và `lh` đặt ở đầu sừng, ở dáng quật đuôi thì đặt ở chót đuôi. Nhờ vậy lưỡi kiếm sáng của Cut, mũi giáo tím của Poison Jab và ánh thép của Iron Tail tự nằm đúng chỗ. Ánh sáng của Megahorn bám theo điểm đầu, nên riêng dáng sừng sáng (`LitHorns`) điểm đầu cũng dời lên sừng; các dáng khác để ở miệng cho chiêu phun.

**Màu vệt vung trùng màu thân thì giới hạn vùng tìm vệt.** Vệt sừng của Scolipede dùng đúng hai màu của cổ nó, không có viền đen ngăn ở giữa, nên vệt loang vào cổ. Ghi thêm vùng của vệt cho từng khung (`within` trong `scolipede-smash.js`).

**Đá của engine dùng lại được.** `edits.js` của patch 102 đưa hàm vẽ đá của engine vào Rock Tomb, tô đúng màu bức tường đá còn đứng lại sau chiêu (patch 57), nên đá rơi và tường là một chất liệu.

**Chiêu engine có hai kiểu thì giữ đủ hai kiểu.** Sludge Bomb của engine bốc thăm giữa một quả to (đủ sức) và ba quả nhỏ (mỗi quả 45 %, thường chỉ một quả trúng). Lúc đầu Scolipede luôn ném quả to nên mạnh hơn mọi con khác dùng chiêu này; test so với engine bắt được. `edits.js` đưa hàm bốc thăm (`pickVariant`) vào, mỗi kiểu dùng đúng số của engine.

**Phim thử thì Spikes và Toxic Spikes trượt.** Hai chiêu này chỉ dùng được khi đứng ở nửa sân của đối thủ ("GO TO THE FOE'S SIDE!"), phải dời cả hai con sang đó rồi mới quay.

**Hàng của sheet Scolipede không dùng.** Stand, Walk và Crouch (engine và PMD đã có), hai vết chém của X-Scissor (chữ X của engine đầy hơn), hàng Poison Sting và Smart Strike (cùng dáng với `LowThrust`; engine không có hai chiêu này), tia sáng của Mega Scolipede và chính Mega Scolipede (trò chơi không có), cú húc lên trời (tia nổ che kín thân), dáng bẹp trong Taunt, khiên lục giác (giống hệt của Iron Valiant, dùng lại `pbIvProtect`), Venipede đi kèm, các dáng bị đốt, dính mực, buộc bóng, và các hàng vẽ lặp lại.

**Bảng tư thế ghi theo tên động tác thật.** `pbZrActing` nhận danh sách (mỗi mục một lần engine đổi động tác) hoặc bảng theo tên. Tên phải là `user.anim` lúc chạy, không phải tên trong code: engine gọi 'Twirl' thì tên thật là 'Rotate', gọi 'Strike' thì là 'Attack'. Ghi sai tên thì con đó đứng nguyên một dáng. Ba trường hợp gặp ở Lopunny:

- Chiêu cứ đặt lại Idle mỗi tick (Brutal Swing): dùng bảng theo tên, danh sách sẽ bị đếm lố.
- Chiêu chỉ đổi động tác khi `user.anim` còn là tên cũ (Agility): không bao giờ đổi nữa, nên xếp cả chiêu vào một mục và chia theo tick.
- Mirror Coat và Counter: luật xếp hạng tự cho đứng chờ, dáng riêng chỉ chạy sau khi đã đỡ được đòn. Không phải lỗi.

**Chiêu đứng quay mặt ra trước thì xoay ngang.** Sheet chỉ có dáng nhìn ngang. Sunny Day của engine cho đứng quay mặt về người xem nên hiện hình PMD; thêm `pbLpTurns` ở tick 1 là xoay về phía đối thủ.

**`dai-phim.js` chỉ quay cách diễn của engine.** Muốn xem hình riêng của con đó thì dùng `so-chieu.js`, hoặc cho nó mang chiêu đó trong đội rồi gọi chiêu trong `user.moves`.

**Con có Mega mà sheet chỉ vẽ vài dáng Mega.** Sheet Lopunny có đúng hai dáng của Mega (chuỗi đá và thế thủ): cắt vào `0428ms`, dùng cho Close Combat, Double Kick và đòn thường. Chiêu khác của Mega vẫn diễn bằng hình sẵn có; hai chiêu trái tim mượn động tác `Appeal` của nó.

**Chiêu cuối cùng trong bài kiểm tra là chiêu tự ngất.** Healing Wish làm Lopunny ngất, chiêu thử ngay sau đó bị báo là không kết thúc.

**Hàng của hai sheet Lopunny không dùng.** Hai sheet vẽ cùng những dáng đó theo thứ tự khác, nên mọi dáng cắt từ sheet "my version", sheet kia chỉ lấy các trái tim. Bỏ: Stand, Walk và chạy chậm (PMD đã có), màn ra sân với Poké Ball và các bóng trắng, tranh lớn, bản đổi màu, hình Cinderace và Gardevoir đi kèm, đầu rời, lửa trên nắm tay (engine tự vẽ), và các hàng vẽ lặp lại.

**Con có tên ở cả hai danh sách thì danh sách xếp hạng thắng.** Meowscarada có trong `public/roster.json` lẫn `public/adventure/species.json`, và trò chơi dùng bản xếp hạng. Vì vậy chiêu mới thêm vào `roster.json`, bảng khung hình ghi vào `public/assets/sprites/anims.json` (đưa tên bảng vào `writeLooks`). Ghi nhầm sang bảng Adventure thì engine không thấy dáng nào và mọi chiêu riêng kết thúc ngay từ nhịp 0. Bể chiêu của hai danh sách cũng khác nhau: Knock Off, Play Rough và U-turn của bản xếp hạng do web vẽ riêng, nên phải liệt kê động tác của đúng bản đó.

**Chiêu web vẽ riêng gọi lại động tác mỗi nhịp.** Danh sách sẽ bị đếm lố; dùng bảng theo tên động tác (`Charge`, `Hop`, `Attack`…).

**Anime trước, sheet sau.** Sheet vẽ Magical Leaf là vài chiếc lá bay quanh người; Meowscarada của Liko phun cả một dòng lá sáng từ bàn tay. Tia Tera Blast của sheet màu ngọc lam, đổi thành xanh lá vì hệ Tera của nó là Cỏ.

**Hàng của sheet Meowscarada không dùng.** Stand và Walk (PMD đã có), các dáng bị đánh văng và nằm bẹp (lúc bị đánh dùng hình PMD), hạt giống nảy mầm (engine tự vẽ hạt của Leech Seed), chớp sáng cạnh tia Tera, búp bê chibi, màn ra sân với Poké Ball và các bóng trắng, các Pokémon vẽ kèm, bản đổi màu, và các hàng vẽ lặp lại.

**Con đã có đòn ở patch 96 thì gỡ đòn cũ.** Incineroar đánh tay chân bằng hình PMD ở `96-brawlers/prelude.js`; có đòn theo sheet rồi thì mục của nó ở đó thành thừa, xoá đi. Nó vẫn còn trong danh sách biết chụp và ném của `bout.js`.

**Dáng quật ngửa dùng cho cú ném.** Không chiêu nào của Incineroar là quật ngửa (Submission không có trong bể chiêu), nhưng giao đấu tay đôi có lúc nó chụp được đối thủ. Đòn cơ bản nhận thêm `throws(b, f, foe, from)`: có thì cú ném diễn theo cách của con đó, sát thương vẫn là `pbThrowBlow`.

**Anime trước, sheet sau (Incineroar của Kukui).** Darkest Lariat trong anime là một con quay đỏ dưới đĩa lửa rộng, nên thân lúc quay vẽ bằng code, sheet chỉ cho lúc lấy đà và lúc dừng. Cross Chop thêm chữ thập vàng, Throat Chop thêm lửa hồng tím ở tay giơ cao, Revenge thêm nắm đấm cháy cam.

**Lửa phun từ thắt lưng.** Điểm `head` của `BeltBlast` và `BeltWinds` đặt ở thắt lưng, nên Flamethrower, Fire Blast, Heat Wave và Overheat của engine tự phun ra từ đó.

**Hàng của sheet Incineroar không dùng.** Stand, Walk và Lose (PMD đã có), màn ra sân với Poké Ball và các bóng trắng (trận đấu có cảnh ra sân riêng), cả sàn đấu dây nhìn ngang (sân nhìn từ trên xuống; chỉ lấy cọc và dây cho Take Down), các Pokémon vẽ kèm, tranh lớn, bản đổi màu, và các hàng vẽ lặp lại.

**Đuôi trên sheet khác màu trên hình PMD.** Đuôi Luxray trên sheet xám như thân, trên hình PMD thì đen. `luxray-smash.js` tìm ngôi sao vàng ở chót đuôi rồi tô đen phần nối ngôi sao với thân, trước khi thu nhỏ.

**Màu điện của Luxray.** Trong anime Spark và Shock Wave của nó màu xanh nhạt, các chiêu điện khác màu vàng. Sheet cũng có cả hai màu. `PB_LX_YELLOW` và `PB_LX_BLUE` là hai bộ màu đưa vào các hàm vẽ điện của Pikachu và Zeraora.

**Dùng lại chiêu điện có sẵn.** Thunderbolt, Thunder, Discharge (patch 56) và Thunder Wave (patch 95) nhận thêm một tham số cuối: màu, tư thế, chỗ điện bắn ra. Con hệ Điện sau chỉ cần viết tham số đó.

**Cầu tích điện đi theo tư thế.** Engine đặt cầu trước mũi hay mõm đang chìa ra xa nhất. Ở tư thế hai chân trước duỗi dài (`Skids`), nó tưởng chân là mõm nên cầu tụt xuống thấp: Charge Beam dùng `Braces`. Hyper Beam ghi chỗ đặt cầu một lần, nên tư thế lúc nạp không được cúi đầu xuống.

**Hàng của sheet Luxray không dùng.** Màn ra sân với Poké Ball (trận đấu có cảnh ra sân riêng), Stand, Walk và Sleep (PMD đã có), nhảy và bám tường, bơi, ngồi xe, bám mép sàn (sân nhìn từ trên xuống), tinh thể băng của Ice Fang và các ngôi sao vàng của Charge Beam (engine vẽ hai chiêu này đẹp hơn), mây giông với cột sét (cùng hình với sheet Mewtwo, Thunder đã dùng), tia sét vàng của Final Smash, bụi, bản đổi màu, và các hàng vẽ lặp lại.

**Vệt cào to hơn thân thì bị cắt nhầm.** `cutPose` giữ hình liền khối lớn nhất. Ở vài khung của Purrloin, vệt đuôi quất lớn hơn cả con mèo, nên thân bị bỏ đi. `purrloin-smash.js` cân từng khối: một điểm viền đen nặng 100, điểm khác nặng 1, khối nặng nhất là thân.

**Hình mảng phẳng trên sheet phải tô thêm.** Bàn tay hồng của Fake Out trên sheet chỉ có một màu, phóng lên cạnh đối thủ thì trông thô. `purrloin-smash-fx.js` thêm viền sẫm, mặt sáng phía trên và mặt tối phía dưới.

**Dùng lại chiêu của con khác.** Play Rough của Mawile (patch 71), Taunt của Gengar (patch 66), Fury Swipes của Zoroark (patch 93) nhận thêm một bảng tư thế (`PB_MW_ROMP`, `gloats`, `PB_ZR_SWIPES`); Charm và Attract lấy của Lopunny (patch 103). Con sau chỉ cần viết bảng của nó. Loài không có tư thế của Zoroark (Meowth, Persian, Sneasel, …) dùng `PB_ZR_OTHERS_SWIPES`: cào ở dáng Attack, vết cào trắng.

**Chiêu gọi bạn.** Assist của Purrloin gọi một đồng đội còn sức trong đội mình (`pbPlMate`): con đó nhảy qua đầu Purrloin, chạy tới đánh bằng hệ đầu tiên của nó, rồi lui. Con được vẽ là một bản sao, con trên ghế dự bị không đổi gì. Khi không còn đồng đội nào thì hai con trên sheet tới thay: Meowth (cào, hệ Thường) hoặc Oshawott (nước, hệ Nước). Thief chỉ lấy vật phẩm khi trận bật vật phẩm, và nhờ `pbAbSteals` của patch 107.

**Fake Out trong test.** Chiêu này chỉ dùng được trong 5 giây đầu sau khi ra sân, nên test phải cho nó đánh trước tiên.

**Hàng của sheet Purrloin không dùng.** Stand, Walk và các khung xoay người (PMD đã có), Intro với Poké Ball (trận đấu có cảnh ra sân riêng), Lose, phần lớn Damage (chỉ lấy lúc lảo đảo và lộn vòng), hình tan thành chấm của B + Left/Right và Final Smash (engine tự làm mờ khi lướt), thanh HP của Meowth và Oshawott (hai con chỉ ra đánh một đòn), hai ngôi sao vàng ở hàng Up Tilt, ba tranh lớn của người khác vẽ, và các hàng vẽ lặp lại hoặc đổi màu.

**Sheet vẽ con vật nhỏ hơn hình PMD.** Snorlax trên sheet chỉ cỡ hai phần ba hình PMD, nên tư thế phải phóng to 1,35 lần. `snorlax-smash.js` bỏ viền đen trước khi phóng rồi để bước đóng gói vẽ lại viền dày một điểm ảnh. Hai răng nanh, mỗi cái một điểm ảnh, phóng lên thành đốm trắng trên mặt nên bỏ, như hình PMD.

**Dáng cuộn tròn thì mọi hướng như nhau.** `Tumble` (xoáy tròn khi lăn) không khai `pmd`: tám hướng dùng chung một hình. Khai `pmd` thì lúc quay lưng nó hiện dáng đứng giữa cú lăn.

**Bụi bắn lên có chân phẳng.** Trên sheet, bụi mọc từ sàn nhìn ngang nên chân là một đường thẳng, phóng to thấy như bị cắt. `bend` trong `snorlax-smash-fx.js` uốn chân bụi thành nửa vòng ôm trước thân.

**Chỉ thay hình, giữ nguyên chiêu.** Yawn chạy đúng bản của engine; chỉ hàm vẽ đầu tiên của nó được đổi thành bong bóng hồng như trong anime (`pbSxYawn`). Chiêu có hàm vẽ gọn một chỗ thì làm cách này, khỏi viết lại luật.

**Chiêu engine vẽ riêng cho Snorlax.** High Horsepower có cú giậm kiểu sumo vẽ cho chính Snorlax: giữ nguyên. Belly Drum có vòng xoáy nằm đúng trên bụng của hình PMD: giữ nguyên.

**Chiêu mới: Pulverizing Pancake.** Hình Snorlax khổng lồ nhìn từ dưới lên ở Final Smash là cảnh của chiêu Z riêng của nó trong anime. Chiêu có trong bể chiêu của trang dựng đội, không nằm trong bốn chiêu mặc định. Sức mạnh 210 như trong game, hồi 21 giây: lâu hơn Giga Impact theo đúng tỉ lệ mạnh hơn.

**Ba chiêu Snorlax dùng trong anime: Mega Punch, Mega Kick, Snore** (`punch-kick-snore.js`). Mega Punch và Snore engine chưa có; Mega Kick của engine vẽ hẳn thân và chân lò xo của Hitmonlee, nên Snorlax có bản riêng. Snore chỉ dùng được khi đang ngủ: lúc ngủ nó tự dùng khi đối thủ ở trong tầm (`pbAsleepMove` chọn giữa Snore và Sleep Talk). `set-defaults.js` tự thêm chiêu mới vào bể chiêu của loài nào từng dùng nó nhiều trong anime (ở đây là Slowbro với Mega Punch), nên chiêu mới phải khai tư thế thay thế trong `PB_MT_STAND_INS`; `tests/species/shared-moves.test.js` bắt lỗi nếu quên.

**Khi trang cho nhiều loài thêm một chiêu** (01/01/2027: Mega Kick và Scorching Sands, id `rkW3:…`), con nào đã nâng cấp cũng cần một dòng cho chiêu đó trong bảng tư thế của nó, không thì nó đứng dáng PMD. Mega Kick của các loài khác dùng bản của Snorlax (`pbSxKickForOthers`), vì bản của trang giữ cú đá chân lò xo của Hitmonlee nên đá hụt. Chiêu này giữ tư thế từng tick, nên bảng phải ghi theo tên động tác (`Charge`, `Walk`, cú đá), không ghi theo danh sách.

**Hàng của sheet Snorlax không dùng.** Màn ra sân với Poké Ball và bóng trắng (trận đấu có cảnh ra sân riêng), Stand và Walk (PMD đã có), dãy Snorlax lớn gấp đôi nhìn thẳng ở Final Smash (chỉ có mặt trước, đứng cạnh hình nhỏ thì như phình to), tranh lớn đầu sheet, hình kiểu PMD chép kèm, và các hàng vẽ lặp lại.

**Con vật rất nhỏ.** Eevee cao 0,3 m nên hiệu ứng theo cỡ thân thì gần như không thấy. Thứ dính vào thân dùng `pbEvSize` (theo thân), thứ rời thân bay đi dùng `pbEvShotSize` (không nhỏ hơn cỡ của một con bình thường).

**Ngôi sao của Eevee được đổi sang vàng ấm.** Trên sheet nó màu vàng chanh, viền đen, kèm nét trắng nguệch ngoạc. `eevee-smash-fx.js` đổi màu theo anime và bỏ nét trắng; vệt sao nhỏ dần phía sau do chiêu Swift vẽ. Sao chổi của Take Down có tua nhọn, nên chỉ in mờ trên luồng sáng vàng mềm của Snorlax (`pbSxFire`, chỉ dùng khi đang chạy: đứng yên thì hình bị cắt vuông).

**Hai chiêu mới của Eevee: Extreme Evoboost và Last Resort** (`last-moves.js`). Tám dạng tiến hoá vẽ trên sheet đứng quanh Eevee như trong anime (EP1008), rồi mọi chỉ số tăng 2 bậc. Chiêu tăng chỉ số phải có tên trong hai danh sách của engine (`edits.js`), nếu không máy không biết dùng và luật "hai lần mỗi lượt ra sân" không tính tới; chiêu Z thì thêm vào danh sách một lần. Luật này chỉ chạy qua `stepRanked`, không chạy khi test gọi `b.step`. Last Resort chỉ dùng được khi đã dùng hết các chiêu còn lại từ lúc ra sân (`finisher`, máy và người chơi đều theo), như trong game.

**Ba chiêu nữa của Eevee, theo anime: Baby-Doll Eyes, Helping Hand, Copycat** (`helping-moves.js`). Helping Hand cộng 50% cho đòn kế tiếp của đồng đội, giữ 8 giây (`pbHelp`, nhân vào sát thương ở `pbEvHelps`); đấu đơn thì báo hỏng và máy không bao giờ chọn, nên không nằm trong chiêu mặc định. Copycat dùng lại chiêu cuối của đối thủ, trừ những chiêu game cấm (danh sách ở đầu phần Copycat). Chiêu có hiệu ứng riêng thì mang theo bản chung ở `pbCommon` (`pbWithOwnLooks`, patch 54): con chép chiêu dùng bản chung, vì nó không có tư thế trên sheet của chủ chiêu. Mirror Move của engine cũng lấy bản chung như vậy.

**Hàng của sheet Eevee không dùng.** Màn ra sân với Poké Ball (trận đấu có cảnh ra sân riêng), Stand, Walk và Lose (PMD đã có), vòng ngắm đỏ của đòn trên không, bóng của Shadow Ball (bản của engine giống anime hơn), nét đỏ của tiếng hét, viền đỏ ở B + Down (dáng thì dùng cho Last Resort, ánh sáng vẽ vàng như anime), tinh thể đỡ đòn và khung né mờ (của riêng Smash), lông vũ và khung nhạt màu ở B + Up (trong anime Eevee không có chiêu nào như vậy), chấm lấp lánh ở đuôi (engine tự vẽ), các đầu nhỏ, hai tranh lớn của người khác vẽ, và bản đổi màu.

**Snivy cũng tí hon như Eevee.** `pbSvSize` cho hiệu ứng cỡ của một Pokémon bình thường; dây leo, đuôi và chỗ hiệu ứng bám vào thân vẫn theo cỡ thân (`user.scale`).

**Dây leo vẽ bằng nét, không cắt từ sheet.** Dây trên sheet dài cố định. `pbSvVineLine` và `pbSvDrawVine` (patch 113) vẽ dây từ vai tới đúng chỗ đối thủ đứng, cong và dày tuỳ ý, màu lấy theo thân (Shiny xanh lam hơn).

**Con khác dùng lại Vine Whip của Snivy.** Servine, Serperior và các dòng Bulbasaur (cả Mega Venusaur), Chikorita, Bellsprout, Tangela đã dùng. Thêm một con thì thêm một dòng vào `PB_SV_VINES` (dây mọc từ chỗ nào trên thân, màu gì, tính bằng px của sprite) và một dòng `PB_OWN_LOOKS`, rồi quay đủ tám hướng. Không ghi màu thì dây lấy màu thân (Tangela, Tangrowth; Shiny và Altcolor tự đổi theo). Con không có tư thế của sheet thì đứng Charge rồi Shoot; Shoot của Bayleef và Meganium ngoái hẳn đầu ra sau, nên `throws` ghi khung nào ngẩng lấy đà, khung nào vung tới. Dạng có tranh nét mịn hơn (Mega Meganium, Mega Victreebel) cần dòng riêng theo mã đầy đủ, với `fine` là số pixel của nó bằng một pixel thường; thiếu nó thì dây mảnh như sợi chỉ. Khi quay hướng lên và xuống, quay cả góc hơi lệch trái, không chỉ đúng 90°. Vine Whip gốc còn có cú chống dây nhảy qua đòn bắn xa của đối thủ (`runVault`): bản riêng phải gọi lại nó bằng `plain()`, nếu không là mất; `tests/patches/shared-vines.test.js` thử cả cú này.

**Leaf Storm bắn từ đuôi.** Servine và Serperior quay lưng lại, đuôi hướng về đối thủ như Snivy. Chỗ lá đuôi của từng hướng ghi trong `PB_SV_STORM_TAILS`.

**Giữ hình 2D ở 2.5D.** Vine Whip của mọi loài và Leaf Storm có bản riêng thì khung 2.5D hiện đúng hình 2D, không dùng hiệu ứng 3D cũ (`keep` trong `famB.js`, `flatIfOwn` trong `arch.js`). Chiêu khác có bản riêng mà hiệu ứng 2.5D cũ trông lệch thì bọc bằng `flatIfOwn` (cho mọi loài có bản riêng), hoặc đặt `drawnFlat` cho bản riêng của một loài.

**Lá nhỏ thì dùng lá vẽ sẵn của engine.** Bốn chiếc lá cong trên sheet thu nhỏ lại trông như nút thắt. Lá sáng của anime vẽ bằng `pbMcDrawSliver` với màu `PB_MC_LEAF` (patch 106).

**Vòng quấn lấy màu thân.** Wrap là chiêu mới, dùng `pbBind` (patch 11) với hai tham số thêm: màu vòng quấn, và có vươn tới từ xa hay phải chạy lại. Snivy quấn bằng dây leo; Ekans, Arbok, Lickitung, Lickilicky và Seviper quấn bằng thân hoặc lưỡi, màu lấy từ chính hình của chúng (`pbBodyColour`). `spec.color` chỉ là màu của hệ, đừng dùng cho việc này.

**Leaf Storm làm giảm Sp. Atk.** Bản của Serperior tăng Sp. Atk cho bất cứ ai dùng, vì viết cho đặc tính Contrary của nó. Giờ Snivy và Servine giảm hai bậc như thẻ chiêu ghi, Serperior vẫn tăng.

**Hàng của sheet Snivy không dùng.** Màn ra sân với Poké Ball và bóng trắng (trận đấu có cảnh ra sân riêng), Stand và Walk (PMD đã có), bơi, bám mép sàn, các khung đang tóm đối thủ, khúc gỗ và ngôi sao, vòm xanh lam (Protect đã có của Iron Valiant), bốn chiếc lá cong, tranh lớn, bản đổi màu, và các hàng vẽ lặp lại hoặc lật ngược.

**Meowth Kanto và Alola dùng chung một bộ tư thế.** Hai sheet vẽ cùng một thân, chỉ khác màu, nên `meowth-smash.js` cắt sheet Kanto rồi tô màu cho bản Alola. Riêng dáng quay lưng lúc khiêu khích (`TurnsAway`) lấy từ hàng Lose của sheet Alola. Meowth Galar và Gigantamax vẽ khác hẳn, nên giữ hiệu ứng cũ: `PB_OWN_LOOKS` tra mã đầy đủ (`0052-0002`) trước mã bốn số, và mục rỗng `{}` nghĩa là dùng bản chung.

**Fling là khinh khí cầu của Team Rocket.** Final Smash trên sheet không hợp với chiêu nào có sẵn, nên thành chiêu mới: Meowth ngồi giỏ bay qua đầu đối thủ, ném ba quả bom. Khi con vật đứng trên một thứ đang bay thì phải đặt `user.vz = 0` mỗi tick, nếu không engine kéo nó xuống đất.

**Hiệu ứng cao gắn vào thân bị tụt trong 2.5D.** Mỗi con vật là một tấm bìa đứng, hiệu ứng 2D quay theo camera, nên khinh khí cầu lệch khỏi Meowth. Vẽ nó bằng lớp `depth` ở `user.y - 0.5` thì nó nằm trên chính tấm bìa đó, sau lưng con vật. Phần phải che con vật (thành giỏ) vẽ thêm một lần ở `user.y + 0.5`.

**Pay Day là năm đồng xu ném từng đồng một.** Đồng xu rơi thì nằm lại trên sân, ai đi qua thì nhặt. Trước đây thẻ chiêu của Meowth Kanto ghi sức mạnh 40, trong khi trận đấu dùng 85; `species.json` đã sửa cho khớp.

**Tư thế của sheet biến mất trong trận không có Pokémon của Phiêu lưu.** Bảng tư thế thêm nằm trong `public/adventure/anims.json`, engine chỉ đọc bảng này khi trong trận có loài của `species.json`. `pbWithExtraPoses` (patch 25) giờ tự đọc nó. Test tư thế mới nên có một trận không có loài nào của Phiêu lưu.

**Hàng của sheet Meowth không dùng.** Idle và Walk (PMD đã có), Intro với bóng trắng (trận đấu có cảnh ra sân riêng), Jessie và James ở Win (hai người đứng cạnh trong mọi trận thắng thì lạc chỗ), dáng đu mép sàn (sân đấu không có mép để đu), tranh lớn, các khung vẽ lặp lại và khúc đuôi rời ở bên phải.

**Machamp có hai sheet, cùng một thân.** `machamp-smash.js` cắt cả "Machamp" lẫn "Machamp - New movements" với một tỉ lệ. Ba dáng vẽ lệch cỡ có số riêng (`by`): thủ thế và ăn mừng thu nhỏ 0,8 lần, cuộn tròn phóng 1,3 lần vì trên sheet quả bóng chỉ cao bằng một phần ba thân. Gigantamax Machamp (`0068g`) không có trên sheet, nên giữ nguyên.

**Vệt trắng của cú đánh dính liền với thân.** Nắm đấm phát sáng và vệt gió vẽ chạm vào tay, tách theo màu thì mất cả bàn tay. `air` ghi ô chữ nhật chứa vệt gió của từng khung, `lit` đổi viền sáng quanh tay thành nét viền của thân.

**Đối thủ được nâng phải nằm trên tay.** Chiều cao thân (`bodyH`) đo theo dáng đứng của PMD, thấp hơn đôi tay giơ lên của sheet. `pbMhReach` cho chỗ hai bàn tay; Vital Throw, Seismic Toss và cú chụp rồi ném đều dùng nó. Seismic Toss của engine treo đối thủ dưới chân, nên `pbMhSeismicToss` đặt lại vị trí sau mỗi tick. Con nặng hơn 200 kg thì theo luật của engine: Machamp gồng mà không nhấc nổi.

**Đổi `user.anim` giữa lúc diễn thì bảng diễn nhảy bước.** Bảng đếm lần đổi tư thế của engine. Muốn hai cách diễn khác nhau thì viết hai bảng và chọn từ đầu, đừng giữ tư thế khác đè lên.

**Danh sách theo tên tư thế chỉ bước tiếp khi tư thế đổi.** Bullet Punch phát lại `Punch` tám lần liền, nên phải viết danh sách theo thứ tự, không theo tên.

**Chiêu hay trượt phải trượt đúng cách của engine.** Cross Chop trượt 20%, và No Guard (đặc tính của Machamp) nhận ra lần gieo đó qua đúng con số `b.rng.chance(0.8)`. Hiệu ứng riêng phải gọi y như vậy.

**Ba chiêu mới của Machamp: Submission, Low Sweep, Vital Throw.** Hai chiêu đầu lấy từ cú lăn và cú quét chân trên sheet, Vital Throw từ dáng nhấc rồi ném. Chúng chỉ nằm trong danh sách chọn chiêu, không phải chiêu mặc định.

**Hàng của sheet Machamp không dùng.** Stand và Idle (PMD đã có), Intro với chớp trắng (trận đấu có cảnh ra sân riêng), dáng bám mép sàn, khung đang giữ Lucario, tranh lớn, các phần rời và bản đổi màu, hàng Dash Attack (trùng khung với một đòn khác), cú đá ra sau (hình lật của cú đá nhảy), lửa xanh nhọn của Final Smash (vẽ lại bằng ánh sáng mềm), hình nắm tay màu cam, và thân đỏ (lấy tư thế ở bản xám; Superpower chỉ làm thân ửng đỏ một lúc). Darkest Lariat giữ dáng xoay của PMD, vì sheet không vẽ Machamp quay tròn.

**Reuniclus lơ lửng, tay là thạch.** `FLOATS` giữ mọi tư thế cao hơn mặt đất 4 px như hình PMD. Hàng nhìn ngang của PMD chỉ vẽ một tay, sheet vẽ cả hai tay dang ra, nên số điểm ảnh gấp đôi mà thân vẫn cùng cỡ: so đầu và thân, đừng so tổng điểm ảnh.

**Điểm đầu của Reuniclus nằm ở miệng.** Quả cầu của Shadow Ball và Focus Blast lớn dần trước miệng. Trên sheet, nắm đấm cầm quả cầu ở sau lưng và trên đầu, nên chỉ lấy quả cầu, không lấy chỗ đặt.

**Nắm đấm đang lấy đà khác nắm đấm đánh.** `low` trong `reuniclus-smash.js` đánh dấu nắm đấm thấp nhất, chỗ sét hoặc hơi lạnh tụ lại. Vệt sét sau nắm đấm phải nằm dọc cánh tay: nhìn ngang thì nằm ngang, các hướng khác thì theo hướng mặt. Tính theo đường từ thân tới tay thì vệt bị nghiêng.

**Strength đập đối thủ xuống hai bên.** Con cao hơn 2,4 lần Reuniclus (`PB_RC_LIFTS`) thì không nhấc nổi, nên nó đấm bằng cả hai tay. Hai cách mạnh bằng nhau.

**Xem hiệu ứng riêng bằng công cụ nào.** `dai-phim.js` chạy thẳng chiêu gốc trong danh sách nên chỉ thấy hình cũ. `so-chieu.js` cho cả cũ lẫn mới.

**Solosis và Duosion dùng chung Shadow Ball và Psybeam của Reuniclus.** Chúng không có tư thế trên sheet, nên `PB_MT_STAND_INS` (patch 54) cho chúng dùng `Charge` và `Shoot` của chính mình. Shadow Ball của chúng trong engine là bản của Meowstic, giảm Sp. Def 20% số lần, bản của Reuniclus thì không: cùng tên chiêu nhưng phải so với đúng mã chiêu của từng con (test `compareLooks`).

**Hàng của sheet Reuniclus không dùng.** Idle và Walk (PMD đã có), Intro với Poké Ball (trận đấu có cảnh ra sân riêng), dáng bám mép sàn, khung đang giữ đối thủ, quả cầu hồng và tấm kính hồng (Psychic của nó dùng viền xanh như anime, Light Screen và Reflect dùng tấm kính của Gardevoir), viên pha lê, tia sét xanh (tô lại vàng chanh cho Thunder và Thunder Punch), tranh lớn, khung ghi "failed", hình mẫu và bản đổi màu.

**Sheet Shadow Lugia vẽ con thú nhìn thẳng từ phía trước, đang bay.** Sheet có hai hàng (vỗ cánh; khép cánh rồi bung ra), một dáng lao tới và một luồng sáng hình nón, vẽ cho cả Lugia thường. Khung nhìn trước không có 8 hướng, nên dùng một khung cho mọi hướng và chỉ dùng cho lúc gồng hay gọi gió, không dùng cho đòn đánh gần.

**Căn các khung nhìn trước theo miệng.** Căn theo đỉnh mào thì sai, vì có khung cánh giơ cao hơn đầu. `steady` trong `lugia-smash.js` tìm miệng và đặt nó vào cùng một điểm ảnh của lưới, nhờ đó mặt giống hệt nhau ở mọi khung, đủ hai mắt đỏ. Sheet to hơn PMD nên thu 0,6 lần.

**Shadow Blast bắn từ trên xuống.** Lugia bay lên tới khi đối thủ nằm dưới mỏ, nếu không thân nó che mất đối thủ đứng phía trên (`pbSlHeight`). Nón của sheet mở quá rộng và trắng kín, nên nón trong trận hẹp hơn, mép bị gió xé, nhạt dần về cuối để còn thấy đối thủ. Ai đứng trong phần trắng đều trúng.

**Skin có chiêu riêng.** Shadow Lugia là skin của Lugia. Trang vốn lấy chiêu theo con gốc, nên chiêu của skin không tới tay người chơi. Thêm khoá của skin vào `SKINS_WITH_MOVES` trong `src/offline/js/main.js`, vào `tools/species/add-engine-moves.js` và `tools/species/anime-moves.js` (danh sách riêng, chiêu riêng đứng đầu).

**Chiêu mượn cả thân của chủ.** Sandstorm của engine vẽ cho Dugtrio: 420 loài dùng nó đều chìm xuống đất và ba đầu Dugtrio trồi lên. Trong anime con dùng chiêu đứng yên, cát cuộn quanh nó, nên bản 118 vẽ lại cho mọi con trừ Diglett và Dugtrio. Khi sửa một chiêu cho con đang nâng cấp, hãy xem ai khác dùng chung bản đó.

**Góc 2.5D có hiệu ứng riêng cho nhiều chiêu.** Đặt `drawnFlat = true` trên hàm vẽ (hoặc trên chiêu của engine) thì 2.5D dùng đúng hình 2D mới. Nếu quên, 2.5D vẫn vẽ hiệu ứng cũ của nó chồng lên.

**Viền sáng khi bay nghiêng.** `pbMtRim` từng vẽ viền trước khi nghiêng thân, nên con đang bay có viền lệch hẳn ra ngoài. Từ 2026-12-31 viền nghiêng theo thân.

**Cho con khác học chiêu có tư thế riêng.** Submission, Low Sweep, Vital Throw dùng tư thế của sheet Machamp. Con không có tư thế đó lấy động tác gần nhất trong bộ hình của nó: khai trong `PB_MT_STAND_INS`, và khung ra đòn trong `PB_MT_BLOWS`. Không khai thì nó lặp mãi động tác Attack.

**Loài chưa có trong game, chỉ có sheet Smash (Gecqua).** Sheet vẽ con vật từ một phía. `tools/sprites/gecqua.js` dựng các hướng còn lại từ chính những hình đó, nên thân và ảnh thẻ đều từ một sheet. Loài thêm bằng `tools/species/winds-waves.js`; số 1032, chỉ số, danh sách chiêu, nhóm trứng và màu shiny là tạm, thay khi game ra (2027). Chính thức chỉ có tên, hệ Nước, Torrent, 0,3 m, 4,3 kg và mô tả: bắn những quả cầu nước nảy từ đuôi, khôn khéo và hay ra vẻ.

**SpriteCollab để loài chưa ra mắt dưới số 0000.** Tìm theo tên trong `tracker.json`, đừng tìm theo số: Browt là `0000/0013`, Pombon `0000/0014`, Gecqua `0000/0015`. Pombon có Idle và Rotate đủ tám hướng, cả ba có chân dung. `tools/sprites/winds-waves.js` dựng phần còn thiếu của Browt và Pombon.

**Mượn hiệu ứng của loài khác thì phải khai tư thế.** `pbLsHold` không làm gì khi con dùng chiêu không có tư thế đó, nên nó đứng yên suốt chiêu. Pombon dùng Fire Blast và Ember của Fennekin với tư thế `Shoot` (`PB_POMBON_BLAST`, `PB_POMBON_EMBERS`).

**Con rất nhỏ thì hiệu ứng rời thân phải to hơn thân.** Gecqua cao 0,3 m, vẽ nước đúng tỉ lệ thân thì không nhìn thấy. `pbGqSize` lấy cỡ hiệu ứng của engine (`pbEffectScale`, không nhỏ hơn 0,7), còn tư thế giữ cỡ thân.

**Nước của sheet Gecqua: lấy bọt, sóng, cột nước, xoáy; không lấy tia.** Tia nước trên sheet là sọc xanh đậm xen xanh nhạt, đặt cạnh nước của game thì giống dây thừng; tia của Final Smash thì mỏng như cây gậy. Water Gun và Hydro Pump dùng `pbBlDrawJet` của Blastoise. Hydro Cannon dùng quả cầu và đầu tia của sheet, ở giữa là luồng nước `pbWaterStream` tô theo màu của sheet.

**Vòng xoáy giữ đối thủ vẽ bằng hình riêng.** `rkWhirlTrap` nhận một hàm vẽ. Whirlpool của Gecqua đưa hàm của mình vào, nếu không thì sau khi xoáy của sheet tan sẽ hiện thêm cái phễu của engine, khác màu và to hơn.

**Cú đẩy lùi có thể làm engine tự mất đòn cuối.** Hydro Pump của engine đánh năm lần. Nếu cú đầu chí mạng thì đối thủ văng khỏi tia và engine chỉ trúng bốn lần. Tia bắn từ trên xuống của Gecqua vẫn trúng đủ năm (`APART` trong test).

**Mượn chiêu thì mượn cả thứ của chủ nó: Rain Dance.** Bản nhiều con dùng nhất là của Goodra, mỗi lần dùng đều rơi nhớt tím. Từ nay chỉ Goomy, Sliggoo và Goodra rơi nhớt, các con khác rơi giọt nước (patch 118).

**Hàng của sheet Gecqua không dùng.** Lửa của Pombon và lá của Browt (hiệu ứng của hai con khác), tấm kính hồng (Light Screen không có trong danh sách chiêu tạm), viền Telekinesis, Intro với Poké Ball (trận đấu có cảnh ra sân riêng), tia nước sọc và thân tia Final Smash (xem trên).

**Hai loài chung một cách vẽ, khác hình hạt (Leech Seed của Snivy và Sceptile).** Đừng chép hàm. Đưa phần khác nhau vào một bảng (`PB_SV_SEEDS`: hình hạt, đường bay, mầm mọc) rồi cho một hàm tạo chiêu từ bảng đó (`pbSvSeeding`). Bảng mới không được nhắc tới một `const` nằm ở file nạp sau, nếu không cả engine không chạy.

**Chiêu xông qua đối thủ (Leaf Blade của Sceptile).** Trong anime nó chém rồi dừng lại phía sau đối thủ, quay lưng. Vết chém phải nằm ở chỗ đối thủ, không đi theo người chém, và chỗ dừng phải còn trong sàn (gần tường thì dừng sớm).

**Chiêu của web phát lại cùng một dáng ở mỗi nhịp.** Danh sách dáng theo thứ tự (`[...]`) sẽ chạy hết ngay trong vài nhịp đầu. Với những chiêu đó (Brutal Swing, Rock Tomb) ghi dáng theo tên: `{ Idle: ..., Walk: ... }`. Ngược lại, có chiêu không phát lại dáng nào (Agility): ghi hết vào một mục, theo nhịp.

**Thứ bay theo vòng cung (con rồng của Dragon Pulse).** Quả cầu của `pbLmChargedOrb` vẫn chạy thẳng trên đất, nên né, tường và va chiêu giữ nguyên; chỉ hình vẽ được nâng lên. Ném dọc màn hình thì hạ vòng cung xuống còn một phần ba, vì vòng cao làm con rồng quay đầu giữa đường. Sheet vẽ con rồng ở năm góc: chọn hình gần hướng bay nhất rồi mới xoay phần còn lại.

**Mega dùng chung chiêu với dạng thường.** Mega Sceptile chỉ có dáng riêng cho Leaf Blade (hai lưỡi). Các chiêu còn lại nó dùng chung bảng của Sceptile và diễn bằng dáng của chính nó (`PB_MT_STAND_INS`).

**Hàng của hai sheet Sceptile không dùng.** Stance và Move (PMD đã có), Intro với bóng trắng (trận đấu có cảnh ra sân riêng), dáng treo trên cành, khung xương và Game & Watch, các hàng của Kirby, cúp thưởng, bóng trắng của Mega (cảnh tiến hoá Mega có riêng), phông nền Mega Rayquaza, tranh lớn, hàng Especial trên không (trùng dáng với hàng dưới đất) và các khung bị ném đã nhoè.

**Sheet của nhân vật không phải Pokémon: chỉ lấy hiệu ứng.** Mở sheet xem trước khi đề xuất. Nhân vật và cả sheet gốc không giữ lại; `docs/smash/da-them/salazzle_effects_by_xxalexsmashxx_dlld76f.png` chỉ còn các hiệu ứng, giữ nguyên màu. Salazzle và Salandit dùng chúng với thân PMD của mình (patch 120).

**So hiệu ứng với các atlas đã có trước khi cắt.** Các sheet của XxAlexsmashxX dùng lại hình của nhau: bông độc và mạch phun trong sheet này đúng là của Scolipede, nên Toxic và Venoshock chỉ mượn `pbScToxic`, `pbScVenoshock` và khai `Spits` trong `PB_MT_STAND_INS`.

**Phần của sheet đó không dùng.** Xoáy lửa vàng (đáy phẳng, nhọn, kém ngọn lửa mềm của Fire Spin), vòm gai đỏ (Burning Jealousy đang đẹp hơn), tia vàng và các quả cầu vàng (Hyper Beam đang đẹp hơn), viên đạn độc hồng (Venoshock của Scolipede cùng loại), mũi tên xanh, chùm sét tím, dấu tát, cùng toàn bộ thân nhân vật.

**Sheet Dazzi: hiệu ứng thành chiêu mới.** Dazzi cũng là một Pal, nên chỉ giữ `docs/smash/da-them/dazzi_effects_by_xxalexsmashxx_dguztx7.png`. Không chiêu cũ nào hợp hơn với các hình này, nên chúng thành ba chiêu engine chưa có (patch 123): Thunder Cage của Regieleki, Wildbolt Storm của Thundurus, Eerie Impulse cho các con hệ Điện học được nó. Không dùng: quả cầu sét, sao sét và vòng xanh (đã có trong atlas của Luxray, Zeraora, Pikachu), cuộn Tesla (đạo cụ), luồng khí (không phải điện).

**Vật vẽ ở lớp `depth` bị tối đi cùng sân (`dimT`).** Song trước của Thunder Cage nằm ở lớp `top` để sáng đủ; song sau ở `depth`, tối hơn, nên cái lồng có chiều sâu.

**Đá rơi phải đuổi theo đích.** Đòn đầu của Eruption đẩy lùi đối thủ, nên đá ngắm từ lúc bắn lên thì rơi vào chỗ trống và chiêu yếu đi. Đá theo đích trong 70% đầu của đường bay, sau đó mới rơi thẳng.

**Tác dụng phụ bị tính hai lần, hoặc mất.** Engine tự gây tác dụng phụ của một số chiêu (bảng `eHt`); chiêu tự gây thì phải có `rkOwnSecondary`. Cùng tên Shadow Ball nhưng bản của Typhlosion không giảm Sp. Def, bản của Hisui có: xem chiêu gốc của từng con trước khi viết chung.

**Lửa vẽ nhọn và cứng vẫn dùng được.** Vẽ mảnh bằng `pbFxFireAt` trong một hiệu ứng có `pbFlame`: nó cháy chung với luồng lửa sống của engine nên thành mềm (`pbTyJets`, patch 91). Cần màu lửa khác thì thêm một bảng màu vào `PB_FLAME_COLORS` (Inferno: `dark`, đỏ sẫm). Sheet của Absol, Mawile và Typhlosion có cùng sáu khung luồng lửa ở miệng, nên cả ba dùng chung atlas `typhlosion-smash`.

**Đã rà lại các sheet làm trước (2026-12-29).** Theo nguyên tắc 3 mới, còn bỏ phí bốn chỗ và đã thêm: Grass Pledge của Decidueye, ma trơi có mắt của Chandelure (Will-O-Wisp), luồng lửa của Absol và Mawile (Flamethrower). Các sheet khác đã dùng hết những gì hợp.

**Bảng diễn không được đè bảng vẽ riêng.** Nạp `acted-looks.js` sau thì gán bằng `??=`, nếu không hình vẽ riêng mất mà không báo lỗi gì (Will-O-Wisp của Hisui).

**Hàng của sheet Groudon nguyên thủy và Kyogre nguyên thủy không dùng (Jhony Ryu, vẽ đúng cỡ PMD, năm hướng).** MOVIMIENTO của Groudon (Walk của PMD nhiều khung hơn), DORMIDO của cả hai (PMD đã có Sleep). Vây trắng của Kyogre shiny đổi sang hồng theo khoảng cách tới sống thân, không theo màu bên cạnh, nếu không thì mắt và cằm cũng hồng.

**Sheet Mega Rayquaza (Jhony Ryu) chỉ dùng làm mẫu dáng, không cắt hình nào.** Đầu trong sheet không có chùm lông hàm, miệng chỉ hé, thân cuộn một khối, khác hẳn thân vẽ sống theo anime ở patch 84. Thay vào đó `Attack`, `QuickStrike`, `Hurt`, `Hop`, `Double` cũng vẽ sống, cả bản Mega lẫn bản thường (`PB_RQ_BLOWS`, `PB_RQ_LEAPS` trong flight.js): ngửa đầu lấy đà, rồi bổ chúi xuống há miệng như ô ATAQUE. Trước đó mỗi lần ra đòn nó đổi sang bộ hình cũ, thân cuộn một khối. Lúc bổ xuống, miệng phải ở đúng chỗ `head` của sheet cũ, sát trước thân: để thân duỗi thẳng như khi bay thì đầu lao quá đối thủ gần 30 px (test đo điều này). Tiếng gầm ngửa cổ lên trời (`RearUp`, `Roar`) vẫn là hình của hoạ sĩ. Đòn đánh thường của nó (`basic-attacks.js` cùng patch) là cắn (`JawSnap`) và quật đuôi (`TailWhip`), hai tư thế không có tấm hình nào: `PB_RQ_POSES` ghi số tick mỗi khung, phần còn lại mượn của `Attack` và `Swing`. Nó tự hạ hoặc nâng thân theo độ cao của đối thủ (`PB_RQ_MEETS`), nếu không thì đánh qua đầu con nhỏ.

**Twister của Rayquaza vẽ lại theo phim "Hoopa and the Clash of Ages" (`storm.js`, `twister.js` ở patch 84).** Nó vọt lên mây đen, bay vòng ẩn hiện trong mây, râu là sét vàng, rồi vòi rồng quấn sét hạ xuống cuốn đối thủ. Ba bản nháp đầu bị chê "thiếu chuyên nghiệp", bài học dùng được cho hiệu ứng lớn khác:
- Mây ghép từ các cụm bóng tròn trông như đống đá. Mây trong bão bị gió kéo thành dải dài theo chiều xoay, đuôi dải tơi ra.
- Muốn thân chìm nổi trong mây thì mây phải có độ cao ở từng điểm: chỗ nào mây cao hơn thân thì che thân. Chồng vài cụm mây lên trên thì thân chỉ còn những mẩu xanh rời rạc.
- Ánh sáng không phủ đều lên mây. Chỉ mặt mây hướng về phía râu mới bắt vàng, nên mây vẫn đen.
- Vòi rồng, mây, sét và Rayquaza dùng chung một cỡ điểm ảnh (`user.scale`).
- Dựng hình trong một trang nhỏ chỉ có cơn bão rồi mới ghép vào trận thì chỉnh nhanh hơn nhiều.

Chiêu mà thân đi theo đường vẽ sẵn thì mỗi tick đặt `f.pbRqTrack` (độ dẹt của vòng bay), thân sẽ bám đúng đường đầu đã đi. Đòn đã tung thì engine cho chạy tiếp khi người dùng bị ngắt (`b.rkDetaching`): lúc đó không vẽ gì dính vào thân nữa. Góc nhìn 2.5D và 3D chưa có cơn bão này nên vẫn dùng chiêu gốc.

**Hàng của sheet Blastoise không dùng.** Các quả Poké Ball, một phần Intro và Damage, Lose, Stand, Crouch, Walk (engine và PMD đã có), các hàng vẽ lặp lại ở bên phải, hai hình vẽ theo kiểu cũ, các bộ phận để rời, thân tô màu khác, tranh cỡ lớn, các tia nước xiên (là tia nằm ngang xoay đi) và quả bong bóng có Greninja bên trong. Surf giữ nguyên của engine, vì hình đó vốn vẽ cho Blastoise.

**Hàng của sheet Chandelure không dùng.** Intro và các quả Poké Ball, Damage, Lose, Stand, Crouch, Walk, Run, Jump (engine và PMD đã có), khung lục giác của Protect (engine tự vẽ), vòng lửa bốn khung (engine có vòng lửa riêng cho Fire Spin), đĩa sáng dưới chân lúc Calm Mind (engine có vòng phép ở đúng chỗ đó), khung thân đỏ rực (tô màu lúc chạy bằng `heatTint`), các hàng vẽ lặp lại, các bộ phận để rời, tranh cỡ lớn, hình nến vàng kiểu Mega do tác giả tự nghĩ và các bản đổi màu.

**Hàng của sheet Blaziken không dùng.** Intro và quả Poké Ball, Damage, pratfall, Lose, Stand, Crouch, Walk (engine và PMD đã có), bám tường (Walljump), hàng B nhìn từ phía bên kia, các dấu tức giận ở Taunt, các hàng vẽ lặp lại ở bên phải và trong Final Smash, hai tranh cỡ lớn, các bản đổi màu theo loài khác. Final Smash: cú đá, cột lửa và lúc nhào xuống đã nằm trong các chiêu, chớp trắng lúc hoá Mega là của engine. Các khung Mega còn bộ lông dài của bản thường thì bỏ, chỉ lấy khung vẽ đúng tóc của Mega.

**Một mảnh của sheet dùng cho hai chiêu thì phải khác nhau rõ.** Thân xoay, tấm kính, tia sét của Lugia đã nằm trong chiêu mới, nên khi dùng lại cho chiêu cũ phải đổi màu, cỡ và nhịp (tia sét vàng của Thunder Wave tô lại lúc cắt: mục `thunder` trong `lugia-smash-fx.js`).

**Điểm đầu của khung ngửa người.** Lugia ngửa ra sau (`Blow` 1, `AirBlow` 0, nhìn ngang) có điểm đầu nằm ở cổ, và cánh vươn xa hơn mỏ, nên `pbLmOrbAtMouth` đặt quả cầu lên mào hoặc ra mép cánh. Dùng `pbLsBeak` (patch 70). Loài khác có tư thế ngửa: vẽ điểm đầu lên khung hình mà xem trước.

**Lốc gió khác lốc nước.** Lốc của Whirlpool (`pbWhirlDraw`) tô màu gió trông như bình thuỷ tinh, còn mảnh `whirl` của sheet xếp chồng trông như thác nước. Lốc to vẽ bằng nhiều vệt gió xoắn quanh phễu: `pbLsDrawStorm`.

**Brave Bird gốc bay vượt qua đầu đối thủ.** Con đang bay cao như Lugia có lúc lao qua ở độ cao 47 mà không trúng. Hiệu ứng riêng đi bằng `pbTfRush` thì trúng, nên test so với chiêu gốc phải trừ trường hợp này.

**Tư thế thắng.** Engine cho con thắng nhảy hai lần ở tick 30 và 60 sau khi trận kết thúc. Loài có tư thế `Win` thì chạy tư thế đó một lần. Dải chữ "YOU WON!" che mất một phần thân, giống mọi Pokémon khác. Con thua vẫn dùng động tác ngã của engine.

**Mega Gyarados và Mega Swampert thay cả thân (Jhony Ryu, 31/12/2026).** Ngoại lệ của nguyên tắc 2: hình cũ của web vẽ Gyarados cánh to quá khổ, còn Swampert cúi thấp và nắm đấm không bao giờ vung ra. Sheet vẽ đúng cỡ PMD, đủ năm hướng, nên `tools/sprites/jhony-ryu-megas.js` dựng mọi hoạt ảnh từ đó và dùng hết các khung. Bài học:
- Viền đen của sheet phải bóc trước khi nướng, nếu không thân có hai lớp viền. Ánh sáng (cánh phát sáng của Mega Gyarados) thì không có viền.
- `sink` và `stretch` của `posing.js` làm đứt nét râu mảnh một điểm ảnh. Thân có nét mảnh thì hạ cả hình xuống, không ép.
- Sheet không có bản shiny. Mega Gyarados tô theo từng mảng liền nhau (sừng, bụng, miệng, râu), vì cùng một màu gốc ở hai chỗ thành hai màu shiny khác nhau.
- Web lưu tấm thường và tấm shiny của Mega Gyarados ngược nhau rồi đảo lại lúc đánh, nên ảnh ở nút Mega và chân dung khi dựng đội hiện màu đỏ. Tệp đã đặt lại đúng chỗ, phần đảo đã bỏ. Lần sau lấy `0130m` từ web phải đổi chỗ hai tấm.

**Loài ngẩng đầu cao mà nhìn thẳng ra màn hình.** Miệng nằm ngay ở điểm đầu, không phải phía trước nó: `pbLmOrbAtMouth` trước đây đặt quả cầu xuống bụng hoặc chân. Hydro Pump của Pelipper cho loài khác mượn cũng từng bắt đầu cách miệng một khoảng lớn dần theo cỡ thân.

**Sheet Tyrantrum (Jhony Ryu) không dùng.** Nó vẽ lại từ chính hình PMD game đang có, không có dáng nào mới.

**Mega Sharpedo (Jhony Ryu) và Mega Aggron (OldSoulja) thay cả thân (01/01/2027).** Hai tấm này từng bị loại vì ít khung, vì lúc đó chỉ xét chuyện ghép thêm vào bộ cũ. Đặt cạnh hình chính thức thì bộ cũ sai hơn: Mega Sharpedo mõm cụt, không bao giờ há miệng, bản của màn phiêu lưu chỉ có 5 hoạt ảnh; Mega Aggron gần như là Aggron thường, không có mào, sừng vai và gai tay. Cả hai dựng theo cách của Mega Swampert, bằng `tools/sprites/jhony-ryu-megas.js` và `tools/sprites/oldsoulja-aggron.js`. Bài học:
- Sheet ít khung vẫn đáng thay cả thân nếu dáng đúng hơn hẳn. So với hình chính thức, đừng chỉ đếm khung.
- Sheet Mega Aggron không có hướng chéo. Hai khung đi lắc người của nó nghiêng đủ để làm hướng chéo.
- Chiêu bắn tia dùng `Strike` và nhả tia ngay từ khung đầu. Nếu khung lấy đà chồm đứng lên thì tia phóng ra lúc đầu còn ngửa lên trời, nên `Strike` của Mega Aggron chỉ ngả người.
- Đổi thân thì xem lại dáng chờ ở `PB_WS_STANCES` (patch 124): số khung cũ có thể trúng khung đang đánh.

**Những sheet còn nằm trong `chua-them/` và vì sao (xem ngày 31/12/2026, xem lại 01/01/2027).** Tấm nào xấu hơn hoặc chỉ ngang hình game đang có thì bỏ qua:

- Moltres Galar và Zapdos Galar (Jhony Ryu): hình trong game cùng một bộ này: `Charge` và `Hurt` trùng khung ATAQUE và DAÑADO, cả kích thước.
- Kyurem, Eternatus, Eternamax (Jhony Ryu): hai hoặc ba khung đi, khung đánh chỉ khác khung đi vài pixel. Bộ trong game đủ động tác hơn, Eternamax vẽ lớn hơn nhiều. Riêng Kyurem: dáng đứng gần trùng hình PMD, thân ngả xanh và cánh ngả tím, trong khi hình chính thức là xám và lam nhạt.
- Charizard và Centiskorch Gigantamax (Jhony Ryu): vẽ cỡ PMD, còn dạng Gigantamax trong game đứng to gấp mấy lần. Phóng to thì vỡ hình.
- Kyogre (Jhony Ryu) và Primal Groudon, Primal Kyogre (lolw3e932): Kyogre nguyên thủy đã có tư thế từ sheet khác (patch 90), hai tấm kia là hình đi bốn hướng.
- Buzzwole, Diancie, Golisopod, Guzzlord, Pheromosa, Zygarde (OldSoulja): ba hoặc bốn hướng, một hai khung mỗi động tác. Game đã có đủ tám hướng.
- Các dạng Kyurem, Reshiram, Raikou shiny (PowerCristal), Reshiram và Zekrom (nonamepaperarchive): ít khung hơn bộ game đang có, Reshiram trong game còn có lửa Overdrive. Hàng Transformation (Kyurem hợp thể) cũng không cần, game có cảnh riêng dựng theo phim (`src/offline/js/scene-kyurem.js`).
- Mega Rayquaza (tệp `d9902ob…`): trong game thân vẽ sống theo anime (patch 84).
- Genesect shiny (PowerCristal): mỗi động tác một đến ba khung, game đã có đủ bộ PMD cho cả bản shiny; tư thế ra chiêu lấy từ sheet Smash (patch 126).
- Mewtwo (Scott910), Lucario (TheHunterDrake): hai con này đã có đủ tư thế từ sheet Smash. Tấm Lucario cao khoảng 160 px, thu nhỏ thì nhòe.

**Mega Mewtwo X thay cả thân (Jhony Ryu, 31/12/2026).** Thân cũ dựng từ hình trận của Showdown, chỉ có mặt trước và lưng. Sheet mới có bốn dáng, mỗi dáng năm hướng: đứng, thở, sải chân dang tay, thủ hai nắm đấm. `tools/sprites/mewtwo-x-body.js` dựng từ đó mọi hoạt ảnh trận và 19 tư thế ra chiêu, cho bản thường, shiny và Shadow. Bài học:
- Sheet không có bước đi. Bước đi là chân của dáng sải ghép dưới thân đang đứng; nhìn từ trước hoặc sau lưng thì lật chân để có bước thứ hai.
- Tư thế ra chiêu dựng bằng chính các hình của thân thì nằm luôn trong bảng của `0150-0001`, không cần dex đuôi `s` và không cần dòng trong `PB_EXTRA_POSES`.
- Hàng Mega Mewtwo X trên sheet Shadow Mewtwo (XxAlexsmashxX) không còn dùng. Nó vẽ to gấp đôi thân mới, thu về đúng cỡ thì mặt và tay nhoè thành mảng.

**Mega Mewtwo Y trên cùng sheet không dùng.** Hình chính thức trong Pokémon HOME có vòng tròn trên đỉnh đầu. Hình PMD game đang có vẽ vòng đó, sheet thì không, nên thay vào là nó mất vòng.

**Ultra Necrozma thay cả thân (Jhony Ryu, 31/12/2026).** Hình PMD màu nâu, cánh nhỏ. Hình chính thức trắng và vàng chói, đôi cánh trên lớn và có ngón, ngực là khối tinh thể. Sheet giống hình chính thức hơn hẳn nhưng chỉ có một dáng, còn hình PMD biết ngửa đầu và cụp cánh. Vì thế `tools/sprites/jhony-ryu-megas.js` xoay đôi cánh quanh khớp vai để có dáng thật khi ra đòn: vung cánh lên lúc lấy đà, quạt xuống lúc đánh, rũ xuống lúc trúng đòn, và đập chậm khi bay. Bài học:
- Đường khoanh cánh (`ULTRA_WINGS`) phải rộng hơn cánh một, hai điểm ảnh ở phía trống. Khoanh sát thì viền sáng sót lại, lơ lửng thành vệt.
- Phía sau cánh không có hình vẽ, nên cánh nào che đuôi thì để yên (cánh dưới khi nhìn ngang).
- Khung ATAQUE của sheet thay viền đen bằng viền ánh sáng. Khung đó dùng cho mọi đòn, và không nướng viền đen quanh nó (`hasHalo`). Engine tự kẻ viền đen cho loài trong `public/adventure/anims.json`, trừ khi có sẵn bản nướng trong `public/baked2/<dex>`; vì vậy Ultra Necrozma có cả hai.
- Cảnh Ultra Burst (`src/offline/js/scene-necrozma.js`) kết thúc bằng tư thế `Roar` mới, thân còn đang phát sáng.

**Chân dung của Ultra Necrozma đổi màu theo thân mới (01/01/2027).** `tools/sprites/ultra-necrozma-portraits.js` thay từng màu nâu bằng vàng, nét vẽ giữ nguyên. Màu của Kyurem và White Kyurem cũng từng được đổi theo hình Pokémon HOME, rồi trả lại như cũ theo ý người dùng: đừng đổi lại.

**Dáng chờ của Counter và Mirror Coat nằm ở patch 124.** Bảng diễn của từng con chỉ bắt đầu khi nó đã trúng đòn; lúc chờ là hàm `vTt` của engine. Sheet mới có dáng thủ thì thêm một dòng vào `PB_WS_OWN`, loài không có sheet thì thêm khung hình PMD vào `PB_WS_STANCES`. Hai chiêu phải chờ giống hệt nhau, cả dáng lẫn ánh sáng: engine chỉ báo "Stance" để đối thủ không đoán được là chiêu nào. Vì thế hai chiêu mang `drawnFlat`: góc 2.5D từng vẽ dấu X cam cho Counter và tấm gương cho Mirror Coat, vừa che dáng vừa lộ chiêu.

**Metal Burst cũng chờ bằng dáng thủ đó (patch 124).** Chiêu này tự chờ trong `run` của nó, không qua `vTt`, và giữ dáng cùng viền bạc cho tới khi bắn trả. Loài nào thêm Metal Burst vào kho chiêu thì phải có một dòng trong `PB_WS_OWN` hoặc `PB_WS_STANCES`; `tests/patches/waiting-stance.test.js` kiểm tra việc đó. Hai thanh kiếm bắt chéo của engine che mất những con nhỏ và anime không có, nên `metal-burst.js` thay bằng khối thép ánh lam như Archaludon trong EP1355: khiên vỡ thành khối thép, gom thành quả cầu sáng trước người (Bastiodon, EP577), rồi bắn ra.

**Hypno dùng lại hiệu ứng của nhiều con khác, chỉ thay dáng và hình (patch 125).** Hypnosis của Gengar, Confusion, Telekinesis, Shadow Ball và tấm kính của Gardevoir, Psybeam, Expanding Force và Dazzling Gleam của Delphox, Psycho Cut và Disable của Mewtwo, ba cú đấm nguyên tố của Reuniclus nhận thêm một bảng `look` (dáng, hình, màu). Chép cả hàm sang patch mới thì lần sau sửa luật phải sửa hai chỗ.

**Con lắc của Hypno có điểm mốc riêng.** `coin` trong `public/baked2/0097s.json` là chỗ con lắc, tìm theo màu thép của nó. Vòng tròn của Hypnosis đi ra từ đó, không phải từ mắt.

**Ánh sáng tụ ở nắm đấm phải nằm ở nắm đấm đang thu về.** Điểm tay mặc định là chỗ vươn xa nhất, nên lúc lấy đà nó rơi vào con lắc hoặc bàn chân. Khung lấy đà cần `at: [x, y]` chỉ đúng nắm đấm. Hoa của Telekinesis cũng vậy: tụ ở tay chìa ra trước, không tụ khi hai tay giơ cạnh mặt.

**Seismic Toss có hai kết cục.** Đối thủ nhẹ thì bị nhấc bay lên, nặng quá thì engine cho người dùng kéo mãi không nổi. Cả hai chạy cùng một dáng, nên dáng phải hợp cả hai: tay chìa ra giữ, không phải dáng treo giữa không trung. Xem ảnh với cả Snorlax lẫn Pikachu.

**Sheet Hypno vẽ sẵn nhiều chiêu có tên.** Hypnosis, Confusion, Psycho Cut, Zen Headbutt, Headbutt, Low Kick, Dazzling Gleam, Shadow Ball, Psybeam và Telekinesis được ghi tên ngay trên sheet. Confusion, Disable và Telekinesis nó chưa có nên thêm vào danh sách chọn chiêu, không phải chiêu mặc định. Psychic, Calm Mind, Focus Punch và Poison Gas web đã vẽ riêng cho Hypno, giữ nguyên.

**Hàng của sheet Hypno không dùng.** Stand và Walk (PMD đã có), Intro với Poké Ball (trận đấu có cảnh ra sân riêng), hàng Grab và Taunt (trùng khung với hàng khác), lửa dưới chân lúc dậm xuống (không chiêu nào của nó có lửa ở chân), quầng tím và cam trên thân lúc Dazzling Gleam (vẽ lại bằng đĩa sáng riêng), hình mẫu của các Pokémon khác, tranh lớn, các phần rời và bản đổi màu. Vệt cam của Low Kick tô lại vàng nhạt, vì đó không phải chiêu lửa.

**Thử thu nhỏ tư thế trước khi quyết định lấy cả tư thế.** Sheet Floragato của Fizzno1998 vẽ dáng cao 91 px, thu về cỡ PMD thì cứng và mờ hơn chính hình PMD, mà hình PMD đã có sẵn cú quất bông hoa trên dây (`Strike`). Vì vậy chỉ lấy hiệu ứng (patch 127), thân và tư thế giữ nguyên.

**Chiêu chỉ khác hình viên đạn thì để engine diễn.** Seed Bomb của Floragato vẫn là bốn quả ném của engine, cùng đường bay và cùng cách tính trúng. Bản vá chỉ đổi hình quả đạn thành bông hoa trên dây và hình nổ thành vòng hồng (`pbFlDrawBomb`, `pbFlBlooms`), nên sát thương bằng nhau mà không phải canh lại.

**Leafage: hai dòng, hai cách.** Trong anime Sprigatito phun một luồng lá loe dần, Rowlet xoay tròn rồi tung những chiếc lá to từ hai bên. Engine chỉ có bản một chiếc lá của Rowlet ở phần Phiêu lưu (`advRowlet:Leafage`). Ai khác học Leafage thì thêm vào `GIVE` trong `add-engine-moves.js`, sẽ dùng bản một chiếc lá đó.

**Con rất nhỏ thì hiệu ứng cần cỡ tối thiểu.** Sprigatito và Rowlet có `scale` dưới 0,45, nhân theo `scale` thì lá chỉ còn vài px. `pbFlSize` không xuống dưới 0,5.

**Hình của sheet Floragato không dùng.** Vòng dây leo và cánh hoa của Petal Dance (Petal Blizzard của engine dày và rõ hơn nhiều, Floragato cũng không học Petal Dance), lá quay trên đầu khi choáng (game có hình choáng chung), chân dung, và mọi tư thế.

**Genesect: chiêu ra từ khẩu pháo (patch 126).** `cannon` trong `public/baked2/0649s.json` là miệng pháo trên lưng, có riêng cho từng khung của các tư thế bắn. Các chiêu mượn của engine tìm miệng qua điểm `head`, nên trong những tư thế đó `head` cũng đặt ở miệng pháo; tư thế bắn từ tay (`AimsClaws`, Signal Beam) thì đặt ở móng.

**Techno Blast theo phim, mỗi Drive một màu.** Sheet chỉ vẽ tia xanh lá. Phim "Genesect and the Legend Awakened" cho thấy tia tím hồng lõi sẫm khi không có Drive, kèm các vòng tròn chạy dọc tia. Tia của bốn Drive tô lại từ cùng một hình (`BEAMS` trong `genesect-smash-fx.js`). Lửa của Burn Drive thêm bằng `pbTfPuffs` cho mềm, không vẽ nhọn.

**Bảng `PB_OWN_LOOKS` phải ghi thẳng `PB_OWN_LOOKS['0649']`.** `lets-go-probe.js` tìm loài bằng chữ trong mã, viết bằng vòng lặp thì nó không thấy. Còn `chup-chieu.js` gọi chiêu theo mã (`genesectJJ:Techno Blast`) thì ra bản gốc của engine; muốn chụp hình riêng của loài phải gọi theo tên (`Techno Blast`).

**Magnet Bomb là chiêu mới** (`magnet-bomb.js`, `GIVE` trong `add-engine-moves.js`): thép, vật lý, 60, không bao giờ trượt. Genesect, Magnemite, Magneton, Magnezone và Probopass học được. Quả cầu vẽ xanh dương như của Magnezone trong anime.

**Hàng của sheet Genesect không dùng.** Đứng, đi và chạy (PMD đã có), thanh chọn Drive và chân dung, Final Smash (cùng tia với Techno Blast), bộ đồ Mewtwo, con Genesect đỏ đứng cạnh trong tư thế thắng thứ hai. Rest và Sleep Talk giữ dáng ngủ của PMD.

## 9. Khi chỉ thiếu hoạt ảnh, không có sheet để cắt

Tìm nguồn theo thứ tự này:

1. **Bộ gốc của web**: so `https://pbranked.com/assets/sprites/anims.json` với bảng của mình. Web vẫn bổ sung dần (đã lấy Raging Bolt và Gouging Fire ngày 2026-12-18, khi đó không còn loài nào khác lấy thêm được). Chép `-Anim`, `-Offsets`, `-Shadow`, `AnimData.xml` vào `public/assets/sprites/<dex>/` và mục của nó vào bảng.
2. **Bộ khác của cùng con** trong game: Mega đứng riêng (`0254-0001`) lấy được từ bộ của Mega tiến hoá trong trận (`0254m`). Đừng đổi `dex` của loài sang bộ kia, vì phần phiêu lưu đọc thẳng `assets/sprites/<dex>/`.
3. **Dựng từ khung của chính nó**: xem `tools/sprites/mega-hawlucha.js`. Lấy chuyển động, thời gian, tia va chạm và giọt mồ hôi của dạng thường; tư thế thì xoay khung Idle (lao đầu: khung nhìn từ lưng; đá: khung chính diện, chân hướng về đối thủ). Xoay chéo phải phóng to 8 lần bằng Scale2x rồi mới xoay, nếu không nét sẽ vỡ.

Tấm shiny: `node tools/sprites/shiny-sheets.js <dex> <Anim> ...` tô theo màu của các tấm shiny đã có. Công cụ in ra các màu nó không biết (giữ nguyên): xem lại chúng có đúng là hiệu ứng không. Nếu hai phần thân cùng màu gốc mà shiny khác màu (mào và hông của Gouging Fire) thì thêm `--from-head`, rồi so hai cách bằng mắt: với Mega Sceptile cách này lại làm sai màu miệng.

Sheet gốc của web cũng có thể lỗi. Phóng to từng thế của cả 8 hướng và đặt cạnh Idle để tìm: phần bị khung cắt cụt (ghép lại từ Idle, rồi nâng `h` của `-Anim`, `-Offsets`, `-Shadow`, bảng và `AnimData.xml` cùng lúc), màu đổi giữa các hoạt ảnh, và màu trắng bị mất nên nhìn xuyên xuống đất. Các bước dùng chung nằm ở `tools/sprites/frames.js` (tìm lỗ thủng, khép viền, vẽ thêm vài hàng điểm ảnh); ví dụ: `gouging-fire.js`, `raging-bolt.js`. Không phải lỗ nào cũng là màu trắng bị mất: khe giữa hai chân, cạnh đuôi, sau gáy là nền thật, phải để trống. Sửa xong phải dựng lại tấm shiny.

Lỗi đã gặp:

- Engine neo mỗi khung theo tâm bóng của khung đó. Muốn thấy thân rung hay nhích tới thì bóng phải đứng yên.
- Cùng một màu thường có thể thành nhiều màu shiny tuỳ chỗ (dải đỏ và chóp đuôi của Mega Sceptile). Đổi màu theo bảng sẽ sai, phải xét vùng xung quanh.
- Bộ shiny của `0254m` tô sai hạt lưng và chóp đuôi so với hình chính thức. Trước khi lấy màu từ một bộ, đối chiếu với hình Pokémon HOME.

## 10. Trước khi báo xong

- [ ] Mọi hàng của sheet đã dùng, hoặc đã ghi lý do bỏ.
- [ ] Đã chụp từng chiêu mới ở bản thường; chụp vài chiêu ở shiny và ở các skin cùng dáng.
- [ ] Đã so lại với anime và game: đúng màu, đúng hướng, hiệu ứng dính vào thân.
- [ ] Chiêu của các con khác không đổi. Chiêu nào đổi hình thì có ảnh cũ và mới.
- [ ] Đổi dáng không phình, không co, không tụt chân (có test).
- [ ] Đã xem vài chiêu trong 2.5D.
- [ ] `dau-thu.js`: chiêu nào cũng được máy dùng, không có lỗi trang, tỉ lệ thắng không lệch hẳn.
- [ ] Có test cho chiêu mới, và `npm test` qua hết.
- [ ] `docs/ghi-cong.md` đã ghi tác giả và nguồn của sheet.
- [ ] Đã bổ sung vào mục 8 những lỗi mới gặp.
