# Pokémon còn thiếu hoạt ảnh — ghi chú để bổ sung sau

Kiểm tra ngày 2026-12-15, trên toàn bộ roster (1204 mục, không tính skin).

**Cách kiểm tra:** với mỗi con, đọc `public/assets/sprites/<dex>/AnimData.xml` và lần theo `CopyOf`. Một hoạt ảnh chỉ được tính là có khi tìm thấy tấm sprite của nó ở một trong hai nơi:
- `assets/sprites/<dex>/<Tên>-Anim.png`
- `public/baked2/<dex>/<Tên>.png`

Tên file có thể có tiền tố `v2`. Đã đối chiếu 40 con với dữ liệu engine thực sự nạp khi chơi (`E.loadRankedAssets`): khớp 40/40.

**Tiêu chí "chưa thật sự động":**
- đứng yên (Idle) chỉ có 1 khung hình;
- không có hoạt ảnh đi (Walk);
- không có hoạt ảnh tấn công nào (Attack, Strike, Swing, Shoot, Charge…).

Kết quả: **31 con** chưa đạt. Đã sửa 7 con (nhóm A, Therian và Stunfisk), còn 24. Tới 2026-12-22 không con nào còn thiếu hoạt ảnh tấn công (nhóm C).

## A. Sửa được ngay từ SpriteCollab (cùng nét vẽ, giấy phép rõ) — **đã làm 2026-12-15**

Game chỉ có tư thế đứng yên, trong khi SpriteCollab đã có đủ bộ.

Đã tải các tấm còn thiếu vào `public/assets/sprites/<dex>/` và điền tên file vào `public/assets/sprites/anims.json`. Bảng này đã có sẵn kích thước khung và thời lượng; chúng khớp đúng với bản SpriteCollab hiện tại.

| Pokémon | Dex | Game đang có | SpriteCollab có |
|---|---|---|---|
| Zubat | 0041 | Idle 8 khung, Walk 8 | thêm Attack 11, Hurt, Sleep (13 hoạt ảnh) |
| Gastly | 0092 | Idle 6 | thêm Walk 12, Attack 13, Hurt, Sleep (13) |
| Haunter | 0093 | Idle 4 | thêm Walk 10, Attack 12, Hurt, Sleep (13) |
| Duskull | 0355 | Idle 6 | thêm Walk 8, Attack 10, Hurt, Sleep (14) |

## B. Bổ sung được từ kho PowerCristal

Kho nằm ở `docs/PowerCristal - PMD custom sprites`.

> Giấy phép "No License": tác giả giữ toàn quyền. Nên xin phép tác giả trước khi phát hành công khai, và ghi công trong [ghi-cong.md](ghi-cong.md) (như Tornadus/Thundurus Therian).

- **Stunfisk (0618) — đã làm 2026-12-15:** có Idle, Walk, Attack, Shoot, Hurt, Sleep cắt từ tấm PowerCristal (giữ Rotate của SpriteCollab).
- **Pokémon mới — đã làm 2026-12-15:** Amoonguss (0591), Bouffalant (0626), Crustle (0558), Frillish (0592, bản xanh), Zebstrika (0523). SpriteCollab chưa có hình nào của 5 con này. Công cụ cắt: `tools/sprites/powercristal.js` (kế hoạch cắt trong `powercristal.json`). Frillish hồng (cái) còn trong tấm, chưa dùng.
- **Dạng mới — đã làm 2026-12-15:**
  - Keldeo Resolute (0647-0001): cơ chế đặc trưng Resolute Form, tự hoá khi máu < 50%, một lần mỗi trận. Chưa làm chiêu Secret Sword (game chưa có).
  - Mewtwo Armored (0150-0006) và Mewtwo khoác áo choàng (0150-0007): skin của Mewtwo, chỉ khác hình.
- **Tornadus/Thundurus Therian (0641-0001, 0642-0001):**
  - Tấm gốc chỉ có 1 khung đứng yên và 1 khung bị đánh mỗi hướng.
  - Đã sửa 2026-12-15: đứng yên dùng lại khung "di chuyển" (Walk, 3 và 2 khung), vì chúng luôn bay.

Không dùng từ kho này:
- các tấm Shiny: game đã có shiny;
- tấm Kyurem: ảnh JPEG bị nhòe, các dạng đã có;
- tấm Groudon+Kyogre: bản tô màu tự chế;
- Darmanitan Zen: PowerCristal cũng chỉ có 1 khung;
- các dạng Genesect, Sawsbuck, Meloetta, Landorus, Magikarp: game đã có.

## C. SpriteCollab chỉ có Idle 1 khung (và Rotate) — **đã dựng tạm 2026-12-22**

SpriteCollab vẫn chưa vẽ thêm (tra lại 2026-12-22). `tools/sprites/idle-only.js` dựng các hoạt ảnh còn thiếu từ chính khung đứng yên đó: thở, bước, lao tới, vung người, giật lùi. Hoạt ảnh vẽ tay thì giữ nguyên. Khi SpriteCollab có bản vẽ thật thì chép đè lên và bỏ tên hoạt ảnh đó khỏi bảng `DRAWN` trong file ấy.

Bảng dưới là những gì đã có **trước khi** dựng. Muốn chạy lại công cụ thì lấy các tấm Idle gốc này từ git trước, vì nó dựng từ Idle đang có trong thư mục.

Eternamax chỉ có Walk 1 khung, thiếu Hurt, Sleep và Hop: `tools/sprites/eternamax.js` dựng tạm ngày 2026-12-25 (Walk dùng lại Idle vì nó bay). Nó vẫn chưa có hình shiny.

| Pokémon | Dex | Đang có |
|---|---|---|
| Aromatisse | 0683 | Idle 1, Rotate |
| Toucannon | 0733 | Idle 1, Rotate |
| Dolliv | 0929 | Idle 1, Rotate |
| Grafaiai | 0945 | Idle 1, Rotate |
| Ting-Lu | 1003 | Idle 1, Rotate |
| Iron Treads | 0990 | Idle 1, Sleep, Rotate |
| Copperajah | 0879 | Idle 1, Walk, Rotate (không có tấn công) |
| Toedscool | 0948 | Idle 1, Walk, Sleep, Swing, Double, Rotate |
| Chimecho Mega (+ màu khác) | 0358-0001, 0358-0003 | Idle 1, Rotate |
| Scrafty Mega | 0560-0001 | Idle 1, không có Hurt |
| Eternatus Eternamax | 0890-0001 | Walk 1 khung, không có Hurt, Sleep |

Đã bổ sung ngày 2026-12-18: Raging Bolt và Gouging Fire (bộ gốc của web; Gouging Fire còn thiếu Sleep, web cũng chưa có), Sceptile Mega (bộ `0254m` của web), Mega Hawlucha (dựng từ khung của chính nó bằng `tools/sprites/mega-hawlucha.js`).

## D. Chỉ thiếu đứng yên (Idle 1 khung), các hoạt ảnh khác đủ

SpriteCollab cũng chỉ có 1 khung. Khi đứng yên trông bất động, còn lúc đi và đánh vẫn bình thường:

Persian (0053), Persian Alola (0053-0001), Arcanine (0059), Arcanine Hisui (0059h), Sudowoodo (0185), Liepard (0510), Darmanitan Zen (0555-0001), Rillaboom (0812), Iron Thorns (0995).

Liepard có bản PowerCristal với 2 khung đứng yên, nhưng khác nét vẽ với các hoạt ảnh còn lại.

## E. Lỗi nhỏ: chỉ thiếu bị đánh (Hurt) hoặc ngủ (Sleep)

Blastoise (0009, không có Sleep), Jellicent (0593, không có Hurt), Sirfetch'd (0865), Stonjourner (0874), Arctovish (0883), Orthworm (0968, không có Hurt), Mega Slowbro (0080-0002, 0080-0004), Mega Sharpedo (0319-0001).

## F. Đang dùng hình tạm: chỉ có mặt trước và lưng

Chưa thấy bản PMD nào của các con này, nên `tools/sprites/showdown.js` dựng đủ 11 hoạt ảnh từ hai hình của Pokémon Showdown (39 con và dạng: từ 31/12/2026 là hình vẽ tay của [PokéRogue](https://github.com/pagefaultgames/pokerogue-assets), danh sách trong [can-tai-pmd.txt](can-tai-pmd.txt) mục 5h; Mega Chandelure, Mega Meganium và Brambleghast: từ 31/12/2026 là hình của [Ghasty001](https://github.com/Ghasty001/Animated_sprites_by_Ghasty001), nét đẹp hơn; 16 Mega của Legends Z-A: từ 31/12/2026 là hình vẽ tay của [DoveKyle](https://github.com/PokeAPI/sprites/pull/236)). Chúng đánh được mọi chiêu, nhưng nhìn ngang hay chéo thì vẫn là mặt trước hoặc lưng. Có hình thật thì thay theo mục "Khi có hình thật" dưới đây.

| Nhóm | Pokémon |
|---|---|
| Thêm ngày 30/12/2026 | Oranguru (0765), Zarude (0893), Maschiff (0942), Shroodle (0944), Brambleghast (0947), Toedscruel (0949), Klawf (0950), Rabsca (0954), Iron Boulder (1022), Iron Crown (1023) |
| Thêm ngày 22/12/2026 | Trumbeak (0732), Gumshoos (0735), Shiinotic (0756), Mr. Rime (0866), Wo-Chien (1001), Chien-Pao (1002) |
| Mega | Beedrill, Salamence |
| Mega, thêm ngày 31/12/2026 | Victreebel (0071-0001), Starmie (0121-0001), Pinsir (0127-0001), Meganium (0154-0001), Feraligatr (0160-0001), Heracross (0214-0001), Garchomp (0445-0001), Lucario Z (0448-0002), Heatran (0485-0001), Emboar (0500-0001), Audino (0531-0001), Scolipede (0545-0001), Chandelure (0609-0001), Golurk (0623-0001), Chesnaught (0652-0001), Pyroar (0668-0001), Meowstic (0678-0001), Malamar (0687-0001), Scovillain (0952-0001), Glimmora (0970-0001), Baxcalibur (0998-0001) |
| Dạng khác | Necrozma Dusk Mane và Dawn Wings, Calyrex Ice Rider, 8 Pikachu đội mũ |
| Dạng khác, thêm ngày 31/12/2026 | Darmanitan Galar Zen (0555-0003), Calyrex Shadow Rider (0898-0002), Oinkologne cái (0916-f), Squawkabilly xanh dương, vàng, trắng (0931-0001, -0002, -0003), Gimmighoul rương (0999), Terapagos Stellar (1024-0002), Stunfisk Galar (0618-0001), Ogerpon Tera: Teal, Wellspring, Hearthflame, Cornerstone (1017-0008 đến 1017-0011), Mega của Magearna (0801-0002) và của Magearna màu gốc (0801-0003) |
| Skin, thêm ngày 31/12/2026 | Pikachu Rock Star, Belle, Pop Star, PhD (0025-0002 đến 0025-0005), Furfrou Heart, Star, Diamond, Debutante, Matron, Dandy, La Reine, Pharaoh (0676-0001 đến 0676-0007, 0676-0009), Zarude Dada (0893-0001), Dudunsparce ba khúc (0982-0001) |
| Gigantamax | Pikachu, Meowth, Eevee, Kingler, Garbodor, Melmetal, Rillaboom, Cinderace, Inteleon, Corviknight, Orbeetle, Drednaw, Coalossal, Flapple, Appletun, Sandaconda, Hatterene, Copperajah, Duraludon |

- **Đã có hình thật (30/12/2026):** Throh, Mega Ampharos và Grimmsnarl Gigantamax, từ các tấm trong `docs/pmd-tai-ve` (`tools/sprites/fan-sheets.js`). Tấm của Mega Ampharos chỉ vẽ mặt trước, lưng và ngang, nên lúc đi chéo nó vẫn dùng hình ngang.
- **Đã có hình thật (31/12/2026):** Simisear, Blitzle, Tirtouga, Shelmet, Squawkabilly xanh lá, Mabosstiff, Flamigo và Okidogi, tìm thấy trong hai game khác (`tools/sprites/vivid-worlds.js`, nguồn: [can-tai-pmd.txt](can-tai-pmd.txt) mục 5f). Trừ Okidogi, chúng chỉ có bốn hướng chính, nên lúc đi chéo dùng hình ngang. Shoot, Charge, Swing, Double và Rotate (Okidogi: trừ Shoot) chưa ai vẽ, dựng từ hình của chính nó. Flamigo giờ bay trong trận.
- **Mega Pidgeot:** hình của web đủ tám hướng và đủ hoạt ảnh, nhưng chỉ là Pidgeot nhỏ tô màu Mega: mào còn ngắn, chưa có dải lông dài quá lưng. Mega Staraptor và Mega Barbaracle cũng lấy của web và đúng hình Mega.
- **17 Mega của DoveKyle** (Victreebel, Starmie, Feraligatr, Lucario Z, Heatran, Emboar, Scolipede, Golurk, Chesnaught, Pyroar, Meowstic, Malamar, Magearna, Magearna màu gốc, Scovillain, Glimmora, Baxcalibur): mỗi mặt chỉ có một ảnh đứng yên, nên lúc đứng chúng chỉ nhún nhẹ theo nhịp thở do `tools/sprites/posing.js` dựng. Bộ này còn 32 Mega khác của Legends Z-A, game đã có hình tám hướng của chúng. Tệp số 10309 là Mega Garchomp Z, không phải Mega Garchomp (0445-0001).
- **Mega Meganium:** Ghasty001 vẽ lưng nhỏ hơn mặt trước, nên `showdown.js` phóng lưng lên 1,4 lần (`backTimes`) để nó không co lại khi quay đi.
- **39 hình của PokéRogue:** có chuyển động là Zarude, Maschiff, Toedscruel, Oranguru, Shroodle, Dudunsparce ba khúc, Calyrex Shadow Rider, Necrozma Dusk Mane và Dawn Wings, và mặt trước của Mega Garchomp; các con còn lại chỉ có ảnh đứng yên, nên lúc đứng nhún nhẹ theo nhịp thở do `tools/sprites/posing.js` dựng. Wo-Chien (cả hai mặt) và Oinkologne cái (mặt trước) được vẽ quay ngược chiều, `showdown.js` lật lại (`mirrored`). Mặt trước của Toedscruel shiny và mặt sau của Mega Pinsir shiny có chỗ hoạ sĩ chưa tô, `showdown.js` tô theo mặt kia (`unpainted`).
- **Squawkabilly xanh dương, vàng, trắng:** hình chỉ vẽ nó đứng khép cánh, nên tạm cho đi bộ (`PB_GROUNDED` trong `engine/patches/31-flight/prelude.js`), còn con xanh lá có hình thật thì bay.
- **Gourgeist Small, Large, Super (0711-0001, -0002, -0003):** dùng luôn hình tám hướng của Gourgeist, chỉ khác kích thước (`PB_RESIZED` trong `engine/patches/42-new-forms/prelude.js`), nên không phải hình tạm.
- **Cramorant ngậm cá, ngậm Pikachu:** không dựng hình tạm, vì con mồi đã được vẽ vào mỏ trên hình tám hướng thật của nó (`src/offline/js/gulp-missile.js`).
- **Mega Tatsugiri Stretchy và Droopy (0978-0004, 0978-0005):** không phải hình tạm, là hình tám hướng của Mega Curly tô lại màu (`tools/sprites/tatsugiri-megas.js`).
- **Sinistea, Polteageist Antique và Poltchageist, Sinistcha đồ thật:** có trong mục trang phục, dùng luôn hình của con thường, vì chỉ khác một dấu nhỏ dưới đáy, trong trận không thấy được.
- **Mega Meowstic:** Showdown có tệp riêng cho con đực và con cái, nhưng hai hình giống nhau từng điểm ảnh; game dùng một hình cho cả hai.
- **Magearna:** hình của web (0801s và Mega 0801ms) mang màu shiny, bạc toàn thân. Từ 31/12/2026 thẻ chính mang màu thật (0801, hình tám hướng của SpriteCollab) và hoá Mega vàng đỏ của DoveKyle (0801-0002, chỉ có mặt trước và lưng); bản bạc thành skin Silver (`magearnasilver`), giữ Mega bạc tám hướng của web. Trận trong Phiêu lưu chạy engine gốc của web nên ở đó Magearna vẫn màu bạc.
- **Gecqua (1032):** không phải hình hai mặt, nhưng cũng là hình tạm: tám hướng và 23 hoạt ảnh dựng từ một sheet Smash chỉ vẽ nhìn nghiêng (`tools/sprites/gecqua.js`). Thay bằng bản PMD khi có người vẽ; màu shiny cũng chờ bản chính thức (2027).
- **Browt (1026), Pombon (1029):** SpriteCollab giữ chúng dưới số `0000` (`0000/0013`, `0000/0014`). Pombon có Idle và Rotate thật; Browt mới có chân dung, thân lấy tấm đi bốn hướng của TobalCR. Mọi hoạt ảnh đánh dựng bằng `tools/sprites/winds-waves.js`, chân dung mới có Normal, màu shiny là màu tạm.
- **Ảnh chân dung:** Oranguru, Zarude, Iron Crown đủ ba biểu cảm; Flamigo thiếu Determined; mười con còn lại của ngày 30/12 mới có Normal. Trong 21 Mega của ngày 31/12 chỉ Audino đủ ba biểu cảm, các con kia mới có Normal.
- **Nơi tải hình thật:** [can-tai-pmd.txt](can-tai-pmd.txt) có link những tấm đã tìm thấy, và tên những con chưa thấy ở đâu.

**Khi có hình thật:** chép các tấm vào `public/assets/sprites/<dex>/` và `public/baked2/shiny/<dex>/`, sửa mục của nó trong `public/adventure/anims.json` (dạng Gigantamax thì cả trong `public/assets/sprites/anims.json`) và `idleH`, `idleVis`, `icon` trong `public/adventure/species.json` (menu Phiêu lưu cắt hình theo đó), bỏ nó khỏi `SPRITES` trong `tools/sprites/showdown.js`, rồi đo lại chiều cao trong `engine/patches/02-mon-size/heights.js`.
